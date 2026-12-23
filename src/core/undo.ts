import { clone } from './dive.ts'
import type { Dive } from './types.ts'

/** A move can be taken back as long as it has shown nothing new: no die was cast and no program came from the pile. */
export const known = (before: Dive, after: Dive) =>
  !after.result && after.turn === before.turn && after.rng.s === before.rng.s && before.draw.every((c) => after.draw.some((x) => x.id === c.id))

/** Puts an older state back into the same object, so everybody who holds the dive goes back with it. */
export function rewind(d: Dive, old: Dive) {
  const past = clone(old)
  for (const k of Object.keys(d)) if (!(k in past)) delete (d as unknown as Record<string, unknown>)[k]
  Object.assign(d, past)
}
