import { board, personal, witness } from './pulse.ts'
import { balance, isOpen, names, record as recordBank, writeBalance, type Purse } from './accounts.ts'
import { sentiment } from './memories.ts'
import type { Game } from './game'

export const categories = [
  { id: 'Archiv', title: 'Zvukové stopy', base: 110, hint: 'Dvojnásobný příjem z dat' },
  { id: 'Trezor', title: 'Historie transakcí', base: 125, hint: 'Dvojnásobný obsah trezoru' },
  { id: 'Těžba', title: 'Výpočetní modely', base: 105, hint: 'Dvojnásobný příjem z těžby' },
  { id: 'Úkryt', title: 'Stínové profily', base: 130, hint: 'Poloviční digitální stopa' },
  { id: 'Prestiž', title: 'Digitální podpisy', base: 145, hint: 'Dvojnásobek reputace' },
  { id: 'Rozcestník', title: 'Mapy spojení', base: 90, hint: 'Dvojnásobek peněz za průnik' },
] as const
export type Category = (typeof categories)[number]
export const marketMinute = (g: Game) => Math.floor(g.time / 60)
export type Side = 'buy' | 'sell'
type Point = { bid: number; ask: number; volume: number }
export interface Book extends Point {
  history: Point[]
  previous?: { demand: number; shock: number; noise: number; flow?: number }
  // Old saves without depth counters continue from the remaining top level.
  extraBuys?: number
  extraSales?: number
  playerFlow?: number
  bidSize: number
  askSize: number
  buyer: string
  seller: string
  demand: number
  shock: number
  purchases: number
  invested: number
  realized: number
  consumed: number
  researchCost: number
}
export interface LimitOrder {
  id: number
  category: string
  side: Side
  limit: number
  // Sell-only bracket. The first auction reaching either stop or limit
  // sells the reserved inventory once and retires both triggers.
  stop?: number
  amount: number
  remaining: number
  time: number
}
interface Trade {
  peer?: string
  agreement?: number
  actor: string
  category: string
  side: Side
  amount: number
  price: number
  total?: number
  time: number
  profit?: number
  order?: number
  trigger?: 'stop' | 'target'
}
export interface ExchangeState {
  agreements?: Agreement[]
  receipts?: Receipt[]
  books: Record<string, Book>
  dealers: { cash: number; units: number[] }[]
  seed: number
  serial: number
  last: number
  orders: LimitOrder[]
  trades: Trade[]
  tape: Trade[]
  news: { time: number; category: string; text: string; shock: number }[]
}
const desks = ['Archiv 7', 'Spodní pásmo', 'Západní uzel', 'Stanice 03', 'Šedý okruh', 'Severní linka']
const bulletins = [
  ['Obnovený vysílač hledá hlasy přeživších.', 'V tunelu se našly kopie záznamů.'],
  ['Správci trezorů ověřují staré převody.', 'Záložní účetní knihy jsou veřejné.'],
  ['Rozvodna poptává nové modely zátěže.', 'Výpočetní hala odstavila poslední sál.'],
  ['Na hranici sektoru začaly kontroly.', 'Kontrolní stanoviště osiřela.'],
  ['Depozitář vyžaduje ověřené podpisy.', 'Úřad odvolal platnost starých podpisů.'],
  ['Přerušené spoje potřebují náhradní trasy.', 'Zveřejnili plán servisních šachet.'],
]
export const reference = (c: Category) => c.base * 4
const floorBid = (c: Category) => Math.round(reference(c) * 0.35)
const maxBid = (c: Category) => reference(c) * 2
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
function random(s: ExchangeState, n: number) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return Math.floor((s.seed / 4294967296) * n)
}

// Quotes are firm for a game minute. A walk through the same simulation
// before the opening auction provides history without looking into the future.
function initialize(g: Game): ExchangeState {
  const s: ExchangeState = {
    books: {},
    dealers: [],
    seed: g.seed ^ 0x67a573c3,
    serial: 0,
    last: Math.max(0, Math.floor((g.time - 1) / 3) * 3),
    orders: [],
    trades: [],
    tape: [],
    news: [],
  }
  for (const c of categories) {
    const ref = reference(c)
    s.books[c.id] = {
      bid: ref,
      ask: ref + 18,
      volume: 0,
      history: [],
      bidSize: 0,
      askSize: 0,
      buyer: '',
      seller: '',
      demand: 0,
      shock: 0,
      purchases: 0,
      invested: 0,
      realized: 0,
      consumed: 0,
      researchCost: 0,
    }
  }
  s.dealers = g.bots.map((b) => ({
    cash: 2500 + b.power * 800,
    units: categories.map(() => 2 + random(s, 8)),
  }))
  for (let second = -1797; second <= 0; second += 3) {
    tradeFlow(g, s, second)
    if (second % 60 === 0) reprice(s)
  }
  return s
}
export function exchange(g: Game) {
  return (g.exchange ??= initialize(g))
}
export function book(g: Game, c: Category) {
  return exchange(g).books[c.id]
}

function tradeFlow(g: Game, s: ExchangeState, time: number) {
  const i = random(s, categories.length)
  const c = categories[i],
    b = s.books[c.id],
    ref = reference(c)
  if (Math.abs(time % 30) === 15) {
    const sign = random(s, 2) ? 1 : -1
    const shock = sign * (12 + random(s, 14))
    b.shock += shock
    s.news.unshift({ category: c.id, shock, time, text: bulletins[i][sign === 1 ? 0 : 1] })
    s.news.length = Math.min(8, s.news.length)
  }
  // Each hacker trades against the wholesale desk using a separate cash
  // account and inventory. Only refinancing touches their raid wallet.
  if (!s.dealers.length) return
  const j = random(s, s.dealers.length),
    d = s.dealers[j],
    hacker = g.bots[j]
  if (!hacker) return
  // A tapped-out desk can be refinanced from the trader’s raid earnings.
  if (d.cash < b.ask && !d.units[i] && time > 0 && !s.agreements?.some((a) => a.dealer === hacker.id)) {
    const capital = Math.min(hacker.money, 3 * b.ask)
    d.cash += capital
    hacker.money -= capital
  }
  const demand = clamp(50 + (1 - b.bid / ref) * 34 + b.shock / 2, 10, 90)
  let buy = !d.units[i] || random(s, 100) < demand
  if (d.cash < b.ask) buy = false
  const qty = Math.min(
    1 + random(s, 1 + Math.ceil(hacker.power / 3)),
    buy ? Math.floor(d.cash / b.ask) : d.units[i],
  )
  if (!qty) return
  const unit = buy ? b.ask : b.bid
  const delta = buy ? qty : -qty
  d.cash -= delta * unit
  d.units[i] += delta
  b.demand += delta
  b.volume += qty
  s.tape.unshift({
    actor: hacker.name,
    category: c.id,
    side: buy ? 'buy' : 'sell',
    amount: qty,
    price: unit,
    time,
  })
  s.tape.length = Math.min(40, s.tape.length)
}
// A zero-noise indication uses exactly the same caps and rounding as the
// auction. Reading it never draws from the simulation's random stream.
function clearing(b: Book, c: Category, extraDemand = 0, noise = 0) {
  const ref = reference(c)
  const player = b.playerFlow ?? 0
  const flow = clamp((b.demand - player) * 2 + clamp((player + extraDemand) * 2, -3, 3), -25, 25)
  const pressure = clamp(flow + b.shock + noise, -38, 38)
  const next = Math.round(b.bid + (ref - b.bid) * 0.24 + (ref * pressure) / 100)
  return { bid: clamp(next, floorBid(c), maxBid(c)), pressure, flow }
}
export function indication(b: Book, c: Category, extraDemand = 0) {
  return clearing(b, c, extraDemand).bid
}
function reprice(s: ExchangeState) {
  for (const c of categories) {
    const b = s.books[c.id]
    b.history.push({ bid: b.bid, ask: b.ask, volume: b.volume })
    if (b.history.length > 30) b.history.shift()
    const noise = random(s, 9) - 4
    const { bid, pressure, flow } = clearing(b, c, 0, noise)
    b.previous = { demand: b.demand, shock: b.shock, noise, flow }
    b.bid = bid
    b.ask = b.bid + Math.ceil(b.bid * (0.035 + Math.abs(pressure) * 0.0015))
    const desk = random(s, desks.length)
    b.buyer = desks[desk]
    b.seller = desks[(desk + 1 + random(s, desks.length - 1)) % desks.length]
    b.bidSize = clamp(27 + random(s, 18) + Math.trunc(flow / 4), 24, 48)
    b.askSize = clamp(27 + random(s, 18) - Math.trunc(flow / 4), 24, 48)
    b.extraBuys = b.extraSales = b.playerFlow = 0
    b.demand = 0
    b.shock = 0
    b.volume = 0
  }
}
export function price(g: Game, c: Category, offset = 0) {
  const b = book(g, c)
  return offset < 0 ? b.history[Math.max(0, b.history.length + Math.floor(offset))].bid : b.bid
}
function held(g: Game, c: Category) {
  const b = g.exchange?.books[c.id]
  const downloads = g.targets.reduce((n, t) => n + (!t.bot && t.specialty === c.id ? t.downloads : 0), 0)
  return Math.max(
    0,
    downloads +
      (g.radioArchive?.samples[c.id] ?? 0) +
      (b?.purchases ?? 0) -
      (g.soldSamples[c.id] ?? 0) -
      (b?.consumed ?? 0),
  )
}
export function stock(g: Game, category?: string) {
  const units = categories.reduce((n, c) => n + (!category || category === c.id ? held(g, c) : 0), 0)
  const reserved =
    g.exchange?.orders.reduce(
      (n, o) => n + (o.side === 'sell' && (!category || category === o.category) ? o.remaining : 0),
      0,
    ) ?? 0
  const escrow =
    g.exchange?.agreements?.reduce(
      (sum, a) => sum + (a.kind !== 'buy' && (!category || a.category === category) ? a.amount : 0),
      0,
    ) ?? 0
  return Math.max(0, units - reserved - escrow)
}
// The first quote belongs to the minute auction. A larger market order
// walks the standing offers behind it. The terminal market maker always
// sells above reference and buys below it, even across a repricing. This
// bounds arbitrage profits independently of the size of the wallet.
export function depth(b: Book, c: Category, side: Side) {
  const buy = side === 'buy'
  const unit = buy ? b.ask : b.bid
  const ref = reference(c)
  let used = buy ? (b.extraBuys ?? 0) : (b.extraSales ?? 0)
  const levels = [{ size: buy ? b.askSize : b.bidSize, unit }]
  for (const [size, spread, anchor] of [
    [50, 3, 65],
    [100, 6, 85],
    [250, 10, 97],
    [Infinity, 12, 103],
  ]) {
    const available = size - Math.min(size, used)
    used = Math.max(0, used - size)
    if (available > 0)
      levels.push({
        size: available,
        unit: buy
          ? Math.ceil(Math.max(unit * (100 + spread), ref * anchor) / 100)
          : Math.floor(Math.min(unit * (100 - spread), ref * (200 - anchor)) / 100),
      })
  }
  return levels.filter((row) => row.size > 0)
}

export function instantQuote(b: Book, c: Category, side: Side, n: number) {
  let amount = 0,
    remaining = n
  const lots: { n: number; unit: number }[] = []
  for (const row of depth(b, c, side)) {
    if (!remaining) break
    const count = Math.min(remaining, row.size)
    amount += count * row.unit
    lots.push({ n: count, unit: row.unit })
    remaining -= count
  }
  return { amount, lots, average: n ? amount / n : 0 }
}

export function maxTrade(g: Game, c: Category, side: Side, limit?: number) {
  const b = book(g, c)
  const buy = side === 'buy'
  const cap = buy ? Number.MAX_SAFE_INTEGER - b.purchases : stock(g, c.id)
  if (limit !== undefined) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 99999) return 0
    return buy ? Math.min(cap, Math.floor(g.money / limit)) : cap
  }
  let budget = buy
    ? Math.min(g.money, Number.MAX_SAFE_INTEGER - b.invested)
    : Number.MAX_SAFE_INTEGER - g.money
  let quantity = 0
  for (const row of depth(b, c, side)) {
    const take = Math.min(row.size, Math.floor(budget / row.unit))
    quantity += take
    budget -= take * row.unit
    if (take < row.size) break
  }
  return Math.min(cap, quantity)
}

export function portfolio(g: Game, c: Category) {
  const b = book(g, c)
  const total = held(g, c)
  const free = stock(g, c.id)
  const value = instantQuote(b, c, 'sell', total).amount
  return {
    total,
    free,
    locked: total - free,
    value,
    cost: b.invested,
    realized: b.realized,
    unrealized: value - b.invested,
    average: total ? Math.round(b.invested / total) : 0,
  }
}
function unitCost(g: Game, c: Category, n: number) {
  const cost = book(g, c).invested,
    total = held(g, c)
  if (!n) return 0
  if (n === total) return cost
  if (Number.isSafeInteger(cost * n)) return Math.round((cost * n) / total)
  return Number((BigInt(cost) * BigInt(n) + BigInt(Math.floor(total / 2))) / BigInt(total))
}
export function consumeSamples(g: Game, c: Category, n: number) {
  if (!categories.includes(c) || !Number.isSafeInteger(n) || n < 1 || n > stock(g, c.id))
    return 'Nemáš dost volných vzorků.'
  const b = book(g, c),
    value = unitCost(g, c, n)
  b.invested -= value
  b.researchCost += value
  b.consumed += n
  return null
}

function record(g: Game, text: string) {
  g.logs.unshift({ id: ++g.serial, time: g.time, tone: 'success', text: 'Burza · ' + text })
  if (g.logs.length > 120) g.logs.pop()
}

// An open buy order has already paid remaining × limit. Credit any
// improvement immediately. Sell orders keep the basis until actual delivery.
function execute(g: Game, c: Category, side: Side, n: number, order?: LimitOrder) {
  const s = exchange(g),
    b = s.books[c.id]
  const buying = side === 'buy',
    unit = buying ? b.ask : b.bid
  const total = order && order.stop === undefined ? n * unit : instantQuote(b, c, side, n).amount
  const trade: Trade = {
    actor: g.name,
    time: g.time,
    category: c.id,
    side,
    amount: n,
    price: total / n,
    total,
  }
  if (buying) {
    g.money += (order?.limit ?? 0) * n - total
    b.purchases += n
    b.invested += total
    b.extraBuys = (b.extraBuys ?? 0) + Math.max(0, n - b.askSize)
    b.askSize = Math.max(0, b.askSize - n)
  } else {
    const cost = unitCost(g, c, n)
    g.money += total
    b.invested -= cost
    trade.profit = total - cost
    b.realized += trade.profit
    g.soldSamples[c.id] = (g.soldSamples[c.id] ?? 0) + n
    b.extraSales = (b.extraSales ?? 0) + Math.max(0, n - b.bidSize)
    b.bidSize = Math.max(0, b.bidSize - n)
  }
  if (order) {
    order.remaining -= n
    trade.order = order.id
    if (order.stop !== undefined) trade.trigger = b.bid <= order.stop ? 'stop' : 'target'
  }
  b.playerFlow = (b.playerFlow ?? 0) + (buying ? n : -n)
  b.demand += buying ? n : -n
  b.volume += n
  // The other side of a busy market notices the player's trade.
  const seen = s.tape.find((x) => x.category === c.id && x.side !== side)
  const contact = g.bots.find((b) => b.name === seen?.actor) ?? g.bots.find((b) => b.style === 'Makléř')
  if (contact) witness(g, contact.id, 'trade', c.title)
  s.trades.unshift(trade)
  s.trades.length = Math.min(s.trades.length, 80)
  record(
    g,
    (order ? '#' + order.id + ' · ' : '') +
      (trade.trigger ? (trade.trigger === 'stop' ? 'Stop' : 'Cíl') + ' · ' : '') +
      c.title +
      ' × ' +
      n +
      ' · ' +
      (buying ? 'nákup za ' : 'prodej za ') +
      '$' +
      total,
  )
}
function invalid(g: Game, c: Category, side: Side, n: number, unit: number): string | null {
  if (!categories.includes(c) || !['buy', 'sell'].includes(side) || !Number.isSafeInteger(n) || n < 1)
    return 'Zadej celý kladný počet kusů.'
  if (!Number.isSafeInteger(unit) || unit < 1 || unit > 99999) return 'Zadej cenu od $1 do $99 999.'
  if (side === 'sell' && n > stock(g, c.id)) return 'Nemáš dost volných vzorků.'

  return null
}
export function marketTrade(g: Game, c: Category, side: Side, n: number, quote: number, expected?: number) {
  const err = invalid(g, c, side, n, quote)
  if (err) return err
  const b = book(g, c)
  if ((side === 'buy' ? b.ask : b.bid) !== quote) return 'Cena se změnila. Zkontroluj novou nabídku.'
  const preview = previewTrade(g, c, side, n)
  if (preview.reason !== null) return preview.reason
  if (expected !== undefined && expected !== preview.amount)
    return 'Nabídka se změnila. Zkontroluj celkovou cenu.'
  execute(g, c, side, n)
  return null
}
export const sell = (g: Game, c: Category, n: number, quote: number) => marketTrade(g, c, 'sell', n, quote)
export const buySamples = (g: Game, c: Category, n: number, quote: number) =>
  marketTrade(g, c, 'buy', n, quote)
function fillSize(b: Book, side: Side, n: number, limit: number) {
  if (side === 'buy') return limit >= b.ask ? Math.min(n, b.askSize) : 0
  return limit <= b.bid ? Math.min(n, b.bidSize) : 0
}

// Report only the part that can settle at the current quote. The rest of
// a limit order is escrow, never projected profit at a hypothetical price.
export function previewTrade(g: Game, c: Category, side: Side, n: number, limit?: number) {
  const b = book(g, c)
  const buy = side === 'buy'
  const unit = buy ? b.ask : b.bid
  const reason = invalid(g, c, side, n, limit ?? unit)
  if (reason) return { reason } as const
  if (limit !== undefined && exchange(g).orders.length >= 24)
    return { reason: 'Máš už 24 otevřených pokynů.' } as const
  const filled = limit === undefined ? n : fillSize(b, side, n, limit)
  const waiting = n - filled
  const { amount, lots, average } = instantQuote(b, c, side, filled)
  const required = limit === undefined ? amount : n * limit
  if (
    !Number.isSafeInteger(amount) ||
    !Number.isSafeInteger(b.volume + filled) ||
    (buy
      ? !Number.isSafeInteger(required) ||
        !Number.isSafeInteger(b.invested + amount) ||
        !Number.isSafeInteger(b.purchases + filled)
      : !Number.isSafeInteger(g.money + amount))
  )
    return { reason: 'Částka překračuje přesnost účtu.' } as const
  if (buy && required > g.money) return { reason: 'V peněžence nemáš dost peněz.' } as const
  const reserved = buy ? waiting * (limit ?? 0) : 0
  const basis = buy ? amount : unitCost(g, c, filled)
  const result = (buy ? instantQuote(b, c, 'sell', filled).amount : amount) - basis
  if (!buy && !Number.isSafeInteger(b.realized + result))
    return { reason: 'Částka překračuje přesnost účtu.' } as const
  const estimate = indication(b, c, buy ? filled : -filled)
  const impact = estimate - indication(b, c)
  // Quotes always include at least the minimum spread above the bid.
  const lowerAsk = floorBid(c) + Math.ceil(floorBid(c) * 0.035)
  const unreachable = limit !== undefined && (buy ? limit < lowerAsk : limit > maxBid(c))
  return {
    reason: null,
    filled,
    waiting,
    unit,
    amount,
    lots,
    average,
    reserved,
    result,
    basis,
    estimate,
    impact,
    unreachable,
    balance: g.money + (buy ? -amount - reserved : amount),
    breakEven: filled ? Math.ceil(basis / filled) : null,
  } as const
}

export function bracketRange(c: Category) {
  return { low: floorBid(c), high: maxBid(c) }
}

export function bracketProblem(g: Game, c: Category, n: number, stop: number, target: number) {
  const err = invalid(g, c, 'sell', n, target)
  if (err) return err
  const { low, high } = bracketRange(c)
  const { bid } = book(g, c)
  if (bid === low || bid === high) return 'Výkup je na krajní hodnotě. Počkej na změnu ceny.'
  if (!Number.isSafeInteger(stop) || stop < low || target > high)
    return 'Nastav celé ceny v rozsahu $' + low + ' až $' + high + '.'
  if (stop >= bid || target <= bid) return 'Stop musí být pod aktuálním výkupem, cíl nad ním.'
  if (exchange(g).orders.length >= 24) return 'Máš už 24 otevřených pokynů.'
  return null
}

export function placeBracket(g: Game, c: Category, n: number, stop: number, target: number) {
  const problem = bracketProblem(g, c, n, stop, target)
  if (problem) return problem
  const s = exchange(g)
  s.orders.push({
    id: ++s.serial,
    category: c.id,
    side: 'sell',
    limit: target,
    stop,
    amount: n,
    remaining: n,
    time: g.time,
  })
  return null
}

function matchOrders(g: Game, auction = false) {
  const s = exchange(g)
  // Limit orders have price/time priority at the primary quote. Brackets
  // compare the same opening bid, then consume remaining depth in FIFO order.
  s.orders.sort((a, b) => {
    if (a.stop !== undefined && b.stop !== undefined) return a.id - b.id
    if (a.stop !== undefined) return 1
    if (b.stop !== undefined) return -1
    return a.side === b.side
      ? (a.side === 'buy' ? b.limit - a.limit : a.limit - b.limit) || a.id - b.id
      : a.side.localeCompare(b.side)
  })
  for (const o of s.orders) {
    const b = s.books[o.category]
    if (o.stop !== undefined && (!auction || (b.bid > o.stop && b.bid < o.limit))) continue
    const n = o.stop !== undefined ? o.remaining : fillSize(b, o.side, o.remaining, o.limit)
    if (!n) continue
    const c = categories.find((x) => x.id === o.category)!
    // A long-lived order may outlive the wallet or stock levels at placement.
    if (!Number.isSafeInteger(b.volume + n)) continue
    if (o.side === 'buy') {
      if (
        !Number.isSafeInteger(g.money + (o.limit - b.ask) * n) ||
        !Number.isSafeInteger(b.invested + n * b.ask) ||
        !Number.isSafeInteger(b.purchases + n)
      )
        continue
    } else {
      const proceeds = instantQuote(b, c, 'sell', n).amount
      const result = proceeds - unitCost(g, c, n)
      if (!Number.isSafeInteger(g.money + proceeds) || !Number.isSafeInteger(b.realized + result)) continue
    }
    execute(g, c, o.side, n, o)
  }
  s.orders = s.orders.filter((o) => o.remaining)
}
export function placeOrder(g: Game, c: Category, side: Side, n: number, limit: number) {
  const err = invalid(g, c, side, n, limit)
  if (err) return err
  const { reason } = previewTrade(g, c, side, n, limit)
  if (reason) return reason
  const s = exchange(g)
  if (side === 'buy') g.money -= n * limit
  const o = { id: ++s.serial, category: c.id, side, limit, amount: n, remaining: n, time: g.time }
  s.orders.push(o)
  matchOrders(g)
  return null
}
export function cancelOrder(g: Game, id: number) {
  const s = exchange(g)
  const i = s.orders.findIndex((o) => o.id === id)
  if (i < 0) return 'Pokyn už není otevřený.'
  const o = s.orders[i]
  if (o.side === 'buy' && !Number.isSafeInteger(g.money + o.limit * o.remaining))
    return 'Částka překračuje přesnost účtu. Nejdřív ulož část peněz v bance.'
  s.orders.splice(i, 1)
  if (o.side === 'buy') g.money += o.limit * o.remaining
  return null
}

export function tickExchange(g: Game) {
  const s = exchange(g)
  while (s.last + 3 <= g.time) {
    s.last += 3
    tradeFlow(g, s, s.last)
    if (s.last % 60 === 0) {
      reprice(s)
      matchOrders(g, true)
    }
  }
  if (s.agreements?.length)
    for (const a of s.agreements.slice()) if (a.due <= g.time) deliverAgreement(g, a.id)
}

// A personal desk is backed by the same inventory and capital that move the public tape.
export type Kind = 'buy' | 'sell' | 'swap' | 'pass'
type Instrument = Category['id']
export type Proposal = {
  dealer: string
  kind: Kind
  category: Instrument
  account: Purse
  amount: number
  wanted?: Instrument
  request?: number
}
type Terms = {
  unit: number
  cash: number
  server?: string
  receive: number
  otherUnit: number
  wait: number
  extra: number
}
export type Agreement = Proposal & Terms & { id: number; start: number; due: number; cancelUntil: number }
type Receipt = Agreement & { outcome: 'done' | 'cancel' | 'early'; time: number }
export const routes: Record<Purse, { seconds: number; edge: number; focus?: Instrument }> = {
  money: { seconds: 10, edge: 0 },
  bank: { seconds: 16, edge: 4 },
  kobalt: { seconds: 37, edge: 12 },
  bastion: { seconds: 19, edge: 5, focus: 'Úkryt' },
  mlha: { seconds: 8, edge: 1, focus: 'Prestiž' },
  rift: { seconds: 17, edge: 5, focus: 'Těžba' },
  most: { seconds: 12, edge: 3, focus: 'Rozcestník' },
  kvant: { seconds: 14, edge: 4, focus: 'Archiv' },
  index: { seconds: 21, edge: 7, focus: 'Trezor' },
}
const expertise: Record<Game['bots'][number]['style'], Instrument> = {
  Těžař: 'Těžba',
  Archivář: 'Archiv',
  Makléř: 'Trezor',
  Stín: 'Úkryt',
  Strážce: 'Úkryt',
  Kurýr: 'Rozcestník',
  Duelant: 'Prestiž',
  Lovec: 'Trezor',
}
const commodity = (key: string) => categories.find((c) => c.id === key)!
export function preferredCategory(g: Game, id: string) {
  const b = g.bots.find((b) => b.id === id)
  return b ? commodity(expertise[b.style]) : categories[0]
}

export function desksFor(g: Game, c: Category) {
  const s = exchange(g)
  const sites = new Map(g.targets.filter((t) => !t.bot).map((t) => [t.id, t]))
  const map = g.pulse && board(g.pulse)
  const local = new Set(map?.links.map((l) => sites.get(l.site)?.district))
  const idx = categories.indexOf(c)
  return g.bots.map((bot, i) => {
    const ledger = s.dealers[i]
    const site = sites.get(bot.holding)
    const nearby = !!site?.district && local.has(site.district)
    const route = !!map?.links.some(
      (l) => l.holder === 'player' && (l.partner === bot.id || l.site === bot.holding),
    )
    const trust = sentiment(g, bot.id)
    const skilled = expertise[bot.style] === c.id
    const native = site?.specialty === c.id
    const friend = personal(g, bot.id)
    const units = ledger.units[idx]
    const score =
      (skilled ? 6 : 0) + (native ? 4 : 0) + (nearby ? 3 : 0) + (route ? 7 : 0) + (friend ? 4 : 0) + trust * 2
    return { bot, site, nearby, route, friend, skilled, native, trust, units, cash: ledger.cash, score }
  })
}
type Contact = ReturnType<typeof desksFor>[number]
export function rankedDesks(g: Game, c: Category, kind: Kind) {
  return desksFor(g, c).sort((a, b) => {
    function fit(d: Contact) {
      const volume = kind === 'buy' ? d.units : Math.floor(d.cash / book(g, c).bid)
      const viable = kind === 'pass' ? !!d.site && d.site.level <= g.upgrades.decoder : volume > 0
      return (viable ? 100 : 0) + d.score + Math.min(volume, 7)
    }
    return fit(b) - fit(a)
  })
}

// Compare identical cash and sample legs against the live public ladder. A pass has no cash equivalent.
export function spotDifference(g: Game, a: Proposal & Terms) {
  const c = commodity(a.category)
  if (a.kind === 'buy') return instantQuote(book(g, c), c, 'buy', a.amount).amount - a.cash
  const paid = a.amount - (a.kind === 'pass' ? 1 : 0)
  const wanted = a.wanted ? commodity(a.wanted) : undefined
  const replacement = wanted ? instantQuote(book(g, wanted), wanted, 'buy', a.receive).amount : 0
  return a.cash + replacement - instantQuote(book(g, c), c, 'sell', paid).amount
}

export function directQuote(g: Game, p: Proposal) {
  const c = commodity(p.category)
  if (!c || !['buy', 'sell', 'pass', 'swap'].includes(p.kind) || !Object.hasOwn(routes, p.account))
    return { error: 'Neznámý druh dohody.' } as const
  const d = desksFor(g, c).find((x) => x.bot.id === p.dealer)
  if (!d) return { error: 'Kontakt není k dispozici.' } as const
  if (!Number.isSafeInteger(p.amount) || p.amount < 1)
    return { error: 'Zadej kladný celý počet vzorků.' } as const
  if (p.request !== undefined && (!Number.isSafeInteger(p.request) || p.request < 1))
    return { error: 'Zadej cenu v celých dolarech.' } as const
  const buy = p.kind === 'buy',
    pass = p.kind === 'pass',
    swap = p.kind === 'swap'
  const route = routes[p.account]
  const b = book(g, c)
  const spread = b.ask - b.bid
  // A negotiated sale is always below the midpoint and a purchase always above.
  // This holds across different dealers, swaps and the subsidized Index pair.
  const supply = buy ? d.units : Math.floor(d.cash / b.bid)
  const bankEdge = route.edge + (route.focus === c.id ? 7 : 0)
  const lot = p.amount >= 5 ? 4 : p.amount >= 3 ? 2 : 0
  const edge = clamp(7 + d.score + bankEdge + lot + Math.min(supply, 8), 0, 36)
  const room = Math.floor((spread - 1) / 2)
  const rebate = Math.min(Math.max(0, room - 1), Math.floor((spread * edge) / 100))
  const bestRebate = Math.min(
    room,
    Math.max(rebate + 1, Math.floor((spread * Math.min(48, edge + 14)) / 100)),
  )
  const start = buy ? b.ask - rebate : b.bid + rebate
  const best = buy ? b.ask - bestRebate : b.bid + bestRebate
  const proposed = p.request ?? start
  const unit = clamp(proposed, Math.min(start, best), Math.max(start, best))
  const extra = unit === start ? 0 : Math.ceil((35 * Math.abs(unit - start)) / Math.abs(best - start))
  const wait = route.seconds + extra
  const paid = p.amount - (pass ? 1 : 0)
  const gross = paid * unit
  const s = exchange(g)
  const assets = s.dealers[g.bots.indexOf(d.bot)]
  const other = swap && p.wanted ? commodity(p.wanted) : undefined
  const ask = other ? book(g, other) : undefined
  const otherUnit = ask ? ask.ask - Math.floor(((ask.ask - ask.bid) * edge) / 100) : 0
  const available = other ? assets.units[categories.indexOf(other)] : 0
  const receive = other ? Math.min(available, Math.floor(gross / otherUnit)) : 0
  const cash = gross - receive * otherUnit
  const server = pass ? d.site?.id : undefined
  const terms: Terms = { unit, cash, ...(server ? { server } : {}), receive, otherUnit, wait, extra }
  let blocked: string | null = null
  if (!isOpen(g, p.account)) blocked = 'Otevři si účet pro vypořádání.'
  else if (!Number.isSafeInteger(gross)) blocked = 'Částka překračuje přesnost účtu.'
  else if (buy && p.amount > d.units) blocked = 'Na skladě zbývá ' + d.units + ' ks.'
  else if (!buy && stock(g, c.id) < p.amount)
    blocked = 'Chybí volné vzorky. Nakup je nebo stáhni data na serveru.'
  else if (buy && cash > balance(g, p.account))
    blocked = 'Na úhradu chybí $' + (cash - balance(g, p.account)) + '.'
  else if (swap && (!other || other === c)) blocked = 'Vyber jiný druh dat.'
  else if (swap && !available) blocked = 'Druhý vzorek není na skladě.'
  else if (swap && !receive) blocked = 'Na směnu potřebuješ větší dávku.'
  else if (!buy && cash > d.cash)
    blocked = 'Protistraně chybí $' + (cash - d.cash) + '. Zmenši dávku nebo zkus směnu.'
  else if (pass && (!d.site || d.site.level > g.upgrades.decoder))
    blocked = 'Vyber kontakt se serverem pro svůj dekodér.'
  else if (pass && (s.agreements?.some((a) => a.server === server) || (d.site?.invitedUntil ?? 0) > g.time))
    blocked = 'Na tento server už máš domluvenou pozvánku.'
  const gain = spotDifference(g, { ...p, ...terms })
  const impact = indication(b, c, buy ? p.amount : -p.amount) - indication(b, c)
  const signature = JSON.stringify([
    s.serial,
    p.dealer,
    p.kind,
    p.category,
    p.account,
    p.amount,
    other?.id,
    terms,
    marketMinute(g),
  ])
  return {
    error: null,
    blocked,
    d,
    terms,
    start,
    best,
    bankEdge,
    available,
    other,
    gain,
    impact,
    signature,
  } as const
}

const overflow = 'Částka překračuje přesnost účtu. Uvolni na něm místo.'
export function signAgreement(g: Game, p: Proposal, signature: string) {
  const q = directQuote(g, p)
  if (q.error !== null) return q.error
  if (q.signature !== signature) return 'Podmínky se změnily. Znovu projdi nabídku.'
  if (q.blocked) return q.blocked
  const s = exchange(g)
  const desk = s.dealers[g.bots.indexOf(q.d.bot)]
  const { receive, cash, wait } = q.terms
  const buying = p.kind === 'buy'
  if (!Number.isSafeInteger(balance(g, p.account) + (buying ? -cash : cash))) return overflow
  if (buying) {
    writeBalance(g, p.account, balance(g, p.account) - cash)
    desk.units[categories.indexOf(commodity(p.category))] -= p.amount
  } else {
    desk.cash -= cash
    if (q.other) desk.units[categories.indexOf(q.other)] -= receive
  }
  const start = Math.floor(g.time)
  const due = start + wait
  const a: Agreement = {
    dealer: p.dealer,
    kind: p.kind,
    category: p.category,
    account: p.account,
    amount: p.amount,
    ...(q.other ? { wanted: q.other.id } : {}),
    ...q.terms,
    id: ++s.serial,
    start,
    due,
    cancelUntil: Math.min(due, (marketMinute(g) + 1) * 60),
  }
  ;(s.agreements ??= []).push(a)
  recordBank(
    g,
    names[p.account] +
      ' · úschova #' +
      a.id +
      ' · ' +
      q.d.bot.name +
      ' · ' +
      (buying ? '$' + cash : p.amount + ' ks ' + p.category) +
      '.',
  )
  return null
}

export function shortcut(g: Game, a: Agreement) {
  if (a.start + a.extra > g.time) return null
  if (personal(g, a.dealer)) return 'friend'
  const held = g.bots.find((b) => b.id === a.dealer)?.holding
  if (
    g.pulse &&
    board(g.pulse).links.some((l) => l.holder === 'player' && (l.partner === a.dealer || l.site === held))
  )
    return 'map'
  if (g.life?.favors[a.dealer]) return 'favor'
  return null
}

export function cancelAgreement(g: Game, id: number) {
  const s = g.exchange
  const a = s?.agreements?.find((x) => x.id === id)
  if (!s || !a || a.cancelUntil <= g.time) return 'Dohodu již nelze zrušit.'
  const bot = g.bots.findIndex((b) => b.id === a.dealer)
  const desk = s.dealers[bot]
  if (a.kind === 'buy') {
    const refund = balance(g, a.account) + a.cash
    if (!Number.isSafeInteger(refund)) return overflow
    writeBalance(g, a.account, refund)
    desk.units[categories.indexOf(commodity(a.category))] += a.amount
  } else {
    desk.cash += a.cash
    if (a.wanted) desk.units[categories.indexOf(commodity(a.wanted))] += a.receive
  }
  archiveAgreement(g, a, 'cancel')
  recordBank(g, names[a.account] + ' · úschova #' + id + ' vrácena oběma stranám.')
  return null
}

function archiveAgreement(g: Game, a: Agreement, outcome: Receipt['outcome']) {
  const s = exchange(g)
  s.agreements = s.agreements!.filter((x) => x.id !== a.id)
  const history = (s.receipts ??= [])
  history.unshift({ ...a, outcome, time: g.time })
  history.length = Math.min(24, history.length)
}

function directFill(g: Game, a: Agreement, c: Category, side: Side, n: number, total: number) {
  const s = exchange(g),
    b = s.books[c.id]
  const buy = side === 'buy'
  const bot = g.bots.find((x) => x.id === a.dealer)!
  const desk = s.dealers[g.bots.indexOf(bot)]
  const quantity = buy ? n : -n
  const i = categories.indexOf(c)
  const trade: Trade = {
    actor: g.name,
    time: g.time,
    category: c.id,
    side,
    amount: n,
    price: total / n,
    total,
    peer: bot.name,
    agreement: a.id,
  }
  if (buy) {
    b.purchases += n
    b.invested += total
    if (a.kind === 'buy') desk.cash += total
  } else {
    const basis = unitCost(g, c, n)
    b.invested -= basis
    g.soldSamples[c.id] = (g.soldSamples[c.id] ?? 0) + n
    trade.profit = total - basis
    b.realized += trade.profit
    desk.units[i] += n
  }
  b.playerFlow = (b.playerFlow ?? 0) + quantity
  b.demand += quantity
  b.volume += n
  s.trades.unshift(trade)
  s.trades.length = Math.min(80, s.trades.length)
  s.tape.unshift({
    actor: bot.name,
    peer: g.name,
    category: c.id,
    side: buy ? 'sell' : 'buy',
    amount: n,
    price: total / n,
    total,
    time: g.time,
    agreement: a.id,
  })
  s.tape.length = Math.min(40, s.tape.length)
}

export function deliverAgreement(g: Game, id: number, via?: ReturnType<typeof shortcut>) {
  const s = g.exchange
  const a = s?.agreements?.find((x) => x.id === id)
  if (!s || !a) return 'Úschova už není aktivní.'
  const early = g.time < a.due
  if (early && (!via || via !== shortcut(g, a))) return 'Rychlá trasa se změnila nebo ještě není dostupná.'
  const c = commodity(a.category)
  const swap = a.wanted ? commodity(a.wanted) : undefined
  const buy = a.kind === 'buy'
  const payout = balance(g, a.account) + a.cash
  const received = buy ? c : swap
  const amount = buy ? a.amount : a.receive
  const payment = buy ? a.cash : a.receive * a.otherUnit
  if (
    !buy &&
    (!Number.isSafeInteger(payout) ||
      !Number.isSafeInteger(book(g, c).realized + a.cash + payment - unitCost(g, c, a.amount)))
  )
    return overflow
  if (
    received &&
    (!Number.isSafeInteger(book(g, received).purchases + amount) ||
      !Number.isSafeInteger(book(g, received).invested + payment))
  )
    return overflow
  if (early && via === 'favor') {
    g.life!.favors[a.dealer]--
    g.life!.used++
  }
  if (!buy) {
    writeBalance(g, a.account, payout)
    directFill(g, a, c, 'sell', a.amount, a.cash + payment)
  }
  if (received) directFill(g, a, received, 'buy', amount, payment)
  const site = g.targets.find((t) => t.id === a.server)
  if (site) site.invitedUntil = Math.max(site.invitedUntil ?? 0, g.time + 120)
  archiveAgreement(g, a, early ? 'early' : 'done')
  const actor = g.bots.find((b) => b.id === a.dealer)!
  witness(g, actor.id, 'trade', c.title + (swap ? ' → ' + swap.title : site ? ' → ' + site.name : ''))
  recordBank(
    g,
    names[a.account] +
      ' · #' +
      a.id +
      ' · ' +
      actor.name +
      ' · ' +
      a.category +
      ' × ' +
      a.amount +
      ' · ' +
      (buy ? '−' : '+') +
      '$' +
      a.cash +
      (swap ? ' a ' + a.receive + ' ks ' + swap.id : '') +
      (site ? ' · pozvánka ' + site.name + ' na 120 s' : '') +
      '.',
    'success',
  )
  return null
}
