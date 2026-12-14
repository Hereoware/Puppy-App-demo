"""Stack the 3/4 head on the body like the game does, a few poses."""
import json, os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(os.path.dirname(ROOT), "assets", "puppy") + "/"
O = os.path.join(ROOT, "build", "out34") + "/"
rig = json.load(open(O + "rig.json")); K = 4
def L(path, angle=0, pivot=None):
    im = Image.open(path)
    return im.rotate(angle, resample=Image.BICUBIC, center=(pivot[0] * K, pivot[1] * K)) if angle else im
def stack(eyes="eyes", mouth=None, tongue=False, ear=0):
    cv = Image.new("RGBA", (960, 1040), (236, 224, 204, 255))
    for n in ("tail", "body", "leg-left", "leg-right"): cv.alpha_composite(L(A + n + ".png"))
    cv.alpha_composite(L(O + "head.png"))
    if mouth: cv.alpha_composite(L(O + mouth + ".png"))
    if tongue: cv.alpha_composite(L(O + "tongue.png"))
    P = rig["pivots"]
    cv.alpha_composite(L(O + "ear-left.png", ear, P["earLeft"]))
    cv.alpha_composite(L(O + "ear-right.png", -ear, P["earRight"]))
    cv.alpha_composite(L(O + eyes + ".png"))
    return cv
shots = [stack(), stack("eyes-happy", "mouth-open"), stack("eyes", None, True), stack("eyes", None, False, -14), stack("eyes-happy", "mouth-open", True, 12)]
sheet = Image.new("RGBA", (5 * 384, 416), "white")
for i, s in enumerate(shots): sheet.alpha_composite(s.resize((384, 416), Image.LANCZOS), (i * 384, 0))
sheet.save(O + "../preview34.png")
