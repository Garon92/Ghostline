import { newGame, type Game } from './game.ts'

export const key = 'ghostline.game.v2'
const previous = 'ghostline.game.v1'
export interface Save {
  game: Game
  avatar: number
  sound: boolean
  paused: boolean
  favorites: string[]
}
export function fresh(): Save {
  return { game: newGame(), avatar: 0, sound: false, paused: false, favorites: [] }
}

// GitHub Pages paths share a storage origin. Build a new world around the old
// player state, keeping running timers and any earned resources. Never alter v1.
interface LegacyGame extends Pick<
  Game,
  | 'seed'
  | 'serial'
  | 'name'
  | 'time'
  | 'bank'
  | 'money'
  | 'rep'
  | 'breaches'
  | 'shieldUntil'
  | 'trace'
  | 'tasks'
  | 'threat'
  | 'duel'
  | 'logs'
> {
  version: 1
  upgrades: Omit<Game['upgrades'], 'gpu'>
  targets: Pick<
    Game['targets'][number],
    'id' | 'accessUntil' | 'refillAt' | 'linkUntil' | 'traced' | 'downloaded'
  >[]
  bots: Pick<Game['bots'][number], 'id' | 'money' | 'rep' | 'nextAt' | 'grudge' | 'defeated' | 'retryAt'>[]
}
function migrate(old: LegacyGame): Game {
  const g = newGame(old.seed)
  for (const field of ['serial', 'time', 'bank', 'money', 'rep', 'trace', 'breaches', 'shieldUntil'] as const)
    g[field] = old[field]
  g.name = old.name
  Object.assign(g.upgrades, old.upgrades)
  for (const t of g.targets) {
    const from = old.targets.find((x) => x.id === t.id)
    if (!from) continue
    t.accessUntil = from.accessUntil
    t.refillAt = from.refillAt
    t.linkUntil = from.linkUntil
    t.traced = from.traced
    t.downloaded = from.downloaded
    if (from.traced || from.downloaded || from.accessUntil > 0 || from.refillAt > 0 || from.linkUntil > 0)
      t.visits = 1
  }
  for (const b of g.bots) {
    const from = old.bots.find((x) => x.id === b.id)
    if (!from) {
      b.nextAt += g.time
      continue
    }
    b.rep = from.rep
    b.money = from.money
    const target = g.targets.find((t) => t.id === b.id)!
    target.loot = Math.min(target.loot, b.money)
    b.nextAt = from.nextAt
    b.grudge = from.grudge
    b.retryAt = from.retryAt ?? 0
    b.defeated = from.defeated ?? false
  }
  g.safeUntil += g.time
  g.tasks = old.tasks
  g.duel = old.duel ?? null
  g.threat = old.threat
  g.logs = old.logs.filter((l) => !/\bmis[eíi]\b|vítězství/iu.test(l.text)).slice(0, 119)
  g.logs.unshift({
    id: ++g.serial,
    time: g.time,
    tone: 'success',
    text: 'Tvůj počítač a prostředky jsou připravené ve volné hře.',
  })
  return g
}
export function restore(): Save | null {
  try {
    const raw = localStorage.getItem(key) ?? localStorage.getItem(previous)
    if (!raw) return fresh()
    const saved = JSON.parse(raw) as Omit<Save, 'game'> & { game: Game | LegacyGame }
    const g = saved.game
    if (
      ![1, 2].includes(g.version) ||
      !g.targets.length ||
      !g.bots.length ||
      !g.upgrades ||
      !Array.isArray(g.tasks) ||
      !Array.isArray(g.logs) ||
      !Number.isFinite(g.time)
    )
      return null
    const game = g.version === 1 ? migrate(g) : g
    if (
      game.bots.length !== 100 ||
      game.targets.length !== 148 ||
      !game.soldSamples ||
      game.tasks.some((t) => !Number.isFinite(t.end) || t.end <= game.time)
    )
      return null
    return {
      game,
      avatar: [0, 13, 14, 15, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113].includes(saved.avatar)
        ? saved.avatar
        : 0,
      sound: saved.sound,
      paused: saved.paused,
      favorites: saved.favorites ?? [],
    }
  } catch {
    return null
  }
}
export function write(snapshot: Save) {
  try {
    localStorage.setItem(key, JSON.stringify(snapshot))
    return true
  } catch {
    return false
  }
}
