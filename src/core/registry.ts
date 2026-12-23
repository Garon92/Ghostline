import type { CardDef, IceDef, ModDef, PowerDef, RuleDef } from './types.ts'

// Content registers itself here. The engine never imports content, so the rules
// of a dive stay readable on their own and definitions can use every operation.
// Two programs welded into one have a key like "krok+kryt". Such a definition is put together
// the first time somebody asks for it, and it stays out of every list of the printed programs.
export const welder: { make?: (k: string) => CardDef | undefined } = {}
const made = (k: string | symbol): boolean => {
  const def = typeof k === 'string' && k.includes('+') ? welder.make?.(k) : undefined
  if (def) Object.defineProperty(CARDS, k, { value: def, enumerable: false })
  return !!def
}
export const CARDS: Record<string, CardDef> = Object.create(
  new Proxy({}, { get: (_, k) => (made(k) ? CARDS[k as string] : undefined), has: (_, k) => made(k) }),
)
export const ICE: Record<string, IceDef> = {}
export const MODS: Record<string, ModDef> = {}
export const POWERS: Record<string, PowerDef> = {}
export const RULES: Record<string, RuleDef> = {}
/** Pressure per line. The balance simulation turns these knobs, nothing else reads them. */
export const TUNE = {
  hp: [1.05, 1.05, 1.05],
  dmg: [1.35, 1.35, 1.3],
  /** On top of the pressure of the line. A duel has to end before the network begins to search. */
  hackerHp: 0.8,
  bossHp: [0.95, 1.02, 0.98],
  bossDmg: [0.95, 1, 0.95],
  /** Dollars for a finished dive. */
  pay: [26, 38, 52],
  /** How often a common or uncommon program comes already upgraded. */
  ups: [0.08, 0.3, 0.5],
  /** Trace for running away, for every step of the alarm. */
  flee: 2,
}
