import { CARDS } from './registry.ts'
import { RECIPES, halves } from './fuse.ts'
import { WHO, milestones, people, type Meta } from './meta.ts'
import type { Who } from './types.ts'
import { districts } from '../world/districts.ts'
import { guestBy, guests, overheard } from '../world/guests.ts'
import type { Guest } from '../world/guests.ts'

// Nástupiště: everybody who was brought out waits here for the morning. They talk, wish for
// something and lend a thing for the next ride.

/** Free seats in the carriage. More people on the platform means a longer train. */
export const seats = (m: Meta) => {
  const n = Object.keys(m.people).length
  return n >= 8 ? 3 : n >= 4 ? 2 : n ? 1 : 0
}
export const seatSteps = [1, 4, 8]
export const nameOfGuest = (m: Meta, g: Guest) => (g.after && m.people[g.id]?.wish ? g.after : g.name)
export const keepOf = (m: Meta, g: Guest) => g.keep[m.people[g.id]?.wish ? 1 : 0]
/** Things which the chosen people lend for the ride. */
export const keepsOf = (m: Meta) =>
  m.seats
    .filter((id) => m.people[id])
    .slice(0, seats(m))
    .map((id) => keepOf(m, guestBy(id)!))
export function sit(m: Meta, id: string) {
  if (!m.people[id]) return
  if (m.seats.includes(id)) m.seats = m.seats.filter((x) => x !== id)
  // The one who sits longest makes room.
  else m.seats = [...m.seats, id].slice(-seats(m))
}

export const wishNow = (m: Meta, g: Guest) => Math.min(g.wish.need, g.wish.now(m))
export const granted = (m: Meta, g: Guest) => wishNow(m, g) >= g.wish.need

/** Something within reach. It is the best reason for one more ride. */
export type Ahead =
  | { k: 'svetlo'; id: string; have: number; need: number; for?: string }
  | { k: 'postava'; id: Who }
  | { k: 'prani'; id: string; have: number; need: number }
  | { k: 'dar'; at: number; have: number; need: number }
/** Somebody on the platform wishes for a light in this district. */
const wishedBy = (m: Meta, id: string) =>
  Object.keys(m.people).find((p) => {
    const g = guestBy(p)
    return g && !m.people[p].wish && g.wish.now({ ...m, lit: [...m.lit, id] }) > g.wish.now(m)
  })
export function ahead(m: Meta): Ahead[] {
  const out: Ahead[] = []
  // A light which can be paid comes first, one somebody waits for before the others.
  const light = districts
    .filter((d) => m.seen.includes(d.id) && !m.lit.includes(d.id))
    .map((d) => ({ d, far: Math.max(0, d.cost - m.memories), by: wishedBy(m, d.id) }))
    .sort((a, b) => a.far - b.far || Number(!!b.by) - Number(!!a.by) || a.d.cost - b.d.cost)[0]
  if (light) out.push({ k: 'svetlo', id: light.d.id, have: Math.min(m.memories, light.d.cost), need: light.d.cost, for: light.by })
  const who = WHO.find((w) => !m.chars.includes(w) && people[w].unlock)
  if (who) out.push({ k: 'postava', id: who })
  const wish = Object.keys(m.people)
    .map((id) => guestBy(id)!)
    .filter((g) => g && m.people[g.id].heard > 1 && !m.people[g.id].wish && g.wish.need > 1)
    .map((g) => ({ g, have: wishNow(m, g) }))
    .sort((a, b) => b.have / b.g.wish.need - a.have / a.g.wish.need)[0]
  if (wish) out.push({ k: 'prani', id: wish.g.id, have: wish.have, need: wish.g.wish.need })
  const gift = milestones.find((x) => x.at > m.lit.length)
  if (gift) out.push({ k: 'dar', at: gift.at, have: m.lit.length, need: gift.at })
  return out.slice(0, 3)
}

export type News = 'intro' | 'done' | 'end' | 'talk' | 'hint' | ''
/** What this person would like to say right now. */
export function newsOf(m: Meta, id: string): News {
  const p = m.people[id]
  const g = guestBy(id)
  if (!p || !g) return ''
  if (!p.heard) return 'intro'
  if (!p.wish && granted(m, g)) return 'done'
  if (!p.end && m.endings.includes('minuta')) return 'end'
  // One conversation per ride, nobody tells everything at once.
  if (p.ride >= m.rides) return ''
  if (g.talks.some((t, i) => i >= p.heard - 1 && (t.when?.(m) ?? true))) return 'talk'
  return rumour(m, g) ? 'hint' : ''
}
/** A recipe which nobody has made yet and nobody has talked about. */
function rumour(m: Meta, g: Guest): string {
  const list = Object.keys(RECIPES).filter((k) => !m.recipes.includes(k) && !m.hints.includes(k) && halves(k).every((h) => m.chars.includes(CARDS[h.k].who as 'zero') || CARDS[h.k].who === '*'))
  return list.length ? list[(guests.indexOf(g) * 7 + m.rides) % list.length] : ''
}
/** Listens to one conversation and remembers it. */
export function listen(m: Meta, id: string): string[] {
  const g = guestBy(id)!
  const p = m.people[id]
  const news = newsOf(m, id)
  switch (news) {
    case 'intro':
      p.heard = 1
      p.ride = m.rides
      return g.intro
    case 'done':
      p.wish = true
      m.memories += 3
      m.found += 3
      return g.done
    case 'end':
      p.end = true
      return [g.end]
    case 'talk': {
      const i = g.talks.findIndex((t, n) => n >= p.heard - 1 && (t.when?.(m) ?? true))
      p.heard = i + 2
      p.ride = m.rides
      return g.talks[i].lines
    }
    case 'hint': {
      const k = rumour(m, g)
      m.hints.push(k)
      p.ride = m.rides
      return ['Na zdi v depu je prý vyškrábaný vzkaz:', `„${RECIPES[k].hint}“`]
    }
  }
  return idle(m, g)
}
/** Nothing new. They repeat the last thing on their mind. */
export function idle(m: Meta, g: Guest): string[] {
  const p = m.people[g.id]
  if (p.end) return [g.end]
  if (!p.wish && p.heard > 1) return [g.wish.text]
  return [g.ride.any[(m.rides + p.heard) % g.ride.any.length]]
}
/** Two people talking to each other. Every pair is heard only once. */
export const gossip = (m: Meta) =>
  overheard.find((o) => !m.told.includes('nastupiste:' + o.id) && o.who.every((id) => (m.people[id]?.heard ?? 0) > 0) && (o.when?.(m) ?? true))
export const waiting = (m: Meta) => Object.keys(m.people).filter((id) => newsOf(m, id)).length
