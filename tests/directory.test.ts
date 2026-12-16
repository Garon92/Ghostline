import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, newGame, start, imprintDrop, type Game } from '../src/game.ts'
import {
  facets,
  empty,
  initial,
  searchDirectory,
  toggleFilter,
  keys,
  type Filters,
} from '../src/serverFilters.ts'

const scan = (g: Game, f: Filters = empty) =>
  searchDirectory(g, f, ['node-2', 'node-4'], ['node-1', 'node-3'], () => true)

test('stored filters are validated and shortcuts focus the requested state', () => {
  const f: Filters = { ...empty, query: 'archiv', page: 16, tags: ['guarded', 'fresh'] }
  assert.deepEqual(initial(f), f)
  assert.deepEqual(initial(f, 'access'), { ...empty, tags: ['access'], sort: 'deadline' })
  assert.equal(initial({ ...f, page: Infinity }), empty)
  assert.equal(initial({ ...f, query: null }), empty)
  assert.equal(initial({ ...f, sort: 'toString' }), empty)
  assert.equal(initial({ ...f, tags: ['random'] }), empty)
  assert.equal(initial(false), empty)
})

test('the counts of prospective intersections agree with results, even when replacing idle with busy', () => {
  const g = newGame(44)
  assert.equal(start(g, 'breach', 'node-1'), null)
  const free = toggleFilter(empty, 'free')
  assert.equal(scan(g).list.length, 512)
  assert.equal(
    scan(g, free).list.some((r) => r.job),
    false,
  )
  assert.equal(scan(g, free).counts.busy, 1)
  assert.deepEqual(toggleFilter(free, 'busy').tags, ['busy'])
  for (const f of [
    empty,
    free,
    toggleFilter(free, 'fav'),
    toggleFilter(empty, 'selected'),
    toggleFilter(empty, 'busy'),
    { ...free, tier: '1', category: 'Trezor' },
  ]) {
    const r = scan(g, f)
    for (const key of keys)
      if (!f.tags.includes(key))
        assert.equal(r.counts[key], scan(g, toggleFilter(f, key)).list.length, facets[key])
  }
})
test('new permits, activity and expiration move targets between the matching filters', () => {
  const g = newGame(81)
  const t = g.targets.find((t) => t.name === 'Endstop')!
  const open = toggleFilter(empty, 'free')
  const match = () => scan(g, open).list.some((r) => r.t.id === t.id)
  assert.equal(match(), false)
  t.invitedUntil = g.time + 3
  assert.equal(match(), true)
  assert.equal(start(g, 'breach', t.id), null)
  assert.equal(match(), false)
  advance(g, 10)
  assert.equal(match(), true)
  assert.equal(scan(g, initial(null, 'access')).list[0].t.id, t.id)
  assert.equal(scan(g, initial(null, 'trace')).list[0].t.id, t.id)
  advance(g, 110)
  assert.equal(scan(g, initial(null, 'access')).list.length, 0)
  assert.equal(scan(g, initial(null, 'trace')).list[0].t.id, t.id)
  assert.equal(g.trace, 0)
  assert.equal(start(g, 'erase', t.id), null)
  advance(g, 8)
  assert.equal(scan(g, initial(null, 'trace')).list.length, 0)
})
test('one cleanup removes just that imprint, keeps the mine and lowers global trace only at completion', () => {
  const g = newGame(91)
  const [t, u] = g.targets
  g.trace = 72
  for (const x of [t, u]) {
    x.traced = true
    x.accessUntil = 150
  }
  t.linkUntil = 120
  assert.equal(start(g, 'erase', t.id), null)
  assert.equal(g.trace, 72)
  advance(g, 4)
  assert.equal(g.trace, 71)
  assert.equal(t.traced, true)
  advance(g, 1)
  assert.equal(g.trace, 71 - imprintDrop(t))
  assert.equal(t.accessUntil, 0)
  assert.equal(t.linkUntil, 120)
  assert.equal(u.accessUntil, 150)
  assert.equal(u.traced, true)
  assert.equal(t.traced, false)
  assert.match(g.logs[0].text, /71 → 39 %/)
})
test('expiration and reward sorts reflect active sessions, depleted vaults and actual dollar quotes', () => {
  const g = newGame(9)
  const [a, b] = g.targets
  a.accessUntil = 100
  b.accessUntil = 10
  a.refillAt = 180
  assert.deepEqual(
    scan(g, initial(null, 'access')).list.map((r) => r.t.id),
    [b.id, a.id],
  )
  const sorted = scan(g, { ...empty, sort: 'vault' }).list
  assert.equal(sorted.at(-1)?.t.id, a.id)
  assert.ok(sorted.every((r, i) => !i || r.amount <= sorted[i - 1].amount))
  assert.equal(
    scan(g, { ...empty, tags: ['full'] }).list.some((r) => r.t.id === a.id),
    false,
  )
})
