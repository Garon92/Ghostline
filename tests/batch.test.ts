import assert from 'node:assert/strict'
import test from 'node:test'
import { batchNames, launchBatch, previewBatch, type BatchMode } from '../src/batch.ts'
import { enqueue, startPlan } from '../src/chain.ts'
import { defaults, configure, exposure } from '../src/dispatch.ts'
import { advance, cancel, income, newGame, slots, start, type Game, type Op } from '../src/game.ts'
import { period, tune } from '../src/frequencies.ts'

const nexus = 'node-1',
  lumen = 'node-2',
  forge = 'node-3',
  hidden = 'node-6',
  guarded = 'node-49'
const pair = [nexus, lumen]
const find = (g: Game, id: string) => g.targets.find((t) => t.id === id)!
const targets = (g: Game) => g.tasks.map((j) => j.targetId)

function check(g: Game, ids: string[], mode: BatchMode, cleanup: boolean) {
  const before = structuredClone(g)
  const forecast = previewBatch(g, ids, mode, cleanup)
  assert.deepEqual(g, before)
  const result = launchBatch(g, ids, mode, cleanup)
  assert.deepEqual(result, forecast)
  const ok = result.rows.filter((r) => !r.issue)
  const jobs = g.tasks.slice(before.tasks.length)
  assert.deepEqual(
    jobs.map((j) => j.targetId),
    ok.map((r) => r.id),
  )
  assert.deepEqual(
    jobs.map((j) => [j.op, ...(j.next ?? [])]),
    ok.map((r) => r.ops),
  )
  assert.deepEqual(
    jobs.map((j) => j.id),
    ok.map((_, i) => before.serial + i + 1),
  )
  assert.equal(g.serial, before.serial + ok.length)
  assert.deepEqual({ ...g, serial: before.serial, tasks: g.tasks.slice(0, before.tasks.length) }, before)
  assert.ok(g.tasks.length <= slots(g))
  if (ok.some((r) => r.trace > 0)) assert.ok(result.peak < 100)
  return result
}
function finish(g: Game) {
  const summary = new Map<string, { money: number; trace: number; seconds: number }>()
  const at = g.time
  while (g.tasks.length) {
    const next = Math.min(...g.tasks.map((t) => t.end))
    for (const t of g.tasks.filter((t) => t.end === next)) {
      const r = summary.get(t.targetId) ?? { money: 0, trace: 0, seconds: 0 }
      r.money += t.money
      r.trace += Math.max(0, t.trace)
      r.seconds = next - at
      summary.set(t.targetId, r)
    }
    advance(g, next - g.time)
  }
  return summary
}

test('all modes share real action prices and timings, with or without a session and cleanup', () => {
  const modes: Record<BatchMode, Op[]> = {
    breach: ['breach'],
    data: ['download'],
    vault: ['drain'],
    mining: ['link'],
    business: ['download', 'drain'],
    erase: ['erase'],
  }
  assert.deepEqual(Object.keys(batchNames).sort(), Object.keys(modes).sort())
  for (const mode of Object.keys(modes) as BatchMode[]) {
    for (const open of [false, true])
      for (const cleanup of [false, true]) {
        const g = newGame(42)
        const t = find(g, nexus)
        t.traced = true
        if (open) t.accessUntil = 90
        const plan = ['drain', 'link'] as Op[]
        g.lastPlan = plan
        const [r] = check(g, [nexus], mode, cleanup).rows
        assert.equal(g.lastPlan, plan)
        if (mode === 'breach' && open) {
          assert.match(r.issue!, /Přístup/)
          assert.equal(g.tasks.length, 0)
          continue
        }
        const ops = [...modes[mode]]
        if (mode !== 'breach' && mode !== 'erase') {
          if (!open) ops.unshift('breach')
          if (cleanup) ops.push('erase')
        }
        assert.deepEqual(r.ops, ops)
        assert.equal(r.issue, null)
        const actual = finish(g).get(nexus)!
        assert.deepEqual(actual, { money: r.money, trace: r.trace, seconds: r.seconds })
        assert.equal(r.rate, mode === 'mining' ? income(g, t) : 0)
        assert.equal(t.traced, ops.at(-1) !== 'erase')
        if (!t.traced) assert.equal(t.accessUntil, 0)
      }
  }
})

test('prioritizes order, skips rejected rows and preserves templates, dispatch tickets, queues and process IDs', () => {
  const g = newGame(12)
  g.upgrades.ram = 3
  assert.equal(configure(g, { ...defaults, collect: true }, true), null)
  assert.equal(startPlan(g, forge, ['link', 'erase']), null)
  assert.equal(start(g, 'shield'), null)
  const existing = g.tasks[0],
    prior = g.lastPlan
  const ids = ['obsolete', 'bot-1', forge, guarded, hidden, lumen, lumen, nexus, 'node-13']
  const { rows } = check(g, ids, 'business', true)
  assert.deepEqual(targets(g), [forge, 'player', lumen, nexus])
  assert.equal(g.tasks[0], existing)
  assert.equal(g.lastPlan, prior)
  assert.match(rows[0].issue!, /server/i)
  assert.match(rows[1].issue!, /server/i)
  assert.match(rows[2].issue!, /běží/)
  assert.match(rows[3].issue!, /Koi/)
  assert.match(rows[4].issue!, /dekodér/)
  assert.match(rows[6].issue!, /výběru/)
  assert.match(rows[8].issue!, /místo/)
  assert.deepEqual(g.dispatch!.tickets, [])
  rows[5].ops.pop()
  assert.deepEqual(g.tasks[2].next, ['download', 'drain', 'erase'])
  assert.deepEqual(g.tasks[3].next, ['download', 'drain', 'erase'])
})

test('a late blocker prevents partial plans and takes neither a slot nor a serial number', () => {
  const g = newGame(75)
  advance(g, 0.125)
  find(g, nexus).refillAt = g.time + 15.001
  find(g, lumen).refillAt = g.time + 15
  const rejected = check(g, [nexus, lumen, forge], 'business', true)
  assert.match(rejected.rows[0].issue!, /Trezor/)
  assert.deepEqual(targets(g), [lumen, forge])
  assert.equal(rejected.rows[1].seconds, 29)
  assert.equal(rejected.peak, 64)
  finish(g)
  assert.equal(find(g, nexus).visits, 0)
  assert.equal(find(g, lumen).downloads, 1)
})

test('session expiry, spent data, mine expiry and vault cooldown use the exact start of each operation', () => {
  const g = newGame(1)
  const a = find(g, nexus),
    b = find(g, lumen)
  a.accessUntil = 9
  b.accessUntil = 9.001
  assert.match(previewBatch(g, pair, 'business', false).rows[0].issue!, /Přístup/)
  assert.equal(previewBatch(g, pair, 'business', false).rows[1].issue, null)
  assert.match(previewBatch(g, pair, 'business', true).rows[1].issue!, /Přístup/)
  assert.equal(previewBatch(g, pair, 'data', false).rows[0].issue, null)
  b.downloaded = true
  assert.match(previewBatch(g, pair, 'data', true).rows[1].issue!, /Data/)
  a.accessUntil = b.accessUntil = 0
  a.linkUntil = 6.001
  b.linkUntil = 6
  const r = check(g, pair, 'mining', true)
  assert.match(r.rows[0].issue!, /Těžba/)
  assert.equal(r.rows[1].rate, 3)
  assert.deepEqual(targets(g), [lumen])
})

test('manual batches count all pending positive steps, never passive decay or future cleanups', () => {
  const g = newGame(43)
  assert.equal(start(g, 'breach', nexus), null)
  for (const op of ['download', 'drain', 'erase'] as Op[]) assert.equal(enqueue(g, g.tasks[0].id, op), null)
  g.trace = 50
  assert.equal(exposure(g), 82)
  const stop = check(g, [lumen], 'data', true)
  assert.equal(stop.peak, 82)
  assert.match(stop.rows[0].issue!, /100 %/)
  assert.deepEqual(targets(g), [nexus])
  g.trace--
  const accept = check(g, [lumen], 'data', true)
  assert.equal(accept.peak, 99)
  assert.equal(accept.rows[0].trace, 18)
  assert.equal(exposure(g), 99)
  finish(g)
  assert.equal(
    g.logs.some((l) => l.tone === 'danger'),
    false,
  )
})

test('less visible choices can still fit after earlier rows hit the exact trace ceiling', () => {
  const g = newGame(1)
  g.upgrades.decoder = 2
  g.trace = 64
  const { rows, peak } = check(g, [nexus, lumen, hidden], 'data', true)
  assert.deepEqual(targets(g), [nexus, hidden])
  assert.match(rows[1].issue!, /100 %/)
  assert.equal(peak, 92)
  assert.equal(rows[2].trace, 10)
})

test('erasing local footprints ignores access and high global exposure but cannot touch an unmarked site', () => {
  const g = newGame(71)
  g.upgrades.ram = 2
  find(g, lumen).traced = true
  find(g, lumen).linkUntil = 80
  find(g, guarded).traced = true
  find(g, forge).traced = true
  find(g, forge).accessUntil = 70
  assert.equal(start(g, 'breach', nexus), null)
  g.trace = 95
  const r = check(g, ['node-13', lumen, guarded], 'erase', true)
  assert.equal(r.peak, 104)
  assert.match(r.rows[0].issue!, /otisk/)
  assert.ok(r.rows.every((x) => x.trace === 0))
  assert.deepEqual(targets(g), [nexus, lumen, guarded])
  advance(g, 5)
  assert.equal(find(g, lumen).traced, false)
  assert.equal(find(g, lumen).linkUntil, 80)
  assert.equal(find(g, forge).traced, true)
  assert.equal(find(g, forge).accessUntil, 70)
})

test('launch recomputes live permissions and empty or malformed requests have no side effects', () => {
  const g = newGame(17)
  const t = find(g, guarded)
  t.invitedUntil = 1
  assert.equal(previewBatch(g, [guarded], 'data', true).rows[0].issue, null)
  advance(g, 1)
  assert.match(check(g, [guarded], 'data', true).rows[0].issue!, /Koi/)
  assert.deepEqual(check(g, [], 'mining', true), { rows: [], peak: 0 })
  for (const bad of ['__proto__', 'constructor', 'shield', 'survey'])
    assert.ok(check(g, pair, bad as BatchMode, true).rows.every((x) => x.issue))
  assert.ok(check(g, pair, 'business', 1 as unknown as boolean).rows.every((x) => x.issue))
  assert.deepEqual(g.tasks, [])
})

test('cancellation and reload behave like manual plans and never replay a payout', () => {
  const g = newGame(43)
  const { rows } = check(g, pair, 'business', true)
  const base = g.money
  advance(g, 6)
  assert.equal(cancel(g, g.tasks[0].id), null)
  const copy: Game = JSON.parse(JSON.stringify(g))
  advance(g, 24)
  for (let tick = 0; tick < 96; tick++) advance(copy, 0.25)
  assert.deepEqual(copy, g)
  assert.equal(g.money, base + 500 + rows[1].money)
  assert.equal(find(g, nexus).downloads, 0)
  assert.equal(find(g, lumen).downloads, 1)
  assert.equal(find(g, nexus).traced, true)
  assert.equal(find(g, lumen).traced, false)
})

test('time-bound radio and ally effects do not inflate follow-up quotes', () => {
  const g = newGame(24)
  const t = find(g, guarded)
  g.time = period - 6
  t.invitedUntil = period
  g.ally = { botId: g.bots.find((b) => b.style === 'Archivář')!.id, until: period }
  assert.equal(tune(g, 0), null)
  const { rows } = check(g, [guarded, nexus], 'data', true)
  const actual = finish(g)
  for (const r of rows) {
    assert.equal(r.issue, null)
    assert.equal(r.money, actual.get(r.id)!.money)
    assert.equal(r.seconds, actual.get(r.id)!.seconds)
  }
})

test('sustained parallel jobs reprice earlier plans when the rig overheats', () => {
  for (const heat of [78, 82, 88, 91, 93.5]) {
    const g = newGame(1)
    g.rig = { profile: 'boost', heat, cooler: 0, trips: 0 }
    const r = check(g, pair, 'business', true)
    const actual = finish(g)
    for (const x of r.rows) {
      assert.equal(x.issue, null)
      assert.deepEqual(actual.get(x.id), { money: x.money, seconds: x.seconds, trace: x.trace })
    }
  }
})

test('a concurrent installation can change demand before the next plan starts its download', () => {
  const g = newGame(42)
  g.upgrades.decoder = 5
  find(g, nexus).accessUntil = 90
  g.recentWork = [
    { op: 'download', at: 0 },
    { op: 'drain', at: 0 },
  ]
  const delayed = 'node-11'
  const baseline = previewBatch(g, [delayed], 'data', true).rows[0]
  assert.equal(start(g, 'link', nexus), null)
  const { rows, peak } = check(g, [delayed], 'data', true)
  const [r] = rows
  assert.equal(r.issue, null)
  assert.equal(peak, r.trace + g.tasks[0].trace)
  assert.ok(r.money > baseline.money)
  const actual = finish(g).get(delayed)!
  assert.deepEqual(actual, { money: r.money, trace: r.trace, seconds: r.seconds })
})

test('a batch cannot rely on overheating to get past the dispatcher trace ceiling', () => {
  const g = newGame(42)
  g.rig = { profile: 'boost', heat: 78, cooler: 0, trips: 0 }
  g.trace = 13
  const safe = previewBatch(g, pair, 'business', true)
  assert.equal(safe.peak, 99)
  assert.ok(safe.rows.every((r) => !r.issue))
  g.trace++
  const { rows, peak } = check(g, pair, 'business', true)
  assert.equal(rows[0].issue, null)
  assert.match(rows[1].issue!, /Celková stopa/)
  assert.deepEqual(targets(g), [nexus])
  assert.equal(peak, exposure(g))
})
