"""Portrait kit (locked): hand-drawn parts for the crew portraits, picked by genes.
Every part below is placed by hand; the code only chooses which parts and colours to use.
render(person, age) -> 64x64 RGBA. person = dict with sex, seed, pheno (from the engine), mark (list).
Optional overrides for reference sheets: style, beard, hairCol, shirt, trim, top.
This is the art reference; the game will draw the same parts in the browser."""
import json, random
from PIL import Image, ImageDraw

PAL = json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', '..', 'art', 'palette.json')))['ramps']
def hexrgb(h): return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16))
S = 64
# drawing "inks": skin shades K L M N, hair shades 1 2 3, cloth u v w x, and fixed colours
SK = {'K': 0, 'L': 1, 'M': 2, 'N': 3}; HA = {'1': 0, '2': 1, '3': 2}; CL = {'u': 0, 'v': 1, 'w': 2, 'x': 3}
FIXED = {'white': ('dust', 4), 'zinc': ('dust', 5), 'pupil': ('ink', 0), 'shine': ('dust', 5)}
HAIRCOL = {'black': ('ink', 1), 'brown': ('wood', 0), 'red': ('rust', 1), 'blonde': ('sand', 1), 'grey': ('dust', 2), 'white': ('dust', 3)}
EYECOL = {'brown': ('wood', 2), 'hazel': ('wood', 4), 'green': ('olive', 3), 'blue': ('denim', 3), 'grey': ('dust', 2)}  # never ash: that is the dead's colour
SHIRTS = [('dust', 1), ('sand', 0), ('denim', 0), ('olive', 0), ('brick', 1), ('wood', 1)]   # never ash: that is the dead's colour
TR = {'a': 0, 'b': 1, 'c': 2, 'd': 3}   # second cloth (trim, under-layer, print)

class Canvas:
    def __init__(self):
        self.g = [[None] * S for _ in range(S)]
    def set(self, x, y, ink):
        if 0 <= x < S and 0 <= y < S: self.g[y][x] = ink
    def get(self, x, y): return self.g[y][x] if 0 <= x < S and 0 <= y < S else None
    def px(self, pts, ink):
        for (x, y) in pts: self.set(x, y, ink)
    def h(self, y, x0, x1, ink):
        for x in range(x0, x1 + 1): self.set(x, y, ink)
    def v(self, x, y0, y1, ink):
        for y in range(y0, y1 + 1): self.set(x, y, ink)
    def poly(self, pts, ink):
        m = Image.new('1', (S, S), 0); ImageDraw.Draw(m).polygon(pts, fill=1); mp = m.load()
        for y in range(S):
            for x in range(S):
                if mp[x, y]: self.g[y][x] = ink
    def line(self, a, b, ink):
        m = Image.new('1', (S, S), 0); ImageDraw.Draw(m).line([a, b], fill=1); mp = m.load()
        for y in range(S):
            for x in range(S):
                if mp[x, y]: self.g[y][x] = ink
    def disc(self, cx, cy, r, ink):
        for y in range(S):
            for x in range(S):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r: self.g[y][x] = ink

# ---------------- clothes ----------------
# Inks: u v w x the main cloth (dark to light), a b c d a second cloth (under-layer, trim, print).
# Light comes from the left, so the left side of the body is lighter.
def tee(c, bw, k=('u', 'v', 'w', 'x'), pocket=True):
    u, v, w, x = k
    c.poly([(23, 46), (40, 46), (50 + bw, 49), (58 + bw, 54), (63, 60), (63, 63), (0, 63), (0, 59), (5 - bw, 53), (13 - bw, 48)], w)
    c.poly([(0, 59), (5 - bw, 53), (13 - bw, 48), (20, 47), (14 - bw, 52), (9 - bw, 58), (7, 63), (0, 63)], x)
    c.poly([(44, 48), (50 + bw, 49), (58 + bw, 54), (63, 60), (63, 63), (46, 63), (48, 56)], v)
    c.line((5 - bw, 53), (13 - bw, 48), u); c.line((13 - bw, 48), (22, 46), u); c.line((41, 46), (50 + bw, 49), v)
    c.line((50 + bw, 49), (58 + bw, 54), u); c.line((58 + bw, 54), (63, 60), u)
    c.line((12 - bw, 50), (16 - bw, 57), v); c.line((53 + bw, 53), (55 + bw, 63), u); c.line((38, 54), (42, 63), v)
    if pocket: c.line((14, 57), (22, 57), v); c.line((14, 57), (14, 63), v); c.line((22, 57), (22, 63), v); c.px([(15, 58), (16, 58), (17, 58)], x)

def body(c, top, bw):
    if top == 'vest':          # sleeveless, woven from strips of recovered plastic; bare shoulders
        tee(c, bw, ('K', 'L', 'M', 'N'), pocket=False)
        vest(c)
    elif top == 'shirt':       # a collared, buttoned shirt with two pockets
        tee(c, bw, pocket=False)
        c.poly([(28, 46), (36, 46), (32, 51)], 'M'); c.line((28, 46), (32, 51), 'L')
        c.poly([(22, 45), (28, 46), (31, 51), (25, 49)], 'x'); c.line((22, 45), (25, 49), 'u'); c.line((25, 49), (31, 51), 'u')
        c.poly([(41, 45), (36, 46), (33, 51), (38, 49)], 'w'); c.line((41, 45), (38, 49), 'u'); c.line((38, 49), (33, 51), 'u')
        c.v(32, 51, 63, 'u')
        for y in (54, 58, 62): c.set(33, y, 'x')
        for x0 in (15, 41):
            c.h(55, x0, x0 + 7, 'u'); c.v(x0, 55, 63, 'v'); c.v(x0 + 7, 55, 63, 'v'); c.h(56, x0 + 1, x0 + 6, 'u' if x0 > 30 else 'v')
    elif top == 'coat':        # a long coat cut from an old advert banner, open over an under-shirt
        tee(c, bw, ('a', 'b', 'c', 'd'), pocket=False)
        c.poly([(13 - bw, 48), (23, 46), (26, 47), (29, 63), (0, 63), (0, 59), (5 - bw, 53)], 'x')
        c.poly([(40, 46), (50 + bw, 49), (58 + bw, 54), (63, 60), (63, 63), (35, 63), (37, 47)], 'v')
        c.poly([(19, 48), (26, 47), (29, 63), (20, 63)], 'w')
        c.poly([(23, 46), (26, 47), (28, 56), (24, 52)], 'x'); c.line((24, 52), (28, 56), 'u'); c.line((26, 47), (29, 63), 'u')
        c.poly([(40, 46), (37, 47), (35, 56), (39, 52)], 'w'); c.line((39, 52), (35, 56), 'u'); c.line((37, 47), (35, 63), 'u')
        c.line((5 - bw, 53), (13 - bw, 48), 'u'); c.line((13 - bw, 48), (22, 46), 'u'); c.line((50 + bw, 49), (58 + bw, 54), 'u'); c.line((58 + bw, 54), (63, 60), 'u')
        # a fragment of the banner's print: part of a huge letter, the rest cut away
        c.poly([(44, 55), (56, 55), (56, 58), (44, 58)], 'd'); c.poly([(51, 58), (56, 58), (56, 63), (51, 63)], 'd')
        c.px([(45, 56), (47, 56)], 'c'); c.line((5, 57), (11, 57), 'c'); c.line((3, 60), (11, 60), 'c')
    elif top == 'poncho':      # woven recovered plastic draped over the shoulders: bands follow the drape
        poncho(c)
    elif top == 'overalls':    # work bib and straps over an under-shirt
        tee(c, bw, ('a', 'b', 'c', 'd'), pocket=False)
        c.poly([(23, 51), (41, 51), (42, 63), (22, 63)], 'w'); c.poly([(23, 51), (27, 51), (26, 63), (22, 63)], 'x')
        c.poly([(37, 51), (41, 51), (42, 63), (38, 63)], 'v')
        for (x0, y0, x1, y1) in [(23, 46, 24, 51), (39, 46, 39, 51)]:
            c.line((x0, y0), (x1, y1), 'w'); c.line((x0 + 1, y0), (x1 + 1, y1), 'w'); c.line((x0 - 1, y0), (x1 - 1, y1), 'u'); c.line((x0 + 2, y0), (x1 + 2, y1), 'u')
        c.px([(24, 51), (25, 51), (39, 51), (40, 51)], 'd')
        c.h(51, 22, 42, 'u'); c.line((23, 51), (22, 63), 'u'); c.line((41, 51), (42, 63), 'u')
        c.h(54, 29, 35, 'u'); c.v(29, 54, 59, 'u'); c.v(35, 54, 59, 'u'); c.h(59, 29, 35, 'u')
    else:                      # tee: the plain top
        tee(c, bw)

def form(c):
    """Give cloth depth: the body turns away from the light on the right, the tops of the shoulders
    catch light, and the head casts a soft shadow onto the chest. Shifts each cloth pixel along its own
    ramp, so drawn lines and details stay."""
    MAIN, TRIM = 'uvwx', 'abcd'
    for y in range(44, 64):
        for x in range(64):
            k = c.get(x, y)
            if not (isinstance(k, str) and len(k) == 1 and (k in MAIN or k in TRIM)): continue
            ramp = MAIN if k in MAIN else TRIM
            dx = x + 0.5 - 31.5
            d = -dx / 22.0                                                   # light from the left
            if abs(dx) > 12 and y < 53 - abs(dx) * 0.12: d += 0.6           # lit tops of the shoulders
            if (dx / 9) ** 2 + ((y - 45) / 6) ** 2 < 1: d -= 1.0            # the head's soft shadow
            if abs(dx) > 26: d -= 0.5                                       # turning away at the far edges
            c.set(x, y, ramp[max(0, min(3, ramp.index(k) + int(round(d))))])

def vest(c):
    """A sleeveless vest woven from flat strips of recovered plastic. Each strip goes over one and
    under the next, so every crossing has a lit face and a shadowed lip where it dives under. The
    strips wrap round the chest (they bow down at the sides and crowd together as the body turns)."""
    import math as _m
    cx = 31.5
    lerp = lambda y, a, b: a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])
    def sides(y):
        if y < 54: return lerp(y, (22, 46), (19, 54)), lerp(y, (42, 46), (45, 54))
        return lerp(y, (19, 54), (17, 63)), lerp(y, (45, 54), (47, 63))
    def neck(x):                                   # the V of the neckline: cloth starts below this
        dx = abs(x + 0.5 - cx)
        return 53 - dx * 0.95 if dx < 6.5 else 46
    for y in range(46, 64):
        xl, xr = sides(y)
        for x in range(64):
            if not (xl - 0.5 <= x <= xr + 0.5) or y < neck(x): continue
            dx = x + 0.5 - cx
            half = (xr - xl) / 2 + 0.5
            t = max(-0.99, min(0.99, dx / half))
            u = x + 1                              # a square-on grid: at this size, warping it reads as noise
            v = y + (1 if abs(t) > 0.7 else 0)     # rows dip once at the sides as they wrap round the body
            i, j = u // 4, v // 4
            fu, fv = u % 4, v % 4
            lit = 2.4 - 1.5 * t - (0.8 if t > 0.65 else 0)           # the body is a rounded form lit from the left
            if (dx / 8) ** 2 + ((y - 46) / 6) ** 2 < 1: lit -= 1.0  # the head's shadow on the chest
            over = (i + j) % 2 == 0                # crosswise strip on top here, else lengthwise on top
            edge_lit = fv < 1 if over else fu < 1  # the strip's raised, lit edge
            gap = fv == 3 if over else fu == 3 # where it dives under its neighbour
            lit += 0.7 if edge_lit else (-1.0 if gap else 0)
            c.set(x, y, 'uvwx'[max(0, min(3, int(round(lit))))])
        # the edges of the armholes: a dark binding, and the vest's shadow on the skin beside it
        c.set(int(round(xl)), y, 'u'); c.set(int(round(xr)), y, 'u')
        if c.get(int(round(xr)) + 1, y) in ('M', 'N', 'L'): c.set(int(round(xr)) + 1, y, 'K' if y > 50 else 'L')
    # the neckline binding
    for x in range(24, 40):
        y0 = int(_m.ceil(neck(x)))
        if 46 <= y0 < 64: c.set(x, y0, 'u')

def shade_ink(level, trim=False):
    """0 (deep shadow) .. 3 (lit) to an ink of the main cloth or the second cloth."""
    return ('a', 'b', 'c', 'd')[level] if trim else ('u', 'v', 'w', 'x')[level]

def poncho(c):
    import math as _m
    cx = 31.5
    def edge(y):                                   # half-width of the drape: rounds over the shoulders
        t = (y - 44) / 19.0
        return 7 + 26 * _m.sin(min(1, max(0, t)) * _m.pi / 2) ** 0.8
    for y in range(44, 64):
        hw = edge(y)
        for x in range(64):
            dx = x + 0.5 - cx
            if abs(dx) > hw: continue
            # distance down the drape from the neck: bands run round the body, curving down the shoulders
            d = (y - 44) + 0.016 * dx * dx                 # a soft arch over the shoulders, not a V
            ph = d % 8
            trim = 5 <= ph < 7                             # wide bands of the main colour, thin accent stripes
            band = 2 if ph < 2.5 else 0
            # light from the top left: the dome of the shoulders turns away from the light on the right
            lit = 2.0 - dx / 14.0 - max(0, (y - 52)) * 0.04
            # folds hang from the shoulders: each fold has a lit face and a shadowed face
            if y > 50:
                lit += 1.0 * _m.sin((x - 5) / 4.2) * min(1, (y - 50) / 6)
            # the head and neck cast a shadow onto the top of the drape
            if (dx / 9) ** 2 + ((y - 44) / 5.5) ** 2 < 1: lit -= 1.1
            level = max(0, min(3, int(round(lit))))
            if band == 2 and level < 3 and (x + y) % 4 == 0: level = max(0, level - 1)   # woven texture, light
            c.set(x, y, shade_ink(level, trim))
        # the edge: a dark underside where the drape turns away
        c.set(int(cx - hw), y, 'u'); c.set(min(63, int(cx + hw)), y, 'u')
    # the rolled collar round the neck: lit on top, dark beneath
    for x in range(24, 40):
        c.set(x, 44, 'x' if x < 33 else 'w'); c.set(x, 45, 'w' if x < 33 else 'v'); c.set(x, 46, 'u')
    c.set(23, 45, 'u'); c.set(40, 45, 'u')

def hood(c, sp, chin, under):
    """A sun hood with a short cape, drawn over the hair. The face shows through an opening that
    follows the face; under the chin the cloth closes round the neck."""
    import math as _m
    cx, cy = 31.5, 19.0
    def outer(y):
        if y < 0: return None
        if y <= cy: return 18.5 * _m.sqrt(max(0, 1 - ((y - cy) / 19.5) ** 2))
        return 18.5 - (y - cy) * 0.12                       # the sides fall straight, slightly in, to the cape
    for y in range(0, 48):
        hw = outer(y)
        for x in range(64):
            if abs(x + 0.5 - cx) > hw: continue
            if 10 <= y <= chin and y in sp and sp[y][0] - 1 <= x <= sp[y][1] + 1: continue      # the face opening
            if y < 10 and False: continue
            side = 'x' if x < cx - 6 else ('v' if x > cx + 8 else 'w')
            c.set(x, y, side)
    for y in range(10, chin + 1):                                                    # shadowed inner rim
        if y in sp: c.set(sp[y][0] - 2, y, 'u'); c.set(sp[y][1] + 2, y, 'u')
    c.h(9, sp[10][0] - 1, sp[10][1] + 1, 'u'); c.h(chin + 1, sp[chin][0] - 1, sp[chin][1] + 1, 'u')
    for y in range(0, 48):
        hw = outer(y); c.set(int(cx - hw), y, 'u'); c.set(int(cx + hw), y, 'u')
    c.line((19, 38), (17, 47), 'v'); c.line((44, 38), (46, 47), 'u')                  # folds where it meets the cape
    for y in range(64):                                                              # hair tucked in: nothing hangs past the hood
        for x in range(64):
            if c.get(x, y) in ('1', '2', '3') and not (10 <= y <= chin and y in sp and sp[y][0] - 1 <= x <= sp[y][1] + 1):
                c.set(x, y, under[y][x])

# ---------------- age ----------------
def youthful(sp):
    """A younger face: fuller cheeks (one pixel wider each side through the lower face) and a chin
    one row shorter, so the jaw reads softer and rounder."""
    chin = max(sp); out = {y: v for y, v in sp.items() if y < 26}
    rows = [y for y in sorted(sp) if y >= 26 and y != 34]           # drop one jaw row: chin moves up one
    for i, y in enumerate(rows):
        l, r = sp[y]; ny = 26 + i
        full = 1 if ny <= chin - 5 else 0
        out[ny] = (l - full, r + full)
    return out

def elder_lines(c, sp, chin):
    """Drawn after the features so nothing covers them. L is the skin's shadow tone."""
    l, r = sp[21]
    c.px([(l + 2, 20), (l + 2, 22)], 'L'); c.px([(r - 2, 20), (r - 2, 22)], 'L')                   # crow's feet
    c.h(25, 24, 28, 'L'); c.h(25, 36, 39, 'L')                                                      # bags under the eyes
    c.px([(29, 31), (28, 32), (28, 33), (27, 34), (27, 35)], 'L')                                   # nose-to-mouth folds
    c.px([(37, 31), (37, 32), (38, 33), (38, 34), (38, 35)], 'L')
    c.px([(28, 37), (28, 38), (37, 37), (37, 38)], 'L')                                             # lines down from the mouth
    c.h(chin + 3, 29, 33, 'L'); c.h(chin + 5, 30, 34, 'L')                                          # neck

# ---------------- face shapes: (left, right) skin edge per row, chosen by hand ----------------
def spans(shape):
    sp = {4: (28, 35), 5: (25, 38), 6: (23, 40), 7: (22, 41), 8: (21, 42), 9: (20, 43), 10: (20, 43)}
    for y in range(11, 22): sp[y] = (19, 43)
    for y in range(22, 28): sp[y] = (20, 43)
    sp.update({28: (21, 43), 29: (21, 43), 30: (21, 43), 31: (22, 42), 32: (22, 42), 33: (22, 42), 34: (23, 42),
               35: (23, 42), 36: (24, 41), 37: (24, 41), 38: (25, 40), 39: (25, 40), 40: (27, 39), 41: (28, 38),
               42: (30, 37), 43: (31, 36)})
    if shape == 'narrow':      # slim cheeks, long tapering jaw, pointed chin that sits lower
        sp.update({22: (20, 42), 23: (20, 42), 24: (21, 42), 25: (21, 42), 26: (21, 42), 27: (21, 42), 28: (22, 41),
                   29: (22, 41), 30: (22, 41), 31: (23, 41), 32: (23, 41), 33: (23, 40), 34: (24, 40), 35: (24, 40),
                   36: (25, 39), 37: (25, 39), 38: (26, 38), 39: (26, 38), 40: (27, 37), 41: (28, 37), 42: (29, 36),
                   43: (30, 35), 44: (31, 34)})
    elif shape == 'broad':     # square: the jaw stays wide almost to the bottom, then turns a hard corner
        for y in range(22, 39): sp[y] = (19, 44) if y < 30 else (20, 44)
        sp.update({39: (20, 43), 40: (21, 43), 41: (22, 42), 42: (24, 41), 43: (26, 39)})
    elif shape == 'round':     # full cheeks, soft curve, short chin
        for y in range(22, 32): sp[y] = (18, 44)
        sp.update({32: (19, 44), 33: (19, 44), 34: (20, 43), 35: (20, 43), 36: (21, 42), 37: (22, 42),
                   38: (23, 41), 39: (25, 40), 40: (27, 38), 41: (29, 36)})
        for y in (42, 43): sp.pop(y, None)
    return sp

# ---------------- the portrait ----------------
def render(p, age):
    ph = p['pheno']; sex = p['sex']; rng = random.Random(p['seed'])
    c = Canvas()
    build = ph.get('build', 0) - (0.3 if sex == 'F' else 0)
    bw = 2 if build > 0.35 else (-2 if build < -0.35 else 0)          # shoulders wider / narrower
    nw = 1 if build > 0.35 else (-1 if (build < -0.35 or sex == 'F') else 0)
    if age == 'young': nw -= 1                                          # slimmer neck
    # clothes: the top and anything under it (hoods go on after the hair)
    top = p.get('top', 'tee'); body(c, top, bw)
    if top not in ('poncho', 'vest'): form(c)
    under = [row[:] for row in c.g]                                   # the clothes, before anything hangs over them
    hooded = top == 'hood'
    # hair that sits behind the head
    style, bald = hairstyle(p, age, rng)
    style = p.get('style', style)
    if not hooded:                                                    # under a hood the hair is tucked in
        if style == 'afro': c.disc(31, 13, 16, '2')
        if style == 'locs': locs_back(c, p['seed'])
        if style == 'long': long_back(c, p['seed'])
    # neck
    sp = spans(ph['face'])
    if age == 'young': sp = youthful(sp)
    chin = max(sp)
    c.poly([(26 - nw, 38), (37 + nw, 38), (38 + nw, 47), (25 - nw, 47)], 'M')
    c.poly([(33, 40), (37 + nw, 38), (38 + nw, 47), (34, 47)], 'L')
    for y in range(chin + 1, chin + 4): c.h(y, 26 - nw, 37 + nw, 'L')
    # head
    for y, (l, r) in sp.items(): c.h(y, l, r, 'M')
    for y, (l, r) in sp.items():
        c.set(r, y, 'K'); c.set(l, y, 'L' if y < 34 else 'K')
        for x in range(l, r + 1):
            nb = sp.get(y + 1)
            if nb is None or x < nb[0] or x > nb[1]: c.set(x, y, 'K')
    for y in range(14, 38):
        if y in sp: l, r = sp[y]; c.h(y, r - 2, r - 1, 'L')
    c.poly([(21, 15), (24, 13), (26, 17), (24, 23), (22, 23)], 'N')
    c.poly([(22, 25), (26, 25), (27, 28), (25, 31), (22, 30)], 'N')
    # ears
    dl, dr = sp[25][0] - 19, sp[25][1] - 43          # ears sit against the cheek, whatever the face width
    L_ = lambda pts: [(x + dl, y) for x, y in pts]; R_ = lambda pts: [(x + dr, y) for x, y in pts]
    if ph['ears'] == 'out':
        c.poly(L_([(14, 20), (19, 20), (20, 24), (19, 30), (16, 31), (14, 26)]), 'M')
        c.px(L_([(15, 23), (16, 24), (16, 25), (16, 26), (15, 27)]), 'L'); c.v(13 + dl, 21, 27, 'K'); c.px(L_([(14, 29), (15, 30), (16, 31), (17, 31)]), 'K')
        c.poly(R_([(44, 21), (46, 21), (47, 24), (46, 28), (44, 28)]), 'M'); c.v(47 + dr, 22, 27, 'K'); c.v(45 + dr, 23, 26, 'L')
    else:
        c.poly(L_([(16, 21), (19, 20), (20, 24), (19, 30), (17, 30), (16, 26)]), 'M')
        c.px(L_([(17, 23), (17, 24), (18, 25), (18, 26), (17, 27)]), 'L'); c.v(16 + dl, 22, 28, 'K'); c.px(L_([(17, 29), (17, 30), (18, 30)]), 'K')
        c.v(44 + dr, 22, 27, 'L'); c.v(45 + dr, 23, 26, 'K')
    # eyes
    eyes(c, ph['eyeShape'], EYECOL[ph['eyeColour']])
    # brows (hair colour)
    brows(c, ph['brows'])
    # nose and mouth
    nose(c, nose_part(ph)); lips(c, ph['lips'])
    if ph['face'] != 'round': c.h(chin - 3, 32, 34, 'N')
    if age == 'elder': elder_lines(c, sp, chin)
    if ph['freckles'] == 'freckles':
        c.px([(23, 27), (25, 28), (27, 27), (24, 30), (30, 27), (35, 27), (37, 27), (39, 28), (38, 30), (29, 25), (36, 25)], 'L')
    for m in p.get('mark', []): sunmark(c, m, chin)
    # hair and beard
    hair(c, style, sp, p['seed'])
    beard = 'none'
    if sex == 'M' and (age != 'young' or rng.random() < 0.3):
        beard = rng.choice(['none', 'stubble', 'beard', 'beard', 'moustache'])
    beard = p.get('beard', beard)
    facial_hair(c, beard, sp, chin)
    if hooded: hood(c, sp, chin, under)
    # colours
    hc = ph['hairColour']
    if age == 'elder': hc = rng.choice(['grey', 'grey', 'white', hc])
    elif age == 'adult' and rng.random() < 0.06: hc = 'grey'
    hc = p.get('hairCol', hc); shirt_pick = p.get('shirt')
    shirt = rng.choice(SHIRTS) if shirt_pick is None else shirt_pick
    return paint(c, ph['skin'], HAIRCOL[hc], shirt, p.get('trim', ('sand', 1))), dict(style=style, beard=beard, hair=hc, top=top)

# Eyes: hand-placed per shape. Drawn for the near eye (outer corner on the left, x 23..29) and mirrored,
# one column narrower, for the far eye (x 35..40). Rows start at y 19.
#   C crease  H hood fold  K lid line  w white  i iris  l lower lid  s plain skin  . untouched
EYE = {
 'almond': ["..CCC..",
            ".CKKKK.",
            "KKwiiwK",
            ".wwiiw.",
            "..lll.."],
 'round':  ["..CCC..",
            ".CKKKC.",
            ".KwiiwK",
            "KwwiiwK",
            ".wwwww.",
            "..lll.."],
 'hooded': ["..HHH..",       # a soft fold of skin droops over the lid, heaviest at the outer corner
            ".HHHHH.",
            "HHHHHKK",
            "KwwiiwK",
            ".wwiiw.",
            "..lll.."],
 'narrow': [".......",       # crease, then a long thin opening: the iris shows as a sliver
            ".CCCCC.",
            ".KKKKK.",
            "KwwiiwK",
            "..lll.."],
 'monolid':[".......",       # no crease; a smooth heavy lid that also covers the inner corner
            "KKKK...",
            ".KKKKKK",
            "..wiiKK",
            "..wiiw.",
            "...ll.."],
}
def eyes(c, shape, col):
    rows = EYE.get(shape, EYE['almond'])
    ink = {'C': 'L', 'H': 'L', 'K': 'K', 'w': 'white', 'i': ('iris', col), 'l': 'L', 's': 'M'}
    for side, x0 in ((0, 23), (1, 35)):
        cells = []
        for r, row in enumerate(rows):
            row = row if side == 0 else row[::-1][:-1]        # mirror; far eye loses its outer column
            row = row.replace('iiw', 'iii')                    # irises three wide, both looking slightly right
            for k, ch in enumerate(row):
                if ch != '.': c.set(x0 + k, 19 + r, ink[ch])
                if ch == 'i': cells.append((x0 + k, 19 + r))
        if cells:
            xs = sorted({x for x, _ in cells}); ys = sorted({y for _, y in cells})
            mid = xs[len(xs) // 2]
            c.set(mid, ys[-1], 'pupil')                        # pupil in the middle, low
            if len(ys) > 1: c.set(xs[-1], ys[0], 'shine')       # catchlight top right


# Brows: hand-placed for the near brow (outer end on the left, x 22..30, from y 15), mirrored and one
# column shorter for the far brow (x 34..41). D dark hair, m mid hair (a finer, paler stroke).
BROWS = {
 'light':  [".........",
            ".........",
            "...DDmD..",
            ".mD......"],
 'arched': ["..DDD....",
            ".D...DDD.",
            "D........",
            "........."],
 'heavy':  [".........",
            "..DDDDDD.",
            "DDDDmDDDD",
            "DD......."],
}
def brows(c, kind):
    rows = BROWS.get(kind, BROWS['arched'])
    for side, x0 in ((0, 22), (1, 34)):
        for r, row in enumerate(rows):
            row = row if side == 0 else row[::-1][:-1]
            for k, ch in enumerate(row):
                if ch != '.': c.set(x0 + k, 15 + r, {'D': '1', 'm': '2'}[ch])

# Noses: hand-placed, x 28..37 from y 22. Light comes from the left: N lit edge of the bridge and tip,
# L shadow side and wings, K nostrils.
NOSES = {
 'small':    ["..........",       # short, narrow, slightly upturned tip
              "..........",
              "..........",
              "....N.....",
              "....N.L...",
              "....N.L...",
              "....NNL...",
              "...LNNNL..",
              "...KLLK...",
              "..........",
              ".........."],
 'straight': ["...N......",       # long even bridge, medium tip
              "...N..L...",
              "...N..L...",
              "...N..L...",
              "...N..L...",
              "...N..L...",
              "...N..L...",
              "...NN.L...",
              "..LNNNLL..",
              "..LKLLKL..",
              ".........."],
 'hooked':   ["...N......",       # a hump high on the bridge, tip curving down past the nostrils
              "...N..L...",
              "...N..LL..",
              "...N...L..",
              "...N..LL..",
              "...N..L...",
              "...N..L...",
              "...NN.L...",
              "..LNNNNL..",
              "..LKNNKL..",
              "....LL...."],
 'broad':    ["...N......",       # wide tip, flared wings, big nostrils
              "...N..L...",
              "...N..L...",
              "...N..L...",
              "...N..L...",
              "...NN.L...",
              "..NNN.LL..",
              ".LNNNNNLL.",
              "LLNNNNNNLL",
              "LKKLLLLKKL",
              ".LL....LL."],
}
def nose_part(ph):
    """Genes to drawing: a hooked bump wins; otherwise the nose's width. Accepts a plain 'nose' too."""
    if 'nose' in ph: return ph['nose']
    return 'hooked' if ph.get('noseHook') == 'hooked' else ph.get('noseWidth', 'straight')

def nose(c, kind):
    for r, row in enumerate(NOSES.get(kind, NOSES['straight'])):
        for k, ch in enumerate(row):
            if ch != '.': c.set(28 + k, 22 + r, ch)

# Lips: hand-placed per kind, centred on x 32.5, the mouth line on y 35.
#   U upper lip (shadow)  K mouth line  O lower lip (lit)  S shadow under the lip  . untouched
LIPS = {
 'thin':    (33, [".........",
                  ".........",
                  "KKKKKKKK.",
                  "...SSS...",
                  "........."]),
 'average': (33, [".........",
                  ".........",
                  ".KUUUUUK.",
                  "KKKKKKKKK",
                  "..OOOOO..",
                  "...SSS..."]),
 'full':    (33, ["..UU.UU..",
                  ".UUUUUUU.",
                  "KKKKKKKKK",
                  ".OOOOOOO.",
                  ".OOOOOOO.",
                  "..SSSSS..",
                  "...SSS..."]),
}
def lips(c, kind):
    top, rows = LIPS.get(kind, LIPS['average'])
    ink = {'U': 'L', 'K': 'K', 'O': 'N', 'S': 'L'}
    for r, row in enumerate(rows):
        for k, ch in enumerate(row):
            if ch != '.': c.set(28 + k, top + r, ink[ch])

def sunmark(c, m, chin):
    if m == 'line': c.v(32, 15, 22, 'zinc')
    elif m == 'dots': c.px([(25, 26), (27, 26), (37, 26), (39, 26)], 'zinc')
    elif m == 'bar': c.h(16, 25, 38, 'zinc')
    elif m == 'cheek': c.v(22, 26, 30, 'zinc'); c.v(40, 26, 30, 'zinc')
    elif m == 'line+dots': c.v(32, 15, 22, 'zinc'); c.px([(25, 26), (38, 26)], 'zinc')
    elif m == 'chin': c.px([(32, chin - 2), (33, chin - 2)], 'zinc')
    elif m == 'temple': c.px([(21, 17), (21, 18)], 'zinc')
    elif m == 'browdot': c.set(32, 17, 'zinc')

STYLES = {   # (weight for F, weight for M)
 'straight': {'short': (1, 4), 'long': (4, 1), 'bun': (3, 1), 'cropped': (1, 3), 'shaved': (0.3, 1.5)},
 'wavy':     {'short': (1, 4), 'long': (4, 1), 'bun': (3, 1), 'cropped': (1, 3), 'shaved': (0.3, 1.5)},
 'curly':    {'curly': (3, 4), 'afro': (3, 1), 'cropped': (1, 3), 'shaved': (0.3, 1.5), 'bun': (2, 0.5)},
 'coily':    {'afro': (4, 2), 'locs': (3, 2), 'cropped': (1, 3), 'shaved': (0.3, 1.5)},
}
def hairstyle(p, age, rng):
    ph = p['pheno']; opts = STYLES[ph['hairTexture']]
    st = rng.choices(list(opts), [w[0 if p['sex'] == 'F' else 1] for w in opts.values()])[0]
    bald = p['sex'] == 'M' and ph['balding'] == 'balding' and (age == 'elder' or (age == 'adult' and rng.random() < 0.4))
    return ('balding' if bald else st), bald

def hair(c, style, sp, seed=0):
    base = {3: (28, 35), 4: (25, 38), 5: (23, 40), 6: (21, 42), 7: (20, 43), 8: (19, 44), 9: (19, 44), 10: (18, 44),
            11: (18, 44), 12: (18, 44)}
    def top(rows=base):
        for y, (l, r) in rows.items(): c.h(y, l, r, '2')
        c.h(13, 18, 44, '2'); c.h(14, 18, 22, '2'); c.h(14, 41, 44, '2'); c.px([(30, 14), (31, 14), (32, 14)], '2')
        for y in range(15, 21): c.h(y, 18, 20, '2'); c.h(y, 43, 44, '2')
        c.poly([(22, 6), (27, 4), (33, 4), (28, 6), (24, 9), (21, 11)], '3')
        c.line((22, 10), (27, 7), '3'); c.line((30, 6), (36, 6), '3'); c.line((26, 11), (32, 9), '3')
        c.line((35, 9), (42, 11), '1'); c.line((37, 12), (43, 13), '1')
        for y, (l, r) in rows.items(): c.px([(l, y), (r, y)], '1')
        c.h(2, 29, 34, '1'); c.px([(28, 3), (35, 3), (18, 13), (44, 13)], '1')
    if style == 'short': top()
    elif style == 'cropped':
        for y, (l, r) in {4: (27, 36), 5: (24, 39), 6: (22, 41), 7: (21, 42), 8: (20, 43), 9: (20, 43), 10: (19, 43), 11: (19, 43), 12: (19, 43)}.items():
            c.h(y, l, r, '1')
        c.h(13, 19, 23, '1'); c.h(13, 40, 43, '1'); c.line((23, 6), (29, 5), '2'); c.line((21, 9), (25, 7), '2')
        for y in range(14, 20): c.set(19, y, '1'); c.set(43, y, '1')
    elif style == 'shaved':
        for y, (l, r) in {4: (28, 35), 5: (25, 38), 6: (23, 40), 7: (22, 41), 8: (21, 42), 9: (20, 43), 10: (20, 43), 11: (19, 43), 12: (19, 43)}.items():
            c.h(y, l + 1, r - 1, 'L')
        c.poly([(24, 6), (29, 5), (26, 8)], 'N')
    elif style == 'balding':
        for y in range(12, 23): c.h(y, 17, 20, '2'); c.h(y, 42, 44, '2')
        c.h(11, 18, 21, '2'); c.h(11, 41, 43, '2'); c.px([(17, 22), (18, 23)], '1')
        c.poly([(25, 6), (30, 5), (27, 8)], 'N')
    elif style == 'long': long_front(c, sp, seed)
    elif style == 'bun':
        top(); c.disc(23, 4, 4, '2'); c.px([(21, 2), (22, 2), (21, 3)], '3')
        for (x, y) in [(19, 3), (19, 4), (20, 1), (23, 0), (26, 1), (27, 3)]: c.set(x, y, '1')
    elif style == 'curly':
        rows = {1: (28, 35), 2: (24, 39), 3: (22, 41), 4: (20, 43), 5: (19, 44), 6: (18, 45), 7: (18, 45), 8: (17, 45),
                9: (17, 45), 10: (17, 45), 11: (17, 45), 12: (17, 45)}
        for y, (l, r) in rows.items(): c.h(y, l, r, '2')
        c.h(13, 17, 45, '2'); c.h(14, 17, 23, '2'); c.h(14, 40, 45, '2')
        for y in range(15, 21): c.h(y, 17, 20, '2'); c.h(y, 43, 45, '2')
        for (x, y) in [(23, 3), (27, 2), (31, 2), (35, 3), (21, 6), (25, 5), (29, 5), (33, 6), (19, 9), (23, 8), (27, 9), (37, 8), (20, 13), (24, 12)]:
            c.px([(x, y), (x + 1, y - 1)], '3'); c.set(x + 2, y, '1')
        for y, (l, r) in rows.items():
            if y % 2: c.set(l - 1, y, '2'); c.set(r + 1, y, '2')
            c.px([(l, y), (r, y)], '1')
        for x in range(28, 36, 2): c.set(x, 0, '1')
    elif style == 'afro':      # the big disc is drawn behind the head (see render); this is the front
        for y in range(0, 14):
            for x in range(15, 48):
                if (x - 31) ** 2 + (y - 13) ** 2 <= 256: c.set(x, y, '2')
        c.h(14, 18, 23, '2'); c.h(14, 40, 46, '2')
        import math as _m
        for y in range(15, 30):
            dx = int(_m.sqrt(max(0, 256 - (y - 13) ** 2)))
            c.h(y, 31 - dx, 20, '2'); c.h(y, 43, 31 + dx, '2')
        for (x, y) in [(22, 2), (27, 1), (33, 1), (19, 5), (24, 4), (29, 4), (17, 9), (22, 8), (27, 8), (16, 14), (21, 12), (17, 19), (16, 24)]:
            c.px([(x, y), (x + 1, y - 1), (x + 2, y - 1)], '3')
        for (x, y) in [(38, 4), (42, 8), (44, 13), (45, 19), (41, 3), (36, 9), (40, 12), (45, 25)]:
            c.px([(x, y), (x + 1, y)], '1')
        import math
        for a in range(0, 360, 10):
            x = round(31 + 16 * math.cos(math.radians(a))); y = round(13 + 16 * math.sin(math.radians(a)))
            if y < 31 and (x <= 20 or x >= 43 or y <= 13): c.set(x, y, '1')
    elif style == 'locs': locs_front(c, sp, seed)

# ---------------- locs: every rope is one continuous strand. It starts at the crown, follows the skull
# out to the hairline, then falls to the shoulders. Ropes are drawn back to front, each with a dark
# outline, so they read as separate ropes lying on top of each other.
def bez(pts, n=60):
    out = []
    p0, p1, p2, p3 = pts
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
    return out
def strand(c, path, k):
    pts = [q for leg in path for q in bez(leg)]
    def stamp(r, ink, keep=None):
        for (x, y) in pts:
            for yy in range(int(y - r) - 1, int(y + r) + 2):
                for xx in range(int(x - r) - 1, int(x + r) + 2):
                    if (xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 <= r * r: c.set(xx, yy, ink)
    stamp(1.9, '1'); stamp(1.05, '2')
    # segments: a light bump then a dark notch, every ~3 px along the rope
    L = 0; last = pts[0]
    for (x, y) in pts:
        L += ((x - last[0]) ** 2 + (y - last[1]) ** 2) ** 0.5; last = (x, y)
        ph = (L + k * 1.3) % 3.2
        if ph < 1.1: c.set(int(x - 0.3), int(y - 0.3), '3')        # the lit bump of each segment
        elif 2.0 < ph < 2.4: c.set(int(x + 0.5), int(y), '1')     # the crease between segments
N_LOCS = 9
def loc_paths(seed, side):
    """Bezier legs for each rope on one side (side=-1 left, +1 right), back ropes first."""
    s = side; cx = 31.5; out = []
    for i in range(N_LOCS):                    # i=0: rearmost, falls widest; last: front, frames the face
        f = i / (N_LOCS - 1)
        hx, hy = cx + s * (15.5 - 13 * f), 8 + 4.5 * f       # where it crosses the hairline
        fx = cx + s * (16.5 - 4.5 * f)                        # the line it falls down
        end_y = 45 + (seed // (i + 2) + i * 3) % 5
        start = (cx + s * (0.5 + 1.0 * f), 1.5 + 0.5 * f)
        leg1 = [start, (cx + s * (1 + 8 * (1 - f)), 1.5 + 2 * f), (hx + s * (1 - f), hy - 4 - 2 * f), (hx, hy)]
        leg2 = [(hx, hy), (hx + s * 4 * f, hy + 2.5 * f), (fx, hy + 1 + 2 * f), (fx, hy + 10)]
        leg3 = [(fx, hy + 10), (fx, hy + 20), (fx + s * 0.5, end_y - 10), (fx + s * 1.0, end_y)]
        out.append([leg1, leg2, leg3])
    return out
# ---------------- long straight hair: smooth locks from a side parting, over the scalp, down to the
# shoulders. Same idea as locs (every lock is one continuous strand) but wide, soft and unsegmented,
# with a sheen band instead of rope bumps. A dark mass behind the head joins the two sides.
def lock(c, path, sheen, head=()):
    pts = list(head) + [q for leg in path for q in bez(leg)]
    for (x, y) in pts:
        for yy in range(int(y) - 2, int(y) + 3):
            for xx in range(int(x) - 2, int(x) + 3):
                if (xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 <= 1.7 ** 2: c.set(xx, yy, '2')
    for (x, y) in pts:                                          # a fine dark line on the shadow side
        c.set(int(x + 1.3), int(y), '1') if c.get(int(x + 1.3), int(y)) == '2' else None
    for (x, y) in pts:
        if sheen[0] <= y <= sheen[1]: c.set(int(x - 0.6), int(y), '3')
def long_back(c, seed):
    pts = [(15, 14), (48, 14), (49, 30), (50, 47), (46, 49), (40, 48), (24, 48), (18, 49), (13, 47), (14, 30)]
    c.poly(pts, '1')
    for x in range(16, 48, 3): c.v(x, 20, 46 + (x * 7 + seed) % 3, '2')
def long_front(c, sp, seed=0):
    scalp = {2: (27, 36), 3: (24, 39), 4: (22, 41), 5: (20, 43), 6: (19, 44), 7: (18, 45), 8: (18, 45),
             9: (17, 46), 10: (17, 46), 11: (17, 46), 12: (17, 22), 13: (17, 21)}
    for y, (l, r) in scalp.items(): c.h(y, l, r, '1')
    for y in (12, 13): c.h(y, 63 - scalp[y][1], 63 - scalp[y][0], '1')
    part = 27.5; cx, cy = 31.5, 15.5
    import math as _m
    a0 = _m.acos((part - cx) / 13.5)                             # the parting's angle on the skull
    for side, n in ((-1, 4), (1, 7)):                            # side parting: fewer locks fall to the left
        for i in range(n):
            f = i / (n - 1)                                     # 0: outermost lock, 1: frames the face
            rx, ry = 14.0 - 1.5 * f, 13.0 - 0.8 * f
            a1 = _m.pi - 0.12 if side < 0 else 0.12             # where the lock leaves the skull, by the temple
            head = []
            for k in range(41):                                  # follow the skull from the parting to the temple
                t = a0 + (a1 - a0) * k / 40
                head.append((cx + rx * _m.cos(t), cy - ry * _m.sin(t)))
            hx, hy = head[-1]
            end_y = 47 + (seed // (i + 2) + i) % 3
            fx = hx + side * (0.5 - 0.5 * f)
            leg = [(hx, hy), (hx, hy + 12), (fx, end_y - 12), (fx + side * 0.8, end_y)]
            lock(c, [leg], (4, 9) if i % 2 else (5, 8), head)
    c.set(int(part), 2, '1'); c.set(int(part), 3, '1')       # the parting

def locs_back(c, seed):
    # ropes hanging behind the head and shoulders, seen between the side curtains and the neck
    for k, x in enumerate([21.5, 24.5, 39, 42]):
        strand(c, [[(x, 14), (x, 26), (x, 36), (x + (-0.5 if x < 31 else 0.5), 46 + k % 2)]], k)
def locs_front(c, sp, seed=0):
    # dark hair mass on the scalp so no skin shows between ropes
    scalp = {1: (28, 35), 2: (25, 38), 3: (23, 40), 4: (21, 42), 5: (20, 43), 6: (19, 44), 7: (18, 45), 8: (18, 45),
             9: (17, 46), 10: (17, 46), 11: (17, 46), 12: (17, 23), 13: (17, 21)}
    for y, (l, r) in scalp.items(): c.h(y, l, r, '1')
    for y in (12, 13): c.h(y, 63 - scalp[y][1], 63 - scalp[y][0], '1')
    for i in range(N_LOCS):
        for s in (-1, 1):
            strand(c, loc_paths(seed + (s > 0), s)[i], i + (3 if s > 0 else 0))

def facial_hair(c, kind, sp, chin):
    if kind == 'stubble':
        for y in range(33, chin + 1):
            if y in sp:
                l, r = sp[y]
                for x in range(l + 1, r):
                    if c.get(x, y) in ('M', 'N') and not (29 <= x <= 36 and 34 <= y <= 37): c.set(x, y, 'L')
    elif kind == 'beard':
        for y in range(31, chin + 2):
            l, r = sp.get(y, sp[chin])
            for x in range(l, r + 1):
                if not (29 <= x <= 36 and 34 <= y <= 37) and not (30 <= x <= 35 and y <= 32): c.set(x, y, '2')
        c.h(33, 29, 36, '2'); c.h(34, 28, 30, '2'); c.h(34, 35, 37, '2')
        for y in range(31, chin + 2):
            l, r = sp.get(y, sp[chin]); c.set(l, y, '1'); c.set(r, y, '1')
        c.h(chin + 1, sp[chin][0], sp[chin][1], '1'); c.px([(25, 36), (27, 39), (30, 41)], '3')
    elif kind == 'moustache':
        c.h(33, 29, 36, '2'); c.h(34, 28, 37, '2'); c.px([(28, 34), (37, 34)], '1'); c.px([(30, 33), (31, 33)], '3')

def paint(c, skin, hair, shirt, trim=('sand', 1)):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); p = im.load()
    for y in range(S):
        for x in range(S):
            ink = c.g[y][x]
            if ink is None: continue
            if isinstance(ink, tuple): r, i = ink[1]
            elif ink in SK: r, i = skin, SK[ink]
            elif ink in HA: r, i = hair[0], hair[1] + HA[ink]
            elif ink in CL: r, i = shirt[0], shirt[1] + CL[ink]
            elif ink in TR: r, i = trim[0], trim[1] + TR[ink]
            else: r, i = FIXED[ink]
            n = len(PAL[r]['colours']); p[x, y] = hexrgb(PAL[r]['colours'][max(0, min(n - 1, i))]) + (255,)
    return im
