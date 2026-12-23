// A small serialisable generator. The state is one 32-bit integer, so a saved
// ride continues with exactly the same future and a seed replays a whole night.
export interface Rng {
  s: number
}
export const rng = (seed: number): Rng => ({ s: seed >>> 0 || 1 })
export function next(r: Rng): number {
  r.s = (r.s + 0x6d2b79f5) >>> 0
  let t = r.s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
/** Integer in 0..n-1. */
export const roll = (r: Rng, n: number) => Math.floor(next(r) * n)
export const between = (r: Rng, a: number, b: number) => a + roll(r, b - a + 1)
export const pick = <T>(r: Rng, list: readonly T[]): T => list[roll(r, list.length)]
export function shuffle<T>(r: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = roll(r, i + 1)
    const x = list[i]
    list[i] = list[j]
    list[j] = x
  }
  return list
}
export function sample<T>(r: Rng, list: readonly T[], n: number): T[] {
  return shuffle(r, [...list]).slice(0, n)
}
export function weighted<T>(r: Rng, list: readonly [T, number][]): T {
  let total = 0
  for (const [, w] of list) total += w
  let x = next(r) * total
  for (const [v, w] of list) {
    x -= w
    if (x < 0) return v
  }
  return list[list.length - 1][0]
}
export function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}
/** Independent stream for a named purpose. Rewards never shift with combat luck. */
export const fork = (seed: number, label: string) => rng(hash(seed + ':' + label))
