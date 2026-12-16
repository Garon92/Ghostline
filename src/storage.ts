import { newPulse } from './pulse.ts'
import { cooling, profiles } from './rig.ts'
import type { Mix } from './sound.ts'
import { newGame, SERVER_COUNT, type Game } from './game.ts'

// Each ruleset has its own save slot.
export const key = 'ghostline.game.v3'
export const playerPortraits = Array.from({ length: 14 }, (_, i) => i)
export interface Save {
  game: Game
  avatar: number
  sound: boolean
  mix?: Mix
  paused: boolean
  favorites: string[]
}
export function fresh(): Save {
  return { game: newGame(), avatar: 0, sound: false, paused: false, favorites: [] }
}

// Keep the last serialized snapshot for each window out of the save payload.
// Comparing it before writing prevents a stale autosave replacing a newer game.
const baselines = new WeakMap<Save, string | null>()
function remember(save: Save, raw: string | null) {
  baselines.set(save, raw)
  return save
}
export function restore(): Save | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return remember(fresh(), raw)
    const saved = JSON.parse(raw) as Save
    const game = saved.game
    if (
      game.version !== 3 ||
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
    game.pulse ??= newPulse(game)
    const rig = game.rig
    if (
      rig &&
      (!Object.hasOwn(profiles, rig.profile) ||
        !Number.isFinite(rig.heat) ||
        rig.heat < 0 ||
        rig.heat > 100 ||
        !Number.isInteger(rig.cooler) ||
        rig.cooler < 0 ||
        rig.cooler > cooling.length ||
        !Number.isInteger(rig.trips))
    )
      delete game.rig
    const archive = game.radioArchive
    if (
      archive &&
      (!Array.isArray(archive.recordings) || !archive.samples || !Number.isInteger(archive.lastSlot))
    )
      delete game.radioArchive
    return remember(
      {
        game,
        avatar: playerPortraits.includes(saved.avatar) ? saved.avatar : 0,
        sound: saved.sound,
        ...(saved.mix ? { mix: saved.mix } : {}),
        paused: saved.paused,
        favorites: saved.favorites ?? [],
      },
      raw,
    )
  } catch {
    return null
  }
}
export function write(snapshot: Save, previous = snapshot): boolean | 'stale' {
  try {
    if (baselines.has(previous) && localStorage.getItem(key) !== baselines.get(previous)) return 'stale'
    const raw = JSON.stringify(snapshot)
    localStorage.setItem(key, raw)
    remember(snapshot, raw)
    return true
  } catch {
    return false
  }
}
