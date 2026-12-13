"""Step 1: cut the parts out of the sample sheets (transparent RGBA, cropped)."""
import sys
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage as ndi

import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "style") + "/"
OUT = os.path.join(ROOT, "build") + "/"
os.makedirs(OUT, exist_ok=True)


def load(name):
    return np.array(Image.open(A + name).convert("RGB")).astype(np.int32)


def flood_bg(passable):
    """Pixels reachable from the crop border through passable pixels."""
    lab, _ = ndi.label(passable)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    return np.isin(lab, list(border))


def keep_largest(mask, n=1):
    lab, k = ndi.label(mask)
    if k == 0:
        return mask
    sizes = ndi.sum(mask, lab, range(1, k + 1))
    keep = np.argsort(sizes)[::-1][:n] + 1
    return np.isin(lab, keep)


def finish(rgb, mask, feather=1.0):
    mask = ndi.binary_fill_holes(mask)
    alpha = mask.astype(np.float32)
    if feather:
        alpha = cv2.GaussianBlur(alpha, (0, 0), feather)
        alpha = np.clip((alpha - 0.5) * 2 + 0.5, 0, 1) * mask.astype(np.float32) + alpha * (~mask) * 0.6
    rgba = np.dstack([rgb.astype(np.uint8), (np.clip(alpha, 0, 1) * 255).astype(np.uint8)])
    ys, xs = np.where(alpha > 0.02)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return rgba[y0:y1, x0:x1], (x0, y0)


def cream_cut(img, box, tol=26, n=1):
    """Sheet 03: cream paper. Background = border-connected pixels close to paper colour."""
    x0, y0, x1, y1 = box
    c = img[y0:y1, x0:x1]
    paper = np.median(np.concatenate([c[:3].reshape(-1, 3), c[-3:].reshape(-1, 3)]), axis=0)
    dist = np.sqrt(((c - paper) ** 2).sum(-1))
    bg = flood_bg(dist < tol)
    mask = keep_largest(~bg, n)
    part, (ox, oy) = finish(c, mask)
    return part, (x0 + ox, y0 + oy)


def grey_cut(img, box, dark=125, n=1):
    """Sheet 02: grey paper with an orange glow. The brown outline is the wall:
    everything reachable from the border without crossing it is background."""
    x0, y0, x1, y1 = box
    c = img[y0:y1, x0:x1].astype(np.float32)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    outline = (lum < dark) & (r - b > 25)
    outline = ndi.binary_dilation(outline, iterations=1)
    bg = flood_bg(~outline)
    mask = keep_largest(~bg, n)
    mask = ndi.binary_opening(mask, iterations=1)
    part, (ox, oy) = finish(c, mask)
    return part, (x0 + ox, y0 + oy)


def warm_cut(img, box, n=1):
    """Sheet 02: grey paper (r-b ~20) with an orange glow (r-b up to ~58).
    Fur and outline are warmer than that, so keep r-b > 62 or the dark outline."""
    x0, y0, x1, y1 = box
    c = img[y0:y1, x0:x1].astype(np.float32)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    mask = ((r - b) > 62) | ((lum < 100) & ((r - b) > 40))
    mask = ndi.binary_closing(mask, iterations=2)
    mask = keep_largest(ndi.binary_fill_holes(mask), n)
    mask = ndi.binary_opening(mask, iterations=1)
    part, (ox, oy) = finish(c, mask)
    return part, (x0 + ox, y0 + oy)


def save(name, part):
    Image.fromarray(part).save(OUT + name + ".png")
    print(f"{name:16s} {part.shape[1]}x{part.shape[0]}")


if __name__ == "__main__":
    s3 = load("03-expressions-front.jpg")
    s2 = load("02-parts-front-sitting.png")
    parts = {}
    # sheet 03 boxes (inside the dashed frames)
    for name, box, n in [
        ("head", (60, 262, 392, 500), 1),
        ("eyes", (425, 262, 598, 335), 2),
        ("eyes-happy", (630, 262, 805, 335), 2),
        ("mouth-open", (425, 425, 598, 505), 2),
        ("tongue", (630, 425, 805, 505), 1),
    ]:
        part, org = cream_cut(s3, box, n=n)
        parts[name] = (part, org)
        save("cut-" + name, part)
        print("   origin", org)
    for name, box in [
        ("body", (40, 600, 430, 1095)),
        ("tail", (600, 870, 760, 1060)),
    ]:
        part, org = warm_cut(s2, box)
        save("cut-" + name, part)
        print("   origin", org)
