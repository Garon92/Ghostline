import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  GOAL,
  actions,
  advance,
  buy,
  cancel,
  challenge,
  deposit,
  duelOffer,
  missionAction,
  newGame,
  ranking,
  rename,
  shield,
  slots,
  start,
  upgrades,
  withdraw,
  type Game,
  type Op,
} from '../src/game.ts'

const HOME = 'node-1'

function quietGame() {
  const g = newGame(42)
  for (const bot of g.bots) bot.nextAt = 99999
  return g
}

function complete(g: Game, op: Op, target = HOME) {
  assert.equal(start(g, op, target), null)
  const task = g.tasks.at(-1)!
  advance(g, task.end - g.time)
  assert.ok(!g.tasks.includes(task))
}

test('a fresh world has unique fictional addresses, rival targets and aliases', () => {
  const g = newGame()
  assert.equal(g.money, 1250)
  assert.equal(g.bots.length, 12)
  const ips = [g.ip, ...g.targets.map((t) => t.ip)]
  assert.equal(new Set(ips).size, ips.length)
  assert.ok(ips.every((ip) => ip.startsWith('10.')))
  assert.ok(g.bots.every((b) => g.targets.some((t) => t.bot && b.id === t.id)))
  assert.equal(ranking(g).at(-1)?.id, 'player')
  assert.ok(rename(g, 'a'))
  assert.ok(rename(g, 'SPECTRE'))
  assert.ok(rename(g, '<img>'))
  assert.equal(g.name, 'Zero')
  assert.equal(rename(g, '  Příšera_1  '), null)
  assert.equal(g.name, 'Příšera_1')
})

test('tutorial completes once at its exact deadline and pays base plus contract rewards', () => {
  const g = newGame(10)
  const m = g.missions[0]
  assert.equal(m.title, 'První průnik')
  const a = missionAction(g, m)
  assert.equal(a.disabled, null)
  assert.equal(start(g, a.op, a.targetId), null)
  advance(g, 5.999)
  assert.equal(g.completed, 0)
  assert.equal(g.money, 1250)
  advance(g, 0.001)
  assert.equal(g.completed, 1)
  assert.equal(g.money, 1750)
  assert.equal(g.rep, 103)
  assert.equal(g.trace, 11)
  assert.equal(g.breaches, 1)
  assert.equal(g.missions.length, 3)
  assert.ok(g.missions.every((x) => x.targetId !== m.targetId))
  assert.ok(start(g, 'breach', HOME))
})

test('a lock, busy target, or full queue rejects work without side effects, cancellation frees one slot', () => {
  const g = newGame()
  assert.ok(start(g, 'breach', 'missing'))
  assert.ok(start(g, 'breach', 'node-4'))
  assert.ok(start(g, 'download', HOME))
  assert.equal(g.tasks.length, 0)
  assert.equal(start(g, 'breach', HOME), null)
  assert.ok(start(g, 'breach', HOME))
  assert.equal(start(g, 'breach', 'node-2'), null)
  assert.equal(g.tasks.length, slots(g))
  assert.ok(start(g, 'shield'))
  const task = g.tasks[0]
  assert.equal(cancel(g, task.id), null)
  assert.ok(cancel(g, task.id))
  assert.equal(start(g, 'shield'), null)
  advance(g, 6)
  assert.ok(g.shieldUntil > 6)
  assert.equal(g.breaches, 1)
  assert.equal(g.completed, 0)
  assert.equal(g.missions[1].progress, 1)
  assert.equal(g.tasks.length, 0)
})

test('expired access can be recovered mid-mission without losing progress', () => {
  const g = quietGame()
  const m = g.missions[1]
  complete(g, 'breach', m.targetId)
  assert.equal(missionAction(g, m).op, 'download')
  advance(g, 90)
  assert.ok(start(g, 'download', m.targetId))
  assert.equal(missionAction(g, m).op, 'breach')
  complete(g, 'breach', m.targetId)
  assert.equal(m.progress, 1)
  complete(g, 'download', m.targetId)
  assert.equal(g.completed, 1)
  assert.ok(start(g, 'download', m.targetId))
  assert.equal(g.money, 1250 + m.money + 80)
})

test('draining a rival costs them money and the cooldown survives renewed access', () => {
  const g = quietGame()
  const b = g.bots[0]
  const before = b.money
  const t = g.targets.find((t) => t.id === b.id)!
  complete(g, 'breach', b.id)
  complete(g, 'drain', b.id)
  assert.equal(b.money, before - t.loot)
  assert.equal(g.money, 1250 + t.loot)
  assert.equal(b.grudge, 2)
  complete(g, 'erase', b.id)
  assert.equal(b.grudge, 0)
  assert.equal(t.traced, false)
  assert.equal(g.trace, 0)
  assert.ok(start(g, 'download', t.id))
  advance(g, 90)
  complete(g, 'breach', b.id)
  assert.ok(start(g, 'drain', b.id))
  advance(g, t.refillAt - g.time)
  assert.equal(start(g, 'drain', b.id), null)
})

test('mining pays 120 seconds even after deleting traces, with no rounding profit', () => {
  const g = quietGame()
  advance(g, 0.123)
  complete(g, 'breach')
  complete(g, 'link')
  const balance = g.money
  assert.ok(start(g, 'link', HOME))
  complete(g, 'erase')
  advance(g, 120)
  assert.equal(g.money, balance + 240)
  assert.equal(g.targets[0].accessUntil, 0)
})

test('hitting 100% trace costs one fifth of wallet and stops mining but spares savings', () => {
  const g = quietGame()
  complete(g, 'breach')
  complete(g, 'link')
  assert.equal(deposit(g, 500), null)
  g.trace = 99
  const before = g.money
  complete(g, 'download')
  const gross = before + 80 + 9 * 2
  assert.equal(g.money, gross - Math.floor(gross / 5))
  assert.equal(g.bank, 500)
  assert.equal(g.trace, 0)
  assert.equal(g.targets[0].linkUntil, 0)
  assert.equal(g.logs[0].tone, 'danger')
})

test('money transfers reject negative, fractional, nonfinite and excessive amounts', () => {
  const g = newGame()
  for (const n of [0, -1, 0.1, NaN, Infinity, 1251]) assert.ok(deposit(g, n))
  assert.equal(g.money, 1250)
  assert.equal(g.bank, 0)
  assert.equal(deposit(g, 1250), null)
  assert.equal(g.money, 0)
  for (const n of [0, -1, 0.1, NaN, Infinity, 1251]) assert.ok(withdraw(g, n))
  assert.ok(buy(g, 'decoder'))
  assert.equal(withdraw(g, 1250), null)
  assert.equal(g.bank, 0)
  assert.equal(g.money, 1250)
})

test('every equipment upgrade improves its advertised effect and stops at max', () => {
  const g = newGame()
  const old = actions(g, HOME)
  g.money = 1_000_000
  for (const gear of upgrades(g)) {
    for (let level = gear.level; level < gear.max; level++) {
      const row = upgrades(g).find((u) => u.id === gear.id)!
      const money = g.money
      assert.equal(buy(g, gear.id), null)
      assert.equal(g.money, money - row.cost)
      assert.equal(g.upgrades[gear.id], level + 1)
    }
    assert.ok(buy(g, gear.id))
  }
  assert.equal(slots(g), 4)
  assert.ok(actions(g, HOME)[0].duration < old[0].duration)
  assert.ok(actions(g, HOME)[1].duration < old[1].duration)
  assert.ok(actions(g, HOME)[0].trace < old[0].trace)
  assert.ok(g.targets.every((t) => !actions(g, t.id)[0].disabled))
})

test('a real bot turn issues a warning, then resolves against wallet or shield or firewall', () => {
  const g = quietGame()
  g.upgrades.decoder = 6
  const bot = g.bots.at(-1)!
  complete(g, 'breach', bot.id)
  complete(g, 'download', bot.id)
  complete(g, 'drain', bot.id)
  complete(g, 'link', bot.id)
  bot.nextAt = g.time + 1
  advance(g, 1)
  assert.equal(g.threat?.botId, bot.id)
  assert.equal(g.threat?.at, g.time + 16)
  assert.equal(deposit(g, 1000), null)
  const defended = structuredClone(g)
  const fortified = structuredClone(g)
  advance(g, 16)
  assert.equal(g.threat, null)
  assert.equal(g.logs[0].tone, 'danger')
  assert.equal(g.bank, 1000)
  advance(defended, 12)
  assert.equal(start(defended, 'shield'), null)
  advance(defended, 4)
  assert.equal(defended.threat, null)
  assert.equal(defended.logs[0].tone, 'success')
  assert.ok(shield(defended).disabled)
  fortified.upgrades.firewall = 6
  advance(fortified, 16)
  assert.equal(fortified.money, defended.money)
  assert.ok(g.money < fortified.money)
})

test('updates are reproducible across reloads, arbitrary tick sizes and simultaneous completions', () => {
  const g = newGame(1217)
  advance(g, 2.71828)
  start(g, 'breach', HOME)
  start(g, 'breach', 'bot-1')
  const loaded = JSON.parse(JSON.stringify(g))
  advance(g, 600)
  for (let i = 0; i < 3000; i++) advance(loaded, 0.2)
  assert.deepEqual(loaded, g)
  assert.ok(g.bots.every((b, i) => b.rep > newGame(1217).bots[i].rep))
})

test('victory requires both the REP threshold and first place, and only fires once', () => {
  const g = newGame()
  g.rep = GOAL - 1
  advance(g, 1)
  assert.equal(g.wonAt, null)
  g.bots[0].rep = GOAL + 1
  g.rep = GOAL
  advance(g, 1)
  assert.equal(g.wonAt, null)
  g.rep++
  advance(g, 1)
  assert.equal(g.wonAt, null)
  g.rep++
  advance(g, 1)
  assert.equal(g.wonAt, 4)
  advance(g, 200)
  assert.equal(g.wonAt, 4)
})

test('several full campaigns can be won through normal actions without stuck contracts', () => {
  for (const seed of [0, 7, 42, 1337]) {
    const g = newGame(seed)
    while (g.time < 6000 && g.wonAt === null) {
      for (const id of ['decoder', 'cpu', 'network', 'cloak', 'firewall'] as const) {
        if (!buy(g, id)) break
      }
      if (g.threat && g.threat.power > g.upgrades.firewall) start(g, 'shield')
      for (const mission of g.missions) {
        const a = missionAction(g, mission)
        if (!a.disabled) assert.equal(start(g, a.op, a.targetId), null)
      }
      if (g.trace > 55) {
        const dirty = g.targets.find((t) => t.traced && !g.missions.some((m) => m.targetId === t.id))
        if (dirty) start(g, 'erase', dirty.id)
      }
      advance(g, 3)
      assert.equal(new Set(g.missions.map((m) => m.targetId)).size, 3)
      assert.ok(g.money >= 0 && g.bots.every((b) => b.money >= 0))
      assert.ok(g.logs.length <= 120)
    }
    assert.ok(g.wonAt, 'seed ' + seed)
    assert.equal(ranking(g)[0].id, 'player')
  }
})

test('all rival duels are solvable with manual actions at base speed, including exact deadlines', () => {
  for (const rival of newGame().bots) {
    const g = quietGame()
    advance(g, 0.125)
    const b = g.bots.find((b) => b.id === rival.id)!
    g.upgrades.decoder = b.power
    const offer = duelOffer(g, b.id)
    assert.equal(offer.disabled, null)
    assert.equal(challenge(g, b.id), null)
    assert.equal(g.tasks.length, 0)
    assert.equal(offer.steps.at(-1), 'erase')
    assert.ok(offer.steps.includes(b.style === 'Těžař' ? 'link' : b.style === 'Lovec' ? 'drain' : 'download'))
    for (const op of offer.steps) {
      advance(g, 5)
      const before = g.rep
      complete(g, op, b.id)
      if (op === 'erase') assert.equal(g.rep - before, offer.rep)
    }
    assert.equal(g.duel, null)
    assert.equal(b.defeated, true)
    assert.equal(rival.rep - b.rep, b.power * 60)
    assert.ok(challenge(g, b.id))
  }
})

test('expired duels award rival REP, keep parallel work alive, and can be retried', () => {
  const g = quietGame()
  const b = g.bots[1]
  assert.ok(challenge(g, HOME))
  assert.ok(challenge(g, g.bots[4].id))
  const before = b.rep
  const offer = duelOffer(g, b.id)
  advance(g, 0.367)
  assert.equal(challenge(g, b.id), null)
  assert.ok(challenge(g, g.bots[0].id))
  advance(g, offer.duration - 1)
  assert.equal(start(g, 'breach', HOME), null)
  advance(g, 1)
  assert.equal(g.duel, null)
  assert.equal(g.tasks.length, 1)
  assert.equal(b.rep, before + b.power * 20)
  assert.ok(challenge(g, b.id))
  advance(g, 30)
  assert.equal(g.completed, 1)
  assert.equal(challenge(g, b.id), null)
})

test('duel and mission share steps, unrelated work cannot skip a step, cooldowns block impossible starts', () => {
  const g = quietGame()
  const b = g.bots[0]
  complete(g, 'breach', b.id)
  assert.ok(challenge(g, b.id))
  complete(g, 'link', b.id)
  complete(g, 'erase', b.id)
  assert.ok(challenge(g, b.id))
  advance(g, 120)
  g.missions[0].targetId = b.id
  assert.equal(challenge(g, b.id), null)
  complete(g, 'breach', b.id)
  assert.equal(g.completed, 1)
  complete(g, 'download', b.id)
  assert.equal(g.duel?.progress, 1)
  complete(g, 'link', b.id)
  complete(g, 'erase', b.id)
  assert.ok(b.defeated)
})
