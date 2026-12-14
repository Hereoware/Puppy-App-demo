"""New split parts (art-source/updated/, all on one 992 x 1020 canvas, already
lined up) -> rig layers (960 x 1040, rig 240 x 260 units, artScale 4).
Paws on the feet line (y=250), dog centred on x=120."""
import json, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "updated") + "/"
OUT = os.path.join(ROOT, "build", "outU") + "/"
os.makedirs(OUT, exist_ok=True)
K = 4
TOP, BOTTOM, LEFT, RIGHT = 43, 944, 100, 797   # the whole dog on the source canvas
S = 240 / (BOTTOM - TOP)                        # rig units per source pixel (dog 240 units tall)
CX = (LEFT + RIGHT) / 2
u = lambda x, y: (round(120 + (x - CX) * S, 1), round(250 + (y - BOTTOM) * S, 1))

f = S * K
x0, y0 = 120 * K - CX * f, 250 * K - BOTTOM * f
for name in ("body", "tail", "leg-left", "leg-right", "head", "ear-left", "ear-right", "eyes", "eyes-happy"):
    im = Image.open(SRC + name + ".png").convert("RGBA")
    im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
    cv = Image.new("RGBA", (240 * K, 260 * K), (0, 0, 0, 0))
    cv.alpha_composite(im, (round(x0), round(y0))) if x0 >= 0 and y0 >= 0 else cv.paste(im, (round(x0), round(y0)), im)
    cv.save(OUT + name + ".png")

# Source-pixel points read off the parts (where each part joins the rest).
report = {
    "neck": u(300, 450),          # head turns around the middle of the neck
    "pivots": {
        "tail": u(690, 760),
        "legLeft": u(230, 520),
        "legRight": u(430, 560),
        "earLeft": u(215, 85),
        "earRight": u(470, 110),
        "eyes": u(312, 208),
    },
    "anchors": {"mouth": u(285, 345), "headTop": u(300, 50)},
}
print(json.dumps(report))
json.dump(report, open(OUT + "rig.json", "w"), indent=1)
