// Prepared states for the browser tests: every screen of the game can be opened directly.
import { core, decide, meta as M, press, read, run as R, save } from './kit.mjs'

const { CARDS, ICE, MODS } = core
/** Somebody who has been riding for a few evenings. */
export function veteran() {
  const m = M.freshMeta()
  const lit = ['posta', 'smycka', 'jasan', 'pasaz', 'hotel', 'skleniky', 'kino']
  return Object.assign(m, {
    rides: 9,
    wins: 1,
    best: 1840,
    kills: 212,
    memories: 7,
    found: 61,
    chars: ['zero', 'koi', 'panther'],
    hard: { ...m.hard, zero: 2, koi: 0 },
    lit,
    seen: [...lit, 'doky', 'letiste', 'eon', 'prehrada', 'archiv'],
    cards: Object.keys(CARDS).filter((_, i) => i % 3),
    mods: Object.keys(MODS).filter((_, i) => i % 2),
    ice: Object.keys(ICE).slice(0, 12),
    stamps: M.stamps.slice(0, 9).map((x) => x.id),
    endings: ['vystoupit'],
    letters: { smycka: [0, 2], posta: [1, 1] },
    faces: { Panther: { met: 2, beat: 1, lost: 0 }, Regent: { met: 1, beat: 1, lost: 1 }, Nyx: { met: 1, beat: 0, lost: 1 } },
    nemesis: 'Nyx',
    log: [
      { who: 'zero', won: true, act: 3, stations: 24, hard: 1, score: 1840, at: 1766300000000 },
      { who: 'koi', won: false, act: 2, stations: 11, hard: 0, score: 720, at: 1766200000000, killer: 'Nyx' },
    ],
  })
}
/** Five people already wait on the platform for the morning. */
export function crowd({ told = ['nastupiste:lampicka', 'nastupiste:padesatka'] } = {}) {
  const m = veteran()
  m.people = {
    oldrich: { heard: 2, ride: 8, at: 1 },
    magda: { heard: 3, ride: 9, at: 2 },
    evzen: { heard: 1, ride: 9, at: 3 },
    nina: { heard: 0, ride: -1, at: 4 },
    bublina: { heard: 1, ride: 9, at: 5 },
  }
  return Object.assign(m, { rescued: 5, bets: 5, seats: ['oldrich'], told })
}
export function begun({ who = 'zero', seed = 'look', hard = 0, gift = 2 } = {}) {
  const r = M.begin(M.freshMeta(), who, hard, seed)
  if (gift >= 0) {
    R.gift(r, gift)
    r.picks = []
  }
  return r
}
/** A ride which has just arrived at the first station of that kind. */
export function at(kind, { act = 1, mods = [], money, stopa, want = () => true, seed = 'look', ...o } = {}) {
  let r, s
  // Not every map has what a scene asks for, the next one may.
  for (let n = 0; !s; n++) {
    r = begun({ ...o, seed: n || seed })
    if (act > 1) {
      Object.assign(r, { act: act - 1, stage: 'odmena', reward: { boss: true, money: 0, mods: [], scripts: [] } })
      R.depart(r)
    }
    s = r.map.find((x) => x.k === kind && want(x))
  }
  r.mods.push(...mods)
  if (money) r.money = money
  const before = r.map.find((x) => x.next.includes(s.id))
  if (before) r.at = before.id
  if (stopa) r.stopa = stopa
  const problem = R.travel(r, s.id)
  if (problem) throw new Error(problem)
  return r
}
/** Everything a long night can collect: fifteen modules, full pockets and an ally. */
function loaded(r) {
  r.mods = Object.keys(MODS).slice(0, 15)
  r.scripts = Object.keys(core.SCRIPTS).slice(0, R.slots(r))
  r.ally = 'Copperhead'
  return r
}
/** The tallest one stands as close to the upper bar as the network allows. */
function high(r) {
  const { ice, nodes, pos } = r.dive
  const taken = new Set([pos, ...ice.map((i) => i.node)])
  const spots = nodes.filter((n) => !taken.has(n.id)).sort((a, b) => a.y - b.y || a.x - b.x)
  ice.find((i) => ICE[i.k].rank).node = spots[0].id
  return r
}
/** Somebody stands right in front of a node the player may jump to. The way leads right or, on an upright phone, up. */
function masked(r, upright = false) {
  const { ice, links, nodes } = r.dive
  const best = links
    .flatMap((l) => [[l.a, l.b], [l.b, l.a]])
    .flatMap(([from, to]) => nodes.filter((m) => m.id !== from && m.id !== to).map((m) => ({ from, to, front: m.id, off: upright ? Math.abs(m.y - nodes[to].y) / 4 : Math.abs(m.x - nodes[to].x), gap: upright ? nodes[to].x - m.x : (m.y - nodes[to].y) / 4 })))
    .filter((x) => x.off < 0.06 && x.gap > 0.05)
    .sort((a, b) => a.gap - b.gap)[0]
  const free = nodes.filter((n) => ![best.from, best.to, best.front].includes(n.id)).reverse()
  r.dive.pos = best.from
  ice.toSorted((a, b) => (ICE[a.k].rank ? 1 : 0) - (ICE[b.k].rank ? 1 : 0)).forEach((i, n) => (i.node = n ? free[n].id : best.front))
  return r
}
/** Late in a dive: the clock is close to the red part and help has been announced. */
function late(r, poplach = 6) {
  const d = r.dive
  const free = d.nodes.filter((n) => n.id !== d.pos && n.k === 'uzel' && !d.ice.some((i) => i.node === n.id))
  Object.assign(d, { poplach, turn: 5 })
  d.next = [{ k: 'ohar', node: free[0].id, t: 4 }, { k: 'hlidka', node: free.at(-1).id, t: 5 }]
  r.min = 8
  return r
}
/** The stored person has just been woken up and follows. */
function woken(r) {
  const d = r.dive
  const bed = d.nodes.find((n) => n.k === 'spac')
  const out = core.around(d, bed.id)[0]
  for (const i of d.ice) if (i.node === bed.id || i.node === out) i.node = d.nodes.find((n) => ![0, bed.id, out].includes(n.id) && !d.ice.some((x) => x.node === n.id)).id
  Object.assign(d, { pos: bed.id, takty: 4, skoky: 2, poplach: 8, turn: 7 })
  core.work(d)
  core.jump(d, out)
  return r
}
/** Everybody is gone and the network is full of things. */
function cleared(r) {
  const d = r.dive
  Object.assign(d, { ice: [], poplach: 4, turn: 5 })
  d.nodes.forEach((n) => (n.seen = true))
  return r
}
export const holding = (r, k) => ((r.dive.hand[0] = { ...r.dive.hand[0], k }), r)
/** The hacker lies on the ground and there is a bit of everything to take. */
function spoils(r) {
  r.dive.ice = r.dive.ice.filter((i) => !i.hacker)
  r.scriptPity = 100
  r.dive.bet = { k: 'ticho', n: 90, pay: 'kc25' }
  return won(r)
}
export function won(r) {
  r.dive.result = 'splneno'
  R.surface(r)
  return r
}
/** A whole ride behind: the first columns of a real map with a trace which goes up and down. */
function ridden(r, stops) {
  let act = 1
  r.tale = stops.map(([k, stopa, goal, who], i) => {
    const x = { act, k, d: r.map.filter((s) => s.k !== 'boss')[(i * 5) % 20].d, goal, who, stopa }
    if (k === 'boss') act++
    return x
  })
  Object.assign(r, { act: r.tale.at(-1).act, stats: { ...r.stats, stations: stops.length, dives: stops.filter((x) => x[2] || x[0] === 'boss').length, kills: 31, earned: 412, programs: 148 } })
  return r
}
const NIGHT = [
  ['server', 6, 'jadro'], ['server', 11, 'klice'], ['vysilani', 11], ['depo', 11], ['server', 24, 'posel'], ['elita', 18, 'jadro', 'Razor'], ['utociste', 0], ['boss', 22, 'boss', 'panther'],
  ['server', 14, 'vymaz'], ['trh', 14], ['server', 37, 'prenos'], ['nalez', 37],
]
const choosing = (act) => Object.assign(at('utociste'), { picks: [{ act, n: 1 }] })
const resume = (p) => p.click('[data-go=resume]')
/** Lifts the first program of a kind which can run. */
const lift = (wanted) => async (p) => {
  await resume(p)
  await p.locator('[data-go=end]').waitFor()
  const { dive } = (await read(p)).run
  await press(p, `[data-card="${dive.hand.find((c) => wanted(c) && !core.why(dive, c)).id}"]`, true)
}
const book = (tab) => async (p) => {
  await p.click('[data-go=book]')
  await p.click(`[data-tab=${tab}]`)
}
const small = (n) => (p) => p.locator('.hub-small .link').nth(n).click()

/** Name, the saved game and the way to the screen. `need` has to be there at the end. */
export const scenes = {
  'uvod-prvni': { state: () => save(), need: '[data-go=board]' },
  uvod: { state: () => save({ meta: veteran() }), need: '[data-go=daily]' },
  postavy: { state: () => save({ meta: crowd() }), go: (p) => p.click('[data-go=gate]'), need: '.escort' },
  turniket: { state: () => save({ run: begun({ gift: -1 }) }), go: resume, need: '[data-gift="2"]' },
  // The very first ride: one dive is over and only now she comes through the carriage with her gifts.
  'turniket-vlak': {
    state: () => {
      const r = begun({ gift: -1, seed: 7 })
      R.plunge(r)
      won(r)
      R.depart(r)
      return save({ run: r })
    },
    go: resume,
    need: '.aboard [data-gift="2"]',
  },
  mapa: { state: () => save({ run: begun() }), go: resume, need: '[data-stop]' },
  // Everything that helps to decide is on the card: the bet, the local rule and what is taken from a beaten hacker.
  'mapa-hacker': {
    state: () => {
      const r = begun({ who: 'koi' })
      const foe = r.map.find((x) => x.k === 'elita')
      const before = r.map.find((x) => x.next.includes(foe.id))
      R.travel(Object.assign(r, { at: r.map.find((x) => x.next.includes(before.id))?.id ?? -1 }), before.id)
      return save({ run: Object.assign(r, { stage: 'mapa', dive: undefined }) })
    },
    async go(p) {
      await resume(p)
      const foe = '.stop-pin.open.k-elita [data-stop]'
      await p.locator(foe).first().waitFor()
      // A mouse only has to come over it, a finger has to tap.
      if (await p.evaluate(() => matchMedia('(hover: none)').matches)) await press(p, foe)
      else await p.locator(foe).first().hover()
    },
    need: '.stop-info .kapsa',
  },
  // The track by which the train came does not lead straight and its carriages lie on it.
  'mapa-pul': {
    state: () => {
      const r = begun({ seed: 11 })
      for (let i = 0; i < 4; i++) {
        const from = r.map[r.at]
        const [to] = R.ways(r).sort((a, b) => Math.abs(r.map[b].lane - (from?.lane ?? 1)) - Math.abs(r.map[a].lane - (from?.lane ?? 1)))
        R.travel(r, to)
        Object.assign(r, { stage: 'mapa', dive: undefined, letter: undefined, shop: undefined, finds: undefined, rested: undefined, press: undefined })
      }
      return save({ run: r })
    },
    go: resume,
    need: '[data-stop]',
  },
  // Half way, with enough minutes to change to a track which does not lead from here.
  prestup: {
    state: () => {
      const r = at('trh')
      R.depart(r)
      r.min = 4
      return save({ run: r })
    },
    async go(p) {
      await resume(p)
      await press(p, '.stop-pin.aside [data-stop]')
    },
    need: '[data-go=leap]',
  },
  'ponor-prvni': {
    state: () => save({ run: at('server'), settings: { hints: true } }),
    go: async (p) => {
      await resume(p)
      await p.locator('.radio').waitFor()
      // On the smallest phones the words lie over the network until they are read.
      const fold = p.locator('.radio .fold')
      if (await fold.isVisible()) await fold.click()
    },
    need: '.radio',
  },
  ponor: { state: () => save({ run: at('server') }), go: resume, need: '[data-go=end]' },
  hacker: { state: () => save({ run: at('elita', { who: 'koi', act: 2 }) }), go: resume, need: '[data-go=end]' },
  posila: { state: () => save({ run: late(at('server', { who: 'koi', seed: 'm2' })) }), go: resume, need: '.tag.soon' },
  pasazer: { state: () => save({ run: woken(at('server', { want: (s) => s.goal === 'pasazer', seed: 'm2' })) }), go: resume, need: '.tag.guest' },
  // Two keys and a cage around the core, a messenger on his way, a network where nobody is left.
  klice: { state: () => save({ run: at('server', { want: (s) => s.goal === 'klice' }) }), go: resume, need: '.tag.shut' },
  posel: { state: () => save({ run: at('server', { want: (s) => s.goal === 'posel' }) }), go: resume, need: '[data-ice=posel]' },
  prazdna: { state: () => save({ run: cleared(at('server', { act: 2, want: (s) => s.goal === 'jadro' })) }), go: resume, need: '[data-go=collect]' },
  konecna: { state: () => save({ run: at('boss', { who: 'panther', act: 3 }) }), go: resume, need: '[data-go=end]' },
  'mapa-plna': { state: () => save({ run: loaded(begun({ who: 'koi', seed: 'm2' })) }), go: resume, need: '[data-stop]' },
  'ponor-plny': { state: () => save({ run: loaded(at('boss', { who: 'echo', act: 3, mods: Object.keys(MODS).filter((k) => !MODS[k].who).slice(0, 15) })) }), go: resume, need: '[data-go=end]' },
  'konecna-nahore': { state: () => save({ run: high(at('boss', { who: 'panther' })) }), go: resume, need: '[data-go=end]' },
  // Panther has measured somebody who did not move, no number on the board says so.
  varovani: {
    state: () => {
      const r = at('boss', { mods: Object.keys(MODS).filter((k) => !MODS[k].who).slice(0, 8) })
      Object.assign(r.dive.ice.find((i) => i.k === 'panther').mem, { meri: 1, strecha: r.dive.pos + 1 })
      return save({ run: r })
    },
    go: resume,
    need: '.heed',
  },
  'hacker-nahore': { state: () => save({ run: high(at('elita', { who: 'koi', act: 2 })) }), go: resume, need: '[data-go=end]' },
  zakryt: { state: () => save({ run: masked(at('elita', { who: 'koi', act: 2 })) }), go: resume, need: '[data-go=end]' },
  'zakryt-vyska': { state: () => save({ run: masked(at('elita', { who: 'koi', act: 2 }), true) }), go: resume, need: '[data-go=end]' },
  'program-cil': { state: () => save({ run: holding(masked(at('elita', { who: 'koi', act: 2 })), 'ping') }), go: lift((c) => c.k === 'ping'), need: '.dive.aiming' },
  'program-uzel': { state: () => save({ run: holding(masked(at('elita', { who: 'koi', act: 2 })), 'klam') }), go: lift((c) => c.k === 'klam'), need: '.spot.target' },
  'program-linka': { state: () => save({ run: holding(masked(at('elita', { who: 'zero', act: 2 }), true), 'strih') }), go: lift((c) => c.k === 'strih'), need: '.bridge' },
  'program-trik': { state: () => save({ run: at('elita', { who: 'koi', act: 2 }) }), go: lift((c) => !CARDS[c.k].target), need: '.dive' },
  skript: { state: () => save({ run: Object.assign(at('server'), { scripts: ['pancir', 'vyboj'] }) }), go: async (p) => { await resume(p); await press(p, '[data-slot="0"]') }, need: '.dive.aiming' },
  // A jump which can be taken back, first in the middle of a dive and then with every other button up.
  zpet: { state: () => save({ run: at('server', { seed: 'm2' }) }), go: async (p) => { await resume(p); await press(p, '.spot.near') }, need: '[data-go=back]' },
  'zpet-cil': {
    state: () => {
      const r = Object.assign(at('elita', { who: 'koi', act: 2 }), { scripts: ['pancir', 'vyboj', 'kour'], min: 8 })
      Object.assign(r.dive, { poplach: 5, gone: r.dive.draw.splice(0, 2) }).goal.done = r.dive.goal.need
      return save({ run: r })
    },
    go: async (p) => { await resume(p); await press(p, '.spot.near') },
    need: '[data-go=back]',
  },
  odmena: { state: () => save({ run: won(at('server')) }), go: resume, need: '[data-go=depart]' },
  // A fallen hacker leaves modules, a workshop, a script and better programs, all of it at once.
  'odmena-hacker': { state: () => save({ run: spoils(at('elita', { act: 2, stopa: 9 })) }), go: resume, need: '[data-take=up]' },
  // Somebody has just been brought out, the clock left two minutes and the bet was won.
  nastup: {
    state: () => {
      const r = woken(at('server', { want: (s) => s.goal === 'pasazer', seed: 'm2' }))
      r.dive.bet = { k: 'ticho', n: 90, pay: 'kc25' }
      r.dive.goal.done = r.dive.goal.need
      r.dive.poplach = 5
      r.dive.guest = 'magda'
      return save({ run: won(r) })
    },
    go: resume,
    need: '.boarding',
  },
  depo: { state: () => save({ run: at('depo') }), go: resume, need: '[data-weld]' },
  // Two programs lie under the ram and the player can see what they will be.
  lis: {
    state: () => {
      const r = at('depo')
      r.deck.push({ id: 901, k: 'emp', up: 0 }, { id: 902, k: 'tisen', up: 1 })
      return save({ run: r })
    },
    async go(p) {
      await resume(p)
      await press(p, '[data-weld=emp]')
      await press(p, '[data-weld=tisen]')
    },
    need: '[data-go=press]',
  },
  'odmena-boss': { state: () => save({ run: won(at('boss')) }), go: resume, need: '.stop-screen [data-mod]' },
  trh: { state: () => save({ run: at('trh', { money: 214 }) }), go: resume, need: '[data-buy=card4]' },
  utociste: { state: () => save({ run: at('utociste', { stopa: 47 }) }), go: resume, need: '[data-rest=spat]' },
  vysilani: { state: () => save({ run: at('vysilani') }), go: resume, need: '[data-answer]' },
  nalezy: { state: () => save({ run: at('nalez') }), go: resume, need: '.stop-screen [data-mod]' },
  smazat: { state: () => save({ run: choosing('smazat') }), go: resume, need: '[data-choose]' },
  vylepsit: { state: () => save({ run: choosing('vylepsit') }), go: resume, need: '[data-choose]' },
  balicek: {
    state: () => save({ run: at('utociste') }),
    go: async (p) => {
      await resume(p)
      await p.click('button.coin.deck')
    },
    need: '.modal .ticket',
  },
  pauza: {
    state: () => save({ run: at('server') }),
    go: async (p) => {
      await resume(p)
      await p.locator('[data-go=end]').waitFor()
      await p.keyboard.press('Escape')
    },
    need: '.modal .slider',
  },
  konec: {
    state: () => {
      const r = ridden(at('server', { stopa: 100 }), [...NIGHT, ['server', 100, 'vymaz']])
      r.dive.result = 'odhalen'
      r.dive.killer = 'Nyx'
      R.surface(r)
      return save({ meta: Object.assign(crowd(), { memories: 1 }), run: r })
    },
    go: resume,
    need: '[data-go=again]',
  },
  // The first ride of all: Koi gets off, two stamps, nothing to light yet.
  'konec-prvni': {
    state: () => {
      const r = ridden(at('server', { stopa: 100 }), NIGHT.slice(0, 4).concat([['server', 100, 'posel']]))
      r.dive.result = 'odhalen'
      r.dive.killer = 'Hlídka'
      r.memories = 1
      R.surface(r)
      return save({ meta: { seen: ['smycka', 'pasaz', 'jasan'] }, run: r })
    },
    go: resume,
    need: '[data-go=again]',
  },
  'konec-vyhra': {
    state: () => {
      const r = ridden(at('server'), [...NIGHT, ['server', 44, 'jadro'], ['elita', 41, 'klice', 'Mamba'], ['utociste', 21], ['boss', 43, 'boss', 'nyx'], ['server', 26, 'posel'], ['trh', 26], ['elita', 49, 'prenos', 'Orion'], ['depo', 49], ['server', 66, 'jadro'], ['server', 71, 'klice'], ['utociste', 46], ['boss', 78, 'boss', 'vypravci']])
      return save({ meta: crowd(), run: Object.assign(r, { act: 3, dive: undefined, won: true, stage: 'konec', memories: 14, aboard: ['dominik'], hard: 3, stopa: 78 }) })
    },
    go: resume,
    need: '[data-go=again]',
  },
  zaver: { state: () => save({ meta: veteran(), run: Object.assign(begun(), { won: true, finale: true, stage: 'konec', act: 3 }) }), go: resume, need: '[data-end=zustat]' },
  // Nobody has been brought out yet, five of them sit there, somebody talks about a wish, two talk with each other.
  'nastupiste-tma': { state: () => save({ meta: veteran() }), go: (p) => p.click('[data-go=platform]'), need: '.platform-empty' },
  nastupiste: {
    state: () => save({ meta: crowd({ told: ['nastupiste:lampicka'] }) }),
    go: (p) => p.click('[data-go=platform]'),
    need: '.seat .speech',
  },
  'nastupiste-prani': {
    state: () => save({ meta: crowd() }),
    async go(p) {
      await p.click('[data-go=platform]')
      await decide(p, '[data-guest=evzen]')
      await p.locator('[data-lend=evzen]').click()
    },
    need: '.lend.on',
  },
  'nastupiste-dva': { state: () => save({ meta: crowd({ told: [] }) }), go: (p) => p.click('[data-go=platform]'), need: '.platform-face' },
  mesto: { state: () => save({ meta: veteran() }), go: (p) => p.click('[data-go=city]'), need: '[data-go=light]' },
  programy: { state: () => save({ meta: veteran() }), go: book('programy'), need: '.book .ticket' },
  splynuti: { state: () => save({ meta: Object.assign(veteran(), { recipes: Object.keys(core.RECIPES).slice(0, 5), fused: Object.keys(core.RECIPES).slice(0, 8), hints: Object.keys(core.RECIPES).slice(5, 9) }) }), go: book('splynuti'), need: '.weld-row' },
  moduly: { state: () => save({ meta: veteran() }), go: book('moduly'), need: '.book' },
  ice: { state: () => save({ meta: veteran() }), go: book('ice'), need: '.book' },
  hackeri: { state: () => save({ meta: veteran() }), go: book('hackeri'), need: '.book' },
  dopisy: { state: () => save({ meta: veteran() }), go: book('dopisy'), need: '.book' },
  razitka: { state: () => save({ meta: veteran() }), go: book('razitka'), need: '.book' },
  jizdy: { state: () => save({ meta: veteran() }), go: book('jizdy'), need: '.book' },
  nastaveni: { state: () => save({ meta: veteran() }), go: small(0), need: '.modal .slider' },
  prenos: {
    state: () => save({ meta: veteran() }),
    go: async (p) => {
      await small(0)(p)
      await press(p, '[data-go=carry]')
    },
    need: '.modal .paste',
  },
  napoveda: { state: () => save({ meta: veteran() }), go: small(1), need: '.modal .help' },
}
