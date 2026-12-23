import { CARDS, ICE, MODS, RULES, SCRIPTS, glossary, goalText, nodeText } from '../core/index.ts'
import { closures, milestones, people, stamps } from '../core/meta.ts'
import { laws } from '../core/run.ts'
import { districts } from '../world/districts.ts'
import { echoes } from '../world/echoes.ts'
import { hackers } from '../world/hackers.ts'
import { letters } from '../world/letters.ts'
import { sites } from '../world/sites.ts'
import { advice, bosses, chatter, endings, falls, lessons, styleAdvice, talks, wins } from '../world/story.ts'

// Czech lines must not end with a lonely preposition or start with a lonely unit.
const lonely = /(^|[\s(„])([ksvzouaiKSVZOUAI]) (?=\S)/g
/** Runs twice, because in "a v klidu" both words share one space. */
export const nb = (s: string) =>
  s.replace(lonely, '$1$2\u00a0').replace(lonely, '$1$2\u00a0').replace(/ (?=[%$](?:[\s.,;:)]|$))/g, '\u00a0')

function walk(o: unknown, seen: Set<unknown>) {
  if (!o || typeof o !== 'object' || seen.has(o) || Object.isFrozen(o)) return
  seen.add(o)
  const r = o as Record<string, unknown>
  for (const k of Object.keys(r)) {
    const v = r[k]
    // Names of hackers are keys at the same time.
    if (typeof v === 'string') {
      if (k !== 'name' && v.includes(' ')) r[k] = nb(v)
    } else walk(v, seen)
  }
}
/** Goes once through every text of the game. */
export function typeset() {
  const seen = new Set<unknown>()
  for (const o of [CARDS, ICE, MODS, RULES, SCRIPTS, glossary, goalText, nodeText, closures, milestones, people, stamps, laws, districts, echoes, hackers, letters, sites, advice, bosses, chatter, endings, falls, lessons, styleAdvice, talks, wins])
    walk(o, seen)
}
