"""Turn assets/captain.png into the pixel sprite the banner draws (assets/captain-sprite.png).

    python3 scripts/pixelate.py [rows]

assets/captain.png is the captain already cut out of its photo's background
(transparent PNG). Needs Pillow. Run it again only if that picture changes.
"""
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ROWS = int(sys.argv[1]) if len(sys.argv) > 1 else 66
OUTLINE = (17, 20, 36, 255)

cut = Image.open(ROOT / "assets/captain.png").convert("RGBA")
fig = cut.crop(cut.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox())
cols = round(fig.width * ROWS / fig.height)
small = fig.resize((cols, ROWS), Image.BOX)

# posterise a little so it reads as pixel art, and make alpha all-or-nothing
rgb = ImageOps.posterize(small.convert("RGB"), 6)
alpha = small.getchannel("A").point(lambda v: 255 if v > 110 else 0)
sprite = rgb.convert("RGBA")
sprite.putalpha(alpha)

# a dark 1px outline keeps the silhouette crisp on the dark scene; none at the
# bottom, where the bust is cut off and meets the scene's edge
out = Image.new("RGBA", (cols + 2, ROWS + 1), (0, 0, 0, 0))
out.paste(sprite, (1, 1), sprite)
src = out.copy().load()
o = out.load()
for y in range(ROWS + 1):
    for x in range(cols + 2):
        if src[x, y][3] == 0 and any(
            0 <= x + dx < cols + 2 and 0 <= y + dy < ROWS + 1 and src[x + dx, y + dy][3]
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
        ):
            o[x, y] = OUTLINE

out.save(ROOT / "assets/captain-sprite.png", optimize=True)
print(f"{cols + 2}x{ROWS + 1} sprite")
