import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance } from '../src/game.ts'
import { echoes } from '../src/echoes.ts'
import { broadcast, lockSignal, period, recordEcho, sideband, tune, zones } from '../src/frequencies.ts'
import { book, stock, categories, portfolio, sell } from '../src/exchange.ts'
import { research } from '../src/lab.ts'

test('each district has a unique, attainable voice, independent of the public broadcast', () => {
  const g = newGame(42)
  assert.equal(zones.length, 29)
  assert.equal(new Set(Object.values(echoes)).size, zones.length)
  const text = new Set<string>()
  for (let i = 0; i < zones.length; i++) {
    const s = sideband(g)
    assert.ok(echoes[s.district].length > 50)
    text.add(echoes[s.district])
    assert.equal(tune(g, s.slot), null)
    assert.ok(lockSignal(g, s.dial - 2, s.phase + 3).locked)
    assert.equal(recordEcho(g, s.slot, s.dial - 2, s.phase + 3), null)
    assert.ok(broadcast(g).tuned)
    assert.equal(stock(g), i + 1)
    advance(g, period)
  }
  assert.equal(text.size, 29)
  const next = sideband(g)
  assert.equal(recordEcho(g, next.slot, next.dial, next.phase), null)
  assert.equal(stock(g), 30)
  assert.equal(g.radioArchive?.recordings.length, 29)
  assert.equal(g.radioArchive?.recordings[0].district, 'Dolní smyčka')
})

test('bad input, a stale station and repeat captures cannot mint inventory or change the RNG', () => {
  const g = newGame(82),
    s = sideband(g),
    original = structuredClone(g)
  for (const [x, y] of [
    [s.dial, s.phase - 4],
    [s.dial + 3, s.phase],
    [s.dial + 0.25, s.phase],
    [NaN, Infinity],
    [-1, 0],
  ]) {
    assert.ok(recordEcho(g, s.slot, x, y))
  }
  assert.ok(recordEcho(g, s.slot + 1, s.dial, s.phase))
  assert.deepEqual(g, original)
  assert.equal(recordEcho(g, s.slot, s.dial, s.phase), null)
  assert.equal(g.seed, original.seed)
  const saved = JSON.parse(JSON.stringify(g))
  assert.ok(recordEcho(saved, s.slot, s.dial, s.phase))
  const c = categories[0]
  assert.equal(stock(saved, c.id), 1)
  assert.equal(portfolio(saved, c).cost, 0)
  const bid = book(saved, c).bid
  assert.equal(sell(saved, c, 1, bid), null)
  assert.equal(stock(saved, c.id), 0)
  assert.equal(saved.money, original.money + bid)
  assert.ok(recordEcho(saved, s.slot, s.dial, s.phase))
  advance(saved, period)
  assert.ok(recordEcho(saved, s.slot, s.dial, s.phase))
  assert.equal(stock(saved), 0)
})

test('a passive listener can assemble the Echo research materials across two broadcasts', () => {
  const g = newGame(123)
  for (let i = 0; i < 2; i++) {
    const s = sideband(g)
    assert.equal(recordEcho(g, s.slot, s.dial, s.phase), null)
    advance(g, period)
  }
  assert.equal(stock(g), 2)
  assert.equal(research(g, 'echo'), null)
  assert.equal(stock(g), 0)
  assert.equal(g.breaches, 0)
  assert.ok(research(g, 'echo'))
})
