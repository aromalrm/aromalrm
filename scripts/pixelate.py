"""Turn assets/boxer.png into the pixel sprite the banner draws (assets/boxer-sprite.png).

    python3 scripts/pixelate.py [rows]

Needs Pillow. Run it again only if the source picture changes.
"""
import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ROWS = int(sys.argv[1]) if len(sys.argv) > 1 else 78
OUTLINE = (17, 20, 36, 255)

im = Image.open(ROOT / "assets/boxer.png").convert("RGB")
w, h = im.size
px = im.load()


def is_bg(c):
    r, g, b = c
    # the backdrop and the floor shadow are teal/cyan; the boots are navy, so
    # they fail the green-over-red test and stay
    return b > r + 16 and g > r + 10


# flood-fill the backdrop from the edges so blue inside the figure survives
mask = [[False] * w for _ in range(h)]
q = deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
while q:
    x, y = q.popleft()
    if 0 <= x < w and 0 <= y < h and not mask[y][x] and is_bg(px[x, y]):
        mask[y][x] = True
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))

rgba = im.convert("RGBA")
a = rgba.load()
for y in range(h):
    for x in range(w):
        if mask[y][x]:
            a[x, y] = (0, 0, 0, 0)

fig = rgba.crop(rgba.getbbox())
cols = round(fig.width * ROWS / fig.height)
small = fig.resize((cols, ROWS), Image.BOX)

# posterise a little so it reads as pixel art, and make alpha all-or-nothing
rgb = ImageOps.posterize(small.convert("RGB"), 5)
alpha = small.getchannel("A").point(lambda v: 255 if v > 110 else 0)
sprite = rgb.convert("RGBA")
sprite.putalpha(alpha)

# a dark 1px outline around the figure keeps the silhouette crisp on any background
out = Image.new("RGBA", (cols + 2, ROWS + 2), (0, 0, 0, 0))
out.paste(sprite, (1, 1), sprite)
src = out.copy().load()
o = out.load()
for y in range(ROWS + 2):
    for x in range(cols + 2):
        if src[x, y][3] == 0 and any(
            0 <= x + dx < cols + 2 and 0 <= y + dy < ROWS + 2 and src[x + dx, y + dy][3]
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
        ):
            o[x, y] = OUTLINE

out.save(ROOT / "assets/boxer-sprite.png", optimize=True)
print(f"{cols + 2}x{ROWS + 2} sprite")
