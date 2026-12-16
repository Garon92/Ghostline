import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, cancel, newGame, slots, start, type Game } from '../src/game.ts'
import { startPlan } from '../src/chain.ts'
import {
  configure,
  defaults,
  dispatchBudget,
  exposure,
  objectiveRule,
  previewDispatch,
  priorities,
  ruleIssue,
  selectedSites,
  selectionRule,
  selectionProgress,
  remainingPlans,
  type Rule,
} from '../src/dispatch.ts'
function clean() {
  const g = newGame(19)
  g.safeUntil = 900
  return g
}
function run(patch: Partial<Rule> = {}) {
  const g = clean()
  assert.equal(configure(g, { ...defaults, ...patch }, true), null)
  return g
}
test('directory handoff discards invalid entries, hackers and duplicates, never widens an empty scope', () => {
  const g = clean()
  const old = structuredClone(g)
  const selection = selectedSites(g, [false, 0, {}, null, 'node-4', 'unknown', 'bot-1', 'node-4', 'node-1'])
  assert.deepEqual(selection, ['node-4', 'node-1'])
  for (const bad of [null, 42, 'node-1', {}, ['bot-1'], ['node-888']]) {
    const sites = selectedSites(g, bad)
    assert.deepEqual(sites, [])
    const rule = { ...defaults, sites }
    assert.equal(previewDispatch(g, rule).pick, undefined)
    assert.ok(configure(g, rule, true))
  }
  for (const ids of [['node-1', 'node-1'], ['bot-1'], ['node-999'], [null], {}, 'node-1']) {
    assert.ok(configure(g, { ...defaults, sites: ids as string[] }, true))
  }
  assert.deepEqual(g, old)
  assert.equal(configure(g, { ...defaults, sites: selection }, false), null)
  selection.pop()
  assert.deepEqual(g.dispatch!.rule.sites, ['node-4', 'node-1'])
  advance(g, 5)
  assert.equal(g.dispatch!.started, 0)
})
test('every priority respects the chosen scope, ordinary filters and dynamic availability', () => {
  const g = clean()
  for (const priority of Object.keys(priorities) as Rule['priority'][]) {
    const r = { ...objectiveRule(g, priority), sites: ['node-2'], priority }
    const p = previewDispatch(g, r)
    assert.ok(p.pick === undefined || p.pick.target.id === 'node-2')
  }
  assert.match(previewDispatch(g, { ...defaults, sites: ['node-4'] }).reason, /dekodér/)
  assert.match(previewDispatch(g, { ...defaults, sites: ['node-1'], types: ['Archiv'] }).reason, /filtry/)
  assert.match(previewDispatch(g, { ...objectiveRule(g, 'echo'), sites: ['node-1'] }).reason, /vzorky/)
  const rule = { ...defaults, sites: ['node-49'] }
  configure(g, rule, true)
  advance(g, 2)
  assert.equal(g.tasks.length, 0)
  g.targets.find((t) => t.id === 'node-49')!.invitedUntil = 30
  advance(g, 1)
  assert.equal(g.tasks[0].targetId, 'node-49')
})
test('the run budget counts successful launches, not manual jobs, shields, waits or chained steps', () => {
  const g = run({ sites: ['node-2'], stopAfter: 1, collect: true })
  g.threat = { at: 5, botId: g.bots[0].id, power: 8 }
  advance(g, 1)
  assert.equal(g.tasks[0].op, 'shield')
  assert.equal(g.tasks[0].auto, true)
  assert.equal(g.dispatch!.runStarted, 0)
  assert.equal(start(g, 'breach', 'node-1'), null)
  assert.equal(g.tasks[1].auto, undefined)
  advance(g, 4)
  assert.equal(g.dispatch!.runStarted, 0)
  advance(g, 3)
  assert.equal(g.dispatch!.stopped, 'limit')
  assert.equal(g.dispatch!.enabled, false)
  assert.equal(g.dispatch!.tickets.length, 1)
  const restored: Game = JSON.parse(JSON.stringify(g))
  advance(g, 7)
  assert.ok(g.tasks.every((t) => t.auto))
  assert.equal(g.tasks[0].op, 'download')
  advance(g, 75)
  advance(restored, 82)
  assert.deepEqual(g, restored)
  assert.equal(g.dispatch!.copied, 1)
  assert.equal(g.drive!.files[0].id, 'node-2')
  assert.equal(g.targets[1].downloads, 1)
  assert.equal(g.tasks.length, 0)
  assert.equal(g.dispatch!.started, 1)
})
test('the cap survives edits, reloads and cancellation, and resets only on a fresh activation', () => {
  for (const bad of [0, -5, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])
    assert.ok(ruleIssue({ ...defaults, stopAfter: bad }))
  const g = run({ sites: ['node-1', 'node-2', 'node-3'], stopAfter: 3, manual: false, lanes: 2 })
  advance(g, 1)
  assert.equal(g.tasks[0].targetId, 'node-1')
  assert.equal(cancel(g, g.tasks[0].id), null)
  assert.equal(configure(g, { ...g.dispatch!.rule, sites: ['node-2', 'node-3'], stopAfter: 2 }, true), null)
  const loaded: Game = JSON.parse(JSON.stringify(g))
  advance(loaded, 4)
  assert.equal(loaded.dispatch!.enabled, false)
  assert.equal(loaded.dispatch!.runStarted, 2)
  assert.deepEqual(
    loaded.tasks.map((t) => t.targetId),
    ['node-2'],
  )
  assert.equal(
    configure(loaded, { ...defaults, sites: ['node-3'], stopAfter: 1, manual: false, lanes: 2 }, true),
    null,
  )
  advance(loaded, 1)
  assert.equal(loaded.dispatch!.runStarted, 1)
  assert.equal(loaded.dispatch!.started, 3)
  assert.equal(loaded.tasks[1].targetId, 'node-3')
})
test('lowering the limit to work already launched stops immediately, legacy runs stay unlimited', () => {
  const g = run()
  delete g.dispatch!.runStarted
  advance(g, 48)
  const n = g.dispatch!.runStarted!
  assert.ok(n > 1)
  assert.equal(configure(g, { ...defaults, stopAfter: n }, true), null)
  assert.equal(g.dispatch!.enabled, false)
  advance(g, 60)
  assert.equal(g.dispatch!.started, n)
})
test('forecast budget reserves queued positive trace and actual lanes, including manual work', () => {
  const g = clean()
  g.trace = 5
  assert.equal(startPlan(g, 'node-1', ['download', 'erase']), null)
  const r = { ...defaults, lanes: 2, manual: false, ceiling: 90 }
  const p = previewDispatch(g, r)
  const q = dispatchBudget(g, r, p)
  assert.equal(q.pending, exposure(g) - g.trace)
  assert.ok(q.pending > g.tasks[0].trace)
  assert.equal(q.peak, p.pick!.peak)
  assert.equal(q.current + q.pending + q.proposed!, q.peak)
  assert.equal(q.open, slots(g) - 1)
  const limited = { ...r, ceiling: q.peak - 1, sites: [p.pick!.target.id] }
  assert.equal(previewDispatch(g, limited).minPeak, q.peak)
  const reserved = { ...r, manual: true }
  const z = dispatchBudget(g, reserved, previewDispatch(g, reserved))
  assert.equal(z.manual, 1)
  assert.equal(z.open, 0)
  assert.equal(z.proposed, undefined)
})

const trio = ['node-1', 'node-2', 'node-3']
test('new directory handoffs default to one pass without changing a saved rule or a specific objective', () => {
  const g = clean()
  const draft = selectionRule(g, trio)
  assert.equal(draft.once, true)
  assert.equal(g.dispatch, undefined)
  assert.ok(ruleIssue({ ...defaults, once: true }))
  assert.ok(ruleIssue({ ...draft, once: 1 as unknown as boolean }))
  const legacy = { ...defaults, sites: [trio[0], trio[1]], priority: 'profit' as const }
  assert.equal(configure(g, legacy, false), null)
  const saved = structuredClone(g.dispatch)
  assert.deepEqual(selectionRule(g, [trio[1], trio[0]]), legacy)
  assert.equal(selectionRule(g, trio).once, true)
  assert.deepEqual(g.dispatch, saved)
  assert.equal(configure(g, objectiveRule(g, 'echo'), false), null)
  assert.equal(selectionRule(g, trio).once, undefined)
  assert.equal(selectionRule(g, trio).priority, 'echo')
})

test('one lane serves three distinct sites once, including final copy and cleanup after automatic stop', () => {
  const g = run({ sites: trio, once: true, collect: true, lanes: 1, priority: 'profit' })
  advance(g, 3)
  const checkpoint: Game = JSON.parse(JSON.stringify(g))
  assert.equal(selectionProgress(g, g.dispatch!.rule).started, 1)
  for (let i = 0; i < 80 && g.dispatch!.enabled; i++) {
    advance(g, 1)
    assert.ok(g.tasks.length <= 1)
  }
  assert.equal(g.dispatch!.enabled, false)
  assert.equal(g.dispatch!.stopped, 'selection')
  assert.equal(g.dispatch!.started, 3)
  assert.equal(g.tasks.length, 1)
  assert.equal(g.tasks[0].op, 'breach')
  assert.equal(g.dispatch!.tickets.length, 1)
  assert.deepEqual(new Set(g.dispatch!.runSites), new Set(trio))
  assert.deepEqual(selectionProgress(g, g.dispatch!.rule, true), { started: 3, total: 3, remaining: 0 })
  const until = 130
  advance(g, until - g.time)
  advance(checkpoint, until - checkpoint.time)
  assert.deepEqual(g, checkpoint)
  assert.equal(g.dispatch!.copied, 3)
  assert.equal(g.tasks.length, 0)
  assert.ok(
    g.targets
      .filter((t) => trio.includes(t.id))
      .every((t) => t.visits === 1 && t.downloads === 1 && !t.traced),
  )
  assert.equal(g.breaches, 3)
  assert.equal(configure(g, g.dispatch!.rule, true), null)
  assert.equal(selectionProgress(g, g.dispatch!.rule).started, 0)
  advance(g, 2)
  assert.equal(g.dispatch!.runStarted, 1)
})

test('cancellation and editing the selection never reopen a launched site within the same activation', () => {
  const g = run({ sites: trio, once: true })
  advance(g, 1)
  const first = g.tasks[0].targetId
  assert.equal(cancel(g, g.tasks[0].id), null)
  assert.equal(configure(g, { ...g.dispatch!.rule, sites: trio.slice(1) }, true), null)
  assert.equal(selectionProgress(g, g.dispatch!.rule).started, 0)
  assert.equal(configure(g, { ...g.dispatch!.rule, sites: trio }, true), null)
  assert.equal(selectionProgress(g, g.dispatch!.rule).started, 1)
  const copy: Game = JSON.parse(JSON.stringify(g))
  assert.notEqual(previewDispatch(copy, copy.dispatch!.rule).pick?.target.id, first)
  advance(copy, 85)
  assert.equal(copy.dispatch!.stopped, 'selection')
  assert.equal(copy.dispatch!.started, 3)
  assert.equal(copy.targets[0].visits, 0)
  assert.equal(copy.breaches, 2)
})

test('blocked sites wait without fallback and can start later, while an edited exhausted set stops immediately', () => {
  const g = run({ sites: ['node-1', 'node-4'], once: true })
  advance(g, 50)
  assert.equal(g.dispatch!.started, 1)
  assert.match(previewDispatch(g, g.dispatch!.rule).reason, /Arclight.*dekodér/)
  const loaded = structuredClone(g)
  const narrowed = { ...loaded.dispatch!.rule, sites: ['node-1'] }
  assert.ok(previewDispatch(loaded, narrowed).done)
  assert.equal(configure(loaded, narrowed, true), null)
  assert.equal(loaded.dispatch!.stopped, 'selection')
  g.upgrades.decoder = 2
  advance(g, 1)
  assert.equal(g.tasks[0].targetId, 'node-4')
  assert.equal(g.dispatch!.stopped, 'selection')
})

test('parallel runs track distinct starts even before enabling one pass, and numerical caps retain precedence', () => {
  for (const cap of [1, 3, 9]) {
    const g = run({ sites: trio, once: true, stopAfter: cap, manual: false, lanes: 2 })
    assert.equal(remainingPlans(g, g.dispatch!.rule), Math.min(3, cap))
    advance(g, 2)
    assert.deepEqual(g.dispatch!.runSites, trio.slice(0, Math.min(2, cap)))
    advance(g, 100)
    assert.equal(g.dispatch!.started, Math.min(3, cap))
    assert.equal(g.dispatch!.stopped, cap <= 3 ? 'limit' : 'selection')
  }
  const g = run({ sites: ['node-1'] })
  advance(g, 50)
  assert.ok(g.dispatch!.started > 1)
  assert.deepEqual(g.dispatch!.runSites, ['node-1'])
  const next = { ...g.dispatch!.rule, sites: trio, once: true }
  assert.equal(configure(g, next, true), null)
  assert.equal(remainingPlans(g, next), 2)
  advance(g, 80)
  assert.equal(g.dispatch!.stopped, 'selection')
  assert.deepEqual(g.dispatch!.runSites, trio)
})
