"""Turn the Overture data for one start into the game's map file (public/maps/NAME.json) and its walking map
(public/maps/NAME.nav.gz: where people can walk, cut into triangles; see the end of this file).

usage: build_map.py NAME LON_MIN LAT_MIN LON_MAX LAT_MAX START_LON START_LAT
needs: numpy, pandas, shapely 2, triangle (pip install triangle)
check the walking map afterwards with: npx vite-node tools/map/check_walks.ts NAME

Reads tools/map/data/NAME_{segment,building,land_use,land,water,infrastructure}.parquet (fetch them with
fetch_overture.py). The rules are the ones agreed in the design bible (12.1 data rules, 14.1 the town and the
town centre) and used for the map cards:
- roads, pavements beside the bigger roads, footways, paved walking streets, car parks, dry green, water;
- buildings: height from the data, else 3 m a floor, else a guess from the footprint; town-centre blocks that face
  a walking street are cut into narrow shop plots (5 to 9 m), each a pitched front range two or three floors high
  with lower flat-roofed extensions behind; the cut is seeded, so every player sees the same street;
- roofs: flat on big, commercial and garage buildings, otherwise red tile (7 in 10) or grey slate.

Coordinates are in map units (2 to the metre, as on the cards), measured from the map's top-left corner, stored as
whole tenths of a unit. The ground is cut into square chunks so the game only reads what a tile needs. Building
pieces are listed far to near (by their lowest point on the screen): the order they are drawn in."""
import gzip, json, math, os, sys, time
import numpy as np, pandas as pd, shapely, shapely.affinity, triangle
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree

NAME = sys.argv[1]
LON0, LAT0, LON1, LAT1 = map(float, sys.argv[2:6])
START = tuple(map(float, sys.argv[6:8]))
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'maps', f'{NAME}.json')
NAV = os.path.join(HERE, '..', '..', 'public', 'maps', f'{NAME}.nav.gz')
S = 2                                                                  # map units to the metre
LATC = (LAT0 + LAT1) / 2
KX, KY = 111320 * math.cos(math.radians(LATC)), 110540
def P(lon, lat): return ((lon - LON0) * KX * S, (LAT1 - lat) * KY * S)
W, H = P(LON1, LAT0)
RECT = box(0, 0, W, H)
CHUNK = 128                                                            # ground chunk size in units (64 m)

def h(*a):
    """the seeded hash every card uses, so the same street comes out the same everywhere"""
    v = 2166136261
    for x in a: v = ((v ^ (int(x) & 0xffffffff)) * 16777619) & 0xffffffff
    return v
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    if hasattr(g, 'geoms'): return [p for q in g.geoms for p in polys(q)]
    return []
def proj(g): return shapely.transform(g, lambda a: np.stack(P(a[:, 0], a[:, 1]), 1))
def read(ty):
    t = pd.read_parquet(os.path.join(HERE, 'data', f'{NAME}_{ty}.parquet'))
    return [(r, proj(shapely.from_wkb(r.geometry))) for _, r in t.iterrows()]
def flag(r, name):
    try: return any(name in list(f['values']) for f in (r.road_flags if r.road_flags is not None else []))
    except Exception: return False
def pname(r):
    n = r.names
    return n['primary'] if isinstance(n, dict) and n.get('primary') else ''
U = lambda gs: unary_union(gs) if gs else Polygon()

# ======================================================================= the ground
WID = {'motorway': 12, 'trunk': 10, 'primary': 9, 'secondary': 8, 'tertiary': 7, 'residential': 6, 'unclassified': 5,
       'service': 3.5, 'pedestrian': 4, 'footway': 2, 'unknown': 3}
SEG = [(r, g) for r, g in read('segment') if r.subtype == 'road' and not flag(r, 'is_tunnel') and g.intersects(RECT)]
LU = [(r, g) for r, g in read('land_use') if g.intersects(RECT)]
LAND = [(r, g) for r, g in read('land') if g.intersects(RECT)]
WATER = [(r, g) for r, g in read('water') if g.intersects(RECT)]
INFRA = [(r, g) for r, g in read('infrastructure') if g.intersects(RECT)]
roads = [(r['class'], g) for r, g in SEG if r['class'] in WID and r['class'] != 'pedestrian']
pave = U([g.buffer((WID[k] / 2 + 2) * S, cap_style='flat') for k, g in roads if WID[k] >= 5])
tar = U([g.buffer(WID[k] / 2 * S) for k, g in roads if WID[k] >= 3])
foot = U([g.buffer(1.0 * S) for k, g in roads if WID[k] < 3])
ped = U([g.buffer((7.5 if pname(r) == 'High Street' else 3) * S) for r, g in SEG if r['class'] == 'pedestrian'] +
        [g for r, g in LU if r.subtype == 'pedestrian'])
GREEN_LU = ('grass', 'park', 'village_green', 'recreation_ground', 'pitch', 'meadow', 'farmland', 'golf_course',
            'cemetery', 'grave_yard', 'allotments', 'garden', 'orchard', 'playground', 'plant_nursery')
green = U([g for r, g in LU if r['class'] in GREEN_LU and g.geom_type.endswith('Polygon')] +
          [g for r, g in LAND if r.subtype in ('forest', 'shrub', 'grass') and g.geom_type.endswith('Polygon')])
WATER_W = {'river': 8, 'canal': 6, 'stream': 2, 'ditch': 1.5, 'drain': 1.5}  # fixed widths where only a centre line exists
water = U([g.buffer(WATER_W.get(r['class'], 2) / 2 * S) if g.geom_type.endswith('LineString') else g
           for r, g in WATER if r['class'] != 'swimming_pool'])
# for walking: brooks and ditches drawn from a centre line can be waded; rivers, canals, ponds and lakes can't
DEEP_LINES = ('river', 'canal')
deep_water = U([g.buffer(WATER_W.get(r['class'], 2) / 2 * S) if g.geom_type.endswith('LineString') else g
                for r, g in WATER if r['class'] != 'swimming_pool'
                and (not g.geom_type.endswith('LineString') or r['class'] in DEEP_LINES)])
wade_water = water.difference(deep_water)
park = U([g for r, g in INFRA if r['class'] == 'parking' and g.geom_type.endswith('Polygon')])
walk = U([pave, foot.difference(tar), ped])
GROUND = [                                                             # drawn in this order, each over the last
    ('green', green),
    ('water', water),
    ('park', park.difference(walk).difference(tar)),
    ('pave', U([pave, foot.difference(tar)])),
    ('ped', ped),
    ('road', tar.difference(ped)),
]

# ======================================================================= the buildings
BLD = [(r, g) for r, g in read('building') if g.intersects(RECT) and not (r.is_underground is True)]
PEDP = U([g.buffer((7.5 if pname(r) == 'High Street' else 3) * S) for r, g in SEG if r['class'] == 'pedestrian'] +
         [g for r, g in LU if r.subtype == 'pedestrian'])
def frontage(p):
    """the edge of a building that faces a walking street: its direction along the street and the normal into it"""
    co = np.array(p.exterior.coords)
    best = None
    for a, b in zip(co[:-1], co[1:]):
        m = (a + b) / 2; L = np.hypot(*(b - a))
        if L < 3: continue
        d = shapely.Point(m).distance(PEDP)
        if d < 4 and (best is None or L > best[0]): best = (L, a, b)
    if best is None: return None
    _, a, b = best; u = (b - a) / np.hypot(*(b - a)); n = np.array([-u[1], u[0]])
    c = shapely.Point(p.centroid.x, p.centroid.y)
    if c.distance(shapely.Point(*(a + b) / 2 + n * 5)) > c.distance(shapely.Point(*(a + b) / 2 - n * 5)): n = -n
    return a, u, n
def strip(o, u, n, t0, t1, d0=-400, d1=400):
    return Polygon([o + u * t0 + n * d0, o + u * t1 + n * d0, o + u * t1 + n * d1, o + u * t0 + n * d1])

PIECES = []                                                            # (polygon, height m, role, unit id, roof kind, front info)
for bi, (r, g) in enumerate(BLD):
    cls = r['class'] if isinstance(r['class'], str) else ''
    for p in polys(g.intersection(RECT).simplify(0.1)):
        if p.area < 6 * S * S: continue
        one = bool(pname(r))                                           # the map names it as one business: keep it whole
        fr = None if one else frontage(p)
        hgt = r.height if r.height == r.height and r.height else (r.num_floors * 3 if r.num_floors == r.num_floors and r.num_floors else None)
        if fr is None:                                                 # back streets: houses and sheds as they are
            A = p.area / (S * S)
            flat = A > 260 or cls in ('commercial', 'retail', 'industrial', 'garage', 'garages', 'shed')
            k = 'flat' if flat else ('tile' if h(bi, 1) % 10 < 7 else 'slate')
            PIECES.append((p, hgt or (2 if A > 60 else 1) * 3.2, 'other', (bi, 0), k, None)); continue
        o, u, n = fr
        co = np.array(p.exterior.coords) - o
        ta, tb = (co @ u).min(), (co @ u).max(); dmin = (co @ n).min()
        t = ta; k = 0
        while t < tb - 2:
            w = (5 + h(bi, k, 3) % 5) * S                             # 5 to 9 m frontages: the old narrow plots
            t1 = min(tb + 1, t + w) if tb - (t + w) > 4 * S else tb + 1
            unit = p.intersection(strip(o, u, n, t, t1))
            depth = (8 + h(bi, k, 5) % 4) * S
            front = unit.intersection(strip(o, u, n, t - 1, t1 + 1, dmin - 2, dmin + depth))
            rear = unit.difference(front)
            fl = 3 if h(bi, k, 7) % 10 < 5 else 2
            rk = ['tile', 'tile', 'tile', 'tile', 'slate', 'slate', 'slate', 'flat'][h(bi, k, 9) % 8]
            for q in polys(front):
                if q.area > 4 * S: PIECES.append((q, fl * 3.2, 'front', (bi, k), rk, (o, u, n)))
            for q in polys(rear):
                if q.area > 4 * S: PIECES.append((q, 3.2 * (1 + (h(bi, k, 11) % 4 == 0)), 'rear', (bi, k), 'flat', (o, u, n)))
            t = t1; k += 1
def tidy(q):
    """drop the slivers that cutting leaves along shared edges (thinner than about 30 cm), keeping square corners"""
    return [x for x in polys(q.buffer(-0.3, join_style='mitre').buffer(0.3, join_style='mitre')) if x.area > 2 * S]
PIECES = [(q, *rest) for p, *rest in PIECES for q in tidy(p)]
PIECES.sort(key=lambda b: b[0].bounds[3])

def lift_of(hm): return max(2, int(round(hm * 0.22 * S)))             # how far a roof is lifted, in units
WALLS = [('brick', 2), ('brick', 2), ('sand', 1), ('brick', 1)]
FASCIA = [('brick', 3), ('olive', 1), ('wood', 2), ('ink', 3), ('rust', 2), ('sand', 4), ('dust', 2), ('wood', 3)]   # never blue: blue is your camp
ROOF = {'flat': 0, 'tile': 1, 'slate': 2}

def q10(v): return int(round(v * 10))
def rings_of(p):
    out = []
    for ring in [p.exterior, *p.interiors]:
        co = np.asarray(ring.coords)[:-1]
        out.append([q10(x) for xy in co for x in xy])
    return out

pieces = []
for p, hm, role, uid, rk, fr in PIECES:
    wr = WALLS[h(*uid, 13) % len(WALLS)]
    e = dict(r=rings_of(p), L=lift_of(hm), w=f'{wr[0]}:{wr[1]}', k=ROOF[rk])
    if rk == 'flat':
        e['f'] = 2 + (h(*uid, 17) % 3 == 0) - (h(*uid, 19) % 4 == 0)
        if p.area / (S * S) > 40 and h(*uid, 23) % 3 == 0:            # a dead air-conditioning box
            inner = p.buffer(-3)
            if not inner.is_empty:
                rp = inner.representative_point(); e['ac'] = [q10(rp.x), q10(rp.y)]
    else:
        if fr is not None: nrm = fr[2].copy()
        else:
            mr = p.minimum_rotated_rectangle; cc = list(mr.exterior.coords)[:4]
            e1 = np.subtract(cc[1], cc[0]); e2 = np.subtract(cc[2], cc[1]); ax = e1 if np.hypot(*e1) >= np.hypot(*e2) else e2
            ax = ax / np.hypot(*ax); nrm = np.array([-ax[1], ax[0]])
        if nrm @ np.array([-1, -1]) < 0: nrm = -nrm                   # the slope that faces the light
        e['n'] = [int(round(nrm[0] * 1000)), int(round(nrm[1] * 1000))]
        e['c'] = [q10(p.centroid.x), q10(p.centroid.y)]
    if role == 'front':                                                # a shop: dark glass or a shutter at the bottom, its fascia above
        fc = FASCIA[h(*uid, 29) % len(FASCIA)]
        e['s'] = [1 if h(*uid, 31) % 3 == 0 else 0, f'{fc[0]}:{fc[1]}']
    pieces.append(e)

# ======================================================================= the ground, cut into chunks
chunks = {}
for ci, (name, g) in enumerate(GROUND):
    parts = [q.simplify(0.15) for q in polys(g.intersection(RECT))]
    parts = [q for q in parts if not q.is_empty]
    if not parts: continue
    tree = STRtree(parts)
    for cy in range(int(math.ceil(H / CHUNK))):
        for cx in range(int(math.ceil(W / CHUNK))):
            cb = box(cx * CHUNK, cy * CHUNK, (cx + 1) * CHUNK, (cy + 1) * CHUNK)
            got = []
            for i in tree.query(cb):
                cl = shapely.clip_by_rect(parts[i], *cb.bounds)
                for q in polys(cl):
                    if q.area > 0.05: got.append(rings_of(q))
            if got: chunks.setdefault((cx, cy), []).append([name, got])

sx, sy = P(*START)
out = dict(
    name=NAME, units_per_metre=S, w=q10(W), h=q10(H), chunk=CHUNK * 10,
    origin=dict(lon=LON0, lat=LAT1), start=[q10(sx), q10(sy)],
    credit='© OpenStreetMap contributors, Overture Maps Foundation',
    ground=[dict(x=cx, y=cy, l=layers) for (cx, cy), layers in sorted(chunks.items())],
    pieces=pieces,
)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w') as f: json.dump(out, f, separators=(',', ':'))
print(NAME, f'{W / S:.0f} x {H / S:.0f} m,', len(pieces), 'building pieces,', len(chunks), 'ground chunks,',
      f'{os.path.getsize(OUT) / 1e6:.1f} MB')

# ======================================================================= the walking map
# Where a person can walk: everywhere on the map except the buildings as drawn (the roof, and the wall hanging below
# it over the ground in front, at most four floors tall as in the game) and deep water, kept half a person's width
# clear of both, so a gap narrower than a person closes. Roads and paths over water are bridges.
# The area is cut into triangles, each marked by what it is: street (roads, pavements, paths, paved walking
# streets), open ground (gardens, car parks, fields, scrub) or water to wade. The game finds routes across the
# triangles. File (gzipped, little-endian): "NAV2", corner count, triangle count (uint32); the corners' x, then their
# y, as int32 thousandths of a unit, each the difference from the one before (corners sorted into 64-unit squares,
# so the differences stay small); each triangle's first corner as the difference from the previous triangle's,
# then its second and third corners less its first (int32, three runs); then each triangle's kind (uint8: 0 street,
# 1 open, 2 wade). A triangle's first corner is its lowest-numbered and its corners all turn the same way.
t0 = time.time()
CLEAR = 0.35 * S                                                       # half a person's width
WALL_CAP = 5                                                           # the tallest wall drawn, in units (render.ts)
def as_drawn(p, L):
    """a building's roof and its wall: the footprint swept down the screen by the wall's height"""
    parts = [p, shapely.affinity.translate(p, 0, L)]
    for ring in [p.exterior, *p.interiors]:
        c = list(ring.coords)
        for (x0, y0), (x1, y1) in zip(c, c[1:]):
            if abs(x1 - x0) > 1e-9: parts.append(Polygon([(x0, y0), (x1, y1), (x1, y1 + L), (x0, y0 + L)]))
    return U(parts)
street = U([tar, pave, foot, ped]).simplify(0.15)
blocked = U([U([as_drawn(p, min(lift_of(hm), WALL_CAP)) for p, hm, *_ in PIECES]), deep_water.difference(street)])
F = RECT.buffer(-CLEAR, join_style='mitre').difference(blocked.buffer(CLEAR, join_style='mitre', mitre_limit=2.0))
F = shapely.set_precision(F, 0.01)
F_street = shapely.set_precision(F.intersection(street), 0.01)
F_wade = shapely.set_precision(F.intersection(wade_water.simplify(0.15)).difference(street), 0.01)
lines = unary_union([F.boundary, F_street.boundary, F_wade.boundary])  # noded: lines only meet at corners
lines = shapely.segmentize(lines, 60)                                  # corners at least every 30 m along long edges
vid, V, E = {}, [], set()
def vi(x, y):
    k = (x, y)
    if k not in vid:
        vid[k] = len(V)
        V.append(k)
    return vid[k]
for ln in (lines.geoms if hasattr(lines, 'geoms') else [lines]):
    c = list(ln.coords)
    for a, b in zip(c, c[1:]):
        i, j = vi(*a), vi(*b)
        if i != j: E.add((min(i, j), max(i, j)))
holes = [q.representative_point().coords[0] for q in polys(RECT.difference(F)) if q.area > 1e-4]
if os.environ.get('NAV_DUMP'):                                         # for checking routes against the map
    np.savez(os.environ['NAV_DUMP'], V=np.array(V), E=np.array(sorted(E)), holes=np.array(holes),
             blocked=shapely.to_wkb(blocked), walk=shapely.to_wkb(F))
tri = triangle.triangulate(dict(vertices=np.array(V), segments=np.array(sorted(E)), holes=np.array(holes)), 'p')
TV, TT = tri['vertices'], tri['triangles']
c = TV[TT].mean(axis=1)
kind = np.ones(len(TT), np.uint8)
kind[shapely.contains_xy(F_street, c[:, 0], c[:, 1])] = 0
kind[shapely.contains_xy(F_wade, c[:, 0], c[:, 1])] = 2
keep = shapely.contains_xy(F.buffer(0.001), c[:, 0], c[:, 1])
TT, kind = TT[keep], kind[keep]
a, b, cc = TV[TT[:, 0]], TV[TT[:, 1]], TV[TT[:, 2]]
cross = (b[:, 0] - a[:, 0]) * (cc[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (cc[:, 0] - a[:, 0])
TT[cross < 0] = TT[cross < 0][:, [0, 2, 1]]                            # all one way round
used = np.unique(TT)
order = used[np.lexsort((TV[used, 1], TV[used, 0], TV[used, 0] // 64, TV[used, 1] // 64))]
remap = np.full(len(TV), -1, np.int64)
remap[order] = np.arange(len(order))
TV, TT = TV[order], remap[TT]
first = TT.argmin(axis=1)                                              # start each triangle at its lowest corner
TT = np.stack([TT[np.arange(len(TT)), (first + k) % 3] for k in range(3)], 1)
o = np.argsort(TT[:, 0], kind='stable')
TT, kind = TT[o], kind[o]
q = np.round(TV * 1000).astype(np.int64)
dv = lambda a: np.diff(a, prepend=0).astype('<i4').tobytes()
blob = (b'NAV2' + np.array([len(TV), len(TT)], '<u4').tobytes() + dv(q[:, 0]) + dv(q[:, 1]) + dv(TT[:, 0]) +
        (TT[:, 1] - TT[:, 0]).astype('<i4').tobytes() + (TT[:, 2] - TT[:, 0]).astype('<i4').tobytes() +
        kind.astype(np.uint8).tobytes())
with open(NAV, 'wb') as f: f.write(gzip.compress(blob, 9, mtime=0))
parts = polys(F)
print(f'walking map: {len(TV)} corners, {len(TT)} triangles ({np.bincount(kind, minlength=3).tolist()} street/open/wade),',
      f'{len(parts)} separate areas, {os.path.getsize(NAV) / 1e6:.2f} MB, {time.time() - t0:.0f} s')
