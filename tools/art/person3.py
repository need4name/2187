"""Scavenger, drawn fully by hand as a character grid. Sunmarks, woven-plastic hood, a plain bleached coat
with one faded fragment of an old advert, a patchwork forearm made from layered recovered plastic, tyre sandals.
usage: person3.py OUTDIR
"""
import sys, json
from PIL import Image
PAL = json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', '..', 'art', 'palette.json')))['ramps']
def col(r, i): h = PAL[r]['colours'][i]; return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16))
KEY = {'0': ('ink', 0), '1': ('ink', 1), '2': ('ink', 2), '3': ('ink', 3),
       'a': ('sand', 0), 'b': ('sand', 1), 'c': ('sand', 2), 'd': ('sand', 3), 'e': ('sand', 4),
       't': ('dust', 0), 'u': ('dust', 1), 'v': ('dust', 2), 'w': ('dust', 3), 'x': ('dust', 4), 'y': ('dust', 5),
       'k': ('denim', 0), 'l': ('denim', 1), 'm': ('denim', 2), 'n': ('denim', 3),
       'V': ('sea', 2), 'W': ('sea', 3), 'X': ('sea', 4), 'Y': ('sea', 5),
       'K': ('skinB', 0), 'L': ('skinB', 1), 'M': ('skinB', 2), 'N': ('skinB', 3),
       'R': ('rust', 1), 'S': ('rust', 2), 'T': ('rust', 3),
       'O': ('olive', 1), 'P': ('olive', 2), 'Q': ('olive', 3),
       'G': ('gold', 1), 'H': ('gold', 2), 'I': ('gold', 3)}
GRID = [
    "........bccb........",
    "......bddddcb.......",
    ".....bmlmlmmb.......",
    "....bddddddddcb.....",
    "....dcMNNeNNMcb.....",
    "....dcN0NeM0Mcb.....",
    "....mlMeNLMeLlb.....",
    "....dcMMLKLMLcb.....",
    "....dcdLMMMLdcb.....",
    ".....mlmlmlmlm......",
    "....bdmlmlmlmlba....",
    "...bdedcmlmcccbba...",
    "..bdedcckkkcccbbba..",
    "..bdedcckmkccSbbba..",
    "..bdedccckcccSSbba..",
    "..bdedcccccccSbWWa..",
    "..bdedcccccccbedda..",
    "..bdddcccccccbYXWV..",
    "..bdddcccccccbTSSR..",
    "..bdddccccccbbnHml..",
    "..MNbbmmmImmmbXXWV..",
    "..LMbcccccccbbedcb..",
    "...Lbcccccc.cbw.v...",
    "....bccccc...bv.u...",
    "....abbbba...a......",
    ".....llml.lmmk......",
    ".....ldml.lmmk......",
    ".....lmml.lmmk......",
    ".....ldml.lmmk......",
    ".....lmml.lmlk......",
    "....12221.12221.....",
    "....11111.11111.....",
]
def sprite():
    h, w = len(GRID), max(len(r) for r in GRID)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); p = im.load()
    for y, r in enumerate(GRID):
        for x, ch in enumerate(r):
            if ch != '.': p[x, y] = col(*KEY[ch]) + (255,)
    return im
if __name__ == '__main__':
    im = sprite(); im.save(sys.argv[1] + '/p3.png')
    m = im.resize((im.width * 10, im.height * 10), Image.NEAREST)
    c = Image.new('RGB', (m.width + 40, m.height + 40), col('sand', 2)); c.paste(m, (20, 20), m); c.save(sys.argv[1] + '/p3_x10.png')
