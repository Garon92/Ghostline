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
  if (d.cash < b.ask && !d.units[i] && time > 0) {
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
  return Math.max(0, units - reserved)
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
}
