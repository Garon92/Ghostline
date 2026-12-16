import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance } from '../src/game.ts'
import {
  categories,
  marketTrade,
  instantQuote,
  maxTrade,
  depth,
  previewTrade,
  indication,
  reference,
  exchange,
  book,
  placeOrder,
  placeBracket,
  bracketRange,
  cancelOrder,
  consumeSamples,
  portfolio,
  price,
  stock,
  tickExchange,
  sell,
} from '../src/exchange.ts'
const c = categories[0]
const rich = () => {
  const g = newGame(77)
  g.money = 100000
  return g
}
test('real trades move inventory, cash, net demand and reproducible prices', () => {
  const g = rich()
  const s = exchange(g)
  const before = structuredClone(s.dealers)
  const copy = JSON.parse(JSON.stringify(g))
  advance(g, 15)
  const trades = s.tape.filter((t) => t.time > 0)
  assert.ok(trades.length)
  assert.ok(s.news.some((n) => n.time === 15))
  for (const t of trades) {
    const j = g.bots.findIndex((b) => b.name === t.actor)
    assert.ok(j >= 0)
    const delta = t.side === 'buy' ? t.amount : -t.amount
    before[j].units[categories.findIndex((x) => x.id === t.category)] += delta
    before[j].cash -= delta * t.price
  }
  assert.deepEqual(before, s.dealers)
  assert.equal(
    Object.values(s.books).reduce((a, b) => a + b.volume, 0),
    trades.reduce((a, t) => a + t.amount, 0),
  )
  advance(g, 165)
  advance(copy, 180)
  assert.deepEqual(exchange(copy), s)
  assert.equal(s.books[c.id].history.length, 30)
  assert.ok(s.dealers.every((d) => d.cash >= 0 && d.units.every((n) => n >= 0)))
})
test('crossing limit buy fills partially at desk price, refunds improvement and reloads', () => {
  const g = rich()
  const b = book(g, c)
  const n = b.askSize,
    unit = b.ask,
    limit = 2000
  assert.equal(placeOrder(g, c, 'buy', n + 1, limit), null)
  assert.equal(stock(g), n)
  assert.equal(b.askSize, 0)
  assert.equal(g.money, 100000 - unit * n - limit)
  assert.equal(exchange(g).orders[0].remaining, 1)
  const loaded = JSON.parse(JSON.stringify(g))
  advance(loaded, 60)
  assert.equal(exchange(loaded).orders.length, 0)
  assert.equal(stock(loaded), n + 1)
  assert.equal(exchange(loaded).trades[0].order, 1)
  assert.equal(portfolio(loaded, c).cost, n * unit + book(loaded, c).ask)
  assert.equal(cancelOrder(g, 1), null)
  assert.ok(cancelOrder(g, 1))
  assert.equal(g.money, 100000 - unit * n)
})
test('reserved units unavailable to research or resale, basis apportioned on delivery', () => {
  const g = rich(),
    b = book(g, c)
  const before = g.money
  const p = b.ask
  g.targets.find((t) => !t.bot && t.specialty === c.id)!.downloads = 3
  const hacker = g.targets.find((t) => t.bot)
  if (hacker) hacker.downloads = 1000
  assert.equal(stock(g), 3)
  assert.equal(marketTrade(g, c, 'buy', 1, p), null)
  assert.equal(placeOrder(g, c, 'sell', 3, 9999), null)
  assert.equal(portfolio(g, c).locked, 3)
  assert.ok(consumeSamples(g, c, 2))
  assert.equal(consumeSamples(g, c, 1), null)
  assert.equal(g.money, before - p)
  assert.equal(b.researchCost, Math.round(p / 4))
  assert.ok(sell(g, c, 1, b.bid))
  assert.equal(cancelOrder(g, 1), null)
  assert.equal(stock(g), 3)
  assert.equal(sell(g, c, 1, b.bid), null)
  assert.equal(b.realized, b.bid - Math.round((p - b.researchCost) / 3))
  assert.equal(consumeSamples(g, c, 2), null)
  assert.equal(stock(g), 0)
  assert.equal(b.invested, 0)
  assert.equal(b.researchCost, b.realized - (g.money - before))
})
test('player supply exhausts current desk and reduces next quote', () => {
  const g = rich(),
    b = book(g, c)
  const n = b.bidSize
  g.targets.find((t) => !t.bot && t.specialty === c.id)!.downloads = n + 2
  const control = structuredClone(g)
  assert.equal(sell(structuredClone(g), c, n + 1, b.bid), null)
  assert.equal(placeOrder(g, c, 'sell', n + 2, 1), null)
  assert.equal(exchange(g).orders[0].remaining, 2)
  assert.equal(stock(g), 0)
  assert.equal(b.demand, -n)
  assert.equal(b.bidSize, 0)
  advance(g, 60)
  advance(control, 60)
  assert.ok(price(g, c) < price(control, c))
  assert.ok(exchange(g).trades[0].time === 60)
})
test('rejects invalid quantities, stale prices and overspending atomically', () => {
  const g = rich(),
    p = book(g, c).ask
  const initial = JSON.stringify(g)
  for (const amount of [0, -5, 1.01, NaN, Infinity, 10000]) {
    assert.ok(placeOrder(g, c, 'buy', amount, p))
    assert.ok(marketTrade(g, c, 'buy', amount, p))
  }
  for (const limit of [0, -5, NaN, Infinity, 99999.1, 100000]) assert.ok(placeOrder(g, c, 'buy', 1, limit))
  assert.ok(placeOrder(g, c, 'buy', 2, 99999))
  assert.ok(marketTrade(g, c, 'buy', 1, p - 1))
  tickExchange(g)
  assert.equal(JSON.stringify(g), initial)
})
test('a fresh auction fills higher bids first and equal bids in time order', () => {
  const g = rich()
  const b = book(g, c)
  g.money = 500000
  assert.equal(marketTrade(g, c, 'buy', b.askSize, b.ask), null)
  for (const limit of [1500, 1600, 1600]) assert.equal(placeOrder(g, c, 'buy', 50, limit), null)
  advance(g, 60)
  const s = exchange(g)
  assert.equal(s.trades[0].order, 2)
  assert.equal(s.orders.find((o) => o.id === 1)?.remaining, 50)
  assert.equal(s.orders.find((o) => o.id === 3)?.remaining, 50)
  for (const id of [1, 2, 3]) assert.equal(cancelOrder(g, id), null)
  assert.equal(g.money + portfolio(g, c).cost, 500000)
})
test('reading an indication and a partial buy never reveals future trades or advances the market', () => {
  const g = rich()
  const b = book(g, c)
  const before = JSON.stringify(g)
  const estimate = indication(b, c)
  const n = b.askSize + 3
  const limit = b.ask + 20
  const preview = previewTrade(g, c, 'buy', n, limit)
  assert.equal(preview.reason, null)
  assert.equal(preview.filled, b.askSize)
  assert.equal(preview.waiting, 3)
  assert.equal(preview.reserved, 3 * limit)
  assert.equal(preview.breakEven, b.ask)
  assert.equal(preview.result, (b.bid - b.ask) * b.askSize)
  assert.equal(JSON.stringify(g), before)
  assert.equal(placeOrder(g, c, 'buy', n, limit), null)
  assert.equal(preview.balance, g.money)
  assert.equal(stock(g), preview.filled)
  assert.equal(preview.estimate, indication(b, c))
  assert.equal(preview.impact, indication(b, c) - estimate)
})
test('sell preview uses actual proceeds and rounded cost basis including free downloads', () => {
  const g = rich()
  const b = book(g, c)
  g.targets.find((t) => !t.bot && t.specialty === c.id)!.downloads = b.bidSize
  assert.equal(marketTrade(g, c, 'buy', 1, b.ask), null)
  const n = b.bidSize + 1
  assert.equal(previewTrade(g, c, 'sell', n).reason, null)
  const preview = previewTrade(g, c, 'sell', n, b.bid - 10)
  assert.equal(preview.reason, null)
  assert.equal(preview.basis, Math.round((b.invested * b.bidSize) / n))
  assert.equal(preview.waiting, 1)
  assert.equal(preview.amount, b.bidSize * b.bid)
  assert.equal(placeOrder(g, c, 'sell', n, b.bid - 10), null)
  assert.equal(g.money, preview.balance)
  assert.equal(preview.result, b.realized)
  assert.equal(portfolio(g, c).locked, preview.waiting)
})
test('unreachable buy is clearly flagged and shows only escrow, no fictitious profit', () => {
  const g = rich()
  const preview = previewTrade(g, c, 'buy', 3, 2)
  assert.equal(preview.reason, null)
  assert.equal(preview.unreachable, true)
  assert.equal(preview.filled, 0)
  assert.equal(preview.impact, 0)
  assert.equal(preview.result, 0)
  assert.equal(preview.breakEven, null)
  assert.equal(preview.balance, g.money - 6)
})
test('indicative prices follow repricing with reversion, news and capped demand', () => {
  const b = book(rich(), c)
  const ref = reference(c)
  b.bid = ref
  b.demand = 20
  b.shock = -25
  assert.equal(indication(b, c), ref)
  assert.equal(indication(b, c, 5), ref)
  assert.equal(indication(b, c, -15), ref)
  b.demand = 12
  assert.ok(indication(b, c, -15) < ref)
  assert.equal(indication(b, c, -1_000_000), indication(b, c, -15))
  b.demand = 20
  b.shock = 22
  assert.equal(indication(b, c), Math.round(ref * 1.38))
  b.bid = ref * 2
  assert.equal(indication(b, c), ref * 2)
})

test('market orders cross every tier immediately, including quantities above ten thousand', () => {
  const g = rich(),
    b = book(g, c)
  g.money = 10_000_000
  const n = 12_345
  const before = g.money
  const quote = previewTrade(g, c, 'buy', n)
  assert.equal(quote.reason, null)
  assert.deepEqual(
    quote.lots.map((l) => l.n),
    [b.askSize, 50, 100, 250, n - b.askSize - 400],
  )
  assert.equal(
    quote.amount,
    quote.lots.reduce((sum, l) => sum + l.n * l.unit, 0),
  )
  assert.equal(quote.average, quote.amount / n)
  assert.equal(quote.waiting, 0)
  assert.equal(marketTrade(g, c, 'buy', n, b.ask, quote.amount), null)
  assert.equal(g.money, quote.balance)
  assert.equal(b.askSize, 0)
  assert.equal(stock(g, c.id), n)
  assert.equal(exchange(g).trades[0].total, quote.amount)
  const p = portfolio(g, c)
  assert.equal(p.cost, quote.amount)
  const resale = previewTrade(g, c, 'sell', n)
  assert.equal(resale.reason, null)
  assert.equal(p.value, resale.amount)
  assert.equal(p.unrealized, quote.result)
  assert.equal(sell(g, c, n, b.bid), null)
  assert.equal(before + quote.result, g.money)
  assert.ok(g.money < before)
  assert.equal(p.unrealized, b.realized)
  assert.equal(b.invested, 0)
  assert.equal(stock(g), 0)
})

test('splitting purchases and sales around a save never refreshes depth or changes cash', () => {
  const a = rich()
  a.money = 50_000_000
  let split = structuredClone(a)
  for (const side of ['buy', 'sell'] as const) {
    const b = book(a, c),
      unit = side === 'buy' ? b.ask : b.bid
    const parts = [3, 28, 5, 60, 101, 310, 24_000]
    const n = parts.reduce((sum, k) => sum + k)
    assert.equal(marketTrade(a, c, side, n, unit), null)
    for (const k of parts) {
      assert.equal(marketTrade(split, c, side, k, unit), null)
      split = JSON.parse(JSON.stringify(split))
    }
    assert.equal(a.money, split.money)
    assert.equal(b.invested, book(split, c).invested)
    assert.equal(b.realized, book(split, c).realized)
    assert.equal(indication(b, c), indication(book(split, c), c))
  }
  advance(a, 60)
  advance(split, 60)
  assert.deepEqual(exchange(a).books, exchange(split).books)
  assert.equal(book(a, c).extraBuys, 0)
  assert.equal(book(a, c).extraSales, 0)
})

test('max trades consume the whole affordable depth with no overspend or resale of locked samples', () => {
  for (const category of categories) {
    const g = rich()
    const b = book(g, category)
    for (const balance of [1, b.ask, b.ask * b.askSize + 5, 200_000, 20_000_000]) {
      g.money = balance
      const n = maxTrade(g, category, 'buy')
      if (n) assert.equal(previewTrade(g, category, 'buy', n).reason, null)
      assert.ok(previewTrade(g, category, 'buy', n + 1).reason)
    }
    const max = maxTrade(g, category, 'buy')
    assert.equal(marketTrade(g, category, 'buy', max, b.ask), null)
    assert.ok(g.money >= 0)
    assert.equal(placeOrder(g, category, 'sell', 3, 9999), null)
    assert.equal(maxTrade(g, category, 'sell'), max - 3)
    assert.ok(sell(g, category, max - 2, b.bid))
    assert.equal(sell(g, category, max - 3, b.bid), null)
    assert.equal(portfolio(g, category).locked, 3)
  }
})

test('bulk tails cannot compound capital across alternating extreme quotes', () => {
  const g = rich()
  for (let i = 0; i < 30; i++) {
    for (const c of categories) {
      const b = book(g, c)
      assert.ok(b.askSize >= 24 && b.askSize <= 48)
      assert.ok(b.bidSize >= 24 && b.bidSize <= 48)
      const ask = depth(b, c, 'buy').at(-1)!
      const bid = depth(b, c, 'sell').at(-1)!
      assert.equal(bid.size, Infinity)
      assert.equal(ask.size, Infinity)
      assert.ok(bid.unit < reference(c) && ask.unit > reference(c))
    }
    advance(g, 60)
  }
})

test('stale totals and unsafe amounts reject atomically, very large order cost basis stays exact', () => {
  const g = rich(),
    b = book(g, c)
  g.money = 8_000_000_000_000_000
  const n = maxTrade(g, c, 'buy')
  const original = instantQuote(b, c, 'buy', n)
  assert.equal(marketTrade(g, c, 'buy', 1, b.ask), null)
  const before = JSON.stringify(g)
  assert.ok(marketTrade(g, c, 'buy', n - 1, b.ask, original.amount))
  assert.ok(marketTrade(g, c, 'buy', Number.MAX_SAFE_INTEGER, b.ask))
  assert.equal(JSON.stringify(g), before)
  const remaining = maxTrade(g, c, 'buy')
  assert.equal(marketTrade(g, c, 'buy', remaining, b.ask), null)
  const cost = b.invested
  assert.equal(sell(g, c, Math.floor(remaining / 2), b.bid), null)
  assert.equal(sell(g, c, stock(g, c.id), b.bid), null)
  assert.equal(b.invested, 0)
  assert.equal(g.money - 8_000_000_000_000_000, b.realized)
  assert.ok(Number.isSafeInteger(cost))
})

test('brackets reserve once, survive a quiet auction and reload, cancel without changing cost', () => {
  const g = rich(),
    b = book(g, c)
  assert.equal(marketTrade(g, c, 'buy', 20, b.ask), null)
  const { low, high } = bracketRange(c)
  const original = JSON.stringify(g)
  for (const [n, stop, target] of [
    [21, low, high],
    [1, low - 1, high],
    [1, low, high + 1],
    [10, low + 0.2, high],
    [0, low, high],
    [10, low, b.bid],
    [10, b.bid, high],
  ]) {
    assert.ok(placeBracket(g, c, n, stop, target))
    assert.equal(JSON.stringify(g), original)
  }
  assert.equal(placeBracket(g, c, 18, low, high), null)
  const copy = JSON.parse(JSON.stringify(g))
  advance(copy, 60)
  assert.equal(stock(copy, c.id), 2)
  assert.equal(portfolio(copy, c).locked, 18)
  assert.ok(placeOrder(copy, c, 'sell', 3, 9999))
  assert.ok(consumeSamples(copy, c, 3))
  assert.ok(sell(copy, c, 3, book(copy, c).bid))
  assert.equal(cancelOrder(copy, exchange(copy).orders[0].id), null)
  assert.equal(stock(copy, c.id), 20)
  assert.equal(book(copy, c).invested, b.invested)
  assert.equal(copy.money, g.money)
})

for (const direction of [1, -1])
  test(
    'one bracket leg fills every reserved tier at the auction on ' + (direction > 0 ? 'target' : 'stop'),
    () => {
      const g = rich(),
        b = book(g, c),
        s = exchange(g)
      g.money = 25_000_000
      const n = 12500
      assert.equal(marketTrade(g, c, 'buy', n, b.ask), null)
      const cost = b.invested,
        cash = g.money
      b.bid = reference(c)
      b.shock = direction * 200
      const manual = structuredClone(g)
      const stop = b.bid - 10,
        target = b.bid + 10
      assert.equal(placeBracket(g, c, n, stop, target), null)
      const order = s.orders[0].id
      advance(g, 60)
      advance(manual, 60)
      const quote = instantQuote(book(manual, c), c, 'sell', n)
      assert.equal(quote.lots.length, 5)
      assert.equal(s.orders.length, 0)
      assert.equal(s.trades[0].trigger, direction > 0 ? 'target' : 'stop')
      assert.equal(s.trades[0].order, order)
      assert.equal(s.trades[0].total, quote.amount)
      assert.equal(g.money, cash + quote.amount)
      assert.equal(b.realized, quote.amount - cost)
      assert.equal(b.invested, 0)
      assert.equal(stock(g), 0)
      assert.ok(cancelOrder(g, order))
      b.shock = -direction * 200
      advance(g, 60)
      assert.equal(s.trades.filter((t) => t.order === order).length, 1)
    },
  )

test('limit orders fill first, then paired sales share one fresh depth in arrival order, including an exact touch', () => {
  const g = rich(),
    s = exchange(g),
    b = book(g, c)
  g.money = 4_000_000
  const n = 2000
  assert.equal(marketTrade(g, c, 'buy', n, b.ask), null)
  b.bid = reference(c)
  b.shock = 200
  const manual = structuredClone(g)
  advance(manual, 60)
  const fresh = book(manual, c)
  const target = fresh.bid
  const expected = instantQuote(fresh, c, 'sell', n).amount
  assert.equal(placeBracket(g, c, 1200, b.bid - 5, target), null)
  assert.equal(placeBracket(g, c, n - 1200 - fresh.bidSize, b.bid - 10, target - 1), null)
  assert.equal(placeOrder(g, c, 'sell', fresh.bidSize, target), null)
  const cash = g.money
  advance(g, 60)
  assert.deepEqual(
    s.trades.slice(0, 3).map((t) => t.order),
    [2, 1, 3],
  )
  assert.equal(s.trades[1].trigger, 'target')
  assert.equal(s.trades[1].amount, 1200)
  assert.equal(s.trades[2].total, fresh.bidSize * target)
  assert.equal(g.money, cash + expected)
  assert.equal(s.orders.length, 0)
  assert.equal(stock(g, c.id), 0)
})
