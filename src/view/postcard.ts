import { people } from '../core/meta.ts'
import type { Run } from '../core/run.ts'
import { lineOf } from '../world/districts.ts'

/** The colour says with how much trace the train left the stop. */
const square = (stopa: number) => (stopa < 25 ? '🟩' : stopa < 50 ? '🟨' : stopa < 75 ? '🟧' : '🟥')
/** A finished ride in a few lines of plain text. Everybody has the same daily ride, so there is something to compare. */
export function postcard(run: Run, score: number, link: string): string {
  const tale = run.tale ?? []
  const lines = [...new Set(tale.map((x) => x.act))]
  const last = tale.length - 1
  const [, month, day] = (run.daily ?? '').split('-').map(Number)
  return [
    `Ghostline, ${run.daily ? `denní jízda ${day}. ${month}.` : 'noční jízda'}`,
    `${people[run.who].name}${run.hard ? `, výluka ${run.hard}` : ''}, ${run.won ? 'dojeto na konečnou' : `konec na lince ${lineOf(run.act).code}`}`,
    ...lines.map((act) => `${lineOf(act).code} ${tale.map((x, i) => (x.act !== act ? '' : i === last && !run.won ? '⬛' : square(x.stopa))).join('')}`),
    `Skóre ${score}`,
    link,
  ].join('\n')
}
