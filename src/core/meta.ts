import { CARDS, MODS } from './registry.ts'
import { hash } from './rng.ts'
import { arrival, cast, newRun, score } from './run.ts'
import type { Run } from './run.ts'
import type { Who } from './types.ts'
import { RECIPES, halves } from './fuse.ts'
import { keepsOf } from './platform.ts'
import { districts, districtBy } from '../world/districts.ts'
import { guests } from '../world/guests.ts'
import { hackers } from '../world/hackers.ts'

export interface Face {
  met: number
  beat: number
  lost: number
}
/** Somebody who was brought out and now waits on the platform. */
export interface Saved {
  /** Conversations heard so far, the introduction is the first one. */
  heard: number
  /** The ride after which the last one took place. */
  ride: number
  /** How many people had been brought out by then. */
  at: number
  /** The wish came true and they know about it. */
  wish?: boolean
  end?: boolean
}
export interface Meta {
  /** Spent on lights. */
  memories: number
  found: number
  lit: string[]
  /** Districts the player has already ridden through. Only those can be lit. */
  seen: string[]
  chars: Who[]
  /** The highest closure beaten by each character, −1 before the first arrival. */
  hard: Record<Who, number>
  rides: number
  wins: number
  bosses: Record<string, number>
  letters: Record<string, [number, number]>
  faces: Record<string, Face>
  nemesis?: string
  endings: string[]
  stamps: string[]
  cards: string[]
  mods: string[]
  ice: string[]
  best: number
  daily: Record<string, number>
  log: Entry[]
  kills: number
  jumps: number
  /** Hints and conversations which were already shown. */
  told: string[]
  people: Record<string, Saved>
  /** Who rides along next time. */
  seats: string[]
  rescued: number
  bets: number
  /** The fewest turns a finished dive took. */
  fast: number
  /** The longest ride in stations. */
  far: number
  /** Pairs which went through the press, the secret ones among them and rumours about the others. */
  fused: string[]
  recipes: string[]
  hints: string[]
  last?: { who: Who; act: number; won: boolean; killer?: string; stations: number }
}
/** One line in the book of rides. */
export interface Entry {
  who: Who
  hard: number
  act: number
  stations: number
  score: number
  won: boolean
  killer?: string
  daily?: string
  at: number
}
export const freshMeta = (): Meta => ({
  memories: 0,
  found: 0,
  lit: [],
  seen: [],
  chars: ['zero'],
  hard: { zero: -1, koi: -1, panther: -1, echo: -1 },
  rides: 0,
  wins: 0,
  bosses: {},
  letters: {},
  faces: {},
  endings: [],
  stamps: [],
  cards: [],
  mods: [],
  ice: [],
  best: 0,
  daily: {},
  log: [],
  kills: 0,
  jumps: 0,
  told: [],
  people: {},
  seats: [],
  rescued: 0,
  bets: 0,
  fast: 0,
  far: 0,
  fused: [],
  recipes: [],
  hints: [],
})

export const people: Record<Who, { name: string; role: string; trait: string; text: string; unlock: string; color: string; face: number }> = {
  zero: {
    name: 'Zero',
    role: 'Duch',
    trait: 'První zásah v každém ponoru tě mine.',
    text: 'Staví vrátka, nastavuje klamy a udeří, když se ICE dívá jinam. Podle papírů neexistuje. Podle kamer taky ne.',
    unlock: '',
    color: '#35d6c3',
    face: 0,
  },
  koi: {
    name: 'Koi',
    role: 'Chemička sítí',
    trait: 'ICE začíná každý ponor nakažené.',
    text: 'Nechá síť, ať se nakazí sama. Těžáky, virus a teplo, které jednou někdo bude muset zaplatit.',
    unlock: 'Dokonči první jízdu. Je jedno, kde skončí.',
    color: '#8fd95f',
    face: 6,
  },
  panther: {
    name: 'Panther',
    role: 'Lovkyně',
    trait: 'Dva skoky zdarma každý tah.',
    text: 'Nezastaví se. Každý skok přidává na síle dalšímu úderu a kdo jí uteče, toho si označí.',
    unlock: 'Poraz bosse na konci linky A.',
    color: '#ff6a4d',
    face: 5,
  },
  echo: {
    name: 'Echo',
    role: 'Hlas',
    trait: 'První dva programy v každém ponoru zazní dvakrát.',
    text: 'Nahrává, opakuje, vrství. Co zazní jednou, vrátí se příští tah zdarma.',
    unlock: 'Poraz bosse na konci linky B.',
    color: '#b79bff',
    face: 9,
  },
}
export const WHO = ['zero', 'koi', 'panther', 'echo'] as Who[]

/** Programs and modules which wait for a light in their district. */
export function locked(meta: Meta): string[] {
  return districts.filter((d) => !meta.lit.includes(d.id)).flatMap((d) => [d.mod, ...d.cards])
}
export function canLight(meta: Meta, id: string): string | null {
  const d = districtBy(id)
  if (meta.lit.includes(id)) return 'Tady už se svítí.'
  if (!meta.seen.includes(id)) return 'Nejdřív tudy musíš projet.'
  if (meta.memories < d.cost) return 'Na to zatím nemáš dost vzpomínek.'
  return null
}
export function light(meta: Meta, id: string): string | null {
  const problem = canLight(meta, id)
  if (problem) return problem
  meta.memories -= districtBy(id).cost
  meta.lit.push(id)
  return null
}
/** Shared gifts for a growing number of lights. */
export const milestones = [
  { at: 4, text: 'Každou jízdu začínáš s náhodným skriptem.' },
  { at: 8, text: 'Každou jízdu začínáš s 30 $ navíc.' },
  { at: 13, text: 'U turniketu si vybíráš ze 4 darů.' },
  { at: 18, text: 'Jeden Štěp a jedno Krytí máš od začátku vylepšené.' },
  { at: 24, text: 'Každou jízdu začínáš s náhodným modulem.' },
  { at: 29, text: 'Hodiny se můžou pohnout.' },
]

export function begin(meta: Meta, who: Who, hard: number, seed: number, daily?: string): Run {
  const n = meta.lit.length
  const run = newRun({
    seed,
    who,
    hard,
    daily,
    // Everybody gets the same daily ride, whatever they have unlocked.
    locked: daily ? [] : locked(meta),
    lit: daily ? [] : meta.lit,
    lights: daily ? 0 : n,
    nemesis: daily ? undefined : meta.nemesis,
    contacts: daily
      ? []
      : Object.keys(meta.faces).filter((k) => meta.faces[k].beat > 0 && !cast.includes(k)),
    saved: daily ? [] : Object.keys(meta.people),
    tokens: daily ? [] : keepsOf(meta),
    known: daily ? [] : meta.recipes,
    first: !daily && !meta.rides,
  })
  return run
}

const add = (list: string[], x: string) => {
  if (!list.includes(x)) list.push(x)
}
/** Everything which the ride has shown so far goes to the book at once, even when it breaks. */
export function remember(meta: Meta, run: Run) {
  for (const id of run.stats.districts) add(meta.seen, id)
  for (const c of run.deck) for (const { k } of halves(c.k)) add(meta.cards, k)
  for (const k of run.mods) add(meta.mods, k)
  for (const i of run.dive?.ice ?? []) add(meta.ice, i.k)
  for (const [id, a, b] of run.stats.letters) meta.letters[id] = [a, b]
  for (const k of run.welded) {
    add(meta.fused, k)
    if (k in RECIPES) add(meta.recipes, k)
  }
  if (run.press?.hint) add(meta.hints, run.press.hint)
}

export interface Outcome {
  score: number
  memories: number
  bonus: number
  record: boolean
  chars: Who[]
  stamps: string[]
  hard: boolean
  /** Who got off the train on the platform. */
  guests: string[]
}
/** Closes the ride: rewards, unlocks, the hacker who remembers you. */
export function finish(meta: Meta, run: Run, now: number): Outcome {
  remember(meta, run)
  const points = score(run)
  const s = run.stats
  const bonus = Math.floor(s.stations / 6) + Math.floor(run.min / 4) + (run.won ? 3 + Math.min(5, run.hard) : 0)
  const memories = run.memories + bonus
  meta.memories += memories
  meta.found += memories
  meta.rides++
  meta.bets += s.bets
  if (s.fast) meta.fast = Math.min(meta.fast || 99, s.fast)
  meta.far = Math.max(meta.far, s.stations)
  // A daily ride may bring somebody who already is here. Then it is just one more person.
  const out = run.aboard.filter((id) => !meta.people[id])
  meta.rescued += s.guests
  for (const id of out) meta.people[id] = { heard: 0, ride: -1, at: meta.rescued }
  meta.kills += s.kills
  const chars: Who[] = []
  const open = (who: Who) => {
    if (meta.chars.includes(who)) return
    meta.chars.push(who)
    chars.push(who)
  }
  open('koi')
  for (const b of s.bosses) meta.bosses[b] = (meta.bosses[b] ?? 0) + 1
  if (s.bosses.length > 0) open('panther')
  if (s.bosses.length > 1) open('echo')
  const face = (name: string) => (meta.faces[name] ??= { met: 0, beat: 0, lost: 0 })
  for (const name of s.elites) {
    face(name).met++
    face(name).beat++
    if (meta.nemesis === name) meta.nemesis = undefined
  }
  if (run.killer && hackers.some((h) => h.name === run.killer)) {
    face(run.killer).met++
    face(run.killer).lost++
    if (!cast.includes(run.killer)) meta.nemesis = run.killer
  }
  let hard = false
  if (run.won) {
    meta.wins++
    if (!run.daily && run.hard > meta.hard[run.who]) {
      meta.hard[run.who] = run.hard
      hard = true
    }
  }
  const record = points > meta.best
  meta.best = Math.max(meta.best, points)
  if (run.daily) meta.daily[run.daily] = Math.max(meta.daily[run.daily] ?? 0, points)
  meta.last = { who: run.who, act: run.act, won: !!run.won, killer: run.killer, stations: s.stations }
  meta.log.unshift({
    who: run.who,
    hard: run.hard,
    act: run.act,
    stations: s.stations,
    score: points,
    won: !!run.won,
    killer: run.killer,
    daily: run.daily,
    at: now,
  })
  meta.log.length = Math.min(meta.log.length, 30)
  return { score: points, memories, bonus, record, chars, stamps: stampAll(meta, run), hard, guests: out }
}

// ---------------------------------------------------------------- stamps

export interface Stamp {
  id: string
  name: string
  text: string
  ok: (m: Meta, r?: Run) => boolean
}
export const stamps: Stamp[] = [
  { id: 'prvni', name: 'První jízda', text: 'Dokončená jízda.', ok: (m) => m.rides > 0 },
  { id: 'linkaA', name: 'Konečná A', text: 'Celá linka A až na konečnou.', ok: (m) => !!(m.bosses.panther || m.bosses.regent) },
  { id: 'linkaB', name: 'Konečná B', text: 'Celá linka B až na konečnou.', ok: (m) => !!(m.bosses.nyx || m.bosses.rook) },
  { id: 'cil', name: 'Za poslední lampou', text: 'Porážka Výpravčího.', ok: (m) => m.wins > 0 },
  { id: 'sbor', name: 'Čtyři místenky', text: 'Dojezd do cíle se všemi čtyřmi postavami.', ok: (m) => WHO.every((w) => m.hard[w] >= 0) },
  { id: 'duch', name: 'Nikdo tu nebyl', text: 'Tři ponory v jedné jízdě úplně bez stopy.', ok: (_m, r) => (r?.stats.clean ?? 0) >= 3 },
  { id: 'tesne', name: 'Na poslední chvíli', text: 'Dojezd do cíle se stopou nad 80 %.', ok: (_m, r) => !!r?.won && arrival(r).stopa > 80 },
  { id: 'cisty', name: 'S čistým límcem', text: 'Dojezd do cíle se stopou pod 15 %.', ok: (_m, r) => !!r?.won && arrival(r).stopa < 15 },
  { id: 'lehky', name: 'Příruční zavazadlo', text: 'Dojezd do cíle s nejvýš 12 programy.', ok: (_m, r) => !!r?.won && arrival(r).deck <= 12 },
  { id: 'tezky', name: 'Stěhovací vůz', text: 'Dojezd do cíle s aspoň 30 programy.', ok: (_m, r) => !!r?.won && arrival(r).deck >= 30 },
  { id: 'moduly', name: 'Plné kapsy', text: '14 modulů najednou.', ok: (_m, r) => (r?.mods.length ?? 0) >= 14 },
  { id: 'chudy', name: 'Bez haléře', text: 'Dojezd do cíle s méně než 10 $.', ok: (_m, r) => !!r?.won && arrival(r).money < 10 },
  { id: 'lov', name: 'Pět hlav', text: 'Pět poražených hackerů v jedné jízdě.', ok: (_m, r) => (r?.stats.elites.length ?? 0) >= 5 },
  { id: 'odveta', name: 'Pamatuju si tě', text: 'Porážka toho, kdo tě minule dostal.', ok: (_m, r) => !!r?.nemesis && r.stats.elites.includes(r.nemesis) },
  { id: 'kontakty', name: 'Telefonní seznam', text: '25 různých poražených hackerů.', ok: (m) => Object.values(m.faces).filter((f) => f.beat).length >= 25 },
  { id: 'mesto', name: 'Celé město', text: '75 různých poražených hackerů.', ok: (m) => Object.values(m.faces).filter((f) => f.beat).length >= 75 },
  { id: 'posta', name: 'Všechno doručeno', text: 'Konec všech 29 příběhů z Vysílání.', ok: (m) => Object.keys(m.letters).length >= 29 },
  { id: 'pamet', name: 'Strana Paměti', text: 'Pět rozhodnutí pro Paměť v jedné jízdě.', ok: (_m, r) => (r?.law[0] ?? 0) >= 5 },
  { id: 'azyl', name: 'Strana Azylu', text: 'Pět rozhodnutí pro Azyl v jedné jízdě.', ok: (_m, r) => (r?.law[1] ?? 0) >= 5 },
  { id: 'trh', name: 'Strana Trhu', text: 'Pět rozhodnutí pro Trh v jedné jízdě.', ok: (_m, r) => (r?.law[2] ?? 0) >= 5 },
  { id: 'svetla', name: 'Prvních deset oken', text: '10 rozsvícených čtvrtí.', ok: (m) => m.lit.length >= 10 },
  { id: 'svetlo', name: 'Město svítí', text: 'Všech 29 rozsvícených čtvrtí.', ok: (m) => m.lit.length >= 29 },
  { id: 'vyluka', name: 'Náhradní doprava', text: 'Dojezd do cíle na Výluce 3.', ok: (m) => WHO.some((w) => m.hard[w] >= 3) },
  { id: 'vyluka7', name: 'Pěšky po kolejích', text: 'Dojezd do cíle na Výluce 7.', ok: (m) => WHO.some((w) => m.hard[w] >= 7) },
  { id: 'vyluka10', name: 'Trať mimo provoz', text: 'Dojezd do cíle na Výluce 10.', ok: (m) => WHO.some((w) => m.hard[w] >= 10) },
  { id: 'clovek', name: 'Dveře se otevírají', text: 'První cestující venku ze sítě.', ok: (m) => m.rescued > 0 },
  { id: 'plno', name: 'Plné nástupiště', text: 'Všech deset cestujících venku ze sítě.', ok: (m) => Object.keys(m.people).length >= guests.length },
  { id: 'prani', name: 'Splněná přání', text: 'Splněná přání všech deseti cestujících.', ok: (m) => Object.values(m.people).filter((p) => p.wish).length >= guests.length },
  { id: 'svar', name: 'Tajný recept', text: 'První tajný recept z depa.', ok: (m) => m.recipes.length > 0 },
  { id: 'svary', name: 'Mistr slitin', text: '20 tajných receptů z depa.', ok: (m) => m.recipes.length >= 20 },
  { id: 'sazky', name: 'Kurz se mění', text: '8 vyhraných sázek v jedné jízdě.', ok: (_m, r) => (r?.stats.bets ?? 0) >= 8 },
  { id: 'minuty', name: 'Náskok', text: '20 ušetřených minut v jedné jízdě.', ok: (_m, r) => (r?.stats.minutes ?? 0) >= 20 },
  { id: 'dal', name: 'Kolej, která nekončí', text: '40 zastávek v jediné jízdě.', ok: (m) => m.far >= 40 },
  { id: 'denni', name: 'Pravidelný spoj', text: '7 denních jízd.', ok: (m) => Object.keys(m.daily).length >= 7 },
  { id: 'konce', name: 'Tři východy', text: 'Tři různé konce.', ok: (m) => ['vystoupit', 'zustat', 'prodat'].every((e) => m.endings.includes(e)) },
  { id: 'minuta', name: '3:01', text: 'Posunuté hodiny.', ok: (m) => m.endings.includes('minuta') },
]
export function stampAll(meta: Meta, run?: Run): string[] {
  const out: string[] = []
  for (const s of stamps)
    if (!meta.stamps.includes(s.id) && s.ok(meta, run)) {
      meta.stamps.push(s.id)
      out.push(s.id)
    }
  return out
}

// ---------------------------------------------------------------- closures and the daily ride

export const closures = [
  'Prohraná sázka přidá 3 % stopy.',
  'V útočišti klesne stopa o 5 % míň.',
  'Každé ICE zasahuje o 1 silněji.',
  'Hackeři mají s sebou o jednoho strážce víc.',
  'Červená čára poplachu leží o stupeň níž.',
  'Bossové mají o 10 % víc integrity.',
  'Obyčejné ICE má o 8 % víc integrity.',
  'Posily chodí po dvou.',
  'V balíčku začínáš s Dluhem.',
  'Na konečné ti zmizí jen polovina stopy.',
]
/** The first arrival opens half of the closures to everybody. The rest has to be earned one by one. */
export const maxHard = (meta: Meta, who: Who) =>
  Math.min(closures.length, Math.max(WHO.some((w) => meta.hard[w] >= 0) ? 5 : 0, meta.hard[who] + 1))
export function dailyRide(day: string): { seed: number; who: Who; hard: number } {
  const seed = hash('denni:' + day)
  return { seed, who: WHO[seed % 4], hard: [0, 1, 1, 2, 3][(seed >>> 5) % 5] }
}

/** Everything that can be collected, for the counters in the book. */
export const library = {
  cards: () => Object.keys(CARDS).filter((k) => CARDS[k].type !== 'smeti' && k !== 'sepot'),
  mods: () => Object.keys(MODS).filter((k) => !k.startsWith('a_') && MODS[k].rare !== 'vec'),
}
