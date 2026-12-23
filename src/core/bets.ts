import { complete } from './dive.ts'
import type { Bet, Dive, GoalKind } from './types.ts'

// Sázky: a side condition of a dive with a price of its own. Losing one costs nothing, so the only
// question is always how much the player wants to risk for it.

export interface BetDef {
  name: string
  text: (n: number) => string
  /** The number in the condition, by line. */
  n: [number, number, number]
  /** Which goals leave the condition open. */
  fits?: (goal: GoalKind) => boolean
  /** It can no longer be won. */
  lost?: (d: Dive, n: number) => boolean
  /** It would pay if the player disconnected now. */
  won: (d: Dive, n: number) => boolean
  /** A few words on how it stands. */
  now?: (d: Dive, n: number) => string
}
const data = (d: Dive) => d.nodes.filter((x) => x.k === 'data')

export const BETS: Record<string, BetDef> = {
  ticho: {
    name: 'Beze stopy',
    text: (n) => (n ? `Přiber za celý ponor nejvýš ${n} % stopy.` : 'Nepřiber ani jedno procento stopy.'),
    n: [0, 4, 8],
    lost: (d, n) => d.sum.stopa > n,
    won: () => true,
    now: (d) => `zatím ${d.sum.stopa} %`,
  },
  cisto: {
    name: 'Čistý stůl',
    text: () => 'Odpoj se, až v síti nezbude žádné ICE.',
    n: [0, 0, 0],
    won: (d) => !d.ice.length,
    now: (d) => (d.ice.length ? `zbývá ${d.ice.length}` : 'síť je prázdná'),
  },
  holub: {
    name: 'Holubičí povaha',
    text: (n) => (n ? `Znič nejvýš ${n} ICE.` : 'Neznič žádné ICE.'),
    n: [0, 1, 1],
    fits: (g) => g !== 'posel',
    lost: (d, n) => d.sum.zabito > n,
    won: () => true,
    now: (d, n) => (n ? `zničeno ${d.sum.zabito} z ${n}` : 'zatím žádné'),
  },
  bajt: {
    name: 'Do posledního bajtu',
    text: () => 'Vyber všechny datové sklady.',
    n: [0, 0, 0],
    lost: (d) => data(d).some((x) => x.robbed),
    won: (d) => data(d).every((x) => x.done),
    now: (d) => `zbývá ${data(d).filter((x) => !x.done).length}`,
  },
  uspora: {
    name: 'Úsporný režim',
    text: (n) => `Spusť nejvýš ${n} programů.`,
    n: [10, 11, 13],
    lost: (d, n) => d.sum.programy > n,
    won: () => true,
    now: (d, n) => `${d.sum.programy} z ${n}`,
  },
  dvojice: {
    name: 'Jednou ranou',
    text: () => 'Znič dvě ICE v jednom tahu.',
    n: [0, 0, 0],
    won: (d) => !!d.bet?.hit,
    now: (d) => (d.bet?.hit ? 'hotovo' : 'zatím ne'),
  },
  zpatky: {
    name: 'Zpáteční jízdenka',
    text: () => 'Splň cíl a odpoj se až zpátky na vstupu.',
    n: [0, 0, 0],
    fits: (g) => g !== 'pasazer',
    won: (d) => d.pos === 0,
    now: (d) => (d.pos ? 'daleko od vstupu' : 'na vstupu'),
  },
  cervena: {
    name: 'Do červených',
    text: (n) => `Zůstaň v síti, dokud poplach nedosáhne ${n}.`,
    n: [7, 8, 8],
    lost: () => false,
    won: (d, n) => d.poplach >= n,
    now: (d, n) => `poplach ${d.poplach} z ${n}`,
  },
}
/** 'live' may still go either way, 'won' pays right now, 'lost' is over. */
export function betState(d: Dive, b: Bet | undefined = d.bet): 'live' | 'won' | 'lost' {
  if (!b) return 'lost'
  const def = BETS[b.k]
  if (def.lost?.(d, b.n)) return 'lost'
  return complete(d) && def.won(d, b.n) ? 'won' : 'live'
}
