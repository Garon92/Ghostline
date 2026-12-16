import type { Game, Op, Target } from './game.ts'
import { log } from './rivals.ts'
import type { Bloc } from './letters.ts'

// The constitution outlives governments. Each lane changes how two parts
// of the sandbox interact. Amendments have no cash cost or cooldown.
export const laws = [
  {
    title: 'Městská síť',
    names: ['Čítárny', 'Právo úkrytu', 'Směnárny'],
    effects: [
      'První průnik na nový server rovnou zpřístupní záznamy jeho kontaktu. Získáš jednu laskavost.',
      'Smazání stop na serveru prodlouží štít o 12 sekund.',
      'Po prvním průniku dostaneš do Centrálu $150 za každou úroveň serveru.',
    ],
  },
  {
    title: 'Podzemní doprava',
    names: ['Podzemní archiv', 'Noční spoje', 'Nákladní výtah'],
    effects: [
      'Výstup z Propasti přidá 25 REP za každé překonané patro a 6 hlasů Paměti.',
      'Výstup z Propasti otevře pozvánku na všechny hlídané servery do úrovně překonaného patra na tři minuty.',
      'Při výběru nákladu jde dalších 20 % jeho ceny do Centrálu.',
    ],
  },
  {
    title: 'Společná půda',
    names: ['Svobodné školy', 'Tichá dohoda', 'Sdílená síť'],
    effects: [
      'Každé stažení dat posune o pět sekund právě probíhající výzkum v laboratoři nebo na univerzitě.',
      'Kontakty, kterým zbývá alespoň jedna laskavost, pustí hráče přes svou hlídku.',
      'Po otevření trezoru se těžba na ostatních serverech prodlouží o 10 s, nejvýš na dvě minuty od teď.',
    ],
  },
] as const
export type Charter = (Bloc | null)[]
export const milestones = [1, 3, 6] as const
export function amend(g: Game, lane: number, side: Bloc) {
  const l = g.life
  if (
    !l ||
    !Number.isInteger(lane) ||
    !laws[lane] ||
    l.round <= milestones[lane] ||
    ![0, 1, 2].includes(side)
  )
    return 'Tahle změna ještě není dostupná.'
  const constitution = (g.charter ??= [null, null, null])
  constitution[lane] = side
  log(g, 'info', laws[lane].title + ' · ' + laws[lane].names[side] + '.')
  return null
}
export function lawJob(g: Game, t: Target, op: Op) {
  const c = g.charter,
    l = g.life
  if (!l || !c) return
  if (op === 'breach' && !t.visits) {
    if (c[0] === 0 && t.witness) l.favors[t.witness] = Math.min(5, (l.favors[t.witness] ?? 0) + 1)
    if (c[0] === 2) g.bank += 150 * t.level
  }
  if (c[0] === 1 && op === 'erase') g.shieldUntil = Math.max(g.time, g.shieldUntil) + 12
  if (c[2] === 0 && op === 'download') {
    if (g.lab?.project) g.lab.project.until = Math.max(Math.floor(g.time) + 1, g.lab.project.until - 5)
    if (g.drive?.project) g.drive.project.end = Math.max(Math.floor(g.time) + 1, g.drive.project.end - 5)
  }
  if (c[2] === 2 && op === 'drain') {
    for (const node of g.targets)
      if (node !== t && node.linkUntil > g.time && node.linkUntil < g.time + 120)
        node.linkUntil = Math.min(g.time + 120, node.linkUntil + 10)
  }
}
export function lawExit(g: Game, depth: number, amount: number) {
  const l = g.life
  if (!l || !g.charter) return
  switch (g.charter[1]) {
    case 0:
      g.rep += 25 * depth
      l.votes[0] += 6
      l.player[0] += 6
      break
    case 1:
      for (const b of g.bots) {
        const t = g.targets.find((t) => t.id === b.holding)
        if (t && t.level <= depth) t.invitedUntil = Math.max(t.invitedUntil ?? 0, g.time + 180)
      }
      break
    case 2:
      g.bank += Math.floor(amount / 5)
  }
}
