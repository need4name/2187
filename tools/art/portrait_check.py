"""Draws a spread of people with the agreed portrait kit and keeps a fingerprint of each, so the game's own
copy (src/people/portrait.ts) can be proved to draw exactly the same. Run: python3 tools/art/portrait_check.py"""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import portrait_kit as K

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
R = random.Random(2187)
GENES = {
    'skin': ['skinP', 'skinC', 'skinCA', 'skinA', 'skinAB', 'skinB', 'skinD'], 'face': ['narrow', 'average', 'round', 'broad'],
    'noseWidth': ['small', 'straight', 'broad'], 'noseHook': ['plain', 'plain', 'hooked'], 'brows': ['heavy', 'arched', 'light'],
    'eyeShape': ['almond', 'round', 'hooded', 'narrow', 'monolid'], 'eyeColour': ['brown', 'hazel', 'green', 'blue', 'grey'],
    'lips': ['thin', 'average', 'full'], 'ears': ['flat', 'flat', 'out'], 'freckles': ['none', 'none', 'freckles'], 'build': [-0.8, 0, 0.8],
    'hairColour': ['black'], 'hairTexture': ['straight'], 'balding': ['keeps'],
}
STYLES = ['short', 'cropped', 'shaved', 'balding', 'long', 'bun', 'curly', 'afro', 'locs']
TOPS = ['tee', 'vest', 'shirt', 'coat', 'poncho', 'overalls', 'hood']
CLOTH = [['brick', 1], ['wood', 1], ['sand', 0], ['dust', 1], ['olive', 0], ['denim', 0], ['rust', 1], ['wood', 2], ['dust', 2], ['sand', 1], ['olive', 1], ['brick', 2]]
MARKS = [[], ['line'], ['dots'], ['bar'], ['cheek'], ['line+dots'], ['chin'], ['temple'], ['browdot']]

def fingerprint(im):
    h = 2166136261
    for r, g, b, a in im.get_flattened_data():
        v = (r << 16 | g << 8 | b) if a else 1 << 24
        for k in (v & 255, v >> 8 & 255, v >> 16 & 255, v >> 24 & 255):
            h = ((h ^ k) * 16777619) & 0xffffffff
    return h

people = []
for i in range(120):
    ph = {k: R.choice(v) for k, v in GENES.items()}
    p = dict(sex=R.choice('FM'), stage=['young', 'adult', 'adult', 'elder'][i % 4], pheno=ph, hair=R.choice(list(K.HAIRCOL)), style=STYLES[i % len(STYLES)],
             beard=R.choice(['none', 'none', 'stubble', 'beard', 'moustache']), top=TOPS[i % len(TOPS)], shirt=R.choice(CLOTH), trim=R.choice(CLOTH), mark=MARKS[i % len(MARKS)],
             seed=R.randint(1, 9999), shape='plain', face=None)
    im, _ = K.render(dict(p, hairCol=p['hair'], shirt=tuple(p['shirt']), trim=tuple(p['trim'])), p['stage'])
    if len(sys.argv) > 1: im.save(os.path.join(sys.argv[1], f'{i}.png'))
    people.append(dict(p, print=fingerprint(im)))
with open(os.path.join(HERE, 'src', 'people', 'portrait.check.json'), 'w') as f:
    f.write('[\n' + ',\n'.join(json.dumps(p, separators=(',', ':')) for p in people) + '\n]\n')
print(len(people), 'portraits')
