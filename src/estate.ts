import type { Game, Op, Target } from './game.ts'
import { log } from './rivals.ts'

// Whole microcoins internally. Purchases round up and sales round down in
// whole game dollars, including when a player splits a swap into tiny orders.
export const BTC = 1_000_000
export const shiftLength = 240

export const locations = [
  {
    id: 'depot',
    title: 'Nákladové nádraží',
    perk: 'Pronájem +$1/s za server',
    detail: 'Poštovní vozy ukrývají stojany s disky.',
  },
  {
    id: 'ice',
    title: 'Ledárna',
    perk: 'Těžba BTC +25 %',
    detail: 'V betonových sklepích se pořád drží mráz.',
  },
  {
    id: 'tower',
    title: 'Vysílací věž',
    perk: 'Každé relé platí za dvě',
    detail: 'Na střeše nad vrstvou smogu je čistý signál.',
  },
] as const
export type LocationId = (typeof locations)[number]['id']
export const services = {
  off: { name: 'Volno', power: 0 },
  mine: { name: 'Těžba BTC', power: 2 },
  rent: { name: 'Pronájem', power: 1 },
  relay: { name: 'Relé', power: 1 },
} as const
export type Service = keyof typeof services
export type Room = { id: LocationId; slots: Service[] }
export type Cost = { cash: number; btc: number }
export const sites: Cost[] = [
  { cash: 840, btc: 0 },
  { cash: 6800, btc: 15000 },
  { cash: 28000, btc: 60000 },
]
export const boards: Cost[] = [
  { cash: 2600, btc: 8000 },
  { cash: 9000, btc: 34000 },
]

type Contract = Cost & {
  name: string
  description: string
  mine: number
  rent: number
  relay: number
  trace?: number
  download?: number
  rep?: number
}
export const incidents: { name: string; text: string; offers: Contract[] }[] = [
  {
    name: 'Město potmě',
    text: 'Výpadek na jihu odstavil dva bloky. Záložní síť unese jedinou smlouvu.',
    offers: [
      {
        name: 'Nouzový archiv',
        description: 'Nájem +50 %, těžba BTC −50 %',
        cash: 150,
        btc: 0,
        mine: 0.5,
        rent: 1.5,
        relay: 0,
      },
      {
        name: 'Rozhlas pro kryty',
        description: 'Dvě relé navíc, REP za průnik +35 %, oba výnosy −40 %',
        cash: 0,
        btc: 0,
        mine: 0.6,
        rent: 0.6,
        relay: 2,
        rep: 0.35,
      },
    ],
  },
  {
    name: 'Půlnoční přebytek',
    text: 'Elektrárna na nábřeží přepnula na noční tarif. Volný příkon můžeš využít jedním ze dvou způsobů.',
    offers: [
      {
        name: 'Přetaktovat sál',
        description: 'Těžba BTC +50 %, nájem −50 %, ztráta dvou relé',
        cash: 180,
        btc: 0,
        mine: 1.5,
        rent: 0.5,
        relay: -2,
      },
      {
        name: 'Posílit přenos',
        description: 'Odměna za stažení +20 %, dvě relé navíc, těžba BTC −50 %',
        cash: 0,
        btc: 0,
        mine: 0.5,
        rent: 1,
        relay: 2,
        download: 0.2,
      },
    ],
  },
  {
    name: 'Ústup z centra',
    text: 'Zatopené ulice vyhnaly z centra dva kolektivy. Oba hledají místo pro své stroje.',
    offers: [
      {
        name: 'Podzemní farma',
        description: 'Těžba BTC +40 %, nájem se zastaví, stopa +25 %',
        cash: 0,
        btc: 0,
        mine: 1.4,
        rent: 0,
        relay: 0,
        trace: 0.25,
      },
      {
        name: 'Datový azyl',
        description: 'Nájem +50 %, jedno relé navíc',
        cash: 0,
        btc: 6000,
        mine: 1,
        rent: 1.5,
        relay: 1,
      },
    ],
  },
]
type Shift = {
  start: number
  end: number
  onlineAt: number
  rooms: Room[]
  incident: number
  choice?: number
  tenths: number
  fees: number
  spentBTC: number
  earned: number
  mined: number
}
type Closing = Pick<Shift, 'end' | 'fees' | 'spentBTC' | 'earned' | 'mined'>
type Swap = { time: number; side: 'buy' | 'sell'; units: number; cash: number }
export type EstateState = {
  rooms: Room[]
  run?: Shift
  lastShift?: Closing
  wallet: number
  rate: number
  flow: number
  renew: boolean
  history: number[]
  swaps: Swap[]
  seed: number
  last: number
  nextPrice: number
}

export const btc = (units: number) =>
  (units / BTC).toLocaleString('cs-CZ', { maximumFractionDigits: 6, minimumFractionDigits: 3 }) + ' BTC'
const location = (id: LocationId) => locations.find((x) => x.id === id)
const clone = (rooms: Room[]) => rooms.map((r) => ({ id: r.id, slots: [...r.slots] }))
function record(g: Game, text: string) {
  log(g, 'info', 'Ústředny · ' + text)
}
function init(g: Game): EstateState {
  return {
    rooms: [],
    wallet: 0,
    rate: 50000,
    flow: 0,
    renew: false,
    history: [50000],
    swaps: [],
    seed: (g.seed ^ 0xb1a5632e) >>> 0,
    last: Math.floor(g.time),
    nextPrice: Math.floor(g.time) + 30,
  }
}
function roll(e: EstateState, n: number) {
  e.seed = (Math.imul(e.seed, 1664525) + 1013904223) >>> 0
  return Math.floor((e.seed / 4294967296) * n)
}
export function shortfall(g: Game, cost: Cost) {
  if (g.money < cost.cash) return 'Chybí $' + (cost.cash - g.money) + '.'
  const missing = cost.btc - (g.estate?.wallet ?? 0)
  return missing > 0 ? 'Chybí ' + btc(missing) + '.' : null
}
function pay(g: Game, e: EstateState, cost: Cost) {
  g.money -= cost.cash
  e.wallet -= cost.btc
}
export const starter = (id: LocationId): Room => ({
  id,
  slots: id === 'depot' ? ['rent', 'rent'] : id === 'ice' ? ['mine', 'rent'] : ['relay', 'mine'],
})
export function acquire(g: Game, id: LocationId) {
  const site = location(id)
  const e = g.estate ?? init(g)
  const cost = sites[e.rooms.length]
  if (!site || !cost || e.rooms.some((r) => r.id === id)) return 'Tuto ústřednu nelze koupit.'
  const error = shortfall(g, cost)
  if (error) return error
  pay(g, e, cost)
  e.rooms.push(starter(id))
  g.estate = e
  record(g, 'Převzato · ' + site.title)
  return null
}
export function expand(g: Game, id: LocationId) {
  const e = g.estate,
    r = e?.rooms.find((x) => x.id === id)
  if (!e || !r) return 'Ústředna ti nepatří.'
  const cost = boards[r.slots.length - 2]
  if (!cost) return 'Další server se už nevejde.'
  const error = shortfall(g, cost)
  if (error) return error
  pay(g, e, cost)
  r.slots.push('off')
  record(g, location(id)!.title + ' · připojen další server a napájení.')
  return null
}

// Changes to facilities and assignments stay in the plan until the next paid start.
export function assign(g: Game, id: LocationId, index: number, service: Service) {
  const room = g.estate?.rooms.find((x) => x.id === id)
  if (
    !room ||
    typeof service !== 'string' ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= room.slots.length ||
    !Object.hasOwn(services, service)
  )
    return 'Neplatný server nebo služba.'
  room.slots[index] = service
  return null
}

export function production(rooms: Room[], deal?: Contract) {
  let power = 0,
    capacity = 0,
    coins = 0,
    rent = 0,
    relay = 0
  for (const room of rooms) {
    capacity += room.slots.length + 1
    for (const slot of room.slots) {
      power += services[slot].power
      if (slot === 'mine') coins += room.id === 'ice' ? 150 : 120
      if (slot === 'rent') rent += room.id === 'depot' ? 5 : 4
      if (slot === 'relay') relay += room.id === 'tower' ? 2 : 1
    }
  }
  return {
    power,
    capacity,
    coins: Math.round(coins * (deal?.mine ?? 1)),
    rent: Math.round(10 * rent * (deal?.rent ?? 1)) / 10,
    relay: Math.min(4, Math.max(0, relay + (deal?.relay ?? 0))),
  }
}
export function contract(run?: Shift) {
  return run?.choice === undefined ? undefined : incidents[run.incident].offers[run.choice]
}
export function bonuses(relays: number, deal?: Contract) {
  return {
    money: 1 + 0.02 * relays + (deal?.download ?? 0),
    rep: 1 + 0.05 * relays + (deal?.rep ?? 0),
    heat: 1 - 0.06 * relays + (deal?.trace ?? 0),
    duration: 1 - 0.03 * relays,
  }
}
// The workshop uses the paid shift, never a draft or an offline relay.
export function runningService(g: Game, service: Service) {
  const run = g.estate?.run
  return (
    !!run && g.time >= run.onlineAt && g.time < run.end && run.rooms.some((r) => r.slots.includes(service))
  )
}

export function estateMods(g: Game, t: Target, op: Op) {
  const run = g.estate?.run
  if (!run || t.bot || op === 'erase' || op === 'shield' || g.time < run.onlineAt || g.time >= run.end)
    return { money: 1, duration: 1, heat: 1, rep: 1 }
  const deal = contract(run)
  const effects = bonuses(production(run.rooms, deal).relay, deal)
  return { ...effects, money: op === 'download' ? effects.money : 1, rep: op === 'breach' ? effects.rep : 1 }
}
export const reroute = 12
export function dispatchQuote(g: Game) {
  const e = g.estate,
    run = e?.run
  const p = production(e?.rooms ?? [], contract(run))
  const left = run ? run.end - Math.floor(g.time) : shiftLength
  const cost = run
    ? 120 + Math.ceil(Math.max(0, p.power - production(run.rooms).power) * left * 0.4)
    : p.power * 96
  let error = null
  if (!e || !p.power) error = 'Zvol alespoň jednu službu.'
  else if (p.power > p.capacity) error = 'Překročen příkon. Uvolni výkon nebo přidej server.'
  else if (run && g.time < run.onlineAt) error = 'Probíhá přepojení.'
  else if (run && left <= reroute) error = 'Počkej na konec směny.'
  else if (run && JSON.stringify(run.rooms) === JSON.stringify(e.rooms)) error = 'Plán odpovídá provozu.'
  else if (cost > g.money) error = 'Chybí $' + (cost - g.money) + '.'
  return { cost, error, plan: p, seconds: left - (run ? reroute : 0) }
}
function newShift(e: EstateState, now: number, rooms: Room[], cost: number): Shift {
  return {
    start: now,
    end: now + shiftLength,
    onlineAt: now,
    rooms: clone(rooms),
    incident: roll(e, incidents.length),
    tenths: 0,
    fees: cost,
    spentBTC: 0,
    earned: 0,
    mined: 0,
  }
}
export function autoRenew(g: Game, enabled: boolean) {
  if (!g.estate || typeof enabled !== 'boolean') return 'Nejdřív kup ústřednu.'
  g.estate.renew = enabled
  return null
}

export function dispatch(g: Game, quote: number) {
  const e = g.estate
  const { cost, error } = dispatchQuote(g)
  if (!e || error) return error ?? 'Nejdřív kup ústřednu.'
  if (quote !== cost) return 'Cena za přepojení se změnila.'
  g.money -= cost
  const now = Math.floor(g.time)
  if (e.run) {
    e.run.fees += cost
    e.run.rooms = clone(e.rooms)
    e.run.onlineAt = now + reroute
    record(g, 'Přepojení · odstávka ' + reroute + ' s.')
  } else {
    e.run = newShift(e, now, e.rooms, cost)
    record(g, 'Směna začíná · energie −$' + cost + '.')
  }
  return null
}

export function decide(g: Game, start: number, choice: number) {
  const e = g.estate,
    run = e?.run
  if (
    !e ||
    !run ||
    run.start !== start ||
    run.choice !== undefined ||
    g.time < run.start + 60 ||
    g.time >= run.end ||
    !Number.isInteger(choice)
  )
    return 'Smlouva není k dispozici.'
  const deal = incidents[run.incident].offers[choice]
  if (!deal) return 'Neznámá nabídka.'
  const error = shortfall(g, deal)
  if (error) return error
  pay(g, e, deal)
  run.choice = choice
  run.fees += deal.cash
  run.spentBTC += deal.btc
  record(g, 'Do konce směny platí smlouva · ' + deal.name + '.')
  return null
}

// Signed order flow moves the marginal price along a continuous ramp,
// with a floor and ceiling. Integrating between the same two positions in
// either direction makes a split trade equivalent before spread and rounding.
const reach = 7 * BTC
function multiplier(flow: number) {
  return 1 + Math.min(reach, Math.max(-reach, flow)) / (20 * BTC)
}
export function spot(e: EstateState) {
  return Math.round(e.rate * multiplier(e.flow))
}
function integrated(a: number, b: number) {
  const lo = Math.min(a, b),
    hi = Math.max(a, b)
  const left = Math.max(0, Math.min(hi, -reach) - lo)
  const right = Math.max(0, hi - Math.max(lo, reach))
  const middle = hi - lo - left - right
  return 0.65 * left + 1.35 * right + (middle * (multiplier(lo) + multiplier(hi))) / 2
}
export function swapQuote(e: EstateState, side: 'buy' | 'sell', units: number) {
  const buy = side === 'buy'
  const next = e.flow + (buy ? units : -units)
  const raw = e.rate * (buy ? 1.02 : 0.98)
  const value = (raw * integrated(e.flow, next)) / BTC
  return {
    rate: Math.round(raw * multiplier(e.flow)),
    average: units ? Math.round((value * BTC) / units) : 0,
    next: Math.round(e.rate * multiplier(next)),
    cash: buy ? Math.ceil(value) : Math.floor(value),
  }
}
export function affordable(e: EstateState, cash: number) {
  let lo = 0,
    hi = Math.min(Number.MAX_SAFE_INTEGER, Math.ceil((cash / (e.rate * 0.65)) * BTC))
  while (lo < hi) {
    const mid = lo + Math.ceil((hi - lo) / 2)
    if (swapQuote(e, 'buy', mid).cash <= cash) lo = mid
    else hi = mid - 1
  }
  return lo
}
export function swap(g: Game, side: 'buy' | 'sell', units: number, quote: number) {
  const e = g.estate
  if (!e || !['buy', 'sell'].includes(side) || !Number.isSafeInteger(units) || units <= 0)
    return 'Zadej kladné množství BTC.'
  const { cash } = swapQuote(e, side, units)
  if (cash !== quote) return 'Kurz se změnil. Zkontroluj částku.'
  if (cash < 1 || !Number.isSafeInteger(cash)) return 'Hodnota musí být alespoň $1.'
  if (side === 'sell' && units > e.wallet) return 'Nemáš dost BTC.'
  if (side === 'buy' && cash > g.money) return 'Nemáš dost dolarů.'
  const sign = side === 'buy' ? 1 : -1
  if (
    !Number.isSafeInteger(e.wallet + sign * units) ||
    !Number.isSafeInteger(e.flow + sign * units) ||
    !Number.isSafeInteger(g.money - sign * cash)
  )
    return 'Objem je mimo číselný rozsah.'
  g.money -= sign * cash
  e.wallet += sign * units
  e.flow += sign * units
  e.history[e.history.length - 1] = spot(e)
  e.swaps.unshift({ time: g.time, side, units, cash })
  e.swaps.length = Math.min(12, e.swaps.length)
  return null
}

export function tickEstate(g: Game) {
  const e = g.estate
  if (!e || g.time <= e.last || !Number.isInteger(g.time)) return
  e.last = g.time
  if (g.time >= e.nextPrice) {
    const demand = Math.max(-1200, Math.min(1200, ((g.exchange?.books['Těžba']?.bid ?? 420) - 420) * 5))
    const noise = roll(e, 7601) - 3800
    e.rate = Math.max(30000, Math.min(75000, Math.round(e.rate + (50000 - e.rate) * 0.21 + demand + noise)))
    e.flow = Math.trunc(e.flow * 0.7)
    e.history.push(spot(e))
    if (e.history.length > 36) e.history.shift()
    e.nextPrice += 30
  }
  const run = e.run
  if (!run) return
  if (g.time > run.onlineAt && g.time <= run.end) {
    const p = production(run.rooms, contract(run))
    run.tenths += Math.round(p.rent * 10)
    const settled = Math.floor(run.tenths / 10)
    run.tenths %= 10
    run.earned += settled
    run.mined += p.coins
    g.money += settled
    e.wallet += p.coins
  }
  if (g.time === run.start + 60) record(g, incidents[run.incident].name + ' · dvě nabídky v ústředně.')
  if (g.time >= run.end) {
    const { end, fees, spentBTC, earned, mined } = run
    e.lastShift = { end, fees, spentBTC, earned, mined }
    delete e.run
    if (e.renew) {
      // Renew only the paid deployment. A pending edit never changes the
      // user's debit and a one-shift incident contract cannot renew itself.
      const cost = production(run.rooms).power * 96
      if (g.money >= cost) {
        g.money -= cost
        e.run = newShift(e, end, run.rooms, cost)
        record(g, 'Obnovena směna · energie −$' + cost + '.')
        return
      }
      e.renew = false
      record(g, 'Automatické obnovení vypnuto. Peněženka nestačí na proud.')
    }
    record(g, 'Konec směny · příjem $' + earned + ' a ' + btc(mined) + '.')
  }
}
