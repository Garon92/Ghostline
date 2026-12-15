import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actions, advance, cancel, income, newGame, start, type Game, type Op } from '../src/game.ts'
import { tune, source, period } from '../src/frequencies.ts'
import {
  draftPlan,
  enqueue,
  plannedSteps,
  planForecast,
  planOptions,
  startPlan,
  truncate,
} from '../src/chain.ts'

const home = 'node-1'

function breach(...ops: Op[]) {
  const g = newGame(42)
  assert.equal(start(g, 'breach', home), null)
  for (const op of ops) assert.equal(enqueue(g, g.tasks[0].id, op), null)
  return g
}

const options = (g: Game) => planOptions(g, g.tasks[0])
const option = (g: Game, op: Op) => options(g).find((a) => a.op === op)!

test('previews use the released slot and the new session without changing live state', () => {
  const g = breach()
  assert.equal(start(g, 'breach', 'node-2'), null)
  g.targets[0].downloaded = true
  const snapshot = structuredClone(g)
  const choices = options(g)
  assert.deepEqual(
    choices.map((a) => a.op),
    ['download', 'drain', 'link', 'erase'],
  )
  assert.ok(choices.every((a) => !a.disabled && a.targetId === home))
  assert.deepEqual(g, snapshot)
  assert.equal(enqueue(g, g.tasks[0].id, 'download'), null)
  assert.equal(g.tasks.length, 2)
  advance(g, 6)
  assert.equal(g.tasks[0].op, 'download')
  assert.equal(g.tasks[0].start, 6)
  assert.equal(g.targets[0].downloaded, false)
})

test('only three distinct follow-ups fit, with cleanup last and no shields or new breaches', () => {
  const g = breach()
  const { id } = g.tasks[0]
  assert.ok(enqueue(g, id, 'shield'))
  assert.ok(enqueue(g, id, 'breach'))
  assert.equal(enqueue(g, id, 'download'), null)
  assert.ok(enqueue(g, id, 'download'))
  assert.equal(enqueue(g, id, 'drain'), null)
  assert.equal(enqueue(g, id, 'link'), null)
  assert.ok(enqueue(g, id, 'erase'))
  assert.deepEqual(g.tasks[0].next, ['download', 'drain', 'link'])
  assert.equal(truncate(g, id, 1), null)
  assert.deepEqual(g.tasks[0].next, ['download'])
  assert.equal(enqueue(g, id, 'erase'), null)
  assert.ok(enqueue(g, id, 'link'))
  assert.ok(options(g).every((a) => a.disabled))
  assert.equal(start(g, 'shield'), null)
  assert.deepEqual(planOptions(g, g.tasks[1]), [])
  assert.ok(enqueue(g, g.tasks[1].id, 'erase'))
  advance(g, 6)
  assert.ok(enqueue(g, g.tasks[0].id, 'download'))
  advance(g, 9)
  assert.equal(g.tasks[0].op, 'erase')
  assert.ok(enqueue(g, g.tasks[0].id, 'drain'))
})

test('truncation, cancellation and stale controls never run removed steps', () => {
  const g = breach('download', 'drain')
  const task = g.tasks[0]
  for (const i of [-1, 0.5, 2, NaN]) assert.ok(truncate(g, task.id, i))
  assert.deepEqual(task.next, ['download', 'drain'])
  assert.equal(truncate(g, task.id, 0), null)
  assert.equal(task.next, undefined)
  assert.equal(enqueue(g, task.id, 'link'), null)
  assert.equal(cancel(g, task.id), null)
  assert.ok(enqueue(g, task.id, 'drain'))
  assert.ok(truncate(g, task.id, 0))
  assert.deepEqual(planOptions(g, task), [])
  advance(g, 30)
  assert.equal(g.breaches, 0)
  assert.equal(g.targets[0].linkUntil, 0)
})

test('saved queues reproduce exact transitions and pay only completed steps across frame rates', () => {
  const g = breach('download', 'link', 'erase')
  advance(g, 6.25)
  assert.equal(g.money, 1750)
  assert.deepEqual(g.tasks[0].next, ['link', 'erase'])
  const restored = JSON.parse(JSON.stringify(g)) as Game
  advance(g, 28.75)
  for (let i = 0; i < 115; i++) advance(restored, 0.25)
  assert.deepEqual(restored, g)
  assert.deepEqual(g.tasks, [])
  assert.equal(g.targets[0].downloads, 1)
  assert.equal(g.targets[0].linkUntil, 150)
  assert.equal(g.targets[0].accessUntil, 0)
  assert.equal(g.trace, 0)
  assert.equal(g.money, 1750 + 200 + 5 * 3)
})

test('quotes check cooldowns against the launch time of each step, including exact equality', () => {
  const g = breach()
  g.targets[0].refillAt = 15
  g.targets[0].linkUntil = 15.001
  assert.ok(option(g, 'drain').disabled)
  assert.ok(option(g, 'link').disabled)
  assert.equal(enqueue(g, g.tasks[0].id, 'download'), null)
  assert.equal(option(g, 'drain').disabled, null)
  assert.ok(option(g, 'link').disabled)
  assert.equal(enqueue(g, g.tasks[0].id, 'drain'), null)
  assert.equal(option(g, 'link').disabled, null)
  advance(g, 24)
  assert.equal(g.targets[0].refillAt, 144)
})

test('access and cooldowns are checked again after a live change, discarding the rest of the plan', () => {
  const g = breach('download')
  advance(g, 6)
  const { id, end } = g.tasks[0]
  g.targets[0].accessUntil = end
  assert.ok(enqueue(g, id, 'drain'))
  assert.ok(enqueue(g, id, 'erase'))
  g.targets[0].accessUntil = end + 20
  assert.equal(enqueue(g, id, 'drain'), null)
  assert.equal(enqueue(g, id, 'erase'), null)
  g.targets[0].accessUntil = end
  advance(g, 9)
  assert.equal(g.tasks.length, 0)
  assert.match(g.logs[0].text, /Přístup.*vypršel/)
  assert.equal(g.targets[0].refillAt, 0)

  const other = breach('link', 'erase')
  other.targets[0].linkUntil = 30
  advance(other, 6)
  assert.equal(other.tasks.length, 0)
  assert.match(other.logs[0].text, /Těžba/)
  assert.equal(other.targets[0].linkUntil, 30)
})

test('planned trace at exactly 100% is rejected while cleanup remains available', () => {
  const g = breach('download')
  g.trace = 68
  assert.match(option(g, 'drain').disabled!, /100 %/)
  assert.ok(enqueue(g, g.tasks[0].id, 'drain'))
  g.trace--
  assert.equal(option(g, 'drain').disabled, null)
  assert.equal(start(g, 'breach', 'node-2'), null)
  assert.ok(option(g, 'drain').disabled)
  assert.equal(enqueue(g, g.tasks[0].id, 'erase'), null)
})

test('an unexpected rise in trace stops the automatic step, but a negative trace action can run', () => {
  const g = breach('download', 'erase')
  g.trace = 83
  advance(g, 6)
  assert.equal(g.trace, 91)
  assert.equal(g.tasks.length, 0)
  assert.equal(g.logs[0].tone, 'warning')
  assert.match(g.logs[0].text, /100 %/)
  assert.equal(g.targets[0].downloads, 0)
  const other = breach('erase')
  other.trace = 90
  advance(other, 6)
  assert.equal(other.tasks[0].op, 'erase')
})

test('simultaneous queues reserve each newly launched action before starting another', () => {
  const g = breach('download')
  assert.equal(start(g, 'breach', 'node-2'), null)
  assert.equal(enqueue(g, g.tasks[1].id, 'download'), null)
  g.trace = 65
  advance(g, 6)
  assert.equal(g.tasks.length, 1)
  assert.equal(g.tasks[0].targetId, home)
  assert.match(g.logs[0].text, /100 %/)
  advance(g, 9)
  assert.equal(g.targets[0].downloads, 1)
  assert.equal(g.targets[1].downloads, 0)
})

test('successors are quoted at their own start, with expired pacts removed and new gear applied', () => {
  const g = breach()
  const archive = g.bots.find((b) => b.style === 'Archivář')!
  g.ally = { botId: archive.id, until: g.tasks[0].end }
  assert.equal(actions(g, home)[1].money, 300)
  assert.equal(option(g, 'download').money, 200)
  assert.equal(enqueue(g, g.tasks[0].id, 'download'), null)
  g.upgrades.network = 8
  advance(g, 6)
  assert.equal(g.ally, null)
  assert.equal(g.tasks[0].money, 200)
  assert.ok(g.tasks[0].end < 15)
})

test('a tuned broadcast that ends before a later step cannot inflate its preview or payout', () => {
  const g = newGame(42)
  const t = source(g)
  t.accessUntil = period + 60
  t.traced = true
  const duration = actions(g, t.id).find((a) => a.op === 'drain')!.duration
  const base = actions(g, t.id).find((a) => a.op === 'download')!
  g.time = period - duration
  assert.equal(tune(g, 0), null)
  assert.equal(actions(g, t.id).find((a) => a.op === 'download')!.money, base.money * 2)
  assert.equal(start(g, 'drain', t.id), null)
  assert.equal(option(g, 'download').money, base.money)
  assert.equal(enqueue(g, g.tasks[0].id, 'download'), null)
  advance(g, duration)
  assert.equal(g.tasks[0].money, base.money)
  assert.equal(g.tasks[0].end, period + base.duration)
})

test('planned quotes match their actual successors and exclude the job already in flight', () => {
  const g = breach('download', 'drain', 'erase')
  const archive = g.bots.find((b) => b.style === 'Archivář')!
  g.ally = { botId: archive.id, until: 10 }
  g.targets[0].refillAt = 15
  const snapshot = structuredClone(g)
  const steps = plannedSteps(g, g.tasks[0])
  assert.deepEqual(
    steps.map((s) => s.op),
    ['download', 'drain', 'erase'],
  )
  assert.equal(steps[0].money, 300)
  assert.deepEqual(g, snapshot)
  for (const step of steps) {
    advance(g, g.tasks[0].end - g.time)
    const actual = g.tasks[0]
    assert.equal(step.disabled, null)
    assert.equal(actual.op, step.op)
    assert.equal(actual.end - actual.start, step.duration)
    assert.equal(actual.money, step.money)
    assert.equal(actual.rep, step.rep)
    assert.equal(actual.trace, step.trace)
  }
  assert.deepEqual(plannedSteps(g, g.tasks[0]), [])
})

test('scheduled previews stop at the first blocker and explain why later steps cannot be added', () => {
  const g = breach('download', 'drain', 'erase')
  g.targets[0].refillAt = 17
  const queued = plannedSteps(g, g.tasks[0])
  assert.deepEqual(
    queued.map((s) => s.op),
    ['download', 'drain'],
  )
  assert.equal(queued[0].disabled, null)
  assert.match(queued[1].disabled!, /Trezor.*2 s/)
  assert.ok(options(g).every((a) => a.disabled === queued[1].disabled))
  g.targets[0].refillAt = 0
  g.trace = 90
  const stopped = plannedSteps(g, g.tasks[0])
  assert.equal(stopped.length, 1)
  assert.match(stopped[0].disabled!, /100 %/)
  g.trace = 0
  assert.equal(plannedSteps(g, g.tasks[0]).length, 3)
})

function turbo(heat = 36) {
  const g = newGame(42)
  g.safeUntil = 500
  advance(g, 0.75)
  g.rig = { profile: 'boost', heat, cooler: 0, trips: 0 }
  return g
}

test('a hot draft quotes the slower second step, then normal speed after recovery, without writing logs', () => {
  const g = turbo(93.5)
  const snapshot = structuredClone(g)
  const ops: Op[] = ['download', 'drain', 'erase']
  const { forecast, issue } = draftPlan(g, home, ops)
  assert.equal(issue, null)
  assert.ok(forecast)
  assert.equal(forecast.tripAt, 1)
  assert.equal(forecast.resumeAt, 16)
  assert.deepEqual(
    forecast.steps.map((a) => a.duration),
    [13, 9, 5],
  )
  assert.deepEqual(g, snapshot)
  assert.equal(startPlan(g, home, ops), null)
  for (const step of forecast.steps) {
    advance(g, g.tasks[0].end - g.time)
    const actual = g.tasks[0]
    assert.equal(actual.op, step.op)
    assert.equal(actual.end - actual.start, step.duration)
    assert.equal(actual.trace, step.trace)
    assert.equal(actual.money, step.money)
  }
  assert.equal(g.rig!.trips, 1)
  assert.equal(g.rig!.throttled, false)
})

test('thermal forecasts preserve conservative trace reservations even when a parallel job finishes', () => {
  const g = turbo(93.5)
  g.trace = 76
  assert.equal(start(g, 'breach', home), null)
  assert.equal(option(g, 'download').trace, 9)
  assert.equal(option(g, 'download').disabled, null)
  assert.equal(start(g, 'breach', 'node-2'), null)
  assert.match(option(g, 'download').disabled!, /100 %/)
  assert.equal(option(g, 'erase').disabled, null)
})

test('a plan made while cooling quotes the normal profile after the expected restart', () => {
  const g = turbo()
  g.rig = { profile: 'normal', throttled: true, trips: 1, heat: 61.5, cooler: 0 }
  assert.equal(startPlan(g, home, ['download']), null)
  const forecast = planForecast(g, g.tasks[0])
  assert.equal(forecast.tripAt, undefined)
  assert.equal(forecast.resumeAt, 2)
  assert.equal(forecast.steps[0].duration, 9)
  advance(g, g.tasks[0].end - g.time)
  assert.equal(g.tasks[0].end - g.time, forecast.steps[0].duration)
  assert.equal(g.rig.throttled, false)
})

test('new mines heat the rig beyond cleanup, parallel jobs and active links contribute only until expiry', () => {
  for (const [scenario, trip, resume] of [
    ['one', 39, 54],
    ['parallel', 29, 45],
    ['expiring', 7, 23],
  ] as const) {
    const g = turbo(scenario === 'expiring' ? 86 : 36)
    if (scenario === 'parallel') {
      g.targets[1].accessUntil = 90
      assert.equal(start(g, 'link', 'node-2'), null)
    }
    if (scenario === 'expiring') {
      g.targets[1].linkUntil = 3
      assert.equal(start(g, 'shield'), null)
    }
    assert.equal(startPlan(g, home, ['link', 'erase']), null)
    const task = g.tasks.at(-1)!
    const snapshot = structuredClone(g)
    const forecast = planForecast(g, task)
    assert.deepEqual(g, snapshot)
    assert.equal(forecast.tripAt, trip)
    assert.equal(forecast.resumeAt, resume)
    advance(g, task.end + forecast.steps[0].duration - g.time)
    assert.equal(forecast.linkRate, income(g, g.targets[0]))
    advance(g, 160)
    assert.equal(g.logs.find((l) => l.text.includes('Přehřátí'))?.time, trip)
    assert.equal(g.logs.find((l) => l.text.includes('Teplota'))?.time, resume)
  }
})

test('quiet jobs have stable quotes and no thermal transitions or front-running of other queues', () => {
  const g = turbo()
  g.rig!.profile = 'quiet'
  assert.equal(startPlan(g, home, ['download']), null)
  const f = planForecast(g, g.tasks[0])
  assert.equal(f.tripAt, undefined)
  assert.equal(f.resumeAt, undefined)
  advance(g, g.tasks[0].end - g.time)
  assert.equal(f.steps[0].duration, g.tasks[0].end - g.time)
  assert.equal(f.steps[0].trace, g.tasks[0].trace)

  const other = turbo()
  assert.equal(startPlan(other, home, ['link', 'erase']), null)
  assert.equal(start(other, 'breach', 'node-2'), null)
  const baseline = planForecast(other, other.tasks[0])
  assert.equal(enqueue(other, other.tasks[1].id, 'link'), null)
  assert.deepEqual(planForecast(other, other.tasks[0]), baseline)
})
