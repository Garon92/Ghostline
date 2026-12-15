import { newGame, type Game } from './game'

export const key = 'ghostline.game.v1'
export interface Save {
  game: Game
  avatar: number
  sound: boolean
  paused: boolean
}
export function fresh(): Save {
  return { game: newGame(), avatar: 0, sound: false, paused: false }
}
export function restore(): Save | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fresh()
    const saved = JSON.parse(raw) as Save
    const { game: g } = saved
    if (
      g.version !== 1 ||
      !g.targets.length ||
      !g.missions.length ||
      !g.bots.length ||
      !g.logs ||
      !g.upgrades ||
      !Array.isArray(g.tasks)
    )
      return null
    return saved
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
