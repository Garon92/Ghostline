import { CARDS, ICE, MODS, RULES, SCRIPTS, skim, type Card } from '../core/index.ts'
import { WHO, freshMeta, type Meta } from '../core/meta.ts'
import type { Run } from '../core/run.ts'
import { letters } from '../world/letters.ts'
import { levels, standard, type Mix } from '../audio/mix.ts'

export interface Settings {
  sound: boolean
  mix: Mix
  /** 1 calm, 2 brisk. */
  speed: 1 | 2
  gfx: 'auto' | 'vysoka' | 'usporna'
  still: boolean
  hints: boolean
}
export interface Save {
  v: 6
  meta: Meta
  run?: Run
  settings: Settings
}
export const KEY = 'ghostline.v6'
/** The game which had to make room for another one. */
export const BEFORE = KEY + '.predtim'
const freshSettings = (): Settings => ({
  sound: true,
  mix: { ...standard },
  speed: 1,
  gfx: 'auto',
  still: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  hints: true,
})
export const freshSave = (): Save => ({ v: 6, meta: freshMeta(), settings: freshSettings() })

const kind = (x: unknown) => (x === null ? 'null' : Array.isArray(x) ? 'list' : typeof x)
/** Takes over only the parts which have the expected shape, everything else stays as in the base. */
function like<T extends object>(base: T, x: unknown): T {
  const out = { ...base }
  if (kind(x) !== 'object') return out
  for (const k of Object.keys(base) as (keyof T)[]) {
    const v = (x as T)[k]
    if (kind(v) !== kind(base[k]) || (typeof v === 'number' && !Number.isFinite(v))) continue
    out[k] = v
  }
  return out
}
/** Every place in the ride and what it cannot be shown without. */
const stages: Record<Run['stage'], keyof Run | ''> = {
  dar: 'gifts',
  mapa: '',
  ponor: 'dive',
  odmena: 'reward',
  trh: 'shop',
  utociste: 'rested',
  vysilani: 'letter',
  nalez: 'finds',
  depo: 'press',
  konec: '',
}
/** A ride may come from an older version. When it mentions something which no longer exists, it cannot go on. */
export function rideable(run: unknown): run is Run {
  const r = run as Run
  if (kind(r) !== 'object' || r.v !== 1 || !(r.stage in stages) || !WHO.includes(r.who)) return false
  if (stages[r.stage] && !r[stages[r.stage] as keyof Run]) return false
  const known = (list: unknown, all: object) => Array.isArray(list) && list.every((k) => k in all)
  const cards = (list: unknown) => Array.isArray(list) && (list as Card[]).every((c) => c && c.k in CARDS)
  if (!cards(r.deck) || !known(r.mods, MODS) || !known(r.scripts, SCRIPTS)) return false
  if (!Array.isArray(r.map) || !Array.isArray(r.picks) || (r.at >= 0 && !r.map[r.at])) return false
  if (r.letter && !letters.some((l) => l.id === r.letter!.id)) return false
  const d = r.dive
  if (!d) return true
  return [d.hand, d.draw, d.used, d.gone].every(cards) && d.ice.every((i) => i.k in ICE) && d.rule in { ...RULES, '': 1 }
}
/** A ride saved by an older version knows nothing about minutes, bets or passengers. It goes on without them. */
function mend(r: Run): Run {
  for (const k of ['saved', 'aboard', 'tokens', 'welded', 'known'] as const) r[k] ??= []
  r.min ??= 2
  for (const k of ['bets', 'guests', 'minutes', 'fast'] as const) r.stats[k] ??= 0
  if (r.dive) {
    r.dive.next ??= []
    r.dive.loop ??= 0
    skim(r.dive)
  }
  return r
}
/** Anything unexpected in the storage falls back to defaults, one part at a time. */
export function parse(raw: string | null): Save {
  const base = freshSave()
  if (!raw) return base
  const x = JSON.parse(raw) as Partial<Save> | null
  if (x?.v !== 6) return base
  const meta = like(base.meta, x.meta)
  meta.hard = like(base.meta.hard, meta.hard)
  if (!meta.chars.includes('zero')) meta.chars = ['zero', ...meta.chars]
  if (typeof x.meta?.nemesis === 'string') meta.nemesis = x.meta.nemesis
  if (kind(x.meta?.last) === 'object') meta.last = x.meta!.last
  const settings = like(base.settings, x.settings)
  settings.mix = levels(settings.mix)
  if (settings.speed !== 2) settings.speed = 1
  if (!['vysoka', 'usporna'].includes(settings.gfx)) settings.gfx = 'auto'
  return { v: 6, meta, run: rideable(x.run) ? mend(x.run) : undefined, settings }
}
