import { useSyncExternalStore } from 'react'
import { remember, type Outcome } from '../core/meta.ts'
import type { Run } from '../core/run.ts'
import { BEFORE, KEY, freshSave, parse, type Save, type Settings } from './save.ts'

export { KEY, freshSave, type Save, type Settings } from './save.ts'

export type Screen = 'hub' | 'gate' | 'ride' | 'city' | 'book' | 'end' | 'platform'
export type Panel = '' | 'settings' | 'deck' | 'mods' | 'draw' | 'used' | 'gone' | 'quit' | 'reset' | 'help' | 'route' | 'carry'

/** A short scene which plays over the change of screens. */
export type Film = { act: number } & ({ k: 'arrive'; first?: boolean } | { k: 'ride'; place: string; who: string; text: string } | { k: 'boss'; key: string } | { k: 'change'; from: number; foe: string; trace: [number, number]; luggage: string })

let raw: string | null = null
let broken = false
function load(): Save {
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    broken = true
    return freshSave()
  }
  try {
    return parse(raw)
  } catch {
    // Unreadable for the game, but maybe not for somebody who would like to repair it.
    localStorage.setItem(KEY + '.poskozeno', raw!)
    return freshSave()
  }
}
const save = load()

/** Everything the screens read. The engine changes it in place and `bump` announces it. */
export const game = {
  save,
  screen: 'hub' as Screen,
  panel: '' as Panel,
  /** Another window took over the same save. */
  stale: false,
  /** The storage refuses to keep anything. */
  volatile: broken,
  toast: undefined as { id: number; text: string; bad?: boolean } | undefined,
  outcome: undefined as Outcome | undefined,
  /** The ride which has just ended, kept only for its ticket. */
  ended: undefined as Run | undefined,
  day: undefined as string | undefined,
  film: undefined as Film | undefined,
  /** Progress from another device which came in the address, see parcel.ts. */
  parcel: '',
  /** Grows with every change, handy for caching what was computed from the game. */
  rev: 0,
}

let version = 0
const subs = new Set<() => void>()
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}
let timer: ReturnType<typeof setTimeout> | undefined
export function flush() {
  clearTimeout(timer)
  timer = undefined
  if (game.stale) return
  try {
    if (localStorage.getItem(KEY) !== raw) {
      game.stale = true
      announce()
      return
    }
    const d = game.save.run?.dive
    if (d) d.out = null
    const text = JSON.stringify(game.save)
    localStorage.setItem(KEY, text)
    raw = text
    game.volatile = false
  } catch {
    if (!game.volatile) {
      game.volatile = true
      announce()
    }
  }
}
export function announce() {
  game.rev = ++version
  for (const f of subs) f()
}
/** Call after every change of the game. The write waits for a quiet moment. */
export function bump() {
  const { run, meta } = game.save
  if (run) remember(meta, run)
  announce()
  timer ??= setTimeout(flush, 250)
}
export function useGame() {
  useSyncExternalStore(subscribe, () => version)
  return game
}
/** Continues here after another window has been used. */
export function takeOver() {
  game.save = load()
  game.stale = false
  game.panel = ''
  game.screen = 'hub'
  announce()
}
/** Another game takes the place of this one, which waits aside in case it was a mistake. */
export function replace(other: Save) {
  flush()
  if (game.stale) return
  const { settings } = game.save
  try {
    localStorage.setItem(BEFORE, JSON.stringify(game.save))
  } catch {
    // Then there is no way back, but the new one still has to start.
  }
  game.save = { ...other, settings }
  game.ended = game.outcome = undefined
  bump()
  flush()
  go('hub')
}
export function former(): Save | undefined {
  try {
    const text = localStorage.getItem(BEFORE)
    return text ? parse(text) : undefined
  } catch {
    return
  }
}
/** A link with the progress of another device opens the game at once with the question what to do with it. */
function unwrap() {
  if (!location.hash.includes('GL6.')) return
  game.parcel = location.hash.slice(1)
  history.replaceState(null, '', location.pathname + location.search)
  open('carry')
}
export function listen() {
  unwrap()
  const other = (e: StorageEvent) => {
    if (e.key !== KEY || game.stale || e.newValue === raw) return
    clearTimeout(timer)
    timer = undefined
    game.stale = true
    announce()
  }
  const hide = () => {
    if (timer) flush()
  }
  window.addEventListener('hashchange', unwrap)
  window.addEventListener('storage', other)
  window.addEventListener('pagehide', hide)
  document.addEventListener('visibilitychange', hide)
  return () => {
    window.removeEventListener('hashchange', unwrap)
    window.removeEventListener('storage', other)
    window.removeEventListener('pagehide', hide)
    document.removeEventListener('visibilitychange', hide)
  }
}

let toasts = 0
export function say(text: string | null | undefined, bad = true) {
  if (!text) return
  game.toast = { id: ++toasts, text, bad }
  announce()
}
/** Whoever asked for less motion goes straight to the next screen. */
export function play(film: Film | undefined) {
  if (!film || game.save.settings.still || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  game.film = film
}
export function cut() {
  if (!game.film) return
  game.film = undefined
  announce()
}
export function go(screen: Screen) {
  game.film = undefined
  game.screen = screen
  game.panel = ''
  announce()
}
export function open(panel: Panel) {
  game.panel = panel
  announce()
}
export const settings = () => game.save.settings
export function set(patch: Partial<Settings>) {
  Object.assign(game.save.settings, patch)
  bump()
}
