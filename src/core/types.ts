import type { Rng } from './rng.ts'

export type Who = 'zero' | 'koi' | 'panther' | 'echo'
/** útok, trik, proces (stays for the whole dive), smetí (junk pushed in by ICE) */
export type CardType = 'utok' | 'trik' | 'proces' | 'smeti'
/** 0 starter, 1 common, 2 uncommon, 3 rare */
export type Rarity = 0 | 1 | 2 | 3

/** One copy of a program. `cost` overrides the printed cost for the current turn. */
export interface Card {
  id: number
  k: string
  up: number
  cost?: number
  /** Made during a dive. Never returns to the deck. */
  temp?: boolean
  /** Prchavý: disappears when it is still in hand at the end of the turn. */
  eth?: boolean
}

export type NodeKind = 'vstup' | 'uzel' | 'data' | 'rele' | 'stin' | 'senzor' | 'jadro' | 'zaznam' | 'cistic' | 'spac' | 'klic' | 'vychod'
export interface NetNode {
  id: number
  x: number
  y: number
  layer: number
  k: NodeKind
  /** Work left before the node hands over its content. */
  need: number
  value: number
  done?: boolean
  door?: boolean
  miner?: boolean
  trap?: number
  flood?: boolean
  seen?: boolean
  /** Emptied by ICE, so the content is gone for good. */
  robbed?: boolean
}
export interface Link {
  a: number
  b: number
  /** Remaining turns of an interruption. */
  cut: number
  /** Extra cost of a web. */
  web: number
  made?: boolean
}

export type Status = 'vir' | 'zmraz' | 'trhlina' | 'ruseni' | 'vykon' | 'korist' | 'zmateni'
export type Intent =
  | { t: 'hit'; dmg: number; r: number; times?: number; push?: boolean; steal?: number }
  | { t: 'mark'; nodes: number[]; dmg: number }
  | { t: 'chase'; steps: number; dmg: number; times?: number; junk?: string; push?: boolean }
  | { t: 'blink'; node: number }
  | { t: 'guard'; armor: number; r: number }
  | { t: 'heal'; amount: number; to: number }
  | { t: 'alarm'; n: number }
  | { t: 'spawn'; kind: string; n: number }
  | { t: 'lock'; link: number }
  | { t: 'web'; link: number; dmg: number }
  | { t: 'charge'; text: string }
  | { t: 'buff'; n: number; armor?: number }
  | { t: 'junk'; card: string; n: number; dmg: number; r: number }
  | { t: 'grab'; node: number; steps: number }
  | { t: 'dark'; nodes: number[]; dmg: number }
  | { t: 'train'; rows: number[]; dmg: number }
  /** One step towards the way out. */
  | { t: 'run'; to: number }
  | { t: 'none' }

export interface Ice {
  uid: number
  k: string
  node: number
  hp: number
  max: number
  armor: number
  st: Partial<Record<Status, number>>
  intent: Intent
  /** Commanders can do two things in one turn. */
  also?: Intent
  /** Pattern position and similar private memory. */
  mem: Record<string, number>
  asleep?: boolean
  /** Set on guards and bosses run by one of the hundred hackers. */
  hacker?: string
}
export interface Decoy {
  uid: number
  node: number
  hp: number
  /** A person on the way out. ICE treats them like any other target. */
  guest?: boolean
  /** Walks one node behind the player. */
  trail?: boolean
  max?: number
}
/** A helper which the network has announced. It comes in at the end of the turn after `t`. */
export interface Arrival {
  k: string
  node: number
  t: number
}
/** A side condition with a price. It costs nothing to lose it. */
export interface Bet {
  k: string
  n: number
  /** Effect code of the reward. */
  pay: string
  /** Set by conditions which are met once and for all. */
  hit?: boolean
}

export type GoalKind = 'jadro' | 'klice' | 'vymaz' | 'prenos' | 'pasazer' | 'posel' | 'boss'
export interface Goal {
  k: GoalKind
  need: number
  done: number
  /** The turn in which it was met. */
  turn?: number
}
export interface Loot {
  money: number
  memories: number
  scripts: number
  files: string[]
}

/** Card selection requested by a program. The dive waits for an answer. */
export interface Ask {
  from: 'hand' | 'used' | 'draw'
  text: string
  act: 'vratit' | 'nahrat' | 'vylepsit' | 'smazat' | 'kopie' | 'nahoru'
  n: number
  skip?: boolean
}

export type Ev =
  | { e: 'turn'; n: number }
  | { e: 'ice'; n: number }
  | { e: 'jump'; from: number; to: number; how: 'skok' | 'vratka' | 'krok' }
  | { e: 'play'; k: string; target?: number; kind: string }
  | { e: 'hit'; uid: number; n: number; armor: number; dead?: boolean; from?: number; src?: string }
  | { e: 'hurt'; n: number; block: number; by?: number; node: number; miss?: boolean; heat?: boolean }
  | { e: 'decoyhit'; node: number; n: number; by: number; dead?: boolean; guest?: boolean }
  | { e: 'move'; uid: number; path: number[] }
  | { e: 'spawn'; uid: number; node: number; k: string; hp: number }
  | { e: 'die'; uid: number; node: number; k: string }
  | { e: 'block'; n: number }
  | { e: 'icearmor'; uid: number; n: number }
  | { e: 'iceheal'; uid: number; n: number }
  | { e: 'status'; uid?: number; k: string; n: number }
  | { e: 'link'; i: number; k: 'cut' | 'made' | 'web' | 'open' }
  | { e: 'node'; id: number; k: 'door' | 'miner' | 'trap' | 'decoy' | 'boom' | 'flood' }
  | { e: 'loot'; node: number; k: NodeKind; n: number }
  | { e: 'work'; node: number; left: number }
  | { e: 'goal'; done: number; need: number }
  | { e: 'alarm'; n: number; level: number }
  | { e: 'heal'; n: number }
  | { e: 'takty'; n: number }
  | { e: 'shuffle' }
  | { e: 'mod'; k: string }
  | { e: 'mark'; nodes: number[]; uid: number }
  | { e: 'blast'; nodes: number[]; uid: number; train?: boolean }
  | { e: 'say'; uid: number; text: string }
  | { e: 'call'; node: number; k: string }
  | { e: 'stop'; node: number }
  /** A messenger has slipped out. */
  | { e: 'away'; uid: number; node: number }
  | { e: 'halt' }
  | { e: 'guest'; k: 'vzhuru' | 'jde' | 'zasah' | 'ztracen' | 'doma'; node: number }
  | { e: 'end'; result: Result }

export type Result = '' | 'splneno' | 'utek' | 'odhalen'
export interface Player {
  vykon: number
  neviditelnost: number
  rozbeh: number
  teplo: number
  ozvena: number
  ruseni: number
  trhlina: number
  minuti: number
  /** Granted at the start of the next turn. */
  takty: number
  lizni: number
  skoky: number
}

export interface Dive {
  rng: Rng
  act: number
  who: Who
  turn: number
  result: Result
  nodes: NetNode[]
  links: Link[]
  ice: Ice[]
  decoys: Decoy[]
  pos: number
  takty: number
  taktyMax: number
  skoky: number
  skokyMax: number
  drawN: number
  hand: Card[]
  draw: Card[]
  used: Card[]
  gone: Card[]
  kryti: number
  stopa: number
  poplach: number
  /** Helpers on their way in. */
  next: Arrival[]
  p: Player
  powers: [string, number][]
  mods: string[]
  /** Module counters. They persist through the whole ride. */
  mem: Record<string, number>
  rule: string
  goal: Goal
  /** The stored person of a rescue, empty for a stranger. */
  guest?: string
  bet?: Bet
  loot: Loot
  /** Recorded programs which return as free copies next turn. */
  tape: [string, number][]
  ask: Ask[]
  /** Counters for the current turn. */
  now: {
    skoky: number
    programy: number
    utoky: number
    triky: number
    zabito: number
    vratka: number
    stazeno: number
    znovu: number
    /** Hits which went through a ghost. */
    duch: number
  }
  /** The last program which can be recorded. */
  last?: [string, number]
  /** Counters for the whole dive. */
  sum: { skoky: number; programy: number; zabito: number; stopa: number; utoky: number }
  bonus: number
  x: number
  uid: number
  boss: string
  /** Difficulty step (výluka). */
  hard: number
  /** Lines ridden past the last lamp. ICE grows with each of them. */
  loop: number
  /** ICE also grows from stop to stop of one line. Saves from older versions do not know it. */
  grow?: number
  /** The turn in which the clock was stopped. It works once in a dive. */
  halted?: number
  /** Who found the player. */
  killer?: string
  /** Animation feed. Null while the engine is only thinking. */
  out: Ev[] | null
  /** Damage by source during a forecast. */
  tally?: Record<number, number>
}

export interface PlayCtx {
  d: Dive
  c: Card
  /** ICE uid, node id or link index, by the target kind. */
  t: number
  /** Printed number at this index for the current version of the program. */
  n: (i: number) => number
}
export interface CardDef {
  name: string
  who: Who | '*'
  type: CardType
  rare: Rarity
  cost: [number, number] // −1 means X
  n?: [number, number][]
  target?: 'ice' | 'uzel' | 'linka'
  /** Distance limit for the target. */
  r?: [number, number]
  /** z = damage, k = krytí, plain index otherwise. */
  text: string
  textUp?: string
  /** Smaže se. */
  ex?: [boolean, boolean]
  keep?: boolean
  eth?: boolean
  start?: boolean
  icon: string
  ok?: (d: Dive, t: number, c: Card) => boolean
  play?: (x: PlayCtx) => void
  dead?: boolean
}

export interface Hooks {
  start?(d: Dive, n: number): void
  turn?(d: Dive, n: number): void
  end?(d: Dive, n: number): void
  card?(d: Dive, n: number, c: Card, def: CardDef): void
  jump?(d: Dive, n: number, from: number, to: number, door: boolean): void
  /** The first landing on a node in this dive. */
  fresh?(d: Dive, n: number, node: number): void
  kill?(d: Dive, n: number, ice: Ice): void
  /** Changes incoming trace after cover. */
  hurt?(d: Dive, n: number, amount: number): number
  took?(d: Dive, n: number, amount: number, by?: Ice): void
  /** Changes an outgoing attack before cracks and armour. */
  dmg?(d: Dive, n: number, amount: number, ice: Ice, far: number, card?: Card): number
  loot?(d: Dive, n: number, node: NetNode): void
  decoy?(d: Dive, n: number, node: number): void
  shuffle?(d: Dive, n: number): void
  gone?(d: Dive, n: number): void
  win?(d: Dive, n: number): void
}
export interface PowerDef extends Hooks {
  name: string
  text: (n: number) => string
}
export interface ModDef extends Hooks {
  name: string
  text: string
  lore?: string
  rare: 'start' | 1 | 2 | 3 | 'boss' | 'dar' | 'vec'
  icon: string
  who?: Who
  /** Would work against the way this character plays. */
  not?: Who
  /** Shows a counter on the module. */
  count?: number
}
export interface RuleDef extends Hooks {
  name: string
  text: string
  tone: 'dobre' | 'zle' | 'oboji'
  setup?(d: Dive): void
  after?(d: Dive): void
  pay?: number
}
export interface IceDef {
  name: string
  desc: string
  hp: [number, number, number]
  plan: (d: Dive, i: Ice) => Intent | [Intent, Intent]
  /** Wakes when the player comes this close. */
  sleep?: number
  /** Returned to whoever strikes it. */
  thorns?: (d: Dive, i: Ice) => number
  hit?: (d: Dive, i: Ice, amount: number) => void
  born?: (d: Dive, i: Ice) => void
  die?: (d: Dive, i: Ice) => void
  after?: (d: Dive, i: Ice) => void
  /** Keeps armour between turns. */
  solid?: boolean
  rank?: 'elita' | 'boss'
  icon: string
  /** What the player should know about it right now. */
  note?: (d: Dive, i: Ice) => string | undefined
}
