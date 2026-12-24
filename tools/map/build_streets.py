"""The names of the streets, so people in the game can say where they are.

usage: build_streets.py NAME LON_MIN LAT_MIN LON_MAX LAT_MAX   (the same box build_map.py was given)

Reads tools/map/data/NAME_segment.parquet and writes src/content/world/NAME.streets.json: for every named street, the
line down the middle of it as whole map units (2 to the metre, from the map's top-left corner), thinned out until it's
only just still the right shape."""
import json, math, os, sys
import numpy as np, pandas as pd, shapely
from shapely.ops import linemerge

NAME = sys.argv[1]
LON0, LAT0, LON1, LAT1 = map(float, sys.argv[2:6])
HERE = os.path.dirname(os.path.abspath(__file__))
S = 2
KX, KY = 111320 * math.cos(math.radians((LAT0 + LAT1) / 2)), 110540
def P(a): return np.stack(((a[:, 0] - LON0) * KX * S, (LAT1 - a[:, 1]) * KY * S), 1)

rows = pd.read_parquet(os.path.join(HERE, 'data', f'{NAME}_segment.parquet'))
by = {}
for _, r in rows.iterrows():
    n = r['names']
    if r.subtype != 'road' or not isinstance(n, dict) or not n.get('primary') or r['class'] in ('motorway', 'footway', 'steps', 'cycleway'): continue
    by.setdefault(n['primary'], []).append(shapely.transform(shapely.from_wkb(r.geometry), P))
W, H = (LON1 - LON0) * KX * S, (LAT1 - LAT0) * KY * S
out = {}
for name, l in sorted(by.items()):
    g = shapely.unary_union(l).intersection(shapely.box(0, 0, W, H))
    if g.is_empty: continue
    if g.geom_type == 'MultiLineString': g = linemerge(g)
    lines = [x for x in (g.geoms if hasattr(g, 'geoms') else [g]) if x.geom_type == 'LineString' and x.length > 20]
    if lines: out[name] = [[int(round(v)) for xy in x.simplify(6).coords for v in xy] for x in lines]
with open(os.path.join(HERE, '..', '..', 'src', 'content', 'world', f'{NAME}.streets.json'), 'w') as f:
    f.write('{\n' + ',\n'.join(f'  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, separators=(",", ":"))}' for k, v in out.items()) + '\n}\n')
print(len(out), 'streets', sum(len(x) for v in out.values() for x in v) // 2, 'corners')
