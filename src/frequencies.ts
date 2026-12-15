import { categories } from './exchange.ts'
import type { Game, Target, Op } from './game.ts'
import { city } from './catalog.ts'
import { log } from './rivals.ts'

// A transmission stays on one district for a fixed interval of simulation time.
// Start times determine all prices, including steps added to a queue.
export const period = 120
export const zones = [...new Set(city.map((t) => t.district))]
const programs = [
  {
    id: 'archive',
    name: 'Pirátské vysílání',
    effect: 'Dvojnásobná odměna za data',
    cost: 'Stahování trvá o 50 % déle',
  },
  {
    id: 'vault',
    name: 'Noční zúčtování',
    effect: 'Trezory vynesou o 75 % víc',
    cost: 'Každý výběr přidá 8 bodů stopy navíc',
  },
  {
    id: 'quiet',
    name: 'Vypnuté kamery',
    effect: 'Stopa roste o 60 % pomaleji',
    cost: 'Akce trvají o 30 % déle',
  },
  {
    id: 'relay',
    name: 'Nouzový okruh',
    effect: 'Akce trvají o 40 % méně',
    cost: 'Stopa roste o 70 % rychleji',
  },
  { id: 'witness', name: 'Živý přenos', effect: 'Dvojnásobná reputace', cost: 'Stopa roste o 40 % rychleji' },
] as const

export function broadcast(g: Game) {
  const slot = Math.floor(g.time / period)
  return {
    ...programs[slot % programs.length],
    district: zones[(slot * 11) % zones.length],
    slot,
    until: (slot + 1) * period,
    tuned: g.frequency === slot,
  }
}

export function source(g: Game) {
  const radio = broadcast(g)
  const options = g.targets.filter((t) => t.district === radio.district && t.level <= g.upgrades.decoder)
  // The first intercepted message introduces the keeper of Endstop.
  if (!radio.slot) return options[0]
  const reachable = options.filter((t) => !g.bots.some((b) => b.holding === t.id && b.id !== g.ally?.botId))
  return (reachable.length ? reachable : options).at(-1)!
}

export function tune(g: Game, slot: number) {
  const radio = broadcast(g)
  if (slot !== radio.slot) return 'Vysílání už skončilo.'
  if (radio.tuned) delete g.frequency
  else g.frequency = slot
  log(g, 'info', radio.district + ' · ' + radio.name + (radio.tuned ? ' odpojeno.' : ' naladěno.'))
  return null
}

export function modifiers(g: Game | undefined, t: Target, op: Op) {
  const neutral = { money: 1, duration: 1, heat: 1, extra: 0, rep: 1 }
  if (g?.frequency === undefined || !t.district || op === 'erase' || op === 'shield') return neutral
  const radio = broadcast(g)
  if (!radio.tuned || t.district !== radio.district) return neutral
  switch (radio.id) {
    case 'archive':
      return op === 'download' ? { ...neutral, money: 2, duration: 1.5 } : neutral
    case 'vault':
      return op === 'drain' ? { ...neutral, money: 1.75, extra: 8 } : neutral
    case 'relay':
      return { ...neutral, duration: 0.6, heat: 1.7 }
    case 'quiet':
      return { ...neutral, duration: 1.3, heat: 0.4 }
    case 'witness':
      return { ...neutral, rep: 2, heat: 1.4 }
  }
}

// A sideband carries one free sample per broadcast. It never advances the shared game RNG.
// In the saved archive, returning to a district refreshes its fragment instead of duplicating it.
export function sideband(g: Game) {
  const { slot, district, until } = broadcast(g)
  const zone = zones.indexOf(district)
  const offset = ((slot + 1) * 0x9e3779b1) >>> 0
  const dial = 9 + (((offset ^ (offset >>> 16)) >>> 0) % 83)
  const phase = 8 + ((Math.imul(offset, 0x45d9f3b) >>> 6) % 85)
  return {
    slot,
    district,
    until,
    zone,
    dial,
    phase,
    category: categories[slot % categories.length],
    captured: g.radioArchive?.lastSlot === slot,
  }
}
export function lockSignal(g: Game, dial: number, phase: number) {
  const signal = sideband(g)
  const offset = dial - signal.dial,
    drift = phase - signal.phase
  const valid = [dial, phase].every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
  return { offset, drift, locked: valid && Math.abs(offset) <= 2 && Math.abs(drift) <= 3 }
}
export function recordEcho(g: Game, slot: number, dial: number, phase: number) {
  const s = sideband(g)
  if (slot !== s.slot) return 'Vysílání už skončilo.'
  if (s.captured) return 'Tohle vysílání už máš v archivu.'
  if (!lockSignal(g, dial, phase).locked) return 'Frekvence a fáze se ještě neshodují.'
  const data = (g.radioArchive ??= { lastSlot: -1, recordings: [], samples: {} })
  data.lastSlot = slot
  data.recordings = data.recordings.filter((r) => r.district !== s.district)
  data.recordings.unshift({ district: s.district, time: g.time })
  data.samples[s.category.id] = (data.samples[s.category.id] ?? 0) + 1
  log(g, 'success', s.district + ' · Ozvěna uložena do logu. +1 vzorek · ' + s.category.title + '.')
  return null
}
