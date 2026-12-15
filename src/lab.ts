import type { Game } from './game.ts'
import { categories, stock, consumeSamples, type Category } from './exchange.ts'

export const blueprints = [
  {
    id: 'echo',
    title: 'Echo',
    effect: '+50 % k odměně za stažení dat',
    materials: ['Archiv', 'Trezor'],
    cost: 650,
    seconds: 40,
  },
  {
    id: 'veil',
    title: 'Závoj',
    effect: '−30 % k nárůstu stopy na serverech',
    materials: ['Úkryt', 'Prestiž'],
    cost: 800,
    seconds: 60,
  },
  {
    id: 'pulse',
    title: 'Pulz',
    effect: '+50 % k výnosu všech těžeb',
    materials: ['Těžba', 'Rozcestník'],
    cost: 1000,
    seconds: 80,
  },
] as const
export type Blueprint = (typeof blueprints)[number]
export type ModuleId = Blueprint['id']
export interface LabState {
  installed: ModuleId | null
  unlocked: ModuleId[]
  project?: { id: ModuleId; until: number }
}
export const activeModule = (g: Game) => g.lab?.installed ?? null
export const resources = (recipe: Blueprint): Category[] =>
  recipe.materials.map((id) => categories.find((c) => c.id === id)!)
export function research(g: Game, id: ModuleId) {
  const b = blueprints.find((b) => b.id === id)
  if (!b || g.lab?.unlocked.includes(id)) return 'Modul už máš nebo neexistuje.'
  if (g.lab?.project) return 'Nejdřív musí doběhnout současný výzkum.'
  if (g.money < b.cost) return 'V peněžence nemáš dost peněz.'
  const materials = resources(b)
  // Each recipe uses one unit from each of two distinct free inventories.
  if (materials.some((c) => stock(g, c.id) < 1)) return 'Chybí ti volné vzorky dat.'
  for (const c of materials) consumeSamples(g, c, 1)
  g.money -= b.cost
  const lab = (g.lab ??= { installed: null, unlocked: [] })
  lab.project = { id, until: Math.ceil(g.time + b.seconds) }
  record(g, 'Výzkum modulu ' + b.title + ' zahájen. −$' + b.cost + ' a dva vzorky.')
  return null
}
function record(g: Game, text: string) {
  g.logs.unshift({ id: ++g.serial, time: g.time, tone: 'info', text })
  if (g.logs.length > 120) g.logs.pop()
}
export function tickLab(g: Game) {
  const lab = g.lab
  if (!lab?.project || lab.project.until > g.time) return
  const { id } = lab.project
  lab.unlocked.push(id)
  delete lab.project
  record(
    g,
    'Modul ' + blueprints.find((b) => b.id === id)!.title + ' je připravený. V softwaru ho můžeš zapojit.',
  )
}
export function equip(g: Game, id: ModuleId | null) {
  if (!g.lab || (id && !g.lab.unlocked.includes(id))) return 'Nejdřív dokonči výzkum.'
  if (g.tasks.length) return 'Počkej na dokončení aktivních procesů.'
  g.lab.installed = id
  record(g, id ? 'Zapojen modul ' + blueprints.find((b) => b.id === id)!.title + '.' : 'Modul odpojen.')
  return null
}
