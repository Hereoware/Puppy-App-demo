"""3/4 left-facing head (sheet 05): cut the parts, then find where each part
sits on the head by matching it against the finished expressions on the sheet."""
import json, os
import numpy as np
import cv2
from PIL import Image
from cut_parts import cream_cut

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEET = os.path.join(ROOT, "style", "05-expressions-three-quarter.jpg")
OUT = os.path.join(ROOT, "build", "34") + "/"
os.makedirs(OUT, exist_ok=True)
img = np.array(Image.open(SHEET).convert("RGB")).astype(np.int32)

BOXES = {  # x0, y0, x1, y1 on the 864 x 1152 sheet
    "head": ((60, 255, 395, 535), 1),
    "eyes": ((425, 262, 600, 345), 4),
    "eyes-happy": ((628, 262, 805, 345), 4),
    "mouth-open": ((425, 440, 600, 528), 1),
    "tongue": ((628, 440, 805, 528), 1),
}
VARIANTS = {  # finished expressions, used only to place the parts
    "default": (55, 660, 285, 850),
    "happy": (320, 660, 550, 850),
    "tongue": (585, 660, 815, 850),
    "laugh": (585, 885, 815, 1075),
}

parts = {}
for name, (box, n) in BOXES.items():
    part, org = cream_cut(img, box, n=n)
    if name in ("mouth-open", "tongue"):
        # the piece is cut straight across the muzzle: fade that top edge into the face
        fade = np.clip(np.arange(part.shape[0], dtype=np.float32) / 14.0, 0, 1)[:, None]
        part[..., 3] = (part[..., 3] * fade).astype(np.uint8)
    parts[name] = part
    Image.fromarray(part).save(OUT + "cut-" + name + ".png")
    print(f"{name:12s} {part.shape[1]}x{part.shape[0]} at {org}")


def match(part, region, scales):
    """Best (score, scale, x, y) of part (RGBA) inside region (RGB)."""
    best = (-1, 0, 0, 0)
    reg = region.astype(np.float32)
    for s in scales:
        w, h = max(2, round(part.shape[1] * s)), max(2, round(part.shape[0] * s))
        if w >= reg.shape[1] or h >= reg.shape[0]:
            continue
        p = cv2.resize(part, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
        mask = (p[..., 3:] > 200).astype(np.float32).repeat(3, -1)
        res = cv2.matchTemplate(reg, p[..., :3], cv2.TM_CCORR_NORMED, mask=mask)
        res[~np.isfinite(res)] = -1
        _, v, _, loc = cv2.minMaxLoc(res)
        if v > best[0]:
            best = (v, s, loc[0], loc[1])
    return best


place = {}
for variant, part_name in [("default", "eyes"), ("happy", "eyes-happy"), ("laugh", "mouth-open"), ("tongue", "tongue")]:
    x0, y0, x1, y1 = VARIANTS[variant]
    region = img[y0:y1, x0:x1]
    hs, hsc, hx, hy = match(parts["head"], region, np.arange(0.50, 0.75, 0.005))
    if part_name in ("mouth-open", "tongue"):
        # mouth parts: only search the lower face, at about the size they are drawn on the head
        top = (y1 - y0) // 2
        ps, psc, px, py = match(parts[part_name], region[top:], np.arange(0.35, 0.80, 0.01))
        py += top
    else:
        ps, psc, px, py = match(parts[part_name], region, np.arange(0.40, 1.10, 0.01))
    # part position and scale in head pixels
    place[part_name] = {
        "x": (px - hx) / hsc, "y": (py - hy) / hsc, "scale": psc / hsc,
        "headScore": round(float(hs), 4), "partScore": round(float(ps), 4),
    }
    print(variant, part_name, {k: round(v, 3) if isinstance(v, float) else v for k, v in place[part_name].items()}, "head scale", round(hsc, 3))
json.dump(place, open(OUT + "place.json", "w"), indent=1)


def diff_box(variant):
    """Where the finished expression differs from the plain head, in head pixels."""
    x0, y0, x1, y1 = VARIANTS[variant]
    region = img[y0:y1, x0:x1].astype(np.float32)
    hs, hsc, hx, hy = match(parts["head"], region, np.arange(0.50, 0.75, 0.005))
    hd = cv2.resize(parts["head"], (round(parts["head"].shape[1] * hsc), round(parts["head"].shape[0] * hsc)), interpolation=cv2.INTER_AREA).astype(np.float32)
    h, w = hd.shape[:2]
    reg = region[hy:hy + h, hx:hx + w]
    solid = hd[..., 3] > 220
    d = np.abs(reg - hd[..., :3]).sum(-1) * solid
    d = cv2.GaussianBlur(d, (0, 0), 1.5)
    m = d > 90
    m[: h // 2] = False  # mouth is in the lower half
    from scipy import ndimage as ndi
    lab, n = ndi.label(ndi.binary_closing(m, iterations=3))
    k = np.argmax(ndi.sum(m, lab, range(1, n + 1))) + 1
    ys, xs = np.where(lab == k)
    return [float(v / hsc) for v in (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)]


for variant, part_name in [("laugh", "mouth-open"), ("tongue", "tongue")]:
    bx0, by0, bx1, by1 = diff_box(variant)
    part = parts[part_name]
    s = (bx1 - bx0) / part.shape[1]
    place[part_name] = {"x": bx0, "y": by1 - part.shape[0] * s, "scale": s, "box": [bx0, by0, bx1, by1]}
    print(part_name, "diff box", [round(v, 1) for v in (bx0, by0, bx1, by1)], "scale", round(s, 3))
json.dump(place, open(OUT + "place.json", "w"), indent=1)


def lower_face(variant, name):
    """The finished expression's lower face, redrawn onto the head's pixel grid,
    kept only where it differs from the plain head (soft edges). Used instead of
    pasting the small mouth piece, so no cut edges or old smile line show."""
    from scipy import ndimage as ndi
    x0, y0, x1, y1 = VARIANTS[variant]
    region = img[y0:y1, x0:x1].astype(np.float32)
    hs, hsc, hx, hy = match(parts["head"], region, np.arange(0.50, 0.75, 0.005))
    head = parts["head"]
    H, W = head.shape[:2]
    M = np.float32([[hsc, 0, hx], [0, hsc, hy]])
    warped = cv2.warpAffine(region, M, (W, H), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_CUBIC,
                            borderMode=cv2.BORDER_REPLICATE)
    d = np.abs(warped - head[..., :3].astype(np.float32)).sum(-1) * (head[..., 3] > 200)
    m = cv2.GaussianBlur(d, (0, 0), 2) > 70
    m[:150] = False
    lab, n = ndi.label(ndi.binary_closing(m, iterations=4))
    m = lab == (np.argmax(ndi.sum(m, lab, range(1, n + 1))) + 1)
    m = ndi.binary_fill_holes(ndi.binary_dilation(m, iterations=9))
    soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3.5)
    soft *= np.clip((np.arange(H)[:, None] - 146) / 10.0, 0, 1)      # never over the nose
    # The expression's own outline (an open jaw drops below the closed head's outline):
    # paper colour, reached from the border, is outside.
    paper = np.median(np.concatenate([region[:3].reshape(-1, 3), region[-3:].reshape(-1, 3)]), axis=0)
    passable = np.sqrt(((warped - paper) ** 2).sum(-1)) < 26
    lab2, _ = ndi.label(passable)
    border = set(np.unique(np.concatenate([lab2[0], lab2[-1], lab2[:, 0], lab2[:, -1]]))) - {0}
    inside = ~np.isin(lab2, list(border))
    inside = cv2.GaussianBlur(inside.astype(np.float32), (0, 0), 0.8)
    alpha = soft * np.maximum(inside, head[..., 3] / 255.0 * (np.arange(H)[:, None] < 200))
    out = np.dstack([np.clip(warped, 0, 255), alpha * 255]).astype(np.uint8)
    Image.fromarray(out).save(OUT + "cut-" + name + "-face.png")
    place[name + "-face"] = {"x": 0, "y": 0, "scale": 1.0}
    print(name, "lower face from", variant, "scale", round(hsc, 3))


lower_face("laugh", "mouth-open")
lower_face("tongue", "tongue")
json.dump(place, open(OUT + "place.json", "w"), indent=1)
