import type { Game, Op } from './game.ts'
import { log } from './rivals.ts'
export const roles = [
  {
    name: 'Nomád',
    goal: 'různé servery',
    required: 4,
    value: (g: Game) => g.targets.filter((t) => !t.bot && t.visits > 0).length,
    bonus: 'Průnik o 20 % rychlejší',
  },
  {
    name: 'Sběrač hlasů',
    goal: 'uzavřené příběhy',
    required: 2,
    value: (g: Game) => g.life?.returned ?? 0,
    bonus: 'Dvojnásobný vliv z práce',
  },
  {
    name: 'Převozník',
    goal: 'výstupy z Propasti',
    required: 3,
    value: (g: Game) => g.deep?.wins ?? 0,
    bonus: '+2 tahy v každém patře',
  },
  {
    name: 'Vyjednavač',
    goal: 'využité laskavosti',
    required: 6,
    value: (g: Game) => g.life?.used ?? 0,
    bonus: 'Pozvánky trvají osm minut',
  },
  {
    name: 'Černý prapor',
    goal: 'dobyté čtvrti',
    required: 3,
    value: (g: Game) => g.clans?.wins ?? 0,
    bonus: 'O 30 % víc REP za operace',
  },
  {
    name: 'Mechanik',
    goal: 'vlastní ústředny',
    required: 2,
    value: (g: Game) => g.estate?.rooms.length ?? 0,
    bonus: 'Těžba na serverech +20 %',
  },
  {
    name: 'Kartograf',
    goal: 'studia na univerzitě',
    required: 3,
    value: (g: Game) => g.drive?.studies.length ?? 0,
    bonus: 'Stažení dat o 30 % rychlejší',
  },
  {
    name: 'Duch',
    goal: 'poražení hackeři',
    required: 8,
    value: (g: Game) => g.bots.filter((b) => b.defeated).length,
    bonus: 'Operace přidávají o 25 % méně stopy',
  },
  {
    name: 'Pod hladinou',
    goal: 'nejhlubší vybrané patro',
    required: 5,
    value: (g: Game) => g.deep?.deepest ?? 0,
    bonus: 'Trezory vynášejí o 15 % víc',
  },
  {
    name: 'Legenda',
    goal: 'celková reputace',
    required: 20000,
    value: (g: Game) => g.rep,
    bonus: 'Práce s daty vynáší o 25 % víc',
  },
] as const
export type Role = (typeof roles)[number]['name']
export function changeRole(g: Game, id: Role) {
  const r = roles.find((a) => a.name === id)
  if (!r || r.value(g) < r.required) return 'Tahle identita ještě není dostupná.'
  if (g.role === id) delete g.role
  else g.role = id
  log(g, 'info', g.role ? 'Identita · ' + id + ' · ' + r.bonus : 'Identita odložena.')
  return null
}
export function roleMods(g: Game, op: Op) {
  const r = g.role
  return {
    money: r === 'Pod hladinou' && op === 'drain' ? 1.15 : r === 'Legenda' && op === 'download' ? 1.25 : 1,
    heat: r === 'Duch' ? 0.75 : 1,
    rep: r === 'Černý prapor' ? 1.3 : 1,
    duration: r === 'Nomád' && op === 'breach' ? 0.8 : r === 'Kartograf' && op === 'download' ? 0.7 : 1,
  }
}
