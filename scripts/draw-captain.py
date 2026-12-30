"""Draw the tiny captain the banner uses (assets/captain-sprite.png).

    python3 scripts/draw-captain.py

Needs Pillow. The face is mirrored around x = 22.5 so the eyes sit at
(15.5, 25) and (29.5, 25), where scripts/generate-pet.mjs drops the shades.
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
W, H = 45, 80
K = (17, 20, 36, 255)  # outline / ink


def C(h, a=255):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def mirror_x(x):
    return W - 1 - x


class Sprite:
    def __init__(self):
        self.im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def ell(self, box, c, sym=False):
        self.d.ellipse(box, fill=c)
        if sym:
            x0, y0, x1, y1 = box
            self.d.ellipse((mirror_x(x1), y0, mirror_x(x0), y1), fill=c)

    def rect(self, box, c, sym=False):
        self.d.rectangle(box, fill=c)
        if sym:
            x0, y0, x1, y1 = box
            self.d.rectangle((mirror_x(x1), y0, mirror_x(x0), y1), fill=c)

    def poly(self, pts, c, sym=False):
        self.d.polygon(pts, fill=c)
        if sym:
            self.d.polygon([(mirror_x(x), y) for x, y in pts], fill=c)

    def px(self, x, y, c, sym=False):
        self.d.point((x, y), fill=c)
        if sym:
            self.d.point((mirror_x(x), y), fill=c)

    def outline(self):
        """1px ink outline around the whole silhouette."""
        src = self.im.copy().load()
        o = self.im.load()
        for y in range(H):
            for x in range(W):
                if src[x, y][3]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and src[nx, ny][3]:
                        o[x, y] = K
                        break

    def eyes(self, c=K, shine=C("#ffffff")):
        self.rect((14, 23, 16, 26), c, sym=True)
        self.px(14, 23, shine)
        self.px(28, 23, shine)

    def save(self):
        self.im.save(ROOT / "assets/captain-sprite.png", optimize=True)


SKIN, SKIN_D, STUB = C("#d6a07a"), C("#b07a55"), C("#8a6248")
HAIR = C("#141010")
HAT, COAT = C("#0f0f10"), C("#232327")
EDGE = C("#3f3f46")
GOLD, GOLD_D, GOLD_L = C("#d4a017"), C("#9a7209"), C("#f5d061")
RED, RED_D = C("#c81e1e"), C("#8f1414")
WHITE, CREAM = C("#f5f5f4"), C("#ece4d4")
BLUE = C("#1e3a8a")
SILVER, SILVER_D = C("#e5e7eb"), C("#9ca3af")
ORANGE = C("#f97316")


def general():
    """Bicorne with a cockade, curls, stubble, gold collar, fringed epaulettes, red sash."""
    s = Sprite()
    # white breeches, tall black boots
    s.rect((12, 58, 20, 69), CREAM, sym=True)
    s.rect((11, 68, 20, 79), HAT, sym=True)
    s.rect((12, 69, 12, 77), EDGE, sym=True)
    s.rect((11, 68, 20, 68), EDGE, sym=True)
    s.rect((11, 79, 20, 79), C("#52525b"), sym=True)
    # coat body and sleeves
    s.rect((8, 40, 36, 60), COAT)
    s.poly([(8, 60), (5, 66), (13, 62)], COAT, sym=True)  # coat tails
    s.ell((4, 41, 12, 62), COAT, sym=True)
    s.ell((5, 59, 11, 64), SKIN, sym=True)
    # curly hair behind and around the face
    s.ell((7, 13, 37, 33), HAIR)
    for cx, cy in ((8, 22), (8, 28), (9, 17), (11, 31)):
        s.ell((cx - 2, cy - 2, cx + 2, cy + 2), HAIR, sym=True)
    # face
    s.ell((11, 14, 33, 39), SKIN)
    # bicorne, worn side to side
    s.poly([(0, 18), (4, 10), (12, 4), (22, 1), (32, 4), (40, 10), (44, 18), (34, 15), (22, 14), (10, 15)], GOLD)
    s.outline()
    s.poly([(2, 16), (6, 10), (13, 5), (22, 2), (31, 5), (38, 10), (42, 16), (34, 14), (22, 13), (10, 14)], HAT)
    # cockade with an orange A
    s.ell((27, 4, 35, 12), RED)
    s.ell((28, 5, 34, 11), WHITE)
    s.ell((29, 6, 33, 10), BLUE)
    s.rect((30, 7, 32, 9), GOLD)
    s.px(31, 7, ORANGE)
    s.px(30, 8, ORANGE), s.px(32, 8, ORANGE), s.px(31, 8, ORANGE)
    s.px(30, 9, ORANGE), s.px(32, 9, ORANGE)
    # curls spilling out under the brim
    for x in (12, 15, 18):
        s.rect((x, 15, x + 1, 16), HAIR, sym=True)
    # face details: brows, nose, stubble, goatee, calm mouth
    s.eyes()
    s.rect((13, 20, 17, 20), HAIR, sym=True)
    s.px(22, 28, SKIN_D), s.px(22, 29, SKIN_D), s.px(21, 30, SKIN_D)
    for x in range(13, 32, 2):
        s.px(x, 34 + (x % 4 == 1), STUB)
    for x in range(15, 30, 2):
        s.px(x, 37, STUB)
    s.rect((18, 31, 26, 31), STUB)  # light moustache
    s.rect((19, 33, 25, 33), C("#8c4a3a"))
    s.rect((20, 35, 24, 37), STUB)  # goatee
    # high collar with gold embroidery, white cravat
    s.rect((19, 38, 25, 46), WHITE)
    s.rect((20, 41, 24, 45), CREAM)
    s.poly([(13, 37), (19, 38), (19, 45), (14, 42)], COAT, sym=True)
    s.px(15, 39, GOLD), s.px(16, 40, GOLD), s.px(17, 41, GOLD), s.px(16, 42, GOLD)
    s.px(29, 39, GOLD), s.px(28, 40, GOLD), s.px(27, 41, GOLD), s.px(28, 42, GOLD)
    s.rect((19, 38, 19, 45), RED_D)
    s.rect((25, 38, 25, 45), RED_D)
    # red sash from the left shoulder to the right hip
    s.poly([(9, 44), (13, 42), (37, 62), (35, 66)], RED)
    s.poly([(10, 46), (12, 45), (36, 64), (35, 65)], RED_D)
    s.rect((9, 45, 9, 59), EDGE, sym=True)
    s.rect((6, 47, 6, 58), EDGE, sym=True)
    # gold buttons and the silver star
    for y in (49, 54, 59):
        s.px(20, y, GOLD)
    s.px(30, 47, SILVER), s.rect((29, 48, 31, 48), SILVER)
    s.rect((28, 49, 32, 49), SILVER), s.rect((29, 50, 31, 50), SILVER)
    s.px(28, 51, SILVER), s.px(32, 51, SILVER), s.px(30, 49, GOLD)
    # fringed gold epaulettes
    s.ell((3, 38, 14, 44), GOLD, sym=True)
    s.rect((5, 39, 11, 39), GOLD_L, sym=True)
    for x in range(4, 14, 2):
        s.rect((x, 44, x, 49), GOLD, sym=True)
        s.rect((x + 1, 44, x + 1, 48), GOLD_D, sym=True)
    s.save()


general()
print(f"{W}x{H} sprite -> assets/captain-sprite.png")
