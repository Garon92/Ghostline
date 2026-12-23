import { afflict, cool, cover, draw, extract, free, gain, iceAt, iceBy, land, near, raise, reach, ask, skim, status, wound } from './dive.ts'
import { decoy } from './cards.ts'
import type { Dive } from './types.ts'

/** One use, no cost. The player carries a few of them between stations. */
export interface ScriptDef {
  name: string
  text: string
  /** The text with the numbers of one line, when they grow along the way. */
  now?: (act: number) => string
  icon: string
  target?: 'ice' | 'uzel'
  r?: number
  ok?: (d: Dive, t: number) => boolean
  use: (d: Dive, t: number) => void
}
const by = (d: Dive, a: [number, number, number]) => a[d.act - 1]
const VYBOJ: [number, number, number] = [12, 18, 26]

export const SCRIPTS: Record<string, ScriptDef> = {
  kofein: { name: 'Kofein', text: '+2 takty.', icon: 'Coffee', use: (d) => gain(d, 2) },
  kour: {
    name: 'Kouřovka',
    text: '*Neviditelnost* do příštího tahu.',
    icon: 'Cloud',
    use: (d) => status(d, 'neviditelnost', 1),
  },
  vyboj: {
    name: 'Výboj',
    text: 'Zásah 12 všemu ICE do vzdálenosti 2. Na lince B 18, na lince C 26.',
    now: (act) => `Zásah ${VYBOJ[act - 1]} všemu ICE do vzdálenosti 2.`,
    icon: 'Zap',
    ok: (d) => near(d, 2).length > 0,
    use: (d) => near(d, 2).forEach((i) => wound(d, i, by(d, VYBOJ), 'vyboj')),
  },
  dusik: {
    name: 'Tekutý dusík',
    text: '*Zmrazí* ICE do vzdálenosti 3.',
    icon: 'Snowflake',
    target: 'ice',
    r: 3,
    use: (d, t) => afflict(d, iceBy(d, t)!, 'zmraz', 1),
  },
  naplast: {
    name: 'Náplast',
    text: '−12 % stopy.',
    icon: 'Bandage',
    ok: (d) => d.stopa > 0,
    use: (d) => cool(d, 12),
  },
  klic: {
    name: 'Zlatý klíč',
    text: 'Dokonči stahování na uzlu, kde stojíš. I jádro.',
    icon: 'KeyRound',
    ok: (d) => !d.nodes[d.pos].done && d.nodes[d.pos].need > 0 && !(d.nodes[d.pos].k === 'jadro' && d.goal.k !== 'jadro'),
    use: (d) => {
      const n = d.nodes[d.pos]
      while (n.need > 0 && !n.done) extract(d, n)
    },
  },
  jizdenka: {
    name: 'Jízdenka',
    text: 'Skoč na kterýkoli volný uzel v síti.',
    icon: 'Ticket',
    target: 'uzel',
    r: 99,
    ok: (d, t) => t < 0 || free(d, t),
    use: (d, t) => land(d, t, 'krok'),
  },
  identita: {
    name: 'Falešná identita',
    text: 'Postav na uzel do vzdálenosti 2 *klam*. Vydrží 20.',
    icon: 'IdCard',
    target: 'uzel',
    r: 2,
    ok: (d, t) => t < 0 || !iceAt(d, t),
    use: (d, t) => decoy(d, t, 20),
  },
  adrenalin: { name: 'Adrenalin', text: 'Lízni 3.', icon: 'Syringe', use: (d) => draw(d, 3) },
  koroze: {
    name: 'Koroze',
    text: '*Vir* 9 na ICE do vzdálenosti 3.',
    icon: 'Biohazard',
    target: 'ice',
    r: 3,
    use: (d, t) => afflict(d, iceBy(d, t)!, 'vir', 9),
  },
  pancir: { name: 'Pancíř', text: '16 *krytí*.', icon: 'ShieldPlus', use: (d) => cover(d, 16) },
  vypinac: { name: 'Hlavní vypínač', text: '*Poplach* klesne o 3.', icon: 'Power', use: (d) => raise(d, -3) },
  kopirka: {
    name: 'Kopírka',
    text: 'Vezmi do ruky *prchavou* kopii programu, který držíš.',
    icon: 'Copy',
    ok: (d) => d.hand.length > 0 && d.hand.length < 10,
    use: (d) => ask(d, { from: 'hand', act: 'kopie', n: 1, text: 'Který program okopíruješ?' }),
  },
  zesilovac: {
    name: 'Zesilovač',
    text: '*Výkon* +3 do konce ponoru.',
    icon: 'AudioLines',
    use: (d) => status(d, 'vykon', 3),
  },
}
export function scriptTargets(d: Dive, k: string): number[] {
  const s = SCRIPTS[k]
  if (d.result || d.ask.length) return []
  if (!s.target) return !s.ok || s.ok(d, -1) ? [-1] : []
  const map = reach(d, d.pos, true)
  const list =
    s.target === 'ice'
      ? d.ice.filter((i) => map[i.node] >= 0 && map[i.node] <= s.r!).map((i) => i.uid)
      : d.nodes.filter((n) => n.id !== d.pos && (s.r! > 50 || (map[n.id] >= 0 && map[n.id] <= s.r!))).map((n) => n.id)
  return s.ok ? list.filter((t) => s.ok!(d, t)) : list
}
export function runScript(d: Dive, k: string, t = -1): string | null {
  if (!scriptTargets(d, k).includes(t)) return SCRIPTS[k].target ? 'Tady ten skript nezabere.' : 'Teď by nic neudělal.'
  d.out?.push({ e: 'play', k, target: t, kind: 'skript' })
  SCRIPTS[k].use(d, t)
  skim(d)
  return null
}
