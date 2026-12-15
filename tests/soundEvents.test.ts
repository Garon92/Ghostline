import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  buy,
  cancel,
  challenge,
  deposit,
  moves,
  newGame,
  partner,
  play,
  start,
  withdraw,
  type Game,
  type Move,
} from '../src/game.ts'
import { startPlan } from '../src/chain.ts'
import { book, buySamples, cancelOrder, categories, placeOrder, sell } from '../src/exchange.ts'
import { tune } from '../src/frequencies.ts'
import { equip, research } from '../src/lab.ts'
import { fitCooler, switchProfile } from '../src/rig.ts'
import { detect, listenTo, moodOf } from '../src/soundEvents.ts'
import type { Cue } from '../src/fx.ts'

// Capture every intermediate frame from the same mutable game, like syncAudio.
function listen(g: Game) {
  let previous = listenTo(g, 'home', '')
  return (expected?: Cue, page = 'home', target = '') => {
    const current = listenTo(g, page, target)
    assert.equal(detect(previous, current), expected)
    assert.equal(detect(current, current), undefined)
    previous = current
  }
}

test('target selection precedes page navigation and a closed panel has its own sound', () => {
  const g = newGame(42)
  const hear = listen(g)
  hear('navigate', 'network')
  hear('server', 'network', 'node-1')
  hear('hacker', 'hackers', 'bot-1')
  hear(undefined, 'hackers', 'bot-1')
  hear('leave', 'hackers')
  hear('server', 'network', 'node-2')
  hear('navigate', 'home')
  const later = listenTo(g, 'home', '')
  advance(g, 5)
  assert.equal(detect(listenTo(g, 'market', 'node-3'), later), undefined)
})

test('all six operations have distinct starts and completions, passive income stays silent', () => {
  const g = newGame(42)
  const hear = listen(g)
  assert.equal(moodOf(g), 'neon')
  for (const op of ['breach', 'download', 'drain', 'link', 'erase', 'shield'] as const) {
    assert.equal(start(g, op, 'node-1'), null)
    hear(`start-${op}`)
    advance(g, g.tasks[0].end - g.time - 0.01)
    hear()
    advance(g, 0.01)
    hear(op)
  }
  assert.equal(moodOf(g), 'shelter')
  const before = g.money
  advance(g, 2)
  assert.ok(g.money > before)
  hear()
})

test('replacing a finished task with a queued successor sounds the receipt, early cancellation sounds abort', () => {
  const g = newGame(42)
  const hear = listen(g)
  assert.equal(startPlan(g, 'node-1', ['download', 'erase']), null)
  hear('start-breach')
  advance(g, 6)
  assert.equal(g.tasks[0].op, 'download')
  hear('breach')
  assert.equal(cancel(g, g.tasks[0].id), null)
  hear('abort')
  advance(g, 20)
  hear()
})

test('crossing 75 percent overrides an operation completion, a fine overrides the next one', () => {
  const g = newGame(42)
  g.trace = 67
  g.shieldUntil = 100
  assert.equal(moodOf(g), 'shelter')
  const hear = listen(g)
  assert.equal(start(g, 'breach', 'node-1'), null)
  hear('start-breach')
  advance(g, 6)
  assert.equal(g.trace, 75)
  assert.equal(moodOf(g), 'alarm')
  hear('trace')
  g.trace = 97
  hear()
  assert.equal(start(g, 'drain', 'node-1'), null)
  hear('start-drain')
  advance(g, 9)
  assert.equal(g.trace, 0)
  assert.equal(moodOf(g), 'shelter')
  hear('loss')
  advance(g, 1)
  hear()
})

test('a live threat sounds one six-second warning, and a successful raid overrides the all-clear', () => {
  const g = newGame(42)
  const enemy = g.bots.at(-1)!
  g.safeUntil = 0
  enemy.grudge = 4
  enemy.nextAt = 1
  const hear = listen(g)
  advance(g, 1)
  assert.equal(g.threat?.botId, enemy.id)
  assert.equal(moodOf(g), 'alarm')
  hear('threat')
  advance(g, g.threat!.at - g.time - 6.01)
  hear()
  advance(g, 0.01)
  hear('urgent')
  advance(g, 1)
  hear()
  advance(g, 5)
  assert.equal(g.threat, null)
  hear('loss')
})

test('exact shield expiry, effective defense and a truce govern urgency and resolution', () => {
  const g = newGame(42)
  g.threat = { botId: 'bot-1', at: 10, power: 4 }
  g.shieldUntil = 10
  const hear = listen(g)
  advance(g, 4)
  hear('urgent')
  g.upgrades.firewall = 4
  assert.equal(listenTo(g, 'home', '').urgent, false)
  g.upgrades.firewall = 1
  g.shieldUntil = 11
  assert.equal(listenTo(g, 'home', '').urgent, false)
  advance(g, 6)
  hear('safe')
  assert.equal(moodOf(g), 'shelter')
  advance(g, 1)
  assert.equal(moodOf(g), 'neon')
  g.threat = { botId: 'bot-1', at: 20, power: 2 }
  hear('threat')
  assert.equal(partner(g, 'bot-1'), null)
  hear('safe')
  assert.equal(moodOf(g), 'shelter')
})

const counter = (move: Move) => moves.find((m) => m.beats === move)!.id
test('pacts, rival selections and individual moves are audible before a duel ends', () => {
  const g = newGame(42)
  const hear = listen(g)
  assert.equal(partner(g, 'bot-1'), null)
  hear('pact')
  assert.equal(moodOf(g), 'shelter')
  assert.equal(challenge(g, 'bot-2'), null)
  hear('duel')
  assert.equal(moodOf(g), 'alarm')
  for (const move of ['strike', 'guard'] as const) {
    assert.equal(play(g, move), null)
    hear(move)
  }
  // Start another seeded duel to ensure a third move never decides the match.
  const second = newGame(42)
  assert.equal(challenge(second, 'bot-1'), null)
  const round = listen(second)
  assert.equal(play(second, 'feint'), null)
  round('feint')
  assert.equal(play(second, 'feint'), null)
  round('feint')
})

test('a decisive round yields exactly one win, draw or loss, including timeout', () => {
  for (const result of ['win', 'draw', 'loss', 'timeout'] as const) {
    const g = newGame(42)
    assert.equal(challenge(g, 'bot-1'), null)
    const hear = listen(g)
    while (g.duel) {
      const other = g.duel.pending
      const choice = result === 'draw' ? other : result === 'win' ? counter(other) : counter(counter(other))
      if (result === 'timeout') advance(g, g.duel.until - g.time)
      else assert.equal(play(g, choice), null)
      hear(g.duel ? choice : result === 'timeout' ? 'loss' : result)
    }
    assert.equal(g.lastDuel?.result, result)
    advance(g, 0.25)
    hear()
  }
})

test('cash transfers, stale quotes, direct trades, pending orders and partial fills select different cues', () => {
  const g = newGame(42)
  g.money = 30_000
  const hear = listen(g)
  assert.equal(deposit(g, 200), null)
  hear('wire')
  assert.equal(withdraw(g, 200), null)
  hear('wire')
  const c = categories[0]
  const b = book(g, c)
  assert.ok(buySamples(g, c, 1, b.ask + 1))
  hear()
  assert.equal(buySamples(g, c, 1, b.ask), null)
  hear('buy')
  assert.equal(sell(g, c, 1, b.bid), null)
  hear('sell')
  assert.equal(placeOrder(g, c, 'buy', 1, 1), null)
  hear('order')
  assert.equal(cancelOrder(g, g.exchange!.orders[0].id), null)
  hear('abort')
  assert.equal(placeOrder(g, c, 'buy', b.askSize + 1, b.ask), null)
  assert.equal(g.exchange!.orders[0].remaining, 1)
  hear('fill')
  advance(g, 9)
  hear()
})

test('new research, a finished module, installation and frequency changes do not depend on log wording', () => {
  const g = newGame(42)
  g.money = 30_000
  for (const c of categories.slice(0, 2)) assert.equal(buySamples(g, c, 1, book(g, c).ask), null)
  const hear = listen(g)
  assert.equal(research(g, 'echo'), null)
  g.logs[0].text = '...'
  hear('research')
  advance(g, 40)
  hear('unlock')
  assert.equal(equip(g, 'echo'), null)
  hear('install')
  assert.equal(buy(g, 'gpu'), null)
  hear('install')
  assert.equal(fitCooler(g), null)
  hear('install')
  assert.equal(tune(g, 0), null)
  hear('tune')
  assert.equal(tune(g, 0), null)
  hear('tune')
})

test('thermal trips override the automatic mode change, then signal recovery once', () => {
  const g = newGame(42)
  const hear = listen(g)
  for (const mode of ['quiet', 'normal', 'boost'] as const) {
    assert.equal(switchProfile(g, mode), null)
    hear(mode)
  }
  g.rig!.heat = 93.9
  assert.equal(start(g, 'breach', 'node-1'), null)
  hear('start-breach')
  advance(g, 1)
  assert.equal(g.rig!.profile, 'normal')
  hear('hot')
  advance(g, 4)
  hear('breach')
  advance(g, 30)
  assert.equal(g.rig!.throttled, false)
  hear('cooled')
})

test('restoring the same save on tab return must not replay old trades or duel results', () => {
  const g = newGame(42)
  function restored() {
    const a = listenTo(g, 'home', '')
    const b = listenTo(JSON.parse(JSON.stringify(g)), 'home', '')
    assert.equal(detect(a, b), undefined)
  }
  const c = categories[0]
  assert.equal(buySamples(g, c, 1, book(g, c).ask), null)
  restored()
  assert.equal(challenge(g, 'bot-1'), null)
  while (g.duel) play(g, g.duel.pending)
  restored()
})
