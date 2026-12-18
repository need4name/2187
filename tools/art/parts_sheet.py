"""Every facial component and top in the portrait kit, one row per part. Only that part changes along a row."""
import sys, os
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
import portrait_kit as K
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
c = lambda r, i: K.hexrgb(K.PAL[r]['colours'][i])
BG, CARD, TXT, DIM, GOLD = c('ink', 2), c('ink', 3), c('dust', 5), c('dust', 3), c('gold', 3)
BASE = dict(skin='skinA', hairColour='brown', hairTexture='straight', face='average', nose='straight', brows='arched',
            eyeShape='almond', eyeColour='brown', lips='average', ears='flat', freckles='none', balding='keeps', height=0, build=0)
def P(sex='M', style='cropped', beard='none', mark=(), age='adult', hairCol=None, top=None, shirt=None, trim=None, **ph):
    p = {'sex': sex, 'seed': 7, 'pheno': dict(BASE, **ph), 'mark': list(mark), 'style': style, 'beard': beard, 'shirt': ('dust', 1)}
    if hairCol: p['hairCol'] = hairCol
    if top: p['top'] = top
    if shirt: p['shirt'] = shirt
    if trim: p['trim'] = trim
    return p, age
ROWS = [
 ('Face shape', [(v, P(face=v)) for v in ['narrow', 'average', 'round', 'broad']]),
 ('Nose', [(v, P(nose=v)) for v in ['small', 'straight', 'hooked', 'broad']]),
 ('Eye shape', [(v, P(eyeShape=v)) for v in ['almond', 'round', 'hooded', 'narrow', 'monolid']]),
 ('Eye colour', [(v, P(eyeColour=v)) for v in ['brown', 'hazel', 'green', 'blue', 'grey']]),
 ('Brows', [(v, P(brows=v)) for v in ['light', 'arched', 'heavy']]),
 ('Lips', [(v, P(lips=v)) for v in ['thin', 'average', 'full']]),
 ('Ears', [(v, P(ears=v)) for v in ['flat', 'out']]),
 ('Freckles', [(v, P(freckles=v, skin='skinC', hairColour='red')) for v in ['none', 'freckles']]),
 ('Skin', [(['palest','pale','light','medium','tan','brown','darkest'][i], P(skin=v)) for i, v in enumerate(['skinP', 'skinC', 'skinCA', 'skinA', 'skinAB', 'skinB', 'skinD'])]),
 ('Hair colour', [(v, P(hairColour=v, style='short')) for v in ['black', 'brown', 'red', 'blonde']] + [(v, P(style='short', hairCol=v)) for v in ['grey', 'white']]),
 ('Straight / wavy hair', [(v, P(sex='F', style=v)) for v in ['short', 'long', 'bun', 'cropped', 'shaved']]),
 ('Curly / coily hair', [(v, P(sex='F', style=v, hairTexture='coily', skin='skinB', hairColour='black')) for v in ['curly', 'afro', 'locs', 'cropped', 'shaved']]),
 ('Balding', [('balding', P(style='balding', age='elder', balding='balding'))]),
 ('Facial hair', [(v, P(beard=v)) for v in ['none', 'stubble', 'moustache', 'beard']]),
 ('Sunmarks', [(m, P(mark=[m])) for m in ['line', 'dots', 'bar', 'cheek', 'line+dots']]),
 ('Sunmark extras', [(m, P(mark=['line', m])) for m in ['chin', 'temple', 'browdot']]),
 ('Clothes', [(t, P(top=t, shirt=sh, trim=tr)) for t, sh, tr in [('tee', ('dust', 1), None), ('vest', ('olive', 0), None),
     ('shirt', ('denim', 0), None), ('hood', ('sand', 0), None), ('coat', ('brick', 1), None), ('poncho', ('denim', 0), ('rust', 1)),
     ('overalls', ('wood', 1), ('dust', 2))]]),
 ('Age', [(a, P(age=a, style='short', hairCol='grey' if a == 'elder' else None)) for a in ['young', 'adult', 'elder']]),
]
sc, cw, rh, lw = 3, 214, 245, 200
W = lw + 7 * cw + 20
im = Image.new('RGB', (W, 70 + len(ROWS) * rh), BG); d = ImageDraw.Draw(im)
d.text((20, 22), 'Portrait kit: every facial component and top', font=FB, fill=TXT)
for r, (name, cells) in enumerate(ROWS):
    y = 70 + r * rh
    d.text((20, y + 88), name, font=FS, fill=GOLD)
    for i, (lab, (p, age)) in enumerate(cells):
        x = lw + i * cw
        d.rounded_rectangle((x, y, x + 196, y + 196), 12, fill=CARD)
        img, _ = K.render(p, age)
        big = img.resize((192, 192), Image.NEAREST); im.paste(big, (x + 2, y + 2), big)
        tw = d.textlength(lab, font=F); d.text((x + 98 - tw / 2, y + 204), lab, font=F, fill=DIM)
half = 70 + 9 * rh
im.crop((0, 0, W, half)).save(sys.argv[1] + '_1.png'); im.crop((0, half, W, im.height)).save(sys.argv[1] + '_2.png'); print(im.size)
