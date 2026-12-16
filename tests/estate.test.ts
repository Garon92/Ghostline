import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actions, advance, newGame, type Game } from '../src/game.ts'
import {
  acquire,
  affordable,
  assign,
  autoRenew,
  boards,
  BTC,
  contract,
  decide,
  dispatch,
  dispatchQuote,
  estateMods,
  expand,
  incidents,
  production,
  reroute,
  shiftLength,
  sites,
  spot,
  swap,
  swapQuote,
  tickEstate,
  type LocationId,
} from '../src/estate.ts'

function city(id: LocationId = 'ice', funds = 1250) {
  const g = newGame(42)
  g.money = funds
  assert.equal(acquire(g, id), null)
  return g
}
function run(g: Game) {
  assert.equal(dispatch(g, dispatchQuote(g).cost), null)
}
function trade(g: Game, side: 'buy' | 'sell', n: number) {
  const q = swapQuote(g.estate!, side, n)
  assert.equal(swap(g, side, n, q.cash), null)
  return q
}
const neutral = { money: 1, duration: 1, heat: 1, rep: 1 }

test('absent estates and failed purchases leave the entire legacy simulation untouched', () => {
  const g = newGame(1)
  g.money = sites[0].cash - 1
  const old = structuredClone(g)
  assert.deepEqual(estateMods(g, g.targets[0], 'breach'), neutral)
  assert.ok(acquire(g, 'ice'))
  assert.ok(acquire(g, 'missing' as LocationId))
  assert.ok(dispatch(g, 0))
  assert.ok(autoRenew(g, true))
  tickEstate(g)
  assert.deepEqual(g, old)
  advance(g, 500)
  assert.equal(g.estate, undefined)
})

test('one prepaid shift settles exactly once per game second and cannot auto-debit by default', () => {
  const g = city()
  const e = g.estate!
  const start = g.money
  advance(g, 0.25)
  assert.equal(dispatchQuote(g).cost, 288)
  assert.ok(dispatch(g, 287))
  run(g)
  assert.ok(dispatch(g, 288))
  advance(g, 10)
  assert.equal(e.wallet, 1500)
  assert.equal(g.money, start - 288 + 40)
  const save = JSON.parse(JSON.stringify(g)) as Game
  advance(g, 230)
  for (let i = 0; i < 460; i++) advance(save, 0.5)
  assert.deepEqual(g, save)
  assert.equal(e.wallet, 36000)
  assert.equal(g.money, start - 288 + 960)
  assert.equal(e.run, undefined)
  assert.equal(e.lastShift!.mined, e.wallet)
  advance(g, 300)
  assert.equal(e.wallet, 36000)
  assert.equal(g.money, start - 288 + 960)
})

test('overload blocks startup, plan edits cannot confer free operation bonuses, and routing costs downtime', () => {
  const g = city('depot', 10000),
    e = g.estate!
  assert.equal(assign(g, 'depot', 0, 'mine'), null)
  assert.equal(assign(g, 'depot', 1, 'mine'), null)
  assert.ok(dispatch(g, dispatchQuote(g).cost))
  assert.ok(assign(g, 'depot', -1, 'off'))
  assert.ok(assign(g, 'depot', 1, 'constructor' as never))
  assert.equal(assign(g, 'depot', 1, 'rent'), null)
  run(g)
  advance(g, 1)
  assert.equal(e.wallet, 120)
  assert.equal(assign(g, 'depot', 0, 'relay'), null)
  const t = g.targets[0]
  assert.deepEqual(estateMods(g, t, 'download'), neutral)
  const quote = () => actions(g, t.id).find((x) => x.op === 'download')!
  const before = quote()
  run(g)
  assert.deepEqual(estateMods(g, t, 'download'), neutral)
  assert.equal(assign(g, 'depot', 1, 'relay'), null)
  assert.ok(dispatch(g, dispatchQuote(g).cost))
  const balance = g.money
  advance(g, reroute)
  assert.equal(g.money, balance)
  assert.ok(quote().money > before.money)
  assert.equal(estateMods(g, t, 'breach').rep, 1.05)
  assert.deepEqual(estateMods(g, t, 'erase'), neutral)
  assert.deepEqual(estateMods(g, g.targets.at(-1)!, 'download'), neutral)
  advance(g, 1)
  assert.equal(g.money, balance + 5)
  advance(g, shiftLength)
  assert.deepEqual(estateMods(g, t, 'download'), neutral)
})

test('room and board expansions spend both assets once and unlock real capacity', () => {
  const g = city('tower', 300000),
    e = g.estate!
  assert.ok(acquire(g, 'tower'))
  assert.ok(acquire(g, 'ice'))
  assert.ok(expand(g, 'tower'))
  trade(g, 'buy', BTC)
  const wallet = e.wallet
  assert.equal(acquire(g, 'ice'), null)
  assert.equal(acquire(g, 'depot'), null)
  for (const room of e.rooms) {
    for (const part of boards) {
      const cash = g.money
      assert.equal(expand(g, room.id), null)
      assert.equal(g.money, cash - part.cash)
    }
    assert.ok(expand(g, room.id))
  }
  assert.equal(e.wallet, wallet - sites[1].btc - sites[2].btc - 3 * boards.reduce((v, p) => v + p.btc, 0))
  assert.equal(production(e.rooms).capacity, 15)
  assert.equal(production(e.rooms).relay, 2)
})

test('a single contract applies prospectively and auto-renew uses only live assignments at normal rates', () => {
  const g = city('ice', 12000),
    e = g.estate!
  trade(g, 'buy', 10000)
  run(g)
  const incident = e.run!.incident
  const offer = incidents[incident].offers[0]
  assert.ok(decide(g, 0, 0))
  advance(g, 60)
  assert.equal(decide(g, 0, 0), null)
  assert.ok(decide(g, 0, 1))
  assert.deepEqual(contract(e.run), offer)
  const p = production(e.run!.rooms, offer)
  assign(g, 'ice', 0, 'off')
  assert.equal(autoRenew(g, true), null)
  advance(g, 180)
  assert.equal(e.lastShift!.mined, 60 * 150 + 180 * p.coins)
  assert.equal(e.lastShift!.earned, 60 * 4 + 180 * p.rent)
  assert.equal(e.run!.rooms[0].slots[0], 'mine')
  assert.equal(e.run!.choice, undefined)
  assert.equal(e.run!.fees, 288)
  assert.ok(decide(g, 0, 1))
  assert.equal(autoRenew(g, false), null)
  advance(g, 240)
  assert.equal(e.run, undefined)
})

test('renewal stops safely without consuming bank money or BTC if there are no dollars', () => {
  const g = city('tower')
  g.bank = 10000
  autoRenew(g, true)
  run(g)
  advance(g, shiftLength)
  assert.equal(g.estate!.renew, false)
  assert.equal(g.estate!.run, undefined)
  assert.ok(g.estate!.wallet > 0)
  assert.equal(g.money, 122)
  assert.equal(g.bank, 10000)
})

test('block pricing accepts the entire wallet without quotas, respects spread, and resists splitting and reloads', () => {
  const g = city('ice', 3000000),
    e = g.estate!
  const before = g.money
  const max = affordable(e, before)
  assert.ok(max > 25 * BTC)
  assert.ok(swapQuote(e, 'buy', max + 1).cash > before)
  assert.ok(swapQuote(e, 'buy', max).average > spot(e))
  const split = structuredClone(g)
  const quoted = swapQuote(e, 'buy', max)
  trade(g, 'buy', max)
  const sold = trade(g, 'sell', max)
  assert.equal(e.wallet, 0)
  assert.equal(e.flow, 0)
  assert.ok(g.money < before)
  const a = trade(split, 'buy', 3 * BTC)
  const b = trade(split, 'buy', max - 3 * BTC)
  assert.ok(a.cash + b.cash >= quoted.cash)
  const restored = JSON.parse(JSON.stringify(split)) as Game
  const c = trade(restored, 'sell', max - BTC)
  const d = trade(restored, 'sell', BTC)
  assert.ok(c.cash + d.cash <= sold.cash)
  assert.ok(restored.money <= g.money)
  assert.equal(restored.estate!.wallet, 0)
})
test('unsafe amounts, stale cash quotes and missing currency never mutate the wallet', () => {
  const g = city(),
    e = g.estate!
  const old = structuredClone(g)
  for (const n of [-1, 0, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.ok(swap(g, 'buy', n, 0))
  }
  assert.ok(swap(g, 'buy', 1000, 1))
  assert.ok(swap(g, 'sell', BTC, swapQuote(e, 'sell', BTC).cash))
  assert.deepEqual(g, old)
  const quote = swapQuote(e, 'buy', BTC)
  advance(g, 30)
  assert.notEqual(quote.cash, swapQuote(e, 'buy', BTC).cash)
  assert.ok(swap(g, 'buy', BTC, quote.cash))
})
