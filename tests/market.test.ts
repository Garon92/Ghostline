import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance } from '../src/game.ts'
import {
  categories,
  marketTrade,
  previewTrade,
  indication,
  reference,
  exchange,
  book,
  placeOrder,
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
  assert.ok(sell(g, c, n + 1, b.bid))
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
  assert.equal(marketTrade(g, c, 'buy', b.askSize, b.ask), null)
  for (const limit of [1500, 1600, 1600]) assert.equal(placeOrder(g, c, 'buy', 13, limit), null)
  advance(g, 60)
  const s = exchange(g)
  assert.equal(s.trades[0].order, 2)
  assert.equal(s.orders.find((o) => o.id === 1)?.remaining, 13)
  assert.equal(s.orders.find((o) => o.id === 3)?.remaining, 13)
  for (const id of [1, 2, 3]) assert.equal(cancelOrder(g, id), null)
  assert.equal(g.money + portfolio(g, c).cost, 100000)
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
  g.targets.find((t) => !t.bot && t.specialty === c.id)!.downloads = 12
  assert.equal(marketTrade(g, c, 'buy', 1, b.ask), null)
  const n = b.bidSize + 1
  assert.ok(previewTrade(g, c, 'sell', n).reason)
  const preview = previewTrade(g, c, 'sell', n, b.bid - 10)
  assert.equal(preview.reason, null)
  assert.equal(preview.basis, Math.round((b.invested * b.bidSize) / 13))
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
  assert.ok(indication(b, c, -15) < ref)
  b.shock = 22
  assert.equal(indication(b, c), Math.round(ref * 1.38))
  b.bid = ref * 2
  assert.equal(indication(b, c), ref * 2)
})
