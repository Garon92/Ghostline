import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, newGame, start, type Game, type Style } from '../src/game.ts'
import { latest, remember, sentiment } from '../src/memories.ts'
import {
  actorOf,
  award,
  board,
  connection,
  control,
  current,
  edges,
  neighbors,
  nightLength,
  options,
  personal,
  playSignal,
  points,
  siteOf,
  tickPulse,
  tune,
  witness,
  yieldRate,
  you,
  type Choice,
} from '../src/pulse.ts'
import { streets } from '../src/renewal.ts'

function arena(seed = 42) {
  const g = newGame(seed)
  const p = g.pulse!
  const b = board(p)
  return { g, p, b }
}
function move(g: Game, i: number, choice: Choice) {
  assert.equal(playSignal(g, g.pulse!.serial, i, choice), null)
}
// Advance just this subsystem when the test depends on a particular
// arrangement of contacts. End-to-end clock tests use advance instead.
function run(g: Game, seconds: number) {
  for (let i = 0; i < seconds; i++) {
    g.time++
    tickPulse(g)
  }
}

test('every district uses distinct live servers, real contacts and a symmetric seven-node wheel', () => {
  const { g, p } = arena()
  const snapshots = g.bots.map((b) => b.holding)
  const sites = new Set<string>()
  assert.equal(points.length, 7)
  assert.equal(edges.length, 12)
  for (const [i] of points.entries()) {
    const ns = neighbors(i)
    assert.equal(ns.length, i === 0 ? 6 : 3)
    assert.equal(new Set(ns).size, ns.length)
    for (const to of ns) assert.ok(neighbors(to).includes(i))
  }
  for (const [zone, district] of streets.entries()) {
    assert.equal(tune(g, zone), null)
    const b = board(p)
    assert.equal(new Set(b.crew).size, 3)
    assert.equal(b.links.length, 7)
    assert.equal(control(p), 0)
    assert.equal(yieldRate(p), 0)
    assert.ok(b.crew.includes(b.plan.actor))
    assert.equal(b.links[b.plan.from].holder, b.plan.actor)
    assert.notEqual(b.plan.from, b.plan.to)
    for (const id of b.crew) assert.equal(actorOf(g, id).id, id)
    for (const l of b.links) {
      const t = siteOf(g, l)
      assert.ok(!t.bot)
      assert.equal(t.district, district)
      assert.ok(!sites.has(t.id))
      sites.add(t.id)
      assert.ok(!connection(g, t))
    }
  }
  assert.equal(sites.size, 29 * 7)
  assert.deepEqual(
    g.bots.map((b) => b.holding),
    snapshots,
  )
  assert.equal(g.time, 0)
})

test('old saves can preview the map without side effects. Invalid, stale and cross-district clicks reject atomically', () => {
  const { g } = arena()
  delete g.pulse
  const p = current(g)
  assert.equal(current(g).serial, p.serial)
  assert.equal(g.pulse, undefined)
  const before = JSON.stringify(g)
  for (const i of [-1, 7, 0.5, NaN, Infinity]) {
    assert.deepEqual(options(g, p, i), [])
    assert.ok(playSignal(g, 0, i, 'take'))
  }
  for (const z of [-1, 0.5, streets.length, NaN]) assert.ok(tune(g, z))
  assert.ok(playSignal(g, 0, 0, 'keep'))
  assert.ok(playSignal(g, -1, 0, 'take'))
  assert.equal(JSON.stringify(g), before)
  assert.equal(playSignal(g, p.serial, 0, 'take'), null)
  const active = current(g)
  const old = active.serial
  assert.ok(playSignal(g, p.serial, 0, 'take'))
  assert.equal(tune(g, 1), null)
  const switched = JSON.stringify(g)
  assert.ok(playSignal(g, old, 0, 'take'))
  assert.equal(tune(g, 1), null)
  assert.equal(JSON.stringify(g), switched)
})

test('the opening decision branches into a hostile takeover, protected split, backing an attacker or a diversion', () => {
  const { g, p, b } = arena()
  const original = JSON.stringify(g)
  const keeper = b.links[0].holder,
    challenger = b.plan.actor
  const full = award(g, p, 0)
  assert.ok(full > 0)
  const untouched = g.bots.map((x) => x.holding)
  for (const [i, choice] of [
    [0, 'take'],
    [0, 'rescue'],
    [0, 'side'],
    [1, 'decoy'],
  ] as const) {
    const game = structuredClone(g)
    const signal = game.pulse!,
      map = board(signal)
    const offer = options(game, signal, i).find((x) => x.kind === choice)!
    move(game, i, choice)
    assert.equal(game.money, g.money + offer.cash)
    assert.equal(game.rep, g.rep + offer.rep)
    assert.equal(signal.last!.money, offer.cash)
    assert.equal(signal.serial, 1)
    assert.equal(signal.moves, 1)
    assert.equal(map.step, 1)
    assert.equal(game.seed, g.seed)
    assert.equal(game.time, 0)
    assert.deepEqual(
      game.bots.map((x) => x.holding),
      untouched,
    )
    if (choice === 'take') {
      assert.equal(offer.cash, full)
      assert.equal(map.links[0].holder, you)
      assert.equal(yieldRate(signal), 2)
      assert.equal(map.plan.actor, keeper)
      assert.equal(latest(game, keeper)?.act, 'steal')
      assert.ok(sentiment(game, keeper) < 0)
    } else if (choice === 'rescue') {
      assert.equal(offer.cash, Math.ceil(full / 2))
      assert.equal(map.links[0].holder, you)
      assert.equal(map.links[0].partner, keeper)
      assert.equal(yieldRate(signal), 1)
      assert.equal(signal.debts[keeper], 1)
      assert.equal(signal.rifts[challenger], keeper)
      assert.equal(latest(game, keeper)?.act, 'rescue')
      assert.equal(latest(game, challenger)?.act, 'decline')
      assert.ok(sentiment(game, keeper) > 0)
    } else if (choice === 'side') {
      assert.equal(map.links[0].holder, challenger)
      assert.equal(signal.debts[challenger], 1)
      assert.equal(latest(game, keeper)?.act, 'decline')
      assert.equal(control(signal), 0)
      assert.equal(signal.held.length, 0)
    } else {
      assert.equal(map.links[0].holder, keeper)
      assert.equal(map.links[1].holder, challenger)
      assert.equal(signal.debts[keeper], 1)
      assert.equal(latest(game, keeper)?.act, 'rescue')
      assert.equal(signal.held.length, 0)
    }
  }
  assert.equal(JSON.stringify(g), original)
})

test('a joint counter bypasses one cover, but intervening immediately keeps or splits the same link', () => {
  const { g, p, b } = arena()
  const keeper = b.links[0].holder
  move(g, 0, 'take')
  assert.equal(b.plan.reason, 'ambush')
  assert.equal(b.plan.actor, keeper)
  assert.notEqual(b.plan.accomplice, keeper)
  assert.ok(b.plan.accomplice)
  assert.equal(b.plan.to, 0)
  const reserve = b.crew.find((id) => id !== b.plan.accomplice && id !== keeper)!
  p.debts[reserve] = 1
  const defend = structuredClone(g),
    share = structuredClone(g)
  move(defend, 0, 'keep')
  assert.equal(board(defend.pulse!).links[0].holder, you)
  assert.equal(yieldRate(defend.pulse!), 2)
  assert.equal(defend.money, g.money)
  move(share, 0, 'share')
  assert.equal(board(share.pulse!).links[0].partner, keeper)
  assert.equal(yieldRate(share.pulse!), 1)
  assert.equal(share.money, g.money)
  assert.ok(sentiment(share, keeper) > sentiment(g, keeper))
  run(g, nightLength)
  assert.equal(b.links[0].holder, keeper)
  assert.equal(p.debts[reserve], 1)
  assert.equal(yieldRate(p), 0)
  assert.equal(award(g, p, 0), 0)
  const cash = g.money,
    rep = g.rep
  move(g, 0, 'take')
  assert.equal(g.money, cash)
  assert.equal(g.rep, rep)
  assert.equal(p.held.length, 1)
})

test('a debt shields one pending move, and support earned elsewhere cannot retroactively repair a lost link', () => {
  const { g, p, b } = arena()
  const friend = b.links[0].holder,
    enemy = b.plan.actor
  move(g, 0, 'rescue')
  const target = siteOf(g, b.links[0])
  assert.ok(connection(g, target))
  b.plan = { actor: enemy, from: 3, to: 0, due: 1, reason: 'revenge' }
  run(g, 1)
  assert.equal(b.links[0].holder, you)
  assert.equal(p.debts[friend], 0)
  assert.equal(p.notes[0].kind, 'save')
  assert.equal(p.notes[0].actor, friend)
  b.plan = { actor: enemy, from: 3, to: 0, due: 33, reason: 'revenge' }
  move(g, 5, 'share')
  assert.equal(b.links[0].holder, enemy)
  assert.equal(b.links[0].partner, undefined)
  assert.equal(connection(g, target), false)
  assert.equal(b.links[5].holder, you)
  assert.equal(p.debts[b.links[5].partner!], 1)
})

test('one visible plan settles at the exact clock boundary, income stops after loss and replay cannot settle twice', () => {
  const { g, p, b } = arena()
  move(g, 0, 'take')
  const serial = p.serial,
    amount = g.money
  const site = siteOf(g, b.links[0])
  assert.equal(b.plan.due, nightLength)
  advance(g, nightLength - 0.01)
  assert.equal(p.serial, serial)
  assert.equal(control(p), 1)
  assert.ok(connection(g, site))
  assert.equal(p.banked, Math.floor((nightLength - 0.01) / 5) * 10)
  assert.equal(g.money, amount + p.banked)
  const copy = JSON.parse(JSON.stringify(g)) as Game
  advance(g, 0.01)
  assert.equal(p.serial, serial + 1)
  assert.equal(control(p), 0)
  assert.ok(!connection(g, site))
  assert.equal(b.plan.due, 2 * nightLength)
  assert.ok(playSignal(g, serial, 0, 'keep'))
  advance(g, 10)
  advance(copy, 10.01)
  assert.equal(g.money, amount + p.banked)
  assert.deepEqual(copy.pulse, g.pulse)
  assert.deepEqual(copy.memories, g.memories)
  assert.equal(copy.money, g.money)
})

test('a retuned district freezes inactive links without producing duplicate income or resetting site rewards', () => {
  const { g, p, b } = arena()
  move(g, 0, 'rescue')
  const site = siteOf(g, b.links[0])
  assert.ok(connection(g, site))
  run(g, 5)
  assert.equal(p.banked, 5)
  tune(g, 2)
  assert.equal(p.last, undefined)
  assert.equal(connection(g, site), false)
  run(g, 65)
  assert.equal(p.banked, 5)
  assert.equal(b.links[0].holder, you)
  tune(g, 0)
  assert.equal(connection(g, site), true)
  assert.equal(award(g, p, 0), 0)
  run(g, 5)
  assert.equal(p.banked, 10)
})

test('four links award one district milestone. Losing and restoring control or retuning cannot repay it', () => {
  const { g, p, b } = arena()
  for (const i of [1, 2, 6]) b.links[i].holder = you
  const cash = g.money,
    prize = award(g, p, 4)
  move(g, 4, 'take')
  assert.equal(control(p), 4)
  assert.equal(p.victories, 1)
  assert.deepEqual(p.won, [0])
  assert.ok(g.money > cash + prize)
  assert.equal(g.money, cash + p.last!.money)
  const paid = g.money
  tune(g, 1)
  tune(g, 0)
  for (let round = 0; round < 60; round++) {
    b.links[4].holder = ''
    b.plan = { actor: b.crew[1], from: 3, to: 0, due: nightLength, reason: 'expand' }
    move(g, 4, 'take')
    assert.equal(g.money, paid)
    assert.equal(p.victories, 1)
  }
  assert.equal(p.held.length, 1)
  assert.equal(p.banked, 0)
})

test('an actual breach attracts its witness, with later specific encounters taking precedence over routine visits', () => {
  const { g, p, b } = arena()
  assert.equal(start(g, 'breach', 'node-1'), null)
  advance(g, g.tasks[0].end)
  const server = g.targets.find((t) => t.id === 'node-1')!
  const witnessId = server.witness!
  assert.equal(latest(g, witnessId)?.act, 'visit')
  assert.equal(latest(g, witnessId)?.subject, server.name)
  assert.equal(p.visitors[0], witnessId)
  const direct = structuredClone(g)
  advance(direct, nightLength - direct.time)
  const arrived = board(direct.pulse!)
  assert.equal(arrived.plan.actor, witnessId)
  assert.equal(arrived.plan.reason, 'follow')
  assert.ok(arrived.crew.includes(witnessId))
  assert.ok(direct.pulse!.notes.some((n) => n.kind === 'arrival' && n.actor === witnessId))
  const pending = structuredClone(b.plan)
  witness(g, 'bot-91', 'outbid', 'Mýtnice')
  witness(g, 'bot-92', 'visit', 'Skleník')
  witness(g, 'bot-91', 'raid', '')
  witness(g, 'no-such-contact', 'raid', '')
  assert.deepEqual(b.plan, pending)
  assert.deepEqual(p.visitors, ['bot-91', witnessId])
  run(g, nightLength - g.time)
  assert.equal(b.plan.actor, 'bot-91')
  assert.equal(b.plan.reason, 'follow')
  assert.equal(new Set(b.crew).size, 3)
})

test('with similarly open routes, each profession seeks its own specialty, including two possible shelters', () => {
  const specialty: Record<Style, string> = {
    Těžař: 'Těžba',
    Archivář: 'Archiv',
    Makléř: 'Trezor',
    Stín: 'Úkryt',
    Kurýr: 'Rozcestník',
    Strážce: 'Úkryt',
    Duelant: 'Prestiž',
    Lovec: 'Trezor',
  }
  for (const style of Object.keys(specialty) as Style[]) {
    const { g, p, b } = arena()
    const candidate = g.bots.find((a) => a.style === style && !b.crew.includes(a.id))!
    b.crew[2] = candidate.id
    for (const l of b.links) l.holder = ''
    const first = b.links.findIndex((l) => siteOf(g, l).specialty !== specialty[style])
    b.plan.to = first
    b.plan.from = (first + 3) % 7
    run(g, nightLength)
    assert.equal(b.plan.actor, candidate.id)
    assert.equal(b.plan.reason, 'specialist')
    assert.equal(siteOf(g, b.links[b.plan.to]).specialty, specialty[style])
    assert.equal(yieldRate(p), 0)
  }
})

test('four hours of mixed decisions across districts conserve cash, contacts, claims and bounded histories through reload', () => {
  let g = arena(777).g
  let rng = 67482
  const roll = (n: number) => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
    return Math.floor((rng * n) / 4294967296)
  }
  const bank = g.bank,
    seed = g.seed,
    cash = g.money,
    claims = new Set<string>(),
    actors = new Set<string>()
  let fees = 0,
    rep = g.rep
  const decisions = new Set<Choice>()
  for (let turn = 0; turn < 480; turn++) {
    if (turn % 13 === 0) tune(g, roll(streets.length))
    if (turn % 9 === 1) witness(g, g.bots[roll(g.bots.length)].id, 'raid', '')
    const p = g.pulse!,
      b = board(p)
    const candidates = b.links.flatMap((_, i) => options(g, p, i).map((a) => ({ a, i })))
    candidates.push({
      i: b.plan.to,
      a: { kind: 'pass', title: '', reason: '', actor: b.plan.actor, cash: 0, rep: 0 },
    })
    const { a, i } = candidates[roll(candidates.length)]
    const target = b.links[i].site
    const serial = p.serial
    if (a.cash > 0) {
      assert.ok(!claims.has(target))
      claims.add(target)
    }
    move(g, i, a.kind)
    decisions.add(a.kind)
    assert.equal(p.serial, serial + 1)
    assert.ok(playSignal(g, serial, i, a.kind))
    fees += a.cash
    rep += a.rep
    assert.equal(g.rep, rep)
    assert.equal(g.time, turn * 30)
    run(g, 30)
    const pending = b.plan
    assert.ok(b.crew.includes(pending.actor))
    actors.add(pending.actor)
    assert.ok(b.links[pending.from] && b.links[pending.to])
    assert.notEqual(pending.from, pending.to)
    assert.ok(pending.due > g.time)
    for (const l of b.links) {
      if (l.holder && l.holder !== you) assert.ok(actorOf(g, l.holder))
      if (l.partner) {
        assert.ok(actorOf(g, l.partner))
        assert.equal(l.holder, you)
      }
    }
    assert.equal(new Set(b.crew).size, 3)
    assert.ok(yieldRate(p) <= 14 && yieldRate(p) >= 0)
    assert.ok(p.notes.length <= 24)
    assert.ok(p.visitors.length <= 4)
    assert.ok(Object.values(p.debts).every((n) => n >= 0 && n <= 2))
    assert.equal(p.victories, new Set(p.won).size)
    assert.equal(p.held.length, claims.size)
    assert.equal(g.money, cash + fees + 600 * g.upgrades.decoder * p.victories + p.banked)
    if (turn % 40 === 39) g = JSON.parse(JSON.stringify(g))
  }
  assert.equal(g.time, 4 * 3600)
  assert.equal(g.bank, bank)
  assert.equal(g.seed, seed)
  assert.ok(actors.size > 30)
  assert.ok(decisions.size >= 6)
  assert.ok(g.pulse!.banked > 0)
  assert.ok(g.pulse!.banked <= 14 * g.time)
})

test('unattended rival moves continue for a day with no passive reward until the first player decision', () => {
  const { g, p, b } = arena()
  const cash = g.money,
    rep = g.rep,
    seed = g.seed
  const outcomes = new Set<string>()
  for (let n = 0; n < (24 * 3600) / nightLength; n++) {
    run(g, nightLength)
    outcomes.add(b.links.map((l) => l.holder).join(':'))
    assert.equal(control(p), 0)
    assert.equal(p.serial, n + 1)
    assert.notEqual(b.plan.to, b.plan.from)
  }
  assert.ok(outcomes.size > 10)
  assert.equal(p.moves, 0)
  assert.equal(p.banked, 0)
  assert.equal(p.notes.length, 24)
  assert.equal(g.money, cash)
  assert.equal(g.rep, rep)
  assert.equal(g.seed, seed)
})

test('a friendly contact watches the player without attack or retroactive cash', () => {
  const { g, p, b } = arena()
  const id = b.plan.actor
  assert.ok(!personal(g, id))
  g.ally = { botId: id, until: nightLength * 2 }
  assert.ok(personal(g, id))
  move(g, 0, 'rescue')
  const cash = g.money,
    cover = structuredClone(p.debts)
  b.plan = { actor: id, from: 3, to: 0, due: nightLength, reason: 'ally' }
  run(g, nightLength)
  assert.equal(b.links[0].holder, you)
  assert.equal(g.money, cash + p.banked)
  assert.equal(p.notes[0].kind, 'save')
  assert.deepEqual(p.debts, cover)
  g.ally = null
  assert.ok(!personal(g, id))
  witness(g, id, 'share', 'A')
  witness(g, id, 'rescue', 'B')
  assert.ok(personal(g, id))
})

test('pass settles only the announced plan at the current time, with no free ticks or duplicate payouts', () => {
  const { g, p, b } = arena()
  const cash = g.money,
    rep = g.rep
  const to = b.plan.to,
    actor = b.plan.actor
  move(g, to, 'pass')
  assert.equal(b.links[to].holder, actor)
  assert.equal(p.serial, 1)
  assert.ok(playSignal(g, 0, to, 'pass'))
  assert.ok(playSignal(g, 1, 7, 'pass'))
  const cast = new Set(b.crew)
  for (let turn = 0; turn < 150; turn++) {
    move(g, b.plan.to, 'pass')
    for (const id of b.crew) cast.add(id)
  }
  assert.ok(cast.size > 3)
  assert.equal(p.moves, 0)
  assert.equal(p.banked, 0)
  assert.equal(p.serial, 151)
  assert.equal(p.held.length, 0)
  assert.equal(p.victories, 0)
  assert.equal(g.money, cash)
  assert.equal(g.rep, rep)
  assert.equal(g.time, 0)
})

test('an existing partner cannot be replaced to mint new favors, and an ally must spend a debt to gift a link', () => {
  const { g, p, b } = arena()
  const sponsor = b.links[0].holder
  move(g, 0, 'rescue')
  const before = JSON.stringify(g)
  assert.ok(!options(g, p, 0).some((a) => a.kind === 'share'))
  assert.ok(playSignal(g, p.serial, 0, 'share'))
  assert.equal(JSON.stringify(g), before)
  g.ally = { botId: sponsor, until: 300 }
  b.plan = { actor: sponsor, from: 0, to: 1, due: nightLength, reason: 'ally' }
  move(g, 1, 'pass')
  assert.equal(b.links[1].holder, you)
  assert.equal(b.links[1].partner, sponsor)
  assert.equal(p.debts[sponsor], 0)
  b.plan = { actor: sponsor, from: 1, to: 2, due: nightLength, reason: 'ally' }
  move(g, 2, 'pass')
  assert.equal(b.links[2].holder, sponsor)
  assert.equal(control(p), 2)
  assert.equal(yieldRate(p), 2)
})

test('a courier prefers open connections, a hunter contests the player, and friendship or theft changes their approach', () => {
  function next(style: Style, emotion: 'neutral' | 'angry' | 'friend') {
    const { g, p, b } = arena()
    const candidate = g.bots.find((actor) => actor.style === style && !b.crew.slice(0, 2).includes(actor.id))!
    b.crew[2] = candidate.id
    b.links[5].holder = ''
    b.links[1].holder = you
    p.moves = 1
    if (emotion === 'angry') remember(g, candidate.id, 'steal', siteOf(g, b.links[1]).name)
    if (emotion === 'friend') g.ally = { botId: candidate.id, until: 300 }
    run(g, nightLength)
    assert.equal(b.plan.actor, candidate.id)
    return { reason: b.plan.reason, owner: b.links[b.plan.to].holder }
  }
  assert.equal(next('Kurýr', 'neutral').owner, '')
  assert.equal(next('Lovec', 'neutral').owner, you)
  assert.deepEqual(next('Kurýr', 'angry'), { reason: 'revenge', owner: you })
  const friendly = next('Lovec', 'friend')
  assert.equal(friendly.reason, 'ally')
  assert.notEqual(friendly.owner, you)
})

test('switching districts and reloading preserves the exact remaining time on each pending plan', () => {
  const { g, p, b } = arena()
  const actor = b.plan.actor,
    target = b.plan.to
  run(g, nightLength - 4)
  assert.equal(tune(g, 1), null)
  run(g, 9)
  const copy = JSON.parse(JSON.stringify(g)) as Game
  for (const game of [g, copy]) {
    const state = game.pulse!
    assert.equal(tune(game, 0), null)
    const active = board(state),
      pending = state.serial
    assert.equal(active.plan.actor, actor)
    assert.equal(active.plan.to, target)
    assert.equal(active.plan.due - game.time, 4)
    run(game, 3)
    assert.equal(state.serial, pending)
    run(game, 1)
    assert.equal(state.serial, pending + 1)
    assert.equal(active.links[target].holder, actor)
    assert.equal(tune(game, 1), null)
    assert.equal(board(state).plan.due - game.time, nightLength - 9)
  }
  assert.deepEqual(copy.pulse, p)
})

test('a queued visitor already stationed in the newly selected district personally follows on the next pass', () => {
  const { g, p, b } = arena()
  assert.equal(tune(g, 1), null)
  const local = board(p)
  const visitor = local.crew[0]
  assert.ok(!b.crew.includes(visitor))
  assert.equal(tune(g, 0), null)
  witness(g, visitor, 'outbid', 'Mýtnice')
  assert.equal(p.visitors[0], visitor)
  assert.equal(tune(g, 1), null)
  const roster = new Set(local.crew)
  move(g, local.plan.to, 'pass')
  assert.equal(local.plan.reason, 'follow')
  assert.equal(local.plan.actor, visitor)
  assert.ok(!p.visitors.includes(visitor))
  assert.deepEqual(new Set(local.crew), roster)
  assert.equal(local.crew.length, 3)
})
