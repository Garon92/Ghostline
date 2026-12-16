import { witness, you } from './pulse.ts'
import { sentiment } from './memories.ts'
import { streets } from './renewal.ts'
import { sideFor, trust } from './street.ts'
import { factions, type Bloc } from './letters.ts'
import type { Bot, Game, Op, Target } from './game.ts'
import { zones } from './frequencies.ts'
import { log } from './rivals.ts'

export const clans = [
  { name: 'Půlnoční spoj', color: '#70d6d3', motto: 'Noční kurýři drží otevřené poslední spoje do centra.' },
  { name: 'Černý déšť', color: '#ff9477', motto: 'Ze zatopených šachet se vracejí pro ztracené čtvrti.' },
  { name: 'Ozvěna', color: '#b8a4fa', motto: 'Strážci archivu vyměňují stará tajemství za vliv.' },
  { name: 'Polární zář', color: '#e4c581', motto: 'Vysílají z antén nad mraky, kam nesahá městské světlo.' },
]
export const attributes = { attack: 'Útok', defense: 'Obrana', speed: 'Rychlost' }
type Attribute = keyof typeof attributes
const skills: Attribute[] = ['attack', 'defense', 'speed']
export const waves = 6,
  waveTime = 60,
  foundingCost = 300
export const crewLimit = 5,
  fieldLimit = 3
type Front = { district: string; skill: Attribute; score: number[] }
type Result = {
  round: number
  district: string
  winner: number
  previous: number | null
  score: number
  mine: number
  envoy?: string
  money: number
  rep: number
}
export interface ClanState {
  side: number
  name?: string
  round: number
  wave: number
  next: number
  auto: boolean
  home: Record<string, number>
  trust: Record<string, number>
  // Three consecutive shifts require a break. One resting shift restores capacity.
  shifts: Record<string, number>
  team: string[]
  delegation?: Delegation
  orders: Record<string, number>
  territory: Record<string, number>
  fronts: Front[]
  history: Result[]
  earned: number
  wins: number
}
export function banners(s?: ClanState) {
  return s?.name ? [...clans, { name: s.name, color: '#a0e3ab', motto: '' }] : clans
}
const index = (b: Bot) => Number(b.id.slice(4)) - 1
export const sideOf = (g: Game, b: Bot) => g.clans?.home[b.id] ?? index(b) % clans.length
export const loyalty = (g: Game, b: Bot) => g.clans?.trust[b.id] ?? 35 + ((index(b) * 17) % 42)
export function sameClan(g: Game, b: Bot) {
  return !!g.clans && g.clans.side === sideOf(g, b)
}
const unavailable = (g: Game, b: Bot) => g.threat?.botId === b.id || g.duel?.botId === b.id || !!b.grudge
export function starters(g: Game, side: number) {
  const members = g.bots.filter((b) => (side === clans.length || sideOf(g, b) === side) && !unavailable(g, b))
  // Established clans lend a complete mid-tier crew. Founders pay two
  // stronger free agents and pick their own third member on the market.
  return members
    .sort(
      (a, b) =>
        Math.abs(a.power - (side === clans.length ? 7 : 5)) -
          Math.abs(b.power - (side === clans.length ? 7 : 5)) || loyalty(g, a) - loyalty(g, b),
    )
    .slice(0, side === clans.length ? 2 : 3)
}

function startRound(s: ClanState) {
  const n = s.round - 1
  // A new campaign revisits one old front and opens two fresh ones.
  s.fronts = skills.map((_, i) => ({
    district: zones[((2 * n + i) * 11) % zones.length],
    skill: skills[(n + i) % 3],
    score: banners(s).map(() => 0),
  }))
}
export function joinClan(g: Game, side: number, alias = ''): string | null {
  if (g.clans) return 'Už patříš ke klanu.'
  if (!Number.isInteger(side) || side < 0 || side > clans.length) return 'Neznámý klan.'
  const custom = side === clans.length
  const name = alias.trim().normalize('NFC')
  if (custom) {
    if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,17}$/u.test(name))
      return 'Zadej 2 až 18 znaků. Začni písmenem nebo číslicí.'
    if (clans.some((c) => c.name.toLowerCase() === name.toLowerCase()))
      return 'Tento název už jeden klan používá.'
    if (g.money < foundingCost) return 'Na založení klanu chybí peníze v peněžence.'
  }
  const members = starters(g, side)
  if (members.length < (custom ? 2 : 3)) return 'Nejdřív urovnej spory se členy klanu.'
  const s: ClanState = {
    side,
    ...(custom ? { name } : {}),
    round: 1,
    wave: 1,
    auto: false,
    next: Math.floor(g.time) + waveTime,
    home: {},
    trust: {},
    shifts: {},
    team: members.map((b) => b.id),
    orders: {},
    territory: {},
    fronts: [],
    history: [],
    earned: 0,
    wins: 0,
  }
  if (custom) {
    g.money -= foundingCost
    for (const b of members) {
      b.money += foundingCost / 2
      s.home[b.id] = side
    }
  }
  g.clans = s
  startRound(s)
  opposingOrders(g, s)
  log(g, 'info', banners(s)[side].name + ' · Převzal jsi velení. První vlna začíná.')
  return null
}
export function leaveClan(g: Game) {
  if (!g.clans) return 'Nejsi členem klanu.'
  delete g.clans
  log(g, 'info', 'Odešel jsi z klanu. Vliv ve čtvrtích zanikl.')
  return null
}

export function recruitOffer(g: Game, b: Bot) {
  const s = g.clans
  const inside = sameClan(g, b)
  const price = Math.round((120 + 55 * b.power + 3 * loyalty(g, b)) * (inside ? 0.5 : 1))
  const disabled = !s
    ? 'Nejprve vyber klan.'
    : s.team.includes(b.id)
      ? 'Už je v týmu.'
      : s.team.length >= crewLimit
        ? 'Tým je plný. Uvolni místo.'
        : s.orders[b.id] !== undefined
          ? 'Právě je v terénu.'
          : unavailable(g, b)
            ? 'Nejdřív urovnej spor.'
            : !inside && loyalty(g, b) >= 70 && g.ally?.botId !== b.id && sentiment(g, b.id) < 3
              ? 'Věrný člen. Uzavři dohodu.'
              : price > g.money
                ? 'Chybí $' + (price - g.money) + '.'
                : null
  return { price, disabled }
}
export function recruit(g: Game, id: string) {
  const s = g.clans,
    b = g.bots.find((b) => b.id === id)
  if (!s || !b) return 'Neznámý člen.'
  const { price, disabled } = recruitOffer(g, b)
  if (disabled) return disabled
  g.money -= price
  b.money += price
  s.trust[id] = sameClan(g, b) ? loyalty(g, b) : 45
  s.home[id] = s.side
  s.team.push(id)
  witness(g, id, 'recruit', banners(s)[s.side].name)
  if (s.auto) autoOrders(g, s)
  log(g, 'info', b.name + ' přechází do tvého týmu. −$' + price + '.')
  return null
}
export function release(g: Game, id: string) {
  const s = g.clans
  if (!s?.team.includes(id)) return 'Není ve tvém týmu.'
  if (s.team.length <= 2) return 'V týmu musí zůstat alespoň dva lidé.'
  delete s.orders[id]
  delete s.home[id]
  s.team = s.team.filter((member) => member !== id)
  if (s.auto) autoOrders(g, s)
  return null
}
export function deploy(g: Game, id: string, slot: number | null) {
  const s = g.clans,
    b = g.bots.find((member) => member.id === id)
  if (!s || !b || !s.team.includes(id)) return 'Není ve tvém týmu.'
  if (slot === null) {
    delete s.orders[id]
    s.auto = false
    return null
  }
  if (!Number.isInteger(slot) || !s.fronts[slot]) return 'Neznámá čtvrť.'
  if (unavailable(g, b)) return 'Nejdřív urovnej spor.'
  if (s.shifts[id] >= 3) return 'Tuto vlnu musí odpočívat.'
  if (
    s.orders[id] === undefined &&
    s.team.filter((member) => s.orders[member] !== undefined).length >= fieldLimit
  )
    return 'V terénu už jsou tři lidé. Nejprve někoho stáhni.'
  s.auto = false
  s.orders[id] = slot
  return null
}

// A delegation is a voluntary decision for the entire six-wave campaign.
// Its commitment is independent of the three active field positions.
export type DelegationRequest = {
  id: string
  district: string
  round: number
  source: 'debt' | 'favor' | 'honor'
  mode: 'banner' | 'peace' | 'campaign'
  other?: string
}
type Delegation = DelegationRequest & { bloc: Bloc; points: number; votes: number; detail: string }
const network = (g: Game, district: string) => g.pulse?.boards[streets.indexOf(district)]?.links ?? []
export function localSupport(g: Game, district: string) {
  const links = network(g, district).filter((l) => l.holder === you)
  const env = g.clans?.delegation
  const delegated = env?.district === district ? env.points : 0
  const political =
    env?.district === district && env.mode === 'campaign' && g.life?.control === env.bloc ? 3 : 0
  return { links: links.length, delegated, political, total: links.length + delegated + political }
}
const shared = (g: Game, id: string, district: string) =>
  network(g, district).some((l) => l.holder === you && l.partner === id)
export function personalStrength(g: Game, b: Bot, district: string) {
  if (!sameClan(g, b)) return 0
  return (sentiment(g, b.id) >= 3 ? 2 : 0) + (shared(g, b.id, district) ? 3 : 0)
}
export function rivalsOf(g: Game, id: string) {
  const rifts = g.pulse?.rifts
  return !rifts ? [] : g.bots.filter((b) => b.id !== id && (rifts[b.id] === id || rifts[id] === b.id))
}
export function localRival(g: Game, id: string, district: string) {
  const p = g.pulse
  if (!p?.moves) return
  for (const l of network(g, district)) {
    const opponent = l.holder === you ? l.partner : l.holder
    if (opponent && opponent !== id && (p.rifts[opponent] === id || p.rifts[id] === opponent)) return opponent
  }
}
export const honorarium = 180
// An already redeemed debt leaves a personal connection. The next council
// memory consumes this opening, even across a clan change or a save reload.
export function recentCover(g: Game, id: string) {
  const event = g.memories?.threads[id]?.events.find(
    (e) => e.act === 'delegate' || e.act === 'guard' || e.act === 'return',
  )
  return event && event.act !== 'delegate' ? event : undefined
}
export function delegates(g: Game) {
  return g.bots
    .filter((b) => !!g.pulse?.debts[b.id] || trust(g, b.id) > 0 || !!recentCover(g, b.id))
    .sort(
      (a, b) =>
        Number(!!g.pulse?.debts[b.id]) - Number(!!g.pulse?.debts[a.id]) ||
        sentiment(g, b.id) - sentiment(g, a.id),
    )
}
function truce(s: ClanState, id: string) {
  const d = s.delegation
  return d?.mode === 'peace' && (d.id === id || d.other === id)
}
function invalidDelegation(g: Game, request: DelegationRequest) {
  const { round, district, id, source, mode, other } = request
  const s = g.clans
  if (!s || s.round !== round || !s.fronts.some((f) => f.district === district))
    return 'Kolo nebo čtvrť se změnily.'
  if (s.delegation) return 'Klan už v tomto kole rozhodl.'
  const b = g.bots.find((b) => b.id === id)
  if (!b || !['debt', 'favor', 'honor'].includes(source) || !['banner', 'peace', 'campaign'].includes(mode))
    return 'Neznámá nabídka.'
  if (source === 'debt' && !(Number(g.pulse?.debts[id]) > 0)) return 'Krytí už bylo použito.'
  if (source === 'favor' && trust(g, id) < 1) return 'Laskavost už byla využita.'
  if (source === 'honor' && !recentCover(g, id)) return 'Tento kontakt už nemá čerstvou vzpomínku na krytí.'
  if (source === 'honor' && g.money < honorarium)
    return 'Na poděkování ti chybí $' + (honorarium - g.money) + '.'
  if (unavailable(g, b)) return 'Nejdřív urovnej osobní spor.'
  if (mode === 'peace') {
    if (!other) return 'Tento kontakt nemá na mapě soupeře.'
    const rival = rivalsOf(g, id).find((x) => x.id === other)
    if (!rival) return 'Tento spor už skončil.'
    if (unavailable(g, rival)) return 'Druhý účastník právě bojuje.'
  } else if (other) return 'Vyber jediného vyslance.'
  if (mode === 'campaign' && !g.life) return 'Otevři první zprávu v Podsvětí.'
  if (
    mode === 'banner' &&
    !sameClan(g, b) &&
    loyalty(g, b) >= 70 &&
    g.ally?.botId !== id &&
    sentiment(g, id) < 3 &&
    !shared(g, id, district)
  )
    return 'Věrnost ≥ 70 %. Potřebuješ přátelství, dohodu nebo zdejší společný spoj.'
  return null
}
export function delegationOffer(g: Game, request: DelegationRequest) {
  const disabled = invalidDelegation(g, request)
  if (disabled) return { disabled } as const
  const s = g.clans!,
    { id, district, mode } = request
  const b = g.bots.find((b) => b.id === id)!
  const f = s.fronts.find((f) => f.district === district)!
  const bloc = sideFor(b)
  const support = localSupport(g, district)
  const votes = mode === 'campaign' ? 12 + support.links * 2 + Math.max(0, sentiment(g, id)) : 0
  const points = mode === 'banner' ? 3 + Math.floor(b[f.skill] / 2) : mode === 'peace' ? 3 : 1
  const next =
    mode === 'banner'
      ? Math.min(100, sameClan(g, b) ? loyalty(g, b) + 15 : 55 + Math.max(0, sentiment(g, id)) * 3)
      : undefined
  let detail = ''
  if (mode === 'banner') {
    detail = sameClan(g, b)
      ? 'Věrnost ' + b.name + ' vzroste na ' + next + ' %.'
      : b.name + ' přejde do tvého klanu s věrností ' + next + ' %. V týmu nezabere místo.'
  } else if (mode === 'peace') {
    const other = g.bots.find((x) => x.id === request.other)!
    detail =
      b.name + ' a ' + other.name + ' uzavřou spor na mapě. Do konce kola oba opustí nepřátelské fronty.'
  } else {
    detail =
      'Proud ' +
      factions[bloc].name +
      ' získá ' +
      votes +
      ' hlasů tuto noc. Když vládne, přidá další 3 body za vlnu.'
  }
  const agreement: Delegation = { ...request, bloc, points, votes, detail }
  return { disabled: null, agreement, next } as const
}
export function sendDelegate(g: Game, request: DelegationRequest) {
  const offer = delegationOffer(g, request)
  if (offer.disabled !== null) return offer.disabled
  const d = offer.agreement,
    s = g.clans!
  const { id, district, mode, other } = d
  const b = g.bots.find((b) => b.id === id)!
  if (d.source === 'debt') g.pulse!.debts[id]--
  else if (d.source === 'honor') {
    g.money -= honorarium
    b.money += honorarium
  } else {
    g.life!.favors[id]--
    g.life!.used++
  }
  s.delegation = d
  if (mode === 'banner') {
    if (!sameClan(g, b)) delete s.orders[id]
    s.home[id] = s.side
    s.trust[id] = offer.next!
  } else if (mode === 'peace' && other) {
    const rifts = g.pulse!.rifts
    if (rifts[id] === other) delete rifts[id]
    if (rifts[other] === id) delete rifts[other]
    for (const person of [b, g.bots.find((x) => x.id === other)!]) {
      if (!sameClan(g, person)) delete s.orders[person.id]
    }
    witness(g, other, 'delegate', district)
  } else if (mode === 'campaign') {
    g.life!.votes[d.bloc] += d.votes
    g.life!.player[d.bloc] += d.votes
  }
  witness(g, id, 'delegate', district)
  // Spending cover or changing a personal alliance invalidates any older map proposal.
  g.pulse!.serial++
  if (s.auto) autoOrders(g, s)
  log(
    g,
    'success',
    'Klan · ' +
      district +
      ' · ' +
      d.detail +
      (d.source === 'honor' ? ' Poděkování pro ' + b.name + ' · −$' + honorarium + '.' : ''),
  )
  return null
}

export function strength(g: Game, b: Bot, f: Front) {
  if ((g.clans?.shifts[b.id] ?? 0) >= 3 || (sameClan(g, b) && unavailable(g, b))) return 0
  if (!sameClan(g, b) && (g.ally?.botId === b.id || g.duel?.botId === b.id)) return 0
  const local = g.targets.find((t) => t.id === b.holding)?.district === f.district
  return (
    3 +
    b[f.skill] +
    Math.floor(loyalty(g, b) / 25) +
    (local ? 3 : 0) +
    (g.ally?.botId === b.id ? 3 : 0) +
    personalStrength(g, b, f.district)
  )
}
export function forces(g: Game, s: ClanState) {
  const gains = s.fronts.map((f) =>
    f.score.map((_, j) => (j === s.side ? localSupport(g, f.district).total : 0)),
  )
  for (const b of g.bots) {
    const i = s.orders[b.id]
    if (i === undefined) continue
    gains[i][sideOf(g, b)] += strength(g, b, s.fronts[i])
  }
  return gains
}

// Three factions rotate their focus in order. The fourth rotates in reverse,
// so different pairs compete for a priority district in different rounds.
// This affects deployment only. Everyone uses the same strength and scoring.
export function rivalFocus(side: number, round: number) {
  return (side + round * (side === 3 ? 2 : 1)) % skills.length
}
export const rallyGap = 15
export function projectedLead(s: ClanState, i: number, gains: number[][]) {
  const next = s.fronts[i].score.map((n, j) => n + gains[i][j])
  return next[s.side] - Math.max(...next.filter((_, j) => j !== s.side))
}

// Rivals choose simultaneously from the last settled scores. They favour
// close contests, their own territory, and specialists with relevant skills.
function opposingOrders(g: Game, s: ClanState) {
  for (const [side] of banners(s).entries()) {
    if (side === s.side) continue
    const available = g.bots.filter(
      (b) =>
        sideOf(g, b) === side &&
        !truce(s, b.id) &&
        !(s.shifts[b.id] >= 3) &&
        g.ally?.botId !== b.id &&
        g.duel?.botId !== b.id,
    )
    const focus = rivalFocus(side, s.round)
    const placed = [0, 0, 0]
    for (let n = 0; n < fieldLimit && available.length; n++) {
      let pick = 0,
        zone = 0,
        best = -Infinity
      for (const [i, f] of s.fronts.entries()) {
        const gap = Math.max(...f.score) - f.score[side]
        const rally = s.wave >= waves - 1 && gap > 0 && gap <= rallyGap
        const priority = i === focus ? (rally ? 7 : 3) : 0
        const position =
          priority +
          (s.territory[f.district] === side ? 3 : 0) -
          Math.min(20, Math.abs(gap - 9) * 0.6) -
          placed[i] * 8
        for (const [j, b] of available.entries()) {
          const preference = (index(b) * 7 + side * 13 + i * 5 + s.wave * 17 + s.round) % 11
          const score =
            strength(g, b, f) + position + preference * 0.35 + (localRival(g, b.id, f.district) ? 6 : 0)
          if (score > best) {
            best = score
            pick = j
            zone = i
          }
        }
      }
      const [b] = available.splice(pick, 1)
      s.orders[b.id] = zone
      placed[zone]++
    }
  }
}

// The player can delegate to the squad. Evaluate at most 376 legal
// allocations, preferring leads, then margins and pressure on close races.
function autoOrders(g: Game, s: ClanState) {
  for (const id of s.team) delete s.orders[id]
  const opposition = forces(g, s)
  const margin = s.fronts.map(
    (f, i) =>
      f.score[s.side] +
      opposition[i][s.side] -
      Math.max(...f.score.map((n, j) => (j === s.side ? 0 : n + opposition[i][j]))),
  )
  const crew = g.bots.filter((b) => s.team.includes(b.id) && !unavailable(g, b) && !(s.shifts[b.id] >= 3))
  const power = crew.map((b) => s.fronts.map((f) => strength(g, b, f)))
  let best = -Infinity,
    solution: Record<string, number> = {}
  const candidate: Record<string, number> = {}
  function search(member: number, count: number) {
    if (member === crew.length || count === fieldLimit) {
      const value = margin.reduce((sum, n) => sum + (n > 0 ? 40 + Math.min(n, 6) : Math.max(-20, n)), 0)
      if (value > best) {
        best = value
        solution = { ...candidate }
      }
      return
    }
    const id = crew[member].id
    search(member + 1, count)
    for (let i = 0; i < margin.length; i++) {
      candidate[id] = i
      margin[i] += power[member][i]
      search(member + 1, count + 1)
      margin[i] -= power[member][i]
    }
    delete candidate[id]
  }
  search(0, 0)
  Object.assign(s.orders, solution)
}
export function automate(g: Game, on: boolean) {
  const s = g.clans
  if (!s) return 'Nejprve vyber klan.'
  s.auto = on
  if (on) autoOrders(g, s)
  return null
}

const neutral = { money: 1, rep: 1, heat: 1, duration: 1 }
export function clanMods(g: Game | undefined, t: Target, op: Op) {
  const s = g?.clans
  if (!s || !t.district || op === 'erase' || op === 'shield') return neutral
  const held = s.territory[t.district] === s.side
  const conflict = s.fronts.some((f) => f.district === t.district)
  return {
    money: held ? 1.25 : 1,
    duration: held ? 0.9 : 1,
    rep: conflict ? 1.2 : 1,
    heat: conflict ? 1.2 : 1,
  }
}
export const siteBonus = 3
export function clanJob(g: Game, t: Target, op: Op) {
  const s = g.clans
  if (!s || !t.district || op !== 'breach') return
  const f = s.fronts.find((f) => f.district === t.district)
  if (!f) return
  f.score[s.side] += siteBonus
}
export const bounty = (g: Game) => ({ money: 600 + 400 * g.upgrades.decoder, rep: 60 * g.upgrades.decoder })
function settleRound(g: Game, s: ClanState) {
  const reward = bounty(g)
  let cash = 0,
    rep = 0,
    count = 0
  for (const f of s.fronts) {
    const previous = s.territory[f.district]
    const score = Math.max(...f.score)
    const top = f.score.flatMap((v, i) => (v === score ? [i] : []))
    // A tied incumbent keeps control. Other ties rotate by round.
    const winner = top.includes(previous) ? previous : top[s.round % top.length]
    s.territory[f.district] = winner
    const won = winner === s.side
    if (won) {
      cash += reward.money
      rep += reward.rep
      count++
    }
    const d = s.delegation
    let envoy = ''
    if (d?.district === f.district) {
      const actor = g.bots.find((b) => b.id === d.id)!
      envoy = actor.name
      if (won && g.pulse) {
        const p = g.pulse
        const returned = (p.debts[d.id] ?? 0) < 2
        if (returned) p.debts[d.id] = (p.debts[d.id] ?? 0) + 1
        p.visitors = [d.id, ...p.visitors.filter((x) => x !== d.id)].slice(0, 4)
        p.serial++
        envoy += returned ? ' · +1 krytí' : ' · plné krytí'
        log(g, 'success', f.district + ' · ' + envoy + '. Další setkání na mapě.')
      }
    }
    s.history.unshift({
      ...(envoy ? { envoy } : {}),
      round: s.round,
      district: f.district,
      winner,
      previous: previous ?? null,
      score,
      mine: f.score[s.side],
      money: won ? reward.money : 0,
      rep: won ? reward.rep : 0,
    })
  }
  s.history.length = Math.min(18, s.history.length)
  s.earned += cash
  s.wins += count
  g.money += cash
  g.rep += rep
  log(
    g,
    count ? 'success' : 'warning',
    'Klany · konec kola ' + s.round + '. Získané čtvrti ' + count + '/3. +$' + cash + ', +' + rep + ' REP.',
  )
  delete s.delegation
  s.wave = 1
  s.round++
  startRound(s)
}
export function tickClans(g: Game) {
  const s = g.clans
  if (!s || g.time < s.next) return
  const gains = forces(g, s)
  for (const [i, f] of s.fronts.entries()) {
    f.score = f.score.map((n, j) => n + gains[i][j])
  }
  for (const b of g.bots) {
    const i = s.orders[b.id]
    if (i === undefined || s.shifts[b.id] >= 3 || (sideOf(g, b) === s.side && unavailable(g, b))) {
      s.shifts[b.id] = 0
      continue
    }
    const side = sideOf(g, b)
    const ahead = s.fronts[i].score[side] === Math.max(...s.fronts[i].score)
    const backing = side === s.side && sentiment(g, b.id) >= 3 ? 2 : 0
    s.trust[b.id] = Math.max(20, Math.min(100, loyalty(g, b) + (ahead ? 4 : -3) + backing))
    s.shifts[b.id] = (s.shifts[b.id] ?? 0) + 1
    if (side !== s.side) delete s.orders[b.id]
  }
  if (s.wave === waves) settleRound(g, s)
  else s.wave++
  s.next += waveTime
  opposingOrders(g, s)
  if (s.auto) autoOrders(g, s)
}
