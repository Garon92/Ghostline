import assert from 'node:assert/strict'
import test from 'node:test'
import { ride } from '../src/core/bot.ts'
import { begin, freshMeta } from '../src/core/meta.ts'
import { gift, score, travel, ways } from '../src/core/run.ts'
import { freshSave, parse, rideable } from '../src/view/save.ts'
import { nb } from '../src/view/typo.ts'

const riding = () => {
  const run = begin(freshMeta(), 'koi', 0, 9)
  gift(run, 0)
  run.picks = []
  travel(run, ways(run)[0])
  return run
}
test('A good save comes back whole', () => {
  const save = { ...freshSave(), run: riding() }
  save.meta.memories = 12
  save.meta.chars.push('koi')
  save.meta.nemesis = 'Vega'
  save.settings.mix.music = 10
  const text = JSON.stringify(save)
  assert.deepEqual(JSON.parse(JSON.stringify(parse(text))), JSON.parse(text))
})
test('A damaged part falls back and the rest stays', () => {
  const save = freshSave()
  const from = (x: object) => parse(JSON.stringify({ ...save, ...x }))
  assert.deepEqual(parse(null), save)
  assert.deepEqual(parse('null'), save)
  assert.deepEqual(parse('{"v":5,"cash":120}'), save)
  assert.throws(() => parse('{'))
  const { meta, settings } = from({
    meta: { ...save.meta, rides: 'mnoho', memories: 9, lit: null, chars: [], hard: { zero: 4 } },
    settings: { mix: { master: 900, city: 'x' }, speed: 9, gfx: 'ano', hints: false },
  })
  assert.equal(meta.rides, 0)
  assert.equal(meta.memories, 9)
  assert.deepEqual(meta.lit, [])
  assert.deepEqual(meta.chars, ['zero'])
  assert.deepEqual(meta.hard, { zero: 4, koi: -1, panther: -1, echo: -1 })
  assert.equal(settings.mix.master, 100)
  assert.equal(settings.mix.city, 54)
  assert.equal(settings.speed, 1)
  assert.equal(settings.gfx, 'auto')
  assert.equal(settings.hints, false)
})
test('A ride which mentions unknown things is not continued', () => {
  const ok = riding()
  assert.ok(rideable(ok))
  const broken: object[] = [
    { v: 2 },
    { stage: 'nikde' },
    { stage: 'trh' },
    { who: 'nikdo' },
    { mods: ['neznamy'] },
    { deck: [{ id: 1, k: 'neznama', up: 0 }] },
    { map: undefined },
    { at: 99 },
    { letter: { id: 'nikde', step: 0 } },
    { dive: { ...ok.dive, ice: [{ k: 'neznamy' }] } },
  ]
  for (const x of broken) assert.ok(!rideable({ ...structuredClone(ok), ...x }), JSON.stringify(x).slice(0, 80))
  assert.ok(!rideable(undefined) && !rideable('x') && !rideable([]))
})
test('A ride begun before there were minutes, bets and passengers can be finished', () => {
  const run = riding() as unknown as Record<string, any>
  for (const k of ['saved', 'aboard', 'tokens', 'welded', 'known', 'min']) delete run[k]
  for (const k of ['bets', 'guests', 'minutes', 'fast']) delete run.stats[k]
  for (const k of ['next', 'loop']) delete run.dive[k]
  const back = parse(JSON.stringify({ ...freshSave(), run })).run!
  const { run: end } = ride(back)
  assert.equal(end.stage, 'konec')
  for (const n of [end.min, end.stopa, score(end), ...Object.values(end.stats).filter((x) => typeof x === 'number')]) assert.ok(Number.isFinite(n))
})
test('Czech one-letter words stay with the next one', () => {
  assert.equal(nb('Jdi k jádru a v klidu s ním'), 'Jdi k\u00a0jádru a\u00a0v\u00a0klidu s\u00a0ním')
})
