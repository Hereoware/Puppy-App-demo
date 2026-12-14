"""Place the 3/4 left-facing head (sheet 05) on the rig: head, ears, eyes,
mouth, tongue as 960 x 1040 layers (rig 240 x 260, artScale 4).
Run cut_parts_34.py first. Body, legs and tail are unchanged."""
import json, os
import numpy as np
import cv2
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "build", "34") + "/"
OUT = os.path.join(ROOT, "build", "out34") + "/"
os.makedirs(OUT, exist_ok=True)
K, CW, CH = 4, 960, 1040

# Proportions follow the full sitting reference (sheet 04): head about 0.63x
# the height from chin to paws, chin at the collar, head a little left of the body.
S_H = 0.48                    # rig units per head pixel (head size)
CHIN_Y = 104                  # rig y of the chin (head pixel y=200)
CENTRE_X = 128                # rig x under the head's centre (head pixel x=145)
HEAD_X, HEAD_TOP = 145, CHIN_Y - 200 * S_H
hu = lambda hx, hy: (round(CENTRE_X + (hx - HEAD_X) * S_H, 1), round(HEAD_TOP + hy * S_H, 1))


def rgba(name):
    return np.array(Image.open(SRC + "cut-" + name + ".png").convert("RGBA"))


def place(arr, hx, hy, scale=1.0):
    """arr's top-left at head pixel (hx, hy), drawn `scale` head pixels per pixel."""
    f = S_H * scale * K
    im = Image.fromarray(arr.astype(np.uint8))
    im = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS)
    x, y = hu(hx, hy)
    cv = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    layer = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    layer.paste(im, (round(x * K), round(y * K)))
    cv.alpha_composite(layer)
    return cv


def poly(shape, pts):
    m = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.array(m) > 0


head = rgba("head")
H, W = head.shape[:2]
ys = np.arange(H)[:, None]
xs = np.arange(W)[None, :]

# Neck fur at the bottom of the drawing (cut off round, no outline) fades into the chest.
inside = ndi.distance_transform_edt(head[..., 3] > 0)
low = np.clip((ys - 185) / 20.0, 0, 1)                 # only the neck, not the drawn outline above
soft = np.clip(inside / 14.0, 0, 1) * low + (1 - low)
fade = np.clip((H - 4 - ys) / 30.0, 0, 1)
head[..., 3] = (head[..., 3] * soft * fade).astype(np.uint8)

# Ears: (polygon, inner edge as (y, x) points, which side is outward, pivot)
EARS = {
    "ear-right": ([(178, 30), (235, 18), (295, 55), (295, 175), (255, 190), (228, 196), (205, 186),
                   (197, 160), (193, 120), (188, 85), (181, 55)],
                  [(30, 178), (55, 181), (85, 188), (120, 193), (160, 197), (186, 205), (196, 228)], 1, (205, 50)),
    "ear-left": ([(58, 38), (30, 28), (-5, 50), (-5, 175), (24, 175), (29, 150), (29, 125), (36, 105),
                  (46, 75), (52, 55)],
                 [(28, 58), (55, 52), (75, 46), (105, 36), (125, 29), (150, 29), (175, 24)], -1, (45, 45)),
}
face = head.copy()
ear_only_all = np.zeros((H, W), bool)
strip_any = np.zeros((H, W), np.float32)
pivots = {}
for name, (pts, inner, side, pivot) in EARS.items():
    m = poly(head.shape, pts) & (head[..., 3] > 0)
    # soft edge where the cut runs through fur (the face under it is the same picture)
    soft_m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.6)
    part = head.copy()
    part[..., 3] = (part[..., 3] * soft_m).astype(np.uint8)
    place(part, 0, 0).save(OUT + name + ".png")
    edge = np.interp(np.arange(H), [p[0] for p in inner], [p[1] for p in inner])[:, None]
    behind = (xs - edge) * side          # how far past the ear's inner edge, outward
    face[..., 3] = np.where(m & (behind > 22), 0, face[..., 3])   # ear only: not on the face
    ear_only_all |= m & (behind > 22)
    # Under the ear's inner edge the face gets plain fur taken from the cheek next
    # to it (row by row), so a swinging ear shows no second outline.
    strip = m & (behind > -3) & (behind <= 22)
    rgb = face[..., :3].astype(np.float32)
    lum = rgb @ np.array([0.3, 0.59, 0.11], np.float32)
    cheek = (behind >= -20) & (behind <= -5) & (face[..., 3] > 220) & (lum > 170)
    fill = rgb.copy()
    last = np.median(rgb[cheek], axis=0) if cheek.any() else rgb.mean((0, 1))
    for y in range(H):
        if not strip[y].any():
            continue
        row = cheek[y] if cheek[y].sum() >= 3 else cheek[max(0, y - 6):y + 7].any(0)
        if row.sum() >= 3:
            last = np.median(rgb[max(0, y - 3):y + 4][:, row].reshape(-1, 3), axis=0)
        fill[y, strip[y]] = last
    blurred = cv2.GaussianBlur(fill, (0, 0), 2.5)
    w = cv2.GaussianBlur(strip.astype(np.float32), (0, 0), 1.5)[..., None]
    face[..., :3] = (rgb * (1 - w) + blurred * w).astype(np.uint8)
    strip_any = np.maximum(strip_any, w[..., 0])
    pivots[name] = hu(*pivot)
place(face, 0, 0).save(OUT + "head.png")

# Neck: the head's own neck fur, as a fixed layer on the body under the head.
# When the head tilts or dips, this is what shows behind it (not the collar).
neck = face.copy()                                 # without the ears
neck_rows = np.clip((ys - 206) / 14.0, 0, 1)          # only below the chin: no copy of the mouth in it
neck[..., 3] = (neck[..., 3] * neck_rows).astype(np.uint8)
neck[..., :3] = cv2.GaussianBlur(neck[..., :3], (0, 0), 1.2)  # soft, so no second chin line shows
place(neck, 0, 0).save(OUT + "neck.png")

P = json.load(open(SRC + "place.json"))
for name in ("eyes", "eyes-happy"):
    p = P[name]
    place(rgba(name), p["x"], p["y"], p["scale"]).save(OUT + name + ".png")

# Open mouth / tongue: a whole face that replaces head.png while shown (the game
# hides head.png), so there is only ever one drawing of the mouth: no ghosting.
# Above the eyes it is the plain face (eyes are separate layers that move);
# from the nose down it is the finished expression from sheet 05.
EDGE = soft * fade                       # same neck fade as head.png
for name in ("mouth-open", "tongue"):
    v = rgba(name + "-full").astype(np.float32)
    w = np.clip((ys - 112) / 12.0, 0, 1) * (1 - strip_any)     # plain face on top and under the ears
    w = np.broadcast_to(w, (H, W)).copy()
    rgb = face[..., :3] * (1 - w[..., None]) + v[..., :3] * w[..., None]
    a_face = face[..., 3].astype(np.float32)
    # the neck fade must not touch the open jaw or the tongue (they hang lower than the closed mouth)
    differs = np.abs(v[..., :3] - face[..., :3].astype(np.float32)).sum(-1) > 90
    differs &= (ys > 140) & (v[..., 3] > 128)
    keep = cv2.GaussianBlur(ndi.binary_dilation(differs, iterations=10).astype(np.float32), (0, 0), 3)
    # its own neck edge (pale paper fringe) fades out too
    own = np.clip(ndi.distance_transform_edt(v[..., 3] > 128) / 12.0, 0, 1)
    low_v = np.clip((ys - 190) / 15.0, 0, 1)
    own = own * low_v + (1 - low_v)
    # outside the mouth, stay inside the plain head's outline (no second neck edge)
    a_v = v[..., 3] * np.maximum(EDGE * own * (face[..., 3] / 255.0), keep) * (~ear_only_all)
    alpha = a_face * (1 - w) + a_v * w
    full = np.dstack([rgb, alpha]).clip(0, 255).astype(np.uint8)
    place(full, 0, 0).save(OUT + name + ".png")

e = P["eyes"]
eye_part = rgba("eyes")
report = {
    "pivots": {
        "earLeft": pivots["ear-left"],
        "earRight": pivots["ear-right"],
        "eyes": hu(e["x"] + eye_part.shape[1] * e["scale"] / 2, e["y"] + eye_part.shape[0] * e["scale"] / 2),
    },
    "anchors": {"mouth": hu(92, 190), "headTop": hu(140, 6)},
}
print(json.dumps(report))
json.dump(report, open(OUT + "rig.json", "w"), indent=1)
