import assert from 'node:assert/strict'
import test from 'node:test'
// Only the ride itself, on purpose: whoever starts here must get the whole game.
import { newRun } from '../src/core/run.ts'
import { CARDS, ICE, MODS, POWERS, RULES } from '../src/core/registry.ts'
import { districts } from '../src/world/districts.ts'

test('a ride brings all of its rules along', () => {
  assert.ok(newRun({ seed: 1, who: 'zero', hard: 0 }))
  for (const [name, table] of Object.entries({ CARDS, ICE, MODS, POWERS, RULES })) assert.ok(Object.keys(table).length > 15, name)
  for (const d of districts) assert.ok(!d.rule || RULES[d.rule], d.name)
})
