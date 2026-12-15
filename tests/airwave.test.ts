import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance, start, actions, downloadValue, type Op } from '../src/game.ts'
import { broadcast, period, tune, source } from '../src/frequencies.ts'
import { draftPlan, startPlan, plannedSteps } from '../src/chain.ts'

test('all districts get their turn, sources match the decoder, and old saves do not need a receiver field', () => {
  const g = newGame(7)
  const districts = new Set<string>(),
    stations = new Set<string>()
  assert.equal(source(g).name, 'Endstop')
  for (let n = 0; n < 29; n++) {
    g.time = n * period + 0.75
    const radio = broadcast(g)
    const site = source(g)
    assert.equal(site.level, 1)
    assert.equal(site.district, radio.district)
    districts.add(site.district!)
    stations.add(radio.id)
    assert.ok(!radio.tuned)
    assert.equal(tune(g, n), null)
    assert.ok(broadcast(g).tuned)
    assert.equal(tune(g, n), null)
    assert.ok(!broadcast(g).tuned)
    assert.ok(tune(g, n - 1))
  }
  assert.equal(districts.size, 29)
  assert.equal(stations.size, 5)
})
test('each transmission has a concrete local tradeoff, cleanup and neutral hubs are unaffected', () => {
  for (let n = 0; n < 5; n++) {
    const g = newGame(331)
    g.time = n * period
    const site = source(g)
    const base = actions(g, site.id)
    const outside = actions(g, 'node-1')
    assert.equal(tune(g, n), null)
    const tuned = actions(g, site.id)
    assert.deepEqual(tuned[4], base[4])
    assert.deepEqual(actions(g, 'node-1'), outside)
    switch (broadcast(g).id) {
      case 'archive':
        assert.equal(tuned[1].money, base[1].money * 2)
        assert.ok(tuned[1].duration > base[1].duration)
        break
      case 'vault':
        assert.equal(tuned[2].money, Math.round(base[2].money * 1.75))
        assert.equal(tuned[2].trace, base[2].trace + 8)
        break
      case 'quiet':
        assert.ok(tuned[0].trace < base[0].trace)
        assert.ok(tuned[0].duration > base[0].duration)
        break
      case 'relay':
        assert.ok(tuned[1].trace > base[1].trace)
        assert.ok(tuned[1].duration < base[1].duration)
        break
      case 'witness':
        assert.ok(tuned[0].trace > base[0].trace)
        assert.equal(tuned[0].rep, 2 * base[0].rep)
        break
    }
    assert.equal(tune(g, n), null)
    assert.deepEqual(actions(g, site.id), base)
  }
})
test('a started download keeps its bonus through expiry, reload and settlement', () => {
  const g = newGame(43)
  const site = source(g)
  g.time = 119
  g.safeUntil = 500
  site.accessUntil = 160
  const normal = downloadValue(site)
  assert.equal(tune(g, 0), null)
  assert.equal(start(g, 'download', site.id), null)
  const copy = JSON.parse(JSON.stringify(g))
  const expected = g.money + 2 * normal
  advance(g, 1)
  assert.equal(broadcast(g).tuned, false)
  assert.equal(downloadValue(site, g), normal)
  advance(g, 16)
  advance(copy, 17)
  assert.deepEqual(copy, g)
  assert.equal(g.money, expected)
  assert.equal(site.downloads, 1)
})

test('drafting requires no free time, consumes nothing, reuses a saved plan and rejects invalid orders atomically', () => {
  const g = newGame(990)
  const id = 'node-1'
  const original = structuredClone(g)
  const list: Op[] = ['download', 'link', 'erase']
  const { issue, task, view } = draftPlan(g, id, list)
  assert.equal(issue, null)
  assert.equal(task!.end, 6)
  const steps = plannedSteps(view, task!)
  assert.deepEqual(
    steps.map((a) => a.op),
    list,
  )
  assert.equal(
    steps.reduce((n, a) => n + a.duration, task!.end),
    35,
  )
  for (const ops of [
    ['erase', 'link'],
    ['link', 'link'],
    ['download', 'link', 'drain', 'erase'],
    ['shield'],
    ['breach'],
    ['unknown'],
  ] as Op[][])
    assert.ok(startPlan(g, id, ops))
  assert.ok(startPlan(g, 'node-49', list))
  assert.deepEqual(g, original)
  assert.equal(startPlan(g, id, list), null)
  assert.deepEqual(g.lastPlan, list)
  assert.deepEqual(g.tasks[0], task)
  list.pop()
  assert.equal(g.lastPlan!.length, 3)
  advance(g, 35)
  assert.equal(g.tasks.length, 0)
  assert.equal(g.targets[0].traced, false)
  assert.ok(g.targets[0].linkUntil > g.time)
  assert.equal(g.targets[0].downloads, 1)
  const restored = JSON.parse(JSON.stringify(g))
  assert.equal(startPlan(restored, 'node-2', restored.lastPlan), null)
  assert.deepEqual(restored.tasks[0].next, ['download', 'link', 'erase'])
})
test('draft commitment recalculates risk and rejects a simultaneous unsafe start', () => {
  const g = newGame(44)
  g.trace = 81
  const first = draftPlan(g, 'node-1', ['download'])
  assert.equal(first.issue, null)
  assert.equal(start(g, 'breach', 'node-2'), null)
  const before = structuredClone(g)
  assert.match(startPlan(g, 'node-1', ['download'])!, /100 %/)
  assert.deepEqual(before, g)
})
