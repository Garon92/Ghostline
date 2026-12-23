"""Cuts the two hooded figures out of the painted panoramas into one data picture.

R: light on the cloth, G: the warm light from the side, B: how near the edge is, A: the shape.
Left half: somebody standing. Right half: somebody walking away with the coat in the wind.
Run from the root of the project: python3 tools/art/walker.py
"""
from PIL import Image, ImageChops, ImageDraw, ImageFilter

STAND = [(49,9),(44,11),(38,18),(33,25),(30,31),(30.5,38),(32,43),(27,47),(20,51),(17,60),(14,73),(10.5,88),(10.5,100),(11,110),(13,118),(18,130),(20,132),(19,145),(17,162),(15,179),(28,181),(29,200),(31,218),(29,225),(22,230),(21,236),(25,238),(36,238),(44,237),(46,228),(45.5,210),(46,195),(47,181.5),(57,182),(60,196),(61,212),(62.5,230),(63,237),(70,237.5),(77,236),(78,230),(76,222),(77,205),(76,190),(74,181),(83,179.5),(83,165),(81,145),(79,128),(82,125),(86,113),(88,100),(90,91),(88,83),(84,68),(81,54),(74,49),(66,44.5),(66,39),(62,29),(58,17),(54,11)]
WALK = [(35,12),(30,17),(27,24),(25,30),(20,33),(16,36),(14,43),(11,54),(8.5,62),(9,72),(8,79),(10.5,83),(12,89),(15,93.5),(17.5,94),(17.5,110),(18,125),(17.5,136),(20,137),(24,134),(26,137),(28,144),(29,152),(30,160),(31,165),(38,166),(39.5,163.5),(41,164.5),(46,163),(47.5,158),(47,150),(46,144),(49,138),(51,130),(55,133),(58,135.5),(63,137),(67,136),(70,132),(72,126),(76,126),(77.5,131),(80,127),(85,127),(87,130),(89,134),(91,130),(88,122),(87,115),(90,111),(94,112),(97,115),(100,115),(97,109),(91,105),(84,99),(76,93),(73,88),(72,83),(70,79),(69,72),(66,63),(62,53),(59,44),(57,37),(51,33),(46,29),(45,25),(42,18),(39,13)]
HOLE = [(37,133),(38.4,133),(38.6,147),(37.4,147)]

def smooth(points, sharp=0.5, steps=6):
    """Catmull-Rom through the traced points, so the outline has no corners of a polygon."""
    out, n = [], len(points)
    for i in range(n):
        a, b, c, d = (points[(i + k) % n] for k in (-1, 0, 1, 2))
        for s in range(steps):
            t = s / steps
            out.append(tuple(
                b[k] + 0.5 * t * (c[k] - a[k]) * sharp * 2 * 0.5 * (1 - t) ** 0 * (1 - t)
                + (3 * t * t - 2 * t ** 3) * (c[k] - b[k])
                for k in (0, 1)))
    return out

def cut(name, box, outline, hole, scale, size):
    im = Image.open(f'public/art/{name}.webp').convert('RGB').crop(box)
    w, h = im.width * scale, im.height * scale
    big = im.resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(3, 60, 2))
    mask = Image.new('L', (w * 4, h * 4), 0)
    d = ImageDraw.Draw(mask)
    k = scale * 4
    d.polygon([(x * k, y * k) for x, y in smooth(outline)], fill=255)
    if hole:
        d.polygon([(x * k, y * k) for x, y in hole], fill=0)
    mask = mask.filter(ImageFilter.GaussianBlur(5)).resize((w, h), Image.LANCZOS).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    r, g, b = big.split()
    cold = ImageChops.lighter(b, ImageChops.darker(g, r)).point(lambda v: min(255, int(v * 1.35)))
    warm = ImageChops.subtract(r, ImageChops.lighter(b, g.point(lambda v: int(v * 0.72)))).point(lambda v: min(255, int(v * 2.3)))
    # The cloth right at the outline still holds the bright sky behind it.
    core = mask.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.4))
    cold = ImageChops.multiply(cold, core)
    near = ImageChops.invert(mask.filter(ImageFilter.GaussianBlur(scale * 2.2)))
    near = ImageChops.multiply(near.point(lambda v: min(255, int(v * 1.9))), mask)
    out = Image.merge('RGBA', (cold, warm, near, mask))
    bounds = mask.getbbox()
    out = out.crop(bounds)
    f = size[1] / out.height
    out = out.resize((round(out.width * f), size[1]), Image.LANCZOS)
    tile = Image.new('RGBA', size, (0, 0, 0, 0))
    tile.paste(out, ((size[0] - out.width) // 2, 0))
    return tile, out.width / size[1]

sheet = Image.new('RGBA', (640, 512), (0, 0, 0, 0))
a, wa = cut('shelter', (1300, 290, 1400, 545), STAND, None, 4, (256, 500))
b, wb = cut('neon', (1318, 340, 1432, 520), WALK, HOLE, 4, (384, 500))
sheet.paste(a, (0, 6))
sheet.paste(b, (256, 6))

# Between the sleeves and the coat the bright street shines through, in front of a dark background it would glow.
light, *rest = sheet.split()
gaps = Image.new('L', sheet.size, 0)
for box in [(316, 166, 343, 274), (443, 172, 455, 190), (451, 193, 463, 207), (494, 233, 506, 257)]:
    gaps.paste(light.crop(box).point(lambda v: 255 if v > 74 else 0), box)
gaps = gaps.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
light = Image.composite(light.filter(ImageFilter.MinFilter(17)).filter(ImageFilter.GaussianBlur(4)), light, gaps)
sheet = Image.merge('RGBA', (light, *rest))
sheet.save('public/art/walker.webp', quality=90, method=6, exact=True)
print(sheet.size, round(wa, 3), round(wb, 3))
