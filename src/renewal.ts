import type { Game, Target, Task } from './game.ts'
import { city } from './catalog.ts'
import { log } from './rivals.ts'
import { letters, type Bloc } from './letters.ts'

export const streets = [...new Set(city.map((t) => t.district))]
export type Renewal = Record<string, Bloc>
export const projects = [
  {
    name: 'Veřejný archiv',
    effect: 'Při stažení získáš druhý vzorek stejného druhu.',
    ending:
      'Dlouho po ránu se na stěnách domů střídají fotografie. Vrátili jste lidem jména. Uprostřed každé skupiny zůstalo jedno místo prázdné.',
  },
  {
    name: 'Azyl',
    effect: 'Místní hlídky tě pustí bez dohody. Potřebuješ jen správný dekodér.',
    ending:
      'Kdo chce, může zmizet. Na zvoncích nejsou jména. Když v noci zabloudíš, někdo ti za oknem vždycky rozsvítí.',
  },
  {
    name: 'Družstvo',
    effect: 'Každý výběr z trezoru pošle dalších 20 % do Centrálu.',
    ending:
      'V prvním ranním spoji stojí dělníci s papírovými kelímky. Všechny směny dostaly zaplaceno. Na účtu města zbyl jediný dolar. Pořád mění majitele.',
  },
]
export const lit = (g: Game) => (g.renewal ? Object.keys(g.renewal).length : 0)
export const buildPrice = (n: number) => 5000 * (n + 1) + 350 * n * n
export function neighborhood(g: Game, t: Target) {
  return t.district ? g.renewal?.[t.district] : undefined
}
// The last answer determines which service the residents will sponsor.
// Read evidence from its source, so a sale or a lost link invalidates a
// stale offer. Never spend the recording, the relic or a map defense.
export function outreach(g: Game, district: string) {
  const life = g.life,
    zone = streets.indexOf(district)
  if (zone < 0 || !life || g.renewal?.[district] !== undefined) return
  const chapter = life.archive.find((a) => letters[a.story]?.place === district)
  if (!chapter) return
  const caller = g.bots.find((b) => b.id === chapter.caller)
  if (!caller) return
  const local = g.pulse?.boards[zone]?.links.find((l) => l.partner === caller.id)
  const record = g.targets.find(
    (t) => t.district === district && t.witness === caller.id && t.usedRecord === 'tip',
  )
  const proof = local
    ? 'Sdílený spoj · ' + g.targets.find((t) => t.id === local.site)?.name
    : record
      ? 'Utajený záznam · ' + record.name
      : g.auction?.owned[zone]
        ? 'Předmět ze čtvrti'
        : g.radioArchive?.recordings.some((r) => r.district === district)
          ? 'Místní nahrávka'
          : undefined
  const favors = life.favors[caller.id] ?? 0
  return {
    district,
    caller,
    favors,
    proof,
    story: letters[chapter.story],
    type: chapter.ending,
    ready: !!proof && favors > 0,
  }
}
export function buildTogether(g: Game, district: string, id: string, type: Bloc) {
  const backing = outreach(g, district)
  if (!backing?.ready || backing.caller.id !== id || backing.type !== type) return 'Tato nabídka už neplatí.'
  const err = build(g, district, type, 0, true)
  if (err) return err
  g.life!.favors[id]--
  g.life!.used++
  log(
    g,
    'success',
    backing.caller.name + ' · ' + projects[type].name + ' pro ' + district + ' · −1 laskavost.',
  )
  return null
}
// Reconfiguring an existing investment is free. The first dawn is a permanent
// snapshot, so changing a building later never rewrites the player's history.
export function rebuildCity(g: Game, district: string, type: Bloc, quote: number) {
  return build(g, district, type, quote, false)
}
function build(g: Game, district: string, type: Bloc, quote: number, funded: boolean) {
  const n = lit(g)
  if (!streets.includes(district) || ![0, 1, 2].includes(type)) return 'Neznámá čtvrť nebo projekt.'
  const previous = g.renewal?.[district]
  if (previous === type) return 'Tahle budova tu už stojí.'
  const cost = !funded && previous === undefined ? buildPrice(n) : 0
  if (cost !== quote || g.money < cost) return 'Ověř cenu a zůstatek peněženky.'
  g.money -= cost
  const buildings = (g.renewal ??= {})
  buildings[district] = type
  log(g, 'success', district + ' · ' + projects[type].name + ' otevírá dveře.')
  if (lit(g) === streets.length && !g.dawn) {
    const votes = projects.map((_, i) => Object.values(buildings).filter((a) => a === i).length)
    g.dawn = { at: g.time, founder: g.name, final: district, votes }
    log(g, 'success', 'První úsvit. Všech 29 čtvrtí svítí. Město žije dál.')
  }
  return null
}
export function payoff(g: Game, t: Target, task: Task) {
  const v = neighborhood(g, t)
  if (v === 0 && task.op === 'download') {
    t.downloads++
    log(g, 'info', t.district + ' · archiv přidal další vzorek.')
  }
  if (v === 2 && task.op === 'drain') {
    const dividend = Math.floor(task.money / 5)
    g.bank += dividend
    log(g, 'info', t.district + ' · družstvo ukládá $' + dividend + ' do Centrálu.')
  }
}
