"""Finishes the traced figures: the colour runs a bit over the edge, so nothing dark shines through when they shrink,
and the measures of every figure go to src/gfx/figures.ts.
Run from the root of the project: python3 tools/art/figures.py <folder with the traced pictures>
"""
import math, os, re, sys
from PIL import Image, ImageChops, ImageFilter

# Height of the frame in the world and how high above its lower edge the feet stand (see eye, at and lens in figures.mjs).
def frame(eye=(8.9, 13.86), at=0.9, lens=5.93):
    far = math.hypot(eye[0] - at, eye[1])
    tall = far / lens
    return round(tall, 3), round(0.5 - at * (eye[1] / far) / tall, 4)
special = {'kat': frame((9.05, 13.86), 1.05, 5.4), 'stitonos': frame((9.0, 13.86), 1.0, 5.6), 'past': frame((8.6, 13.86), 0.6, 6.6)}
src, out = sys.argv[1], 'public/art/net'
os.makedirs(out, exist_ok=True)
rows = []
for f in sorted(os.listdir(src)):
    k = f[:-5]
    im = Image.open(f'{src}/{f}').convert('RGBA')
    r, g, b, a = im.split()
    rgb = Image.merge('RGB', (r, g, b))
    # Spread the colour: blurred colour divided by blurred shape, only where the figure itself is not.
    solid = Image.composite(rgb, Image.new('RGB', im.size), a)
    fill = Image.new('RGB', im.size)
    for radius in (24, 8, 3):
        c, w = solid.filter(ImageFilter.GaussianBlur(radius)), a.filter(ImageFilter.GaussianBlur(radius))
        px, cw, ww = fill.load(), c.load(), w.load()
        for y in range(im.height):
            for x in range(im.width):
                if ww[x, y] > 6:
                    px[x, y] = tuple(min(255, int(v * 255 / ww[x, y])) for v in cw[x, y])
    rgb = Image.composite(rgb, fill, a.point(lambda v: 255 if v > 200 else 0))
    done = Image.merge('RGBA', (*rgb.split(), a))
    done.save(f'{out}/{k}.webp', quality=84, alpha_quality=86, method=6, exact=True)
    tall, foot = special.get(k, frame())
    top = a.point(lambda v: 255 if v > 40 else 0).getbbox()[1]
    rows.append((k, tall, foot, round((1 - top / im.height - foot) * tall, 2)))
# Whatever was not traced this time keeps its measures.
old = re.findall(r'^  (\w+): \[([\d.]+), ([\d.]+), ([\d.]+)\],$', open('src/gfx/figures.ts').read(), re.M)
rows = sorted({**{k: (k, float(a), float(b), float(c)) for k, a, b, c in old}, **{r[0]: r for r in rows}}.values())
with open('src/gfx/figures.ts', 'w') as t:
    t.write('// Written by tools/art/figures.py: height of the picture in the world, where in it the feet stand, height of the head.\n')
    t.write('export const figures: Record<string, [frame: number, foot: number, top: number]> = {\n')
    t.writelines(f'  {k}: [{a}, {b}, {c}],\n' for k, a, b, c in rows)
    t.write('}\n')
print(len(rows), sum(os.path.getsize(f'{out}/{k[0]}.webp') for k in rows) // 1024, 'kB')
