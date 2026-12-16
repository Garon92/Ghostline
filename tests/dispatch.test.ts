import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actions, advance, newGame, start, type Game } from '../src/game.ts'
import { startPlan } from '../src/chain.ts'
import {
  configure,
  defaults,
  exposure,
  previewDispatch,
  ruleIssue,
  tickDispatch,
  type Rule,
} from '../src/dispatch.ts'
import { joinClan } from '../src/clans.ts'

function game(patch: Partial<Rule> = {}) {
  const g = newGame(42)
  g.safeUntil = 600
  assert.equal(configure(g, { ...defaults, ...patch }, true), null)
  return g
}

test('disabled automation and previews keep old games, manual templates and RNG intact', () => {
  const g = newGame(17)
  const old = structuredClone(g)
  tickDispatch(g)
  assert.ok(previewDispatch(g, defaults).pick)
  assert.deepEqual(g, old)
  for (const patch of [
    { from: 9 },
    { ceiling: 100 },
    { reserve: -1 },
    { lanes: 0 },
    { from: 3, to: 2 },
    { reserve: NaN },
  ]) {
    assert.ok(configure(g, { ...defaults, ...patch }, true))
  }
  assert.ok(ruleIssue({ ...defaults, route: 'bogus' as Rule['route'] }))
  assert.deepEqual(g, old)
  assert.equal(configure(g, defaults, false), null)
  const inactive = structuredClone(g)
  tickDispatch(g)
  assert.deepEqual(g, inactive)
})

test('starts ordinary plans with matching quotes, keeps the manual lane free and saves the real file', () => {
  const g = game({ collect: true, lanes: 2 })
  g.lastPlan = ['drain', 'link']
  const p = previewDispatch(g, g.dispatch!.rule).pick!
  const normal = actions(g, p.target.id)[0]
  const seed = g.seed,
    cash = g.money
  advance(g, 1)
  assert.equal(g.tasks.length, 1)
  assert.equal(g.tasks[0].targetId, p.target.id)
  assert.equal(g.tasks[0].money, normal.money)
  assert.equal(g.seed, seed)
  assert.equal(g.money, cash)
  assert.deepEqual(g.lastPlan, ['drain', 'link'])
  assert.deepEqual(g.tasks[0].next, ['download', 'erase'])
  advance(g, 1)
  assert.equal(g.tasks.length, 1)
  const second = g.targets[1]
  const secondMoney = actions(g, second.id)[0].money
  assert.equal(start(g, 'breach', second.id), null)
  advance(g, 7)
  assert.ok(p.target.accessUntil > g.time)
  assert.equal(g.drive?.files.length, 1)
  assert.equal(g.drive?.files[0].id, p.target.id)
  assert.equal(second.visits, 1)
  assert.deepEqual(g.lastPlan, ['drain', 'link'])
  assert.equal(configure(g, defaults, false), null)
  advance(g, 30)
  assert.equal(g.tasks.length, 0)
  assert.equal(g.dispatch?.started, 1)
  assert.equal(p.target.traced, false)
  assert.equal(p.target.downloads, 1)
  assert.equal(g.money, cash + p.money + secondMoney)
})

test('automatic selection honors level, specialty, clan, inventory and decoder filters', () => {
  const g = game({ types: ['Archiv'] })
  assert.equal(previewDispatch(g, g.dispatch!.rule).pick!.target.specialty, 'Archiv')
  assert.equal(previewDispatch(g, { ...defaults, from: 2 }).pick, undefined)
  g.upgrades.decoder = 4
  const picked = previewDispatch(g, { ...defaults, from: 3, to: 3, priority: 'profit', route: 'vault' }).pick!
  assert.equal(picked.target.level, 3)
  assert.ok(picked.money > 0)
  assert.equal(joinClan(g, 0), null)
  const target = previewDispatch(g, { ...defaults, priority: 'fronts' }).pick!.target
  assert.ok(g.clans?.fronts.some((f) => f.district === target.district))
  const collector = game({ priority: 'files', collect: true })
  advance(collector, 21)
  assert.equal(collector.drive?.files.length, 1)
  const next =
    collector.tasks[0]?.targetId ?? previewDispatch(collector, collector.dispatch!.rule).pick!.target.id
  assert.notEqual(collector.targets.find((t) => t.id === next)?.specialty, collector.drive?.files[0].family)
})

test('the trace budget includes pending positive work, even if a manual cleanup is queued', () => {
  const g = game({ lanes: 2, manual: false, ceiling: 30 })
  assert.equal(startPlan(g, g.targets[0].id, ['download', 'drain', 'erase']), null)
  assert.ok(exposure(g) > 30)
  advance(g, 1)
  assert.equal(g.dispatch!.started, 0)
  assert.equal(g.tasks.length, 1)
  const cautious = game({ ceiling: 1 })
  advance(cautious, 20)
  assert.equal(cautious.dispatch?.started, 0)
  assert.equal(cautious.breaches, 0)
  assert.match(previewDispatch(cautious, cautious.dispatch!.rule).reason, /stop/)
})

test('alerts can trigger normal shields and free deposits without withdrawing protected cash', () => {
  const g = game({ bank: true, reserve: 500 })
  g.threat = { at: 5, botId: g.bots[0].id, power: 8 }
  advance(g, 1)
  assert.equal(g.bank, 750)
  assert.equal(g.money, 500)
  assert.equal(g.tasks[0].op, 'shield')
  assert.equal(g.dispatch?.shields, 1)
  assert.equal(g.dispatch?.started, 0)
  advance(g, 4)
  assert.equal(g.threat, null)
  assert.equal(g.shieldUntil, 35)
  assert.equal(g.dispatch?.shields, 1)
  assert.equal(g.money, 500)
  assert.equal(g.dispatch?.saved, 750)
  g.money = 200
  advance(g, 1)
  assert.equal(g.bank, 750)
  const late = game()
  late.threat = { at: 4, botId: late.bots[0].id, power: 8 }
  advance(late, 1)
  assert.equal(late.tasks.length, 0)
  assert.equal(late.dispatch?.shields, 0)
})

test('collecting respects disk capacity, actions remain deterministic over reloads and split ticks', () => {
  const g = game({ route: 'survey', collect: true, bank: true, reserve: 700 })
  advance(g, 3.5)
  const loaded: Game = JSON.parse(JSON.stringify(g))
  advance(g, 240)
  for (let i = 0; i < 960; i++) advance(loaded, 0.25)
  assert.deepEqual(loaded, g)
  assert.ok(g.dispatch!.copied > 0)
  assert.ok(g.dispatch!.started > g.dispatch!.copied)
  assert.equal(g.dispatch!.history.length, 16)
  assert.ok(g.drive!.files.length <= 5)
  assert.equal(g.dispatch!.saved, g.bank)
  assert.ok(g.lastPlan === undefined)
})

test('an invitation opens a guarded server only while the invitation remains valid', () => {
  const g = game()
  const t = g.targets.find((t) => !t.bot && g.bots.some((b) => b.holding === t.id))!
  g.upgrades.decoder = 8
  g.targets = [t]
  const rule = { ...defaults, route: 'survey' as const, ceiling: 99 }
  assert.equal(previewDispatch(g, rule).pick, undefined)
  t.invitedUntil = 30
  assert.equal(previewDispatch(g, rule).pick?.target.id, t.id)
  g.time = 30
  assert.equal(previewDispatch(g, rule).pick, undefined)
})

test('highest payout and reputation compare complete forecasts including mining income', () => {
  const g = game()
  g.upgrades.decoder = 4
  const rule = { ...defaults, route: 'mineVault' as const, ceiling: 99 }
  const offers = g.targets
    .filter((t) => !t.bot && t.level <= 4)
    .flatMap((t) => previewDispatch({ ...g, targets: [t] }, rule).pick ?? [])
  assert.ok(offers.length > 1)
  assert.equal(
    previewDispatch(g, { ...rule, priority: 'profit' }).pick?.money,
    Math.max(...offers.map((p) => p.money)),
  )
  assert.equal(
    previewDispatch(g, { ...rule, priority: 'prestige' }).pick?.rep,
    Math.max(...offers.map((p) => p.rep)),
  )
})
