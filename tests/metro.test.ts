import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance, start, rush, type Game } from '../src/game.ts'
import { letters } from '../src/letters.ts'
import { tune, playSignal, board } from '../src/pulse.ts'
import { buildTogether, lit, rebuildCity, outreach, streets } from '../src/renewal.ts'
import { mailReady, listen, localBroadcast, quickReply, useRecord } from '../src/street.ts'
import { recordEcho, sideband } from '../src/frequencies.ts'
const copy = (g: Game): Game => JSON.parse(JSON.stringify(g))
const ok = (x: string | null) => assert.equal(x, null)
function joint(zone: number) {
  const g = newGame(42),
    p = g.pulse!
  ok(tune(g, zone))
  ok(playSignal(g, p.serial, 0, 'rescue'))
  return g
}
test('local partner redirects only an unanswered broadcast and remains the source of the invited record', () => {
  const g = joint(1)
  const { story, site, caller } = localBroadcast(g)!
  const proof = { story, site, caller: caller.id }
  const stale = copy(g)
  ok(tune(stale, 2))
  const frozen = copy(stale)
  assert.ok(listen(stale, 0, 1, proof))
  assert.deepEqual(copy(stale), frozen)
  ok(listen(g, 0, 0, proof))
  assert.equal(g.life!.caller, caller.id)
  const dst = g.targets.find((t) => t.id === g.life?.destination)!
  assert.equal(dst.district, streets[1])
  ok(start(g, 'breach', dst.id))
  ok(rush(g, g.tasks[0].id))
  assert.equal(dst.witness, caller.id)
  assert.ok(quickReply(g, dst))
  const sold = copy(g)
  ok(useRecord(sold, dst.id, 'credit'))
  assert.equal(mailReady(sold), false)
  g.life!.favors[caller.id] = 5
  ok(useRecord(g, dst.id, 'tip'))
  assert.equal(g.life!.favors[caller.id], 5)
  assert.equal(mailReady(g), true)
  ok(tune(g, 3))
  assert.equal(localBroadcast(g), undefined)
  assert.ok(listen(g, 1, 2, proof))
  ok(listen(g, 1, 2))
  assert.equal(g.life!.archive[0].story, story)
  const merged = copy(g)
  const offer = outreach(merged, streets[1])!
  assert.equal(offer.ready, true)
  assert.equal(offer.type, 2)
  const cash = merged.money
  ok(buildTogether(merged, streets[1], caller.id, 2))
  assert.equal(merged.money, cash)
  assert.equal(merged.life!.favors[caller.id], 4)
  assert.equal(merged.renewal?.[streets[1]], 2)
  assert.equal(outreach(merged, streets[1]), undefined)
  assert.ok(buildTogether(merged, streets[1], caller.id, 2))
  assert.equal(merged.life!.favors[caller.id], 4)
  ok(rebuildCity(merged, streets[1], 1, 0))
})
test('a stale civic offer cannot spend a favor after a lost connection, wrong ending, or change of contact', () => {
  const g = joint(0)
  ok(listen(g, 0, 1))
  advance(g, 45)
  ok(listen(g, 1, 0))
  const n = outreach(g, streets[0])!
  assert.ok(n.ready)
  const before = copy(g)
  assert.ok(buildTogether(g, n.district, 'bot-2', 0))
  assert.ok(buildTogether(g, n.district, n.caller.id, 2))
  assert.deepEqual(copy(g), before)
  const link = board(g.pulse!).links[0]
  delete link.partner
  assert.ok(buildTogether(g, n.district, n.caller.id, 0))
  assert.equal(lit(g), 0)
  const s = sideband(g)
  ok(recordEcho(g, s.slot, s.dial, s.phase))
  assert.equal(outreach(g, n.district)?.ready, true)
  g.life!.favors[n.caller.id] = 0
  assert.ok(buildTogether(g, n.district, n.caller.id, 0))
  assert.equal(lit(g), 0)
})
test('an archived local recording opens a different storyline, even without map control', () => {
  const g = newGame(110)
  advance(g, 120)
  const s = sideband(g)
  ok(tune(g, s.zone))
  assert.equal(localBroadcast(g), undefined)
  ok(recordEcho(g, s.slot, s.dial, s.phase))
  const lead = localBroadcast(g)!
  assert.equal(lead.site, 'radio')
  assert.equal(letters[lead.story].place, s.district)
  ok(listen(g, 0, 1, { ...lead, caller: lead.caller.id }))
  advance(g, 45)
  ok(listen(g, 1, 0))
  assert.ok(outreach(g, s.district)?.ready)
  advance(g, 90)
  assert.equal(localBroadcast(g), undefined)
})
test('visiting all 29 districts out of order closes each story once, pays one named favor each, and reaches dawn', () => {
  const g = newGame(123),
    p = g.pulse!
  for (let i = 0; i < streets.length; i++) {
    const zone = (i * 17 + 2) % streets.length
    ok(tune(g, zone))
    ok(playSignal(g, p.serial, 0, 'rescue'))
    const lead = localBroadcast(g)
    const side = ([0, 1, 2] as const)[i % 3]
    ok(listen(g, i * 2, side, lead ? { ...lead, caller: lead.caller.id } : undefined))
    const t = g.targets.find((x) => x.id === g.life?.destination)!
    ok(start(g, 'breach', t.id))
    ok(rush(g, g.tasks[0].id))
    ok(useRecord(g, t.id, 'tip'))
    ok(listen(g, i * 2 + 1, side))
    const grant = outreach(g, streets[zone])!
    assert.ok(grant.ready)
    ok(buildTogether(g, streets[zone], grant.caller.id, side))
    assert.ok(buildTogether(g, streets[zone], grant.caller.id, side))
    advance(g, 90)
  }
  assert.equal(new Set(g.life!.archive.map((x) => x.story)).size, 29)
  assert.equal(lit(g), 29)
  assert.equal(g.life!.used, 29)
  assert.deepEqual(g.dawn!.votes, [10, 10, 9])
  assert.equal(mailReady(g), false)
})
