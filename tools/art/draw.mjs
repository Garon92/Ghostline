// Draws the things of the game with a small path tracer which runs in Chrome on the graphics card.
//
//   node --experimental-strip-types tools/art/draw.mjs programs [ping|kryt]   pictures on the programs, straight to public/art/p
//   node --experimental-strip-types tools/art/draw.mjs figures [ohar]         ICE and other figures, then tools/art/figures.py
//   node --experimental-strip-types tools/art/draw.mjs sets [lis]             things on the platforms, then tools/art/sets.py
//
// SPP=40 is enough for a look, the finished pictures have the numbers written below. OUT=folder keeps them aside.
import { fileURLToPath } from 'node:url'
import '../../src/core/index.ts'
import { CARDS } from '../../src/core/registry.ts'
import { colors } from './look.mjs'
import { render } from './render.mjs'
import { shootAll } from './sprite.mjs'

const [what, only] = process.argv.slice(2)
const wanted = only && new RegExp(`^(${only})$`)
const pick = (all) => Object.entries(all).filter(([k]) => !wanted || wanted.test(k))
const folder = (name) => process.env.OUT ?? fileURLToPath(new URL(name, import.meta.url))
const spp = (n) => Number(process.env.SPP ?? n)

if (what === 'programs') {
  const parts = await Promise.all([1, 2, 3, 4, 5].map((n) => import(`./programs-${n}.mjs`)))
  const list = pick(Object.assign({}, ...parts.map((m) => m.default))).map(([id, s]) => {
    const { scene, opts, exposure, ...own } = typeof s === 'string' ? { scene: s } : s
    const { type, who } = CARDS[id]
    const seed = (id.charCodeAt(0) * 7 + id.length * 3 + id.charCodeAt(id.length - 1)) % 97
    return { id, scene, exposure, colors: own.colors ?? colors(type, who), opts: { seed, ...opts } }
  })
  await render(list, { out: folder('../../public/art/p'), w: 432, h: 288, spp: spp(240), q: 0.84 })
} else if (what === 'figures') {
  const { ices, props } = await import('./figures.mjs')
  await shootAll(pick({ ...ices, ...props }).map(([id, x]) => ({ id, ...x })), { out: folder('out/figures'), w: 384, h: 384, spp: spp(260) })
} else if (what === 'sets') {
  const { sets } = await import('./sets.mjs')
  const tall = { vuz: 560, vnitrek: 900 }
  for (const [id, x] of pick(sets)) {
    const [w, h] = x.size.map((n) => Math.round(n * (tall[id] ?? 760)))
    // A picture this large would keep the card busy for too long at once, so it is made of tiles.
    await shootAll([{ id, ...x }], { out: folder('out/sets'), w, h, spp: spp(110), exposure: x.exposure ?? 1.25, q: 0.92, tiles: 5 })
  }
} else console.log('programs, figures or sets?')
