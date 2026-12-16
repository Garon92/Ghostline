import type { Game, Op } from './game.ts'
export const work = ['download', 'drain', 'link'] as const
export type Work = (typeof work)[number]
export type Receipt = { at: number; op: Work }
export const workTitles = { download: 'Data', drain: 'Trezory', link: 'Těžba' }
export const isWork = (op: Op): op is Work => op === 'download' || op === 'drain' || op === 'link'
// The last six completed jobs set the local market. Don't penalize slow,
// deliberate play. Short, varied rotations fill unmet demand.
export function demand(g: Game, op: Work) {
  const all = g.recentWork
  if (!all || all.length < 3) return 1
  const a = all.at(-1)!,
    b = all.at(-2)!
  // Once all three trades have been tried, completing a fresh trio
  // boosts the third. Repeating any one trade always pays full price.
  if (a.op !== b.op && a.op !== op && b.op !== op && all.some((e) => e.op === op && g.time - e.at < 150))
    return 1.25
  return 1
}
export function receipt(g: Game, op: Op) {
  if (isWork(op)) g.recentWork = [...(g.recentWork ?? []).slice(-5), { op, at: g.time }]
}
