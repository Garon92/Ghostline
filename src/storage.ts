import { newGame, SERVER_COUNT, type Game } from './game.ts'

// A separate slot keeps games from the smaller network untouched.
export const key = 'ghostline.game.v2.city'
export const playerPortraits = Array.from({ length: 14 }, (_, i) => i)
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

export function restore(): Save | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fresh()
    const saved = JSON.parse(raw) as Save
    const game = saved.game
    if (
      game.version !== 2 ||
      !game.upgrades ||
      !Array.isArray(game.tasks) ||
      !Array.isArray(game.logs) ||
      !Number.isFinite(game.time) ||
      game.bots.length !== 100 ||
      game.targets.length !== SERVER_COUNT + game.bots.length ||
      !game.soldSamples ||
      game.tasks.some((t) => !Number.isFinite(t.end) || t.end <= game.time)
    )
      return null
    return {
      game,
      avatar: playerPortraits.includes(saved.avatar) ? saved.avatar : 0,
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
