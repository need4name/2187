"""The picture on the home screen: the sun on its gold string, and the dead standing in the dark half of the day (the
game's own day line, bible 14.2). Drawn once at 60 by 60 in the game's colours, then blown up whole.
Run from the repo: python3 tools/art/icon.py"""
import json
from PIL import Image

RAMPS = {k: v["colours"] for k, v in json.load(open("art/palette.json"))["ramps"].items()}
def c(name):
    ramp, i = name.split(":")
    h = RAMPS[ramp][int(i)]
    return tuple(int(h[k:k + 2], 16) for k in (1, 3, 5))

N = 60
im = Image.new("RGB", (N, N), c("sand:4"))
def rect(x, y, w, h, k):
    for j in range(y, y + h):
        for i in range(x, x + w):
            if 0 <= i < N and 0 <= j < N: im.putpixel((i, j), c(k))

# the day, from noon on the left to the dead of night on the right, in the day line's own colours
for x, k in [(0, "dust:5"), (12, "sand:4"), (20, "sand:3"), (26, "rust:4"), (31, "brick:3"), (35, "brick:1"), (39, "ink:3"), (44, "ink:2")]:
    rect(x, 0, N - x, N, k)

# the dead, waist up, twice as big as they stand on the line
FACES = [
    ["..zz...", ".zzzz..", ".ezezx.", ".zzmx..", "..xxCc.", ".CCCcc.", "CCCCccc", "CCCCccc", "CCCCccc", "CCCCccc"],
    ["...zz..", "..zzzx.", ".zezex.", "..zmzx.", ".CCxx..", "CCCCcc.", "CCCCccc", "CCCCccc", "CCCCccc", "CCCCccc"],
    ["z......", "zx.zz..", ".x.zzz.", ".CzezeX", ".CCzmzx", ".CCCxxc", ".CCCccc", ".CCCccc", ".CCCccc", ".CCCccc"],
]
def dead(face, x, y, k=2, behind=False):
    z = 2 if behind else 3
    cols = {"z": f"ash:{z}", "x": f"ash:{z - 2}", "X": f"ash:{z - 2}", "e": "ink:0", "m": "ink:1", "C": "ink:3" if behind else "dust:0", "c": "ink:2" if behind else "ink:3"}
    rows = FACES[face]
    on = lambda i, j: 0 <= j < len(rows) and 0 <= i < 7 and rows[j][i] != "."
    for j in range(-1, len(rows)):
        for i in range(-1, 8):
            if on(i, j): rect(x + i * k, y + j * k, k, k, cols[rows[j][i]])
            elif on(i - 1, j) or on(i + 1, j) or on(i, j + 1): rect(x + i * k, y + j * k, k, k, "ink:1")
dead(0, 41, 24, 2, True)
dead(2, 30, 30)
dead(1, 46, 31)

# the string, and the sun riding along it
rect(0, 50, N, 2, "gold:3")
rect(0, 52, N, 1, "gold:0")
sun = [(x, y) for y in range(N) for x in range(N) if (x - 15.5) ** 2 + (y - 29.5) ** 2 <= 8.6 ** 2]
rim = [(x, y) for y in range(N) for x in range(N) if (x - 15.5) ** 2 + (y - 29.5) ** 2 <= 10 ** 2]
for p in rim: im.putpixel(p, c("ink:1"))
for p in sun: im.putpixel(p, c("gold:3"))
for x, y in sun:
    if x + y < 41 and (x - 15.5) ** 2 + (y - 29.5) ** 2 > 6.2 ** 2: im.putpixel((x, y), c("gold:4"))
    if x + y > 50 and (x - 15.5) ** 2 + (y - 29.5) ** 2 > 6.8 ** 2: im.putpixel((x, y), c("gold:2"))
for (x, y, w, h) in [(15, 14, 2, 4), (15, 42, 2, 4), (0, 29, 3, 2), (28, 29, 3, 2), (4, 18, 2, 2), (6, 20, 2, 2), (25, 18, 2, 2), (23, 20, 2, 2), (4, 40, 2, 2), (6, 38, 2, 2), (25, 40, 2, 2), (23, 38, 2, 2)]:
    rect(x, y, w, h, "ink:2")
# tied to the string
rect(15, 46, 2, 4, "gold:0")
rect(13, 49, 6, 4, "gold:0"); rect(14, 50, 4, 2, "gold:4")

for size in (180, 480):
    im.resize((size, size), Image.NEAREST).save(f"public/icon-{size}.png", optimize=True)
