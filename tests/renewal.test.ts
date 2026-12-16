import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, start, rush, actions, owner } from '../src/game.ts'
import { buildPrice, rebuildCity, streets, lit } from '../src/renewal.ts'

test('all 29 investments light the skyline, freeze the dawn and allow free rebuilding', () => {
  const g = newGame(7)
  const cost = streets.reduce((total, _, i) => total + buildPrice(i), 0)
  assert.ok(rebuildCity(g, streets[0], 0, buildPrice(0)))
  assert.equal(lit(g), 0)
  g.money = cost
  assert.ok(rebuildCity(g, 'unmapped', 0, buildPrice(0)))
  for (const [i, d] of streets.entries()) {
    assert.equal(rebuildCity(g, d, i % 2 ? 0 : 1, buildPrice(i)), null)
    assert.ok(rebuildCity(g, d, 1, buildPrice(i)))
    assert.equal(lit(g), i + 1)
  }
  assert.equal(g.money, 0)
  assert.deepEqual(g.dawn!.votes, [14, 15, 0])
  assert.equal(rebuildCity(g, streets[0], 0, 0), null)
  assert.deepEqual(g.dawn!.votes, [14, 15, 0])
  assert.equal(lit(g), 29)
})
test('a sanctuary bypasses the guard, an archive adds stock and a cooperative sends a dividend to Central', () => {
  const g = newGame(42)
  const t = g.targets.find((t) => t.level === 1 && t.district && owner(g, t))!
  const id = t.id,
    d = t.district!
  g.money = buildPrice(0)
  assert.ok(actions(g, id)[0].disabled)
  assert.equal(rebuildCity(g, d, 1, g.money), null)
  assert.equal(start(g, 'breach', id), null)
  assert.equal(rush(g, g.tasks[0].id), null)
  assert.equal(rebuildCity(g, d, 0, 0), null)
  assert.equal(start(g, 'download', id), null)
  assert.equal(rush(g, g.tasks[0].id), null)
  assert.equal(t.downloads, 2)
  assert.equal(rebuildCity(g, d, 2, 0), null)
  assert.equal(start(g, 'drain', id), null)
  const dividend = Math.floor(g.tasks[0].money / 5),
    bank = g.bank
  assert.equal(rush(g, g.tasks[0].id), null)
  assert.equal(g.bank, bank + dividend)
})
