"""Step 2: place the cut parts on 960 x 1040 canvases (rig 240 x 260, artScale 4)."""
import json
import numpy as np
import cv2
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

import os
W = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "build") + "/"
OUT = W + "out/"
K = 4  # pixels per rig unit
CW, CH = 240 * K, 260 * K

import os
os.makedirs(OUT, exist_ok=True)


def rgba(name):
    return np.array(Image.open(W + "cut-" + name + ".png").convert("RGBA"))


def canvas():
    return Image.new("RGBA", (CW, CH), (0, 0, 0, 0))


def paste(cv, arr, anchor, dest, scale):
    """Put arr (RGBA array) so its pixel `anchor` lands on rig point `dest`.
    scale = rig units per source pixel."""
    f = scale * K
    im = Image.fromarray(arr.astype(np.uint8), "RGBA")
    w, h = max(1, round(im.width * f)), max(1, round(im.height * f))
    im = im.resize((w, h), Image.LANCZOS)
    x = round(dest[0] * K - anchor[0] * f)
    y = round(dest[1] * K - anchor[1] * f)
    layer = canvas()
    layer.paste(im, (x, y))
    cv.alpha_composite(layer)
    return cv


def poly_mask(shape, pts):
    m = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    return np.array(m) > 0


# --------------------------------------------------------------- head + ears
head = rgba("head")                       # 301 x 210, nose centre x = 150.5
S_H = 0.571                               # rig units per head pixel

# Shorter face: rows below the eyes are squeezed. The chin stays where it was,
# so the top of the head comes down instead. Head pixel coordinates below are
# the drawn (unsqueezed) ones; fy() maps them onto the squeezed head.
FACE_FROM, FACE_SQUASH = 84, 0.84


def fy(hy):
    return hy if hy <= FACE_FROM else FACE_FROM + (hy - FACE_FROM) * FACE_SQUASH


def squash_rows(arr, start=FACE_FROM, k=FACE_SQUASH):
    h, w = arr.shape[:2]
    low = cv2.resize(arr[start:], (w, round((h - start) * k)), interpolation=cv2.INTER_AREA)
    return np.concatenate([arr[:start], low])


def squash_all(arr, k=FACE_SQUASH):
    h, w = arr.shape[:2]
    return cv2.resize(arr, (w, round(h * k)), interpolation=cv2.INTER_AREA)


head = squash_rows(head)
HEAD_TOP = 32 + (210 - fy(210)) * S_H    # chin stays at 32 + 210 * S_H
HEAD_ANCHOR, HEAD_DEST = (150.5, 0), (120, HEAD_TOP)
hu = lambda hx, hy: (round(120 + (hx - 150.5) * S_H, 1), round(HEAD_TOP + fy(hy) * S_H, 1))

ear_left_poly = [(-5, 36), (40, 34), (60, 40), (73, 50), (74, 100), (73, 140), (71, 166), (56, 190), (-5, 190)]
ear_left_poly = [(x, fy(y)) for x, y in ear_left_poly]
ear_right_poly = [(301 - x, y) for x, y in ear_left_poly]
ear_masks = {
    "ear-left": poly_mask(head.shape, ear_left_poly),
    "ear-right": poly_mask(head.shape, ear_right_poly),
}
face = head.copy()
xs = np.arange(head.shape[1])[None, :]
for name, m in ear_masks.items():
    part = head.copy()
    part[..., 3] = np.where(m, part[..., 3], 0)
    paste(canvas(), part, HEAD_ANCHOR, HEAD_DEST, S_H).save(OUT + name + ".png")
    # the face keeps the brown line under the ear (|x - centre| >= 77 belongs to the ear only)
    ear_only = m & (np.abs(xs - 150.5) > 80.5)
    face[..., 3] = np.where(ear_only, 0, face[..., 3])
paste(canvas(), face, HEAD_ANCHOR, HEAD_DEST, S_H).save(OUT + "head.png")

# ------------------------------------------------- eyes, mouth (on the head)
EYE_Y, EYE_GAP, EYE_SCALE = 80, 80, 0.82   # head pixels; eyes a little smaller than drawn


def split_blobs(arr):
    lab, n = ndi.label(arr[..., 3] > 40)
    objs = ndi.find_objects(lab)
    blobs = []
    for i, sl in enumerate(objs):
        ys, xs_ = sl
        area = (lab[sl] == i + 1).sum()
        if area < 20:
            continue
        piece = arr.copy()
        piece[..., 3] = np.where(lab == i + 1, piece[..., 3], 0)
        # include the soft edge
        grown = ndi.binary_dilation(lab == i + 1, iterations=2)
        piece[..., 3] = np.where(grown, arr[..., 3], 0)
        cx, cy = (xs_.start + xs_.stop) / 2, (ys.start + ys.stop) / 2
        blobs.append((cx, cy, piece))
    return sorted(blobs, key=lambda b: b[0])


for name, dy in [("eyes", 0), ("eyes-happy", -3)]:
    cv = canvas()
    blobs = split_blobs(rgba(name))
    assert len(blobs) == 2, (name, len(blobs))
    for (cx, cy, piece), side in zip(blobs, (-1, 1)):
        dest = hu(150.5 + side * EYE_GAP / 2, EYE_Y + dy)
        paste(cv, piece, (cx, cy), dest, S_H * EYE_SCALE)
    cv.save(OUT + name + ".png")

for name in ("mouth-open", "tongue"):
    arr = squash_all(rgba(name))
    h, w = arr.shape[:2]
    scale = S_H * 108 / w            # corners just past the drawn smile (100..200)
    paste(canvas(), arr, (w / 2, 0), hu(150.5, 160), scale).save(OUT + name + ".png")

# ------------------------------------------------------------ body and legs
body = rgba("body")                        # 349 x 467; gap between front legs x = 115
S_B = 0.43
BODY_ANCHOR, BODY_DEST = (115, 455), (120, 250)   # paw bottoms on the feet line
bu = lambda bx, by: (round(120 + (bx - 115) * S_B, 1), round(250 + (by - 455) * S_B, 1))

legs = {
    "leg-left": dict(poly=[(-5, 252), (62, 250), (86, 290), (103, 330), (103, 372), (93, 392),
                           (88, 412), (88, 470), (-5, 470)], pivot=(48, 272), top=250),
    "leg-right": dict(poly=[(140, 252), (243, 244), (238, 300), (226, 340), (219, 380), (208, 402),
                            (205, 470), (122, 470), (122, 422), (132, 402), (138, 385), (143, 340), (143, 300)],
                      pivot=(192, 266), top=246),
}
FADE = 26  # leg fades in over this many rows so a turned leg blends into the chest
CHEST = 385  # below this the body has nothing behind a leg
rows = np.arange(body.shape[0])[:, None]
rgbf = body[..., :3].astype(int)
lum = 0.3 * rgbf[..., 0] + 0.59 * rgbf[..., 1] + 0.11 * rgbf[..., 2]
warm = ((rgbf[..., 0] - rgbf[..., 2]) > 62) | ((lum < 100) & ((rgbf[..., 0] - rgbf[..., 2]) > 40))
solid = ndi.binary_fill_holes(ndi.binary_closing(warm & (body[..., 3] > 0), iterations=2))
# Ground shadow under the paws: drop everything below the lowest outline pixel of each column.
outline = (lum < 110) & ((rgbf[..., 0] - rgbf[..., 2]) > 40) & solid
for x in range(body.shape[1]):
    ys = np.where(outline[:, x])[0]
    if len(ys) and ys.max() > 380:
        solid[ys.max() + 2:, x] = False
body_rgb = body[..., :3].copy()
cut = np.zeros(body.shape[:2], np.float32)
fill = np.zeros(body.shape[:2], bool)
for name, leg in legs.items():
    m = poly_mask(body.shape, leg["poly"]) & solid
    m = ndi.binary_opening(m, iterations=1)
    lab, n = ndi.label(m)
    m = lab == (np.argmax(ndi.sum(m, lab, range(1, n + 1))) + 1)
    ramp = np.clip((rows - leg["top"]) / FADE, 0, 1)
    soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.8) * m
    part = body.copy()
    part[..., 3] = (part[..., 3] * soft * ramp).astype(np.uint8)
    paste(canvas(), part, BODY_ANCHOR, BODY_DEST, S_B).save(OUT + name + ".png")
    under = ndi.binary_dilation(m, iterations=2) & (rows > leg["top"] + FADE)
    fill |= under & (rows <= CHEST + 8)
    cut = np.maximum(cut, (under & (rows > CHEST)).astype(np.float32))
# Behind the legs: chest fur filled in from around it; nothing below the chest.
filled = cv2.inpaint(body_rgb, (fill * 255).astype(np.uint8), 9, cv2.INPAINT_TELEA)
cut = cv2.GaussianBlur(cut, (0, 0), 3)
alpha = (body[..., 3] * (1 - np.clip(cut * 1.6, 0, 1)) * solid).astype(np.uint8)
paste(canvas(), np.dstack([filled, alpha]).astype(np.uint8), BODY_ANCHOR, BODY_DEST, S_B).save(OUT + "body.png")

# ---------------------------------------------------------------------- tail
tail = rgba("tail")
mark = np.zeros(tail.shape[:2], bool)
mark[128:155, 3:28] = True
dark = (tail[..., :3].astype(int).sum(-1) < 420) & mark
tail[..., :3] = cv2.inpaint(tail[..., :3].copy(), (ndi.binary_dilation(dark, iterations=2) * 255).astype(np.uint8), 5, cv2.INPAINT_TELEA)
TAIL_ROOT = (192, 226)
paste(canvas(), tail, (15, 141), TAIL_ROOT, S_B).save(OUT + "tail.png")

# ------------------------------------------------------------------- report
report = {
    "pivots": {
        "tail": TAIL_ROOT,
        "legLeft": bu(*legs["leg-left"]["pivot"]),
        "legRight": bu(*legs["leg-right"]["pivot"]),
        "earLeft": hu(62, 46),
        "earRight": hu(301 - 62, 46),
        "eyes": hu(150.5, EYE_Y),
    },
    "anchors": {"mouth": hu(150.5, 172), "headTop": hu(150.5, 4)},
    "headBottom": hu(150.5, 210)[1],
}
print(json.dumps(report, indent=1))
json.dump(report, open(OUT + "rig.json", "w"), indent=1)
