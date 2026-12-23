"""Things on the platforms and the train, from the path tracer to the game.

    python3 tools/art/sets.py <folder with the renders>

Every picture keeps its transparent ground. Colours are spread under the edges first, otherwise a
dark line would run around everything once the browser makes the picture smaller.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).parents[2] / 'public/art/set'
# The carriage from the inside is a frame for the whole screen, so nothing is cut off from it.
WHOLE = {'vnitrek'}


def spread(px: np.ndarray, rounds: int = 6) -> np.ndarray:
    rgb, a = px[..., :3].astype(float), px[..., 3]
    known = a > 200
    rgb[~known] = 0
    for _ in range(rounds):
        total, count = np.zeros_like(rgb), np.zeros(a.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            total += np.roll(rgb * known[..., None], (dy, dx), (0, 1))
            count += np.roll(known, (dy, dx), (0, 1))
        fresh = ~known & (count > 0)
        rgb[fresh] = total[fresh] / count[fresh][:, None]
        known |= fresh
    # What the spreading has not reached stays as it was, it is invisible anyway.
    rgb[~known] = px[..., :3][~known]
    return np.dstack([rgb.clip(0, 255).astype(np.uint8), a])


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for path in sorted(Path(sys.argv[1]).glob('*.webp')):
        im = Image.fromarray(spread(np.array(Image.open(path).convert('RGBA'))))
        if path.stem not in WHOLE:
            box = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
            if not box:
                sys.exit(f'{path} is empty, render it again in tiles')
            left, top, right, bottom = box
            box = (max(0, left - 2), max(0, top - 2), min(im.width, right + 2), min(im.height, bottom + 1))
            print(path.stem, im.size, box)
            im = im.crop(box)
        im.save(OUT / path.name, quality=84, alpha_quality=92, method=6)
        print(path.stem, im.size, (OUT / path.name).stat().st_size // 1024, 'kB')


main()
