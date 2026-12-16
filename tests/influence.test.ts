import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, newGame, type Game } from '../src/game.ts'
import { board, playSignal, tune, you } from '../src/pulse.ts'
import { latest, remember, sentiment } from '../src/memories.ts'
import { listen, sideFor, tickLife } from '../src/street.ts'
import { streets } from '../src/renewal.ts'
import {
  automate,
  delegates,
  delegationOffer,
  deploy,
  forces,
  joinClan,
  localRival,
  localSupport,
  loyalty,
  personalStrength,
  recruit,
  recruitOffer,
  rivalsOf,
  sameClan,
  sendDelegate,
  sideOf,
  strength,
  tickClans,
  type DelegationRequest,
} from '../src/clans.ts'

function meeting(side = 2) {
  const g = newGame(42)
  const p = g.pulse!,
    network = board(p)
  const actor = g.bots.find((b) => b.id === network.links[0].holder)!
  const rival = g.bots.find((b) => b.id === network.plan.actor)!
  assert.equal(playSignal(g, p.serial, 0, 'rescue'), null)
  assert.equal(joinClan(g, side), null)
  const s = g.clans!,
    district = s.fronts[0].district
  assert.equal(district, streets[0])
  const request: DelegationRequest = { id: actor.id, district, round: 1, source: 'debt', mode: 'banner' }
  return { g, p, network, s, actor, rival, district, request }
}
function wave(g: Game) {
  g.time = g.clans!.next
  tickClans(g)
}

test('live links add influence to the correct front while tuned elsewhere, disappear on loss and never change server ownership', () => {
  const { g, p, network, s, district } = meeting()
  const held = g.bots.map((b) => b.holding)
  assert.equal(playSignal(g, p.serial, 1, 'take'), null)
  assert.equal(localSupport(g, district).links, 2)
  assert.equal(tune(g, 1), null)
  assert.equal(forces(g, s)[0][s.side], 2)
  assert.equal(forces(g, s)[1][s.side], 0)
  wave(g)
  assert.equal(s.fronts[0].score[s.side], 2)
  network.links[1].holder = network.crew[1]
  assert.equal(forces(g, s)[0][s.side], 1)
  assert.deepEqual(
    g.bots.map((b) => b.holding),
    held,
  )
})

test('an opposing contact changes sides for one map debt, leaves the opposing line and becomes a real clan recruit', () => {
  const { g, p, s, actor, district, request } = meeting()
  assert.ok(!sameClan(g, actor))
  assert.ok(delegates(g).includes(actor))
  const old = sideOf(g, actor)
  s.orders[actor.id] = 1
  const spending = g.money,
    before = forces(g, s),
    field = strength(g, actor, s.fronts[1])
  const serial = p.serial
  const offer = delegationOffer(g, request)
  assert.equal(offer.disabled, null)
  assert.equal(sendDelegate(g, request), null)
  assert.equal(g.money, spending)
  assert.equal(p.debts[actor.id], 0)
  assert.equal(p.serial, serial + 1)
  assert.ok(playSignal(g, serial, 1, 'take'))
  assert.ok(sameClan(g, actor))
  assert.equal(s.team.length, 3)
  assert.equal(loyalty(g, actor), offer.next)
  assert.equal(s.orders[actor.id], undefined)
  assert.equal(forces(g, s)[1][old], before[1][old] - field)
  assert.equal(forces(g, s)[0][s.side], 1 + offer.agreement.points)
  assert.equal(latest(g, actor.id)?.act, 'delegate')
  assert.equal(latest(g, actor.id)?.subject, district)
  assert.equal(p.visitors[0], actor.id)
  assert.equal(recruit(g, actor.id), null)
  assert.equal(deploy(g, actor.id, 0), null)
  assert.equal(personalStrength(g, actor, district), 5)
  assert.equal(personalStrength(g, actor, s.fronts[1].district), 2)
  assert.ok(forces(g, s)[0][s.side] > 1 + offer.agreement.points)
})

test('a trusted teammate reinforces the local line and loyalty grows on actual deployment', () => {
  const { g, s, actor, district, request } = meeting(0)
  const initial = loyalty(g, actor)
  assert.equal(sendDelegate(g, request), null)
  assert.equal(loyalty(g, actor), initial + 15)
  assert.equal(recruit(g, actor.id), null)
  assert.equal(deploy(g, actor.id, 0), null)
  s.fronts[0].score[s.side] = 500
  const expected = forces(g, s)[0][s.side]
  wave(g)
  assert.equal(s.fronts[0].score[s.side], 500 + expected)
  assert.equal(loyalty(g, actor), initial + 15 + 6)
  assert.equal(personalStrength(g, actor, district), 5)
})

test('loyal outsiders need a personal connection, not just a political debt. Local partners can vouch where the link exists', () => {
  const { g, s, actor, request } = meeting()
  s.trust[actor.id] = 83
  delete s.orders[actor.id]
  const remote = { ...request, district: s.fronts[1].district }
  assert.ok(delegationOffer(g, remote).disabled)
  assert.equal(delegationOffer(g, request).disabled, null)
  assert.ok(recruitOffer(g, actor).disabled)
  remember(g, actor.id, 'cover', 'Endstop')
  assert.ok(sentiment(g, actor.id) >= 3)
  assert.equal(delegationOffer(g, remote).disabled, null)
  assert.equal(recruitOffer(g, actor).disabled, null)
})

test('peace is personal, suspends both rivals through settlement, and does not erase unrelated conflicts or change factions', () => {
  const { g, s, p, actor, rival, district, request } = meeting()
  const marker = 'bot-91'
  p.rifts[marker] = actor.id
  assert.equal(p.rifts[rival.id], actor.id)
  assert.ok(rivalsOf(g, actor.id).includes(rival))
  assert.ok(rivalsOf(g, rival.id).includes(actor))
  assert.equal(localRival(g, rival.id, district), actor.id)
  const original = [sideOf(g, actor), sideOf(g, rival)]
  s.orders[actor.id] = 1
  s.orders[rival.id] = 2
  assert.equal(sendDelegate(g, { ...request, mode: 'peace', other: rival.id }), null)
  assert.equal(p.rifts[rival.id], undefined)
  assert.equal(p.rifts[marker], actor.id)
  assert.equal(localRival(g, rival.id, district), undefined)
  assert.equal(latest(g, rival.id)?.act, 'delegate')
  for (let turn = 0; turn < 6; turn++) {
    assert.equal(s.orders[actor.id], undefined)
    assert.equal(s.orders[rival.id], undefined)
    assert.equal(localSupport(g, district).delegated, 3)
    wave(g)
  }
  assert.equal(s.delegation, undefined)
  assert.deepEqual([sideOf(g, actor), sideOf(g, rival)], original)
})

test('a political choice spends the named favor, shifts the election and gives the district a voice while that bloc governs', () => {
  const { g, p, actor, district, request } = meeting()
  assert.equal(listen(g, 0, 0), null)
  assert.equal(playSignal(g, p.serial, 1, 'take'), null)
  const life = g.life!,
    side = sideFor(actor)
  assert.notEqual(side, 0)
  const choice: DelegationRequest = { ...request, source: 'favor', mode: 'campaign' }
  const offer = delegationOffer(g, choice)
  assert.equal(offer.disabled, null)
  assert.equal(offer.agreement.votes, 18)
  const votes = life.votes[side],
    contribution = life.player[side]
  assert.equal(sendDelegate(g, choice), null)
  assert.equal(life.favors[actor.id], 0)
  assert.equal(life.used, 1)
  assert.equal(p.debts[actor.id], 1)
  assert.equal(life.votes[side], votes + offer.agreement.votes)
  assert.equal(life.player[side], contribution + offer.agreement.votes)
  assert.equal(localSupport(g, district).political, 0)
  life.next = g.time + 1
  g.time++
  tickLife(g)
  assert.equal(life.control, side)
  assert.deepEqual(localSupport(g, district), { links: 2, delegated: 1, political: 3, total: 6 })
})

test('a voluntary mandate survives save/load and pays cover only once on victory, with no free action on a stale quote', () => {
  const { g, s, p, district, actor, request } = meeting()
  assert.equal(automate(g, true), null)
  assert.equal(sendDelegate(g, request), null)
  s.fronts[0].score[s.side] = 1000
  const snapshot = JSON.stringify(g)
  assert.ok(sendDelegate(g, request))
  assert.equal(JSON.stringify(g), snapshot)
  const copy = JSON.parse(snapshot) as Game
  for (const game of [g, copy]) for (let n = 0; n < 6; n++) wave(game)
  assert.deepEqual(g.clans, copy.clans)
  assert.deepEqual(g.pulse, copy.pulse)
  assert.equal(s.round, 2)
  assert.equal(s.territory[district], s.side)
  assert.equal(s.delegation, undefined)
  assert.equal(p.debts[actor.id], 1)
  assert.equal(p.visitors[0], actor.id)
  assert.ok(s.history.find((r) => r.district === district)?.envoy?.includes(actor.name))
  assert.equal(s.auto, true)
  tickClans(g)
  assert.equal(p.debts[actor.id], 1)
  assert.ok(sendDelegate(g, request))
  assert.equal(p.debts[actor.id], 1)
  assert.ok(sameClan(g, actor))
})

test('stale and malformed requests cannot spend favors, and an unsuccessful mandate cannot refund its cost', () => {
  const { g, s, p, actor, rival, request } = meeting()
  const before = JSON.stringify(g)
  for (const change of [
    { round: 0 },
    { district: 'unknown' },
    { id: 'missing' },
    { mode: 'campaign' },
    { source: 'favor' },
    { mode: 'peace' },
    { mode: 'peace', other: actor.id },
    { mode: 'peace', other: 'missing' },
    { other: rival.id },
    { mode: 'invalid' },
    { source: 'invalid' },
  ]) {
    assert.ok(sendDelegate(g, { ...request, ...change } as DelegationRequest))
    assert.equal(JSON.stringify(g), before)
  }
  actor.grudge = 1
  assert.ok(sendDelegate(g, request))
  actor.grudge = 0
  p.debts[actor.id] = 0
  assert.ok(sendDelegate(g, request))
  p.debts[actor.id] = 1
  assert.equal(sendDelegate(g, request), null)
  s.fronts[0].score[1] = 1000
  advance(g, 360)
  assert.equal(s.delegation, undefined)
  assert.equal(p.debts[actor.id], 0)
  assert.ok(board(p).links.some((l) => l.holder !== you))
})

test('thanking a named protector is optional, pays the contact directly and cannot reuse a returned debt', () => {
  const { g, p, actor, rival, request } = meeting()
  const b = board(p)
  b.plan = { actor: rival.id, from: 3, to: 0, due: 32, reason: 'revenge' }
  assert.equal(playSignal(g, p.serial, b.plan.to, 'pass'), null)
  assert.equal(p.debts[actor.id], 0)
  assert.equal(latest(g, actor.id)?.act, 'return')
  assert.ok(delegates(g).includes(actor))
  assert.ok(sendDelegate(g, request))
  const thanks = { ...request, source: 'honor' as const }
  g.money = 179
  const prior = actor.money
  assert.ok(sendDelegate(g, thanks))
  assert.equal(actor.money, prior)
  g.money = 300
  assert.equal(sendDelegate(g, thanks), null)
  assert.equal(actor.money, prior + 180)
  assert.equal(g.money, 120)
  assert.equal(latest(g, actor.id)?.act, 'delegate')
  assert.ok(!delegates(g).includes(actor))
  for (let turn = 0; turn < 6; turn++) wave(g)
  g.money = 2000
  assert.ok(sendDelegate(g, { ...thanks, round: 2, district: g.clans!.fronts[0].district }))
  assert.equal(g.money, 2000)
})
