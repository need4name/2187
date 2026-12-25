"""Draw the portraits of the people in src/content/people/crew.json with the agreed portrait parts, 64 x 64 pixels each.

usage: python3 tools/art/faces.py      (writes art/people/faces/NAME.png; the game draws its own, from the same parts)
"""
import json, os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import portrait_kit as K
PEOPLE = os.path.join(HERE, '..', '..', 'src', 'content', 'people')
crew = json.load(open(os.path.join(PEOPLE, 'crew.json')))
for who, c in crew.items():
    if who == 'about': continue
    q = c['portrait']
    p = {'sex': q['sex'], 'seed': q['seed'], 'pheno': q['pheno'], 'mark': q['mark'], 'style': q['style'], 'beard': q['beard'], 'top': q['top'], 'shirt': tuple(q['shirt']), 'trim': tuple(q['trim'])}
    if 'hairCol' in q: p['hairCol'] = q['hairCol']
    im, _ = K.render(p, q['age'])
    im.convert('RGBA').save(os.path.join(HERE, '..', '..', 'art', 'people', 'faces', who + '.png'), optimize=True)
    print(who, im.size)
