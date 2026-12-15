import type { Game } from './game.ts'
import { log } from './rivals.ts'
export type Profile = 'normal' | 'quiet' | 'boost'
export type RigState = { profile: Profile; heat: number; cooler: number; trips: number; throttled?: boolean }
export const profiles = {
  quiet: { name: 'Tichý', duration: 1.2, heat: 0.72, income: 0.84 },
  normal: { name: 'Standard', duration: 1, heat: 1, income: 1 },
  boost: { name: 'Turbo', duration: 0.75, heat: 1.32, income: 1.24 },
}
export const cooling = [
  { name: 'Věžový chladič', cost: 1600 },
  { name: 'Dvojitá věž', cost: 6400 },
  { name: 'Vodní okruh', cost: 21400 },
]
export const limit = 94
export const resumeAt = 60
export const readRig = (g: Game): RigState => g.rig ?? { profile: 'normal', heat: 36, cooler: 0, trips: 0 }
export function rigModifiers(g: Game) {
  const r = readRig(g)
  return r.throttled ? { name: 'Chlazení', duration: 1.4, heat: 1, income: 0.6 } : profiles[r.profile]
}
export const profileLock = (g: Game) =>
  g.rig?.throttled ? 'Počkej na ochlazení na 60 °C.' : g.tasks.length ? 'Počkej, až doběhnou procesy.' : null
export function switchProfile(g: Game, profile: Profile) {
  const reason = profileLock(g)
  if (reason) return reason
  if (!Object.hasOwn(profiles, profile)) return 'Neznámý profil.'
  g.rig = { ...readRig(g), profile }
  log(g, 'info', 'Výkon sestavy · ' + profiles[profile].name)
  return null
}
export function fitCooler(g: Game) {
  const r = readRig(g),
    part = cooling[r.cooler]
  if (!part) return 'Chlazení už je na maximu.'
  if (part.cost > g.money) return 'V peněžence chybí peníze.'
  g.money -= part.cost
  g.rig = { ...r, cooler: r.cooler + 1 }
  log(g, 'success', part.name + ' je namontovaný.')
  return null
}
// One running job or link heats the die quickly, additional work saturates the rig.
// Forecast at constant load, using exactly the same recurrence as the second tick.
export function workload(g: Game) {
  return g.tasks.length + g.targets.reduce((n, t) => n + Number(t.linkUntil > g.time), 0)
}
export function thermal(r: RigState, load: number) {
  const flux = load ? 1 + Math.min(5, load - 1) * 0.18 : 0
  const watts = r.throttled ? 7 : ({ quiet: 14, normal: 28, boost: 78 } as const)[r.profile]
  const target = 36 + (watts * flux) / (1 + 0.4 * r.cooler)
  const rate = (target > r.heat ? 0.033 : 0.072) * (1 + 0.08 * r.cooler)
  const next = target + (r.heat - target) * (1 - rate)
  const boundary = r.throttled ? resumeAt : limit
  const ratio = (boundary - target) / (r.heat - target)
  const eta = ratio > 0 && ratio < 1 ? Math.ceil(Math.log(ratio) / Math.log(1 - rate)) : null
  return { next, eta }
}
export function tickRig(g: Game, links: number) {
  // A standard profile never trips, including on legacy saves.
  const r = g.rig ?? (g.rig = readRig(g))
  const load = g.tasks.length + links
  r.heat = thermal(r, load).next
  if (r.heat >= limit && !r.throttled) {
    r.profile = 'normal'
    r.throttled = true
    r.trips++
    log(
      g,
      'warning',
      'Přehřátí sestavy · těžba na 60 %, nové operace zpomalí. Při 60 °C se vrátí standardní výkon.',
    )
  } else if (r.throttled && r.heat <= resumeAt) {
    r.throttled = false
    log(g, 'success', 'Teplota klesla pod 60 °C. Standardní výkon obnoven.')
  }
}
