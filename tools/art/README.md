# Art tools

Python (Pillow) scripts that draw the locked people art from hand-placed parts. Every part is placed
by hand; the code only chooses which parts and colours to use. Colours come from `art/palette.json`.

- `base3.py` (with `person3.py`): the locked map figure. `python3 base3.py OUTDIR` writes `base_figure.png`.
- `portrait_kit.py`: the locked portrait parts (faces, eyes, brows, noses, lips, ears, hair, beards,
  Sunmarks, age, and the seven tops). `render(person, age)` returns a 64 x 64 portrait.
- `parts_sheet.py`: every part and top on one sheet. `python3 parts_sheet.py ../../art/people/portrait_parts`
  writes `portrait_parts_1.png` and `portrait_parts_2.png`.

Run from this folder. Needs Python 3 and Pillow.
