import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, newGame, rush, type Game } from '../src/game.ts'
import { configure, defaults, objectiveRule, previewDispatch, type Objective } from '../src/dispatch.ts'
import { stock } from '../src/exchange.ts'
import { formula, products } from '../src/logistics.ts'
import { blueprints, research } from '../src/lab.ts'
import { board, siteOf, you } from '../src/pulse.ts'
import { listen } from '../src/street.ts'
import { broadcast, tune } from '../src/frequencies.ts'
import { joinClan, siteBonus, waves } from '../src/clans.ts'

function scenario() {
  const g = newGame(42)
  g.safeUntil = 900
  return g
}
const look = (g: Game, id: Objective) => previewDispatch(g, objectiveRule(g, id))

test('purpose previews are read-only and preserve custom safety choices and old automation', () => {
  const g = scenario()
  const rule = { ...defaults, ceiling: 1, to: 2, manual: false, lanes: 2 }
  assert.equal(configure(g, rule, true), null)
  const before = structuredClone(g)
  assert.deepEqual(objectiveRule(g, 'invalid'), rule)
  assert.equal(objectiveRule(g, 'archive').collect, true)
  assert.match(look(g, 'echo').reason, /stop/)
  assert.match(look(g, 'pressure').reason, /klan/)
  assert.match(look(g, 'links').reason, /spoj/)
  assert.match(look(g, 'invites').reason, /pozvánky/)
  assert.deepEqual(g, before)
})

test('links and invitations use current eligible servers only, with no silent fallback', () => {
  const g = scenario()
  const pulse = g.pulse!
  const l = board(pulse).links[0]
  const t = siteOf(g, l)
  pulse.moves++
  l.holder = you
  assert.equal(look(g, 'links').pick?.target.id, t.id)
  l.holder = g.bots[0].id
  assert.equal(look(g, 'links').pick, undefined)
  assert.equal(listen(g, 0, 1), null)
  const dest = g.targets.find((t) => t.id === g.life?.destination)!
  assert.equal(look(g, 'invites').pick?.target.id, dest.id)
  assert.match(look(g, 'invites').pick!.why!, /Pozvánka z vysílání/)
  dest.invitedUntil = g.time
  assert.equal(look(g, 'invites').pick, undefined)
  assert.equal(tune(g, broadcast(g).slot), null)
  assert.equal(look(g, 'invites').pick?.target.district, broadcast(g).district)
  g.time = broadcast(g).until - 1
  assert.equal(look(g, 'invites').pick, undefined)
  g.time++
  assert.equal(look(g, 'invites').pick, undefined)
})

test('clan automation prioritizes a district it can flip, scores through normal actions and checks the round deadline', () => {
  const g = scenario()
  assert.equal(joinClan(g, 0), null)
  const clan = g.clans!
  g.upgrades.decoder = 2
  clan.fronts[0].score[0] = 100
  clan.fronts[1].score[1] = 2
  clan.fronts[2].score[1] = 75
  const district = clan.fronts[1].district
  assert.equal(look(g, 'pressure').pick?.target.district, district)
  const late = structuredClone(g)
  late.clans!.wave = waves
  late.clans!.next = 1
  assert.equal(look(late, 'pressure').pick, undefined)
  assert.equal(configure(g, objectiveRule(g, 'pressure'), true), null)
  advance(g, 14)
  assert.equal(clan.fronts[1].score[0], siteBonus)
})

test('all research pairs stop without purchases, extra parallel duplicates, RNG changes on reload or spending samples', () => {
  for (const b of blueprints) {
    const g = scenario()
    const rule = { ...objectiveRule(g, b.id), lanes: 2, manual: false }
    assert.equal(configure(g, rule, true), null)
    advance(g, 3)
    const loaded: Game = JSON.parse(JSON.stringify(g))
    advance(g, 80)
    for (let i = 0; i < 320; i++) advance(loaded, 0.25)
    assert.deepEqual(g, loaded)
    assert.equal(g.dispatch!.enabled, false)
    assert.equal(g.dispatch!.started, 2)
    assert.equal(look(g, b.id).done, true)
    assert.ok(b.materials.every((id) => stock(g, id) === 1))
    assert.equal(research(g, b.id), null)
    assert.equal(look(g, b.id).done, true)
    advance(g, 90)
    assert.equal(look(g, b.id).done, true)
    assert.equal(g.dispatch!.started, 2)
  }
})

test('existing samples, locked units, specialty filters and route compatibility are real constraints', () => {
  const g = scenario()
  const one = g.targets.find((t) => t.specialty === 'Archiv' && !t.bot)!
  one.downloads = 1
  const r = objectiveRule(g, 'echo')
  assert.equal(previewDispatch(g, r).pick?.target.specialty, 'Trezor')
  assert.match(previewDispatch(g, { ...r, types: ['Archiv'] }).reason, /filtry/)
  assert.match(previewDispatch(g, { ...r, route: 'survey' }).reason, /stažením/)
  g.soldSamples.Archiv = 1
  assert.equal(previewDispatch(g, { ...r, types: ['Archiv'] }).pick?.target.specialty, 'Archiv')
})

test('workshop obtains a matching physical copy, handles acceleration, and never equips it without permission', () => {
  for (const kind of products) {
    const g = scenario()
    const r = { ...objectiveRule(g, kind), manual: false, lanes: 2 }
    assert.match(previewDispatch(g, { ...r, collect: false }).reason, /ukládání/)
    assert.equal(configure(g, r, true), null)
    advance(g, 2)
    assert.equal(g.tasks.length, 1)
    assert.equal(rush(g, g.tasks[0].id), null)
    advance(g, 1)
    const f = g.drive!.files[0]
    assert.equal(formula[f.family], kind)
    assert.equal(f.installed, false)
    assert.equal(g.dispatch!.enabled, false)
    assert.equal(g.dispatch!.copied, 1)
    advance(g, 60)
    assert.equal(g.dispatch!.started, 1)
    f.archived = true
    assert.match(look(g, kind).reason, /archivu/)
  }
})
