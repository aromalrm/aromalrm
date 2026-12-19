"""Turn assets/boxer.png into the pixel sprite the banner draws (scripts/sprite.json).

    python3 scripts/pixelate.py [rows]

Needs Pillow. Run it again only if the source picture changes.
"""
import json
import sys
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ROWS = int(sys.argv[1]) if len(sys.argv) > 1 else 52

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

# keep the downscaled colours, posterised a little so neighbouring pixels
# share colours and the SVG can merge them into longer runs
from PIL import ImageOps

alpha = small.getchannel("A").load()
rgb = ImageOps.posterize(small.convert("RGB"), 4).load()
palette = {}
keys = {}
rows = []
for y in range(ROWS):
    row = []
    for x in range(cols):
        if alpha[x, y] <= 110:
            row.append(".")
            continue
        hexc = "#%02x%02x%02x" % rgb[x, y]
        if hexc not in keys:
            keys[hexc] = f"c{len(keys)}"
            palette[keys[hexc]] = hexc
        row.append(keys[hexc])
    rows.append(row)

# a dark 1px outline around the figure keeps the silhouette crisp on any background
grid = [list(r) for r in rows]
for y in range(ROWS):
    for x in range(cols):
        if grid[y][x] == "." and any(
            0 <= y + dy < ROWS and 0 <= x + dx < cols and rows[y + dy][x + dx] != "."
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
        ):
            grid[y][x] = "z"
rows = grid
palette["z"] = "#1b1b24"

(ROOT / "scripts/sprite.json").write_text(json.dumps({"rows": rows, "palette": palette}, indent=1) + "\n")
print(f"{cols}x{ROWS} sprite, {len(palette)} colours")
