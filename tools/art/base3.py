"""Base character v3: facing down-right, bigger head (~1:5), more detail
(eye whites, ear, collar, pocket, folds, belt knot, trouser seams, sandal straps). Hand-placed.
usage: base3.py OUTDIR"""
import sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from person3 import KEY, col

W, H = 26, 62
G = [['.'] * W for _ in range(H)]
def put(r, c, s):
    for i, ch in enumerate(s):
        if ch != ' ': G[r][c + i] = ch
def over(r, c, s):          # layer on top: '.' keeps what is underneath
    for i, ch in enumerate(s):
        if ch not in ' .': G[r][c + i] = ch

# ---------------- head: 11 wide, 12 tall (cols 8-18), face turned right ----------------
put(0, 8,  "...KKKKK...")
put(1, 8,  "..KNNNNMK..")
put(2, 8,  ".KNNNNMMMK.")
put(3, 8,  "KNNNNMMMMMK")
put(4, 8,  "KNNNMMMMMMK")
put(5, 8,  "KNNMLLMMLLK")      # brows
put(6, 8,  "KNLMy0MMy0K")      # ear (col 10), near eye, far eye; looking right
put(7, 8,  "KNNLMMMMMLMK")     # ear shadow; nose shadow; nose tip breaks the outline
put(8, 8,  "KNNMMMMMLLK")
put(9, 8,  ".KNMMMLLKML")      # mouth
put(10, 8, ".KNMMMMMMK.")
put(11, 8, "..KKMMMMLK.")
put(12, 12, "KMMLK")          # neck
put(13, 12, "KMLLK")
# hair: short, dark, a parting and a few strands; back of the head on the left
over(0, 8,  "...12221...")
over(1, 8,  "..1233321..")
over(2, 8,  ".123332221.")
over(3, 8,  "12332222211")
over(4, 8,  "1232.....2.")
over(5, 8,  "122........")
over(6, 8,  "12.........")
over(7, 8,  "1..........")

# ---------------- torso: faded t-shirt (u outline, v shadow, w base, x light) ----------------
put(14, 5, "uxxxwwwKLLKwwvvu")             # shoulders; neck opening
for r in range(15, 27):
    put(r, 6, "uxxwwwwwwwvvvu")            # cols 6-19
put(15, 11, "uKMKu"); put(16, 12, "uLu"); put(17, 13, "u")   # V-neck with collar edge
put(15, 10, "v"); put(15, 16, "v")
# sleeves: near (lit) and far (shadow), with a hem line
for r in range(15, 21):
    put(r, 3, "uxw"); put(r, 20, "vvu")
put(14, 4, "uu"); put(14, 20, "uu")
put(20, 3, "uvv"); put(20, 20, "uuu")
for r in range(15, 21): put(r, 6, "w"); put(r, 19, "v")
# breast pocket on the near side
put(18, 8, "vvvv"); put(19, 8, "vwwv"); put(20, 8, "vwwv"); put(21, 9, "vv")
# folds: one long diagonal crease in shadow, one lit fold near the hem
put(22, 16, "v"); put(23, 15, "v"); put(24, 15, "v"); put(25, 14, "v")
put(24, 8, "x"); put(25, 8, "x")
# waist and loose hem over the belt
for r in range(27, 31):
    put(r, 6, ".uxwwwwwwvvu.")
put(30, 7, "uvvvvvvvvvu")

# ---------------- rope belt with a knot ----------------
put(31, 7, "cdcdcdcdcdcd"); put(31, 9, "ec"); put(32, 9, "cb"); put(33, 9, "b")

# ---------------- work trousers (O dark, P base, Q light) ----------------
for r in range(32, 41):
    put(r, 7, "OQQPPPPPPPOO")
put(32, 9, "c"); put(33, 9, "b")            # knot tail hangs over the trousers
put(32, 9, "c"); put(33, 10, "O"); put(34, 11, "O")    # near pocket seam (under the knot tail)
put(33, 16, "O"); put(34, 16, "O")                    # far pocket seam
for r in range(32, 38): put(r, 13, "P")               # fly: a lighter seam line
put(37, 12, "O")
for r in range(41, 54):
    put(r, 7, "OQPPPO")                     # near leg cols 7-12
    put(r, 14, "PPPOO")                     # far leg cols 14-18
put(40, 13, "O")
put(45, 9, "P"); put(46, 9, "OO"); put(47, 10, "P")  # knee crease
put(53, 7, "QQQQQO"); put(54, 7, "OOOOOO")  # rolled cuffs
put(53, 14, "QQQOO"); put(54, 14, "OOOO")

# ---------------- arms ----------------
for r in range(21, 36):
    put(r, 3, "KNM"); put(r, 20, "MLK")
put(27, 4, "M"); put(27, 21, "L")           # elbows
put(36, 3, "KNMK"); put(37, 3, "KNMMK"); put(38, 3, "KMLK"); put(39, 4, "KK")   # near hand, thumb forward
put(36, 20, "MLK"); put(37, 20, "LLK"); put(38, 21, "K")                       # far hand, half hidden

# ---------------- ankles and tyre sandals, toes pointing right ----------------
put(55, 8, "LMML")
put(56, 7, "13331"); put(55, 14, "1331")
put(57, 7, "1222221"); put(56, 14, "12221")
put(58, 7, "1313131"); put(57, 14, "13131")

# ---------------- neck and shoulders, redrawn: shorter, wider neck; shoulders slope down to round sleeves ----------------
for r in range(12, 16): G[r] = ['.'] * W
put(12, 11, "KNMMLK")                      # neck, shadow under the jaw on the far side
put(13, 8,  "uxxuNMMLuvvu")                # collar sits around the base of the neck
put(14, 5,  "uxxxwwwuMMLuwvvu")
put(15, 4,  "uxxwwwwwuMLuwwvvvu")
put(16, 12, "wuw"); put(17, 13, "w")       # V-neck closes
put(16, 3, "uxw"); put(16, 20, "vvu")

def sprite():
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); p = im.load()
    for y in range(H):
        for x in range(W):
            if G[y][x] != '.': p[x, y] = col(*KEY[G[y][x]]) + (255,)
    return im

if __name__ == '__main__':
    out = sys.argv[1]; im = sprite(); im.save(out + '/base_figure.png')
    print('\n'.join(f'{i:2d} ' + ''.join(r) for i, r in enumerate(G)))
