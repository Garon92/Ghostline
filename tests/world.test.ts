import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance, actions, start, rush, type Game } from '../src/game.ts'
import { letters } from '../src/letters.ts'
import { demand, receipt } from '../src/demand.ts'
import {
  contact,
  listen,
  mailReady,
  sponsor,
  residentPass,
  trust,
  callFavor,
  league,
  useRecord,
  traceVisit,
  accessSeconds,
  nightMods,
  type CityLife,
} from '../src/street.ts'
import { back, inviteEcho, share } from '../src/circle.ts'
import { changeRole } from '../src/roles.ts'
import { lawExit, amend } from '../src/charter.ts'
import { startPlan } from '../src/chain.ts'

const saved = (g: Game): Game => JSON.parse(JSON.stringify(g))
const actor = (g: Game) => g.life as CityLife
const task = (g: Game, id: string, op: 'breach' | 'download' | 'link' | 'drain' | 'erase') => {
  assert.equal(start(g, op, id), null)
  const n = g.tasks.at(-1)!.id
  assert.equal(rush(g, n), null)
  assert.ok(rush(g, n))
}
test('29 districts have unique stories. A full volume never repeats, even with one constant choice', () => {
  for (const route of [0, 1, 2] as const) {
    const g = newGame(9)
    assert.equal(letters.length, 29)
    assert.deepEqual(
      new Set(letters.map((x) => x.place)),
      new Set(g.targets.map((t) => t.district).filter(Boolean)),
    )
    for (let i = 0; i < letters.length * 2; i++) {
      const before = contact(g)
      assert.ok(mailReady(g))
      assert.equal(listen(g, i, route), null)
      const l = actor(g)
      assert.ok(l.destination)
      assert.ok(trust(g, before.id))
      const copy = saved(g)
      assert.ok(listen(g, i, route))
      assert.deepEqual(saved(g), copy)
      assert.ok(!mailReady(g))
      if (i % 2 === 0) assert.equal(contact(g), before)
      advance(g, i % 2 ? 90 : 45)
    }
    assert.equal(new Set(actor(g).archive.map((a) => a.story)).size, letters.length)
    assert.equal(mailReady(g), false)
    assert.ok(listen(g, actor(g).serial, route))
  }
})
test('real choices, early response by work, no stale messages, invitations and one use per record', () => {
  const g = newGame(30)
  const rep = g.rep
  assert.equal(listen(g, 0, 0), null)
  const l = actor(g),
    t = g.targets.find((t) => t.id === l.destination)!
  assert.equal(g.rep, rep + 25)
  assert.ok(residentPass(g, t))
  task(g, t.id, 'breach')
  task(g, t.id, 'download')
  task(g, t.id, 'drain')
  assert.ok(!mailReady(g))
  task(g, t.id, 'link')
  assert.ok(mailReady(g))
  const before = g.money
  assert.equal(listen(g, 1, 2), null)
  assert.equal(g.money, before + 500)
  assert.equal(l.archive[0].ending, 2)
  assert.equal(l.archive[0].path, 0)
  const b = g.bots.find((b) => b.id === t.witness)!
  const past = trust(g, b.id)
  assert.equal(useRecord(g, t.id, 'tip'), null)
  assert.equal(trust(g, b.id), past + 2)
  assert.ok(useRecord(g, t.id, 'credit'))
  g.threat = { botId: b.id, power: 4, at: 1 }
  assert.equal(callFavor(g, b.id, 'truce'), null)
  assert.equal(g.threat, null)
  assert.equal(b.truceUntil, 600)
  assert.equal(callFavor(g, b.id, 'shelter'), null)
  assert.equal(g.shieldUntil, 75)
  advance(g, 241)
  assert.ok(!residentPass(g, t))
})
test('contacts cannot spend the same favor twice and have to hold a server to invite', () => {
  const g = newGame(77)
  const b = contact(g)
  b.holding = ''
  listen(g, 0, 2)
  assert.ok(callFavor(g, b.id, 'access'))
  assert.equal(trust(g, b.id), 1)
  b.holding = 'node-4'
  assert.equal(callFavor(g, b.id, 'access'), null)
  assert.ok(callFavor(g, b.id, 'shelter'))
  assert.equal(trust(g, b.id), 0)
  assert.ok(residentPass(g, g.targets[3]))
})
test('long strategy survives reload at election boundaries, popularity changes and reputation persists', () => {
  const g = newGame(31)
  listen(g, 0, 0)
  assert.equal(sponsor(g, 1), null)
  assert.ok(sponsor(g, 1))
  const l = actor(g)
  l.votes[1] += 500
  const momentum = l.momentum
  advance(g, 479.5)
  const other = saved(g)
  advance(g, 0.5)
  advance(other, 0.5)
  assert.deepEqual(saved(g), saved(other))
  assert.equal(l.round, 2)
  assert.equal(l.control, 1)
  assert.equal(accessSeconds(g), 150)
  assert.equal(nightMods(g, 'download').heat, 0.7)
  assert.notEqual(l.momentum, momentum)
  assert.equal(l.history[0].rep, g.rep)
  assert.equal(league(g, l).length, 101)
  assert.ok(league(g, l).every((p) => p.rep === 0))
  assert.equal(sponsor(g, 0), null)
  assert.equal(nightMods(g, 'drain').money, 1)
  assert.deepEqual(l.ledger, [0, 0, 0])
})
test('optional acceleration applies the original quote once, continues chains, keeps time and unlocks records', () => {
  const g = newGame(51)
  const t = g.targets[0]
  assert.equal(startPlan(g, t.id, ['download', 'erase']), null)
  const cash = g.money,
    task = g.tasks[0]
  assert.equal(rush(g, task.id), null)
  assert.ok(rush(g, task.id))
  assert.equal(g.money, cash + task.money)
  assert.equal(g.time, 0)
  assert.ok(t.witness)
  assert.equal(g.tasks[0].op, 'download')
  assert.equal(rush(g, g.tasks[0].id), null)
  assert.equal(g.tasks[0].op, 'erase')
  advance(g, 60)
  assert.equal(t.traced, false)
  assert.equal(t.downloads, 1)
  assert.equal(g.breaches, 1)
})
test('variety can improve a quote but repeating the same work never reduces it', () => {
  const g = newGame(74)
  for (let i = 0; i < 8; i++) {
    receipt(g, 'link')
    assert.equal(demand(g, 'link'), 1)
  }
  receipt(g, 'download')
  receipt(g, 'drain')
  assert.equal(demand(g, 'link'), 1.25)
  assert.equal(demand(g, 'drain'), 1)
  advance(g, 150)
  assert.equal(demand(g, 'link'), 1)
})
test('a contact can join you and then earn reputation independently, including after reload', () => {
  const g = newGame(91)
  assert.ok(inviteEcho(g))
  listen(g, 0, 2)
  assert.equal(inviteEcho(g), null)
  const pair = g.echoes!.ticket!
  const b = g.bots.find((b) => b.id === pair.a)!
  const peer = g.bots.find((b) => b.id === pair.b)!
  assert.notEqual(b.style, peer.style)
  assert.ok(back(g, pair.id, 'absent'))
  g.threat = { botId: b.id, power: 3, at: 4 }
  assert.equal(back(g, pair.id, b.id), null)
  assert.equal(g.threat, null)
  assert.ok(back(g, pair.id, peer.id))
  const rep = b.rep
  share(g, b)
  assert.equal(b.rep, rep + 15)
  assert.equal(g.echoes!.active!.payments, 1)
  const other = saved(g)
  advance(other, 140)
  assert.ok(other.echoes!.ticket)
  assert.ok(other.echoes!.active!.payments > 1)
})
test('laws change real outcomes, can be exchanged freely, and reward a first visit only once', () => {
  const g = newGame(100)
  const t = g.targets[0]
  assert.ok(amend(g, 0, 2))
  listen(g, 0, 2)
  actor(g).round = 2
  assert.equal(amend(g, 0, 2), null)
  assert.ok(amend(g, 1, 2))
  const bank = g.bank
  task(g, t.id, 'breach')
  task(g, t.id, 'erase')
  task(g, t.id, 'breach')
  assert.equal(g.bank, bank + 150)
  assert.equal(amend(g, 0, 1), null)
  task(g, t.id, 'erase')
  assert.equal(g.shieldUntil, 12)
  actor(g).round = 7
  assert.equal(amend(g, 1, 2), null)
  assert.equal(amend(g, 2, 2), null)
  lawExit(g, 4, 1100)
  assert.equal(g.bank, bank + 150 + 220)
  g.targets[2].linkUntil = 115
  task(g, t.id, 'breach')
  task(g, t.id, 'drain')
  assert.equal(g.targets[2].linkUntil, 120)
})
test('a specialization only applies to new quotes and can be dropped', () => {
  const g = newGame(11)
  assert.ok(changeRole(g, 'Nomád'))
  for (const t of g.targets.slice(0, 4)) t.visits = 1
  const before = actions(g, 'node-1')[0]
  assert.equal(changeRole(g, 'Nomád'), null)
  assert.ok(actions(g, 'node-1')[0].duration < before.duration)
  assert.equal(changeRole(g, 'Nomád'), null)
  assert.equal(actions(g, 'node-1')[0].duration, before.duration)
  const l = listen(g, 0, 1)
  assert.equal(l, null)
  traceVisit(g, g.targets[0], 'erase')
  assert.ok(actor(g).player[1] > 0)
})
