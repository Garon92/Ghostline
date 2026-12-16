import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, start, rush, cancel, advance } from '../src/game.ts'
import { startPlan } from '../src/chain.ts'
import { circuit, signal, hint, allOn } from '../src/switchboard.ts'

test('all switchboards cover five lamps and have exactly one solution, always reachable within three moves', () => {
  const layouts = new Set<string>()
  for (let id = 1; id <= 500; id++) {
    const end = (id % 30) + 1
    const job = { id, start: 0, end, targetId: 'node-' + id, op: 'breach' as const }
    const board = circuit(job)
    assert.deepEqual(board, circuit(structuredClone(job)))
    assert.equal(new Set(board.pairs.flat()).size, 5)
    assert.ok(board.pairs.every(([p, q]) => p < q))
    layouts.add(JSON.stringify(board))
    const states = Array.from({ length: 8 }, (_, n) => signal(board, n))
    assert.equal(new Set(states).size, 8)
    const solved = states.indexOf(allOn)
    assert.ok(solved > 0)
    const length = solved.toString(2).replaceAll('0', '').length
    if (end <= 3) assert.equal(length, 1)
    else if (end < 12) assert.equal(length, 2)
    else assert.ok(length >= 2)
    for (let n = 0; n < 8; n++) {
      let step = n
      for (let j = 0; j < 3 && step !== solved; j++) {
        const i = hint(board, step)
        assert.ok(i >= 0 && i < 3)
        step ^= 1 << i
      }
      assert.equal(step, solved)
      assert.equal(hint(board, step), -1)
    }
  }
  assert.ok(layouts.size > 100)
})

test('rush settles exactly one quoted step, starts the next step immediately and leaves parallel jobs running', () => {
  const g = newGame(42)
  assert.equal(startPlan(g, 'node-1', ['download', 'drain', 'erase']), null)
  assert.equal(start(g, 'breach', 'node-2'), null)
  const [job, other] = g.tasks
  const initial = structuredClone(g)
  assert.equal(rush(g, job.id), null)
  assert.equal(g.rushed, job.id)
  assert.equal(g.time, initial.time)
  assert.equal(g.money, initial.money + job.money)
  assert.equal(g.rep, initial.rep + job.rep)
  assert.equal(g.trace, job.trace)
  assert.deepEqual(g.tasks[0], other)
  const follow = g.tasks[1]
  assert.equal(follow.op, 'download')
  assert.equal(follow.start, g.time)
  assert.deepEqual(follow.next, ['drain', 'erase'])
  const next = structuredClone(g)
  assert.ok(rush(g, job.id))
  assert.deepEqual(g, next)
  assert.equal(rush(g, follow.id), null)
  assert.equal(g.targets[0].downloads, 1)
  assert.equal(g.money, next.money + follow.money)
  assert.equal(g.tasks[1].op, 'drain')
})

test('expired, cancelled or protected tasks reject rush with no side effects', () => {
  const g = newGame(42)
  assert.equal(start(g, 'breach', 'node-1'), null)
  const cancelled = g.tasks[0]
  cancel(g, cancelled.id)
  start(g, 'breach', 'node-2')
  const expired = g.tasks[0]
  advance(g, expired.end)
  start(g, 'shield')
  const before = structuredClone(g)
  for (const id of [expired.id, cancelled.id, g.tasks[0].id, NaN, 0, -1]) assert.ok(rush(g, id))
  assert.deepEqual(g, before)
})

test('a rush preserves normal trace consequences and cannot bypass a locked next step', () => {
  const g = newGame(42)
  assert.equal(startPlan(g, 'node-1', ['drain']), null)
  const job = g.tasks[0]
  const money = g.money + job.money
  g.trace = 100 - job.trace
  g.targets[0].refillAt = g.time + 100
  assert.equal(rush(g, job.id), null)
  assert.equal(g.money, money - Math.floor(money / 5))
  assert.equal(g.trace, 0)
  assert.equal(g.tasks.length, 0)
})
