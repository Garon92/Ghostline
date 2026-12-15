import type { Game, Target, Op } from './game.ts'
import { city } from './catalog.ts'
import { log } from './rivals.ts'

// A transmission stays on one district for a fixed interval of simulation time.
// Start times determine all prices, including steps added to a queue.
export const period = 120
const zones = [...new Set(city.map((t) => t.district))]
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
