export const standard = { master: 76, music: 72, city: 54, fx: 84, ui: 58 }
export type Mix = typeof standard
export const channels = Object.keys(standard) as (keyof Mix)[]
export function levels(saved?: Partial<Mix>): Mix {
  const clean = { ...standard }
  for (const id of channels) {
    const v = saved?.[id]
    if (typeof v === 'number' && Number.isFinite(v)) clean[id] = Math.min(100, Math.max(0, Math.round(v)))
  }
  return clean
}
