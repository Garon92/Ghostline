import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SERVER_COUNT,
  income,
  downloadValue,
  actions,
  advance,
  buy,
  cancel,
  challenge,
  deposit,
  duelOffer,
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
  assert.equal(g.version, 2)
  assert.equal(g.bots.length, 100)
  assert.equal(SERVER_COUNT, 512)
  assert.equal(g.targets.length, 612)
  assert.equal(new Set(g.targets.map((t) => t.description)).size, 612)
  assert.equal(new Set(g.targets.map((t) => t.id)).size, 612)
  assert.equal(g.targets[48].name, 'Endstop')
  assert.equal(g.targets[511].id, 'node-512')
  assert.equal(g.targets[0].name, 'Nexus-01')
  assert.equal(g.targets[11].name, 'Zenith')
  assert.equal(g.bots[11].name, 'Spectre')
  assert.equal(new Set(g.targets.map((t) => t.name.toLowerCase())).size, 612)
  assert.equal(new Set(g.bots.map((b) => b.personality)).size, 100)
  assert.equal(new Set(g.bots.map((b) => b.style)).size, 8)
  for (const [i, b] of g.bots.entries()) {
    assert.equal(b.id, 'bot-' + (i + 1))
    assert.ok([b.power, b.speed, b.attack, b.defense].every((n) => Number.isInteger(n) && n >= 1 && n <= 8))
    assert.ok(b.strategy.length > 10)
  }
  for (const ip of [g.ip, ...g.targets.map((t) => t.ip)])
    assert.ok(ip.split('.').every((octet) => Number(octet) >= 0 && Number(octet) <= 255))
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

test('a first visit pays the advertised discovery bonus exactly once', () => {
  const g = newGame(10)
  const a = actions(g, HOME)[0]
  assert.equal(a.disabled, null)
  assert.equal(a.duration, 6)
  assert.equal(start(g, a.op, a.targetId), null)
  advance(g, 5.999)
  assert.equal(g.money, 1250)
  advance(g, 0.001)
  assert.equal(g.money, 1750)
  assert.equal(g.rep, 32)
  assert.equal(g.trace, 9)
  assert.equal(g.breaches, 1)
  assert.equal(g.targets[0].visits, 1)
  assert.ok(start(g, 'breach', HOME))
  complete(g, 'erase')
  complete(g, 'breach')
  assert.equal(g.targets[0].visits, 2)
  assert.equal(g.money, 1790)
  assert.equal(g.rep, 38)
})

test('each server tier offers six different specialties with real effects', () => {
  const g = quietGame()
  for (let level = 1; level <= 8; level++) {
    g.upgrades.decoder = level
    const servers = g.targets.filter((t) => !t.bot && t.level === level)
    const pick = (s: string) => servers.find((t) => t.specialty === s)!
    assert.equal(servers.length, 64)
    assert.equal(servers.filter((t) => !t.district).length, 6)
    assert.equal(new Set(servers.map((t) => t.specialty)).size, 6)
    assert.equal(downloadValue(pick('Archiv')), 2 * downloadValue(pick('Úkryt')))
    assert.equal(pick('Trezor').loot, 2 * pick('Archiv').loot)
    assert.equal(income(g, pick('Těžba')), 2 * income(g, pick('Archiv')))
    const plain = actions(g, pick('Archiv').id)[0]
    assert.equal(actions(g, pick('Rozcestník').id)[0].money, plain.money * 2)
    assert.equal(actions(g, pick('Prestiž').id)[0].rep, plain.rep * 2)
    assert.equal(actions(g, pick('Úkryt').id)[0].trace, Math.ceil(plain.trace / 2))
  }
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
  assert.equal(g.targets[1].visits, 1)
  assert.equal(g.tasks.length, 0)
})

test('expired access can be recovered, downloads require new access and count once per success', () => {
  const g = quietGame()
  const t = g.targets[1]
  assert.deepEqual(g.soldSamples, {})
  complete(g, 'breach', t.id)
  advance(g, 90)
  assert.ok(start(g, 'download', t.id))
  for (let n = 1; n <= 3; n++) {
    complete(g, 'breach', t.id)
    const before = g.money
    assert.equal(start(g, 'download', t.id), null)
    assert.equal(cancel(g, g.tasks[0].id), null)
    assert.equal(t.downloads, n - 1)
    complete(g, 'download', t.id)
    assert.equal(t.downloads, n)
    assert.equal(g.money, before + downloadValue(t))
    assert.ok(start(g, 'download', t.id))
    complete(g, 'erase', t.id)
  }
})

test('draining a rival costs them money and the cooldown survives renewed access', () => {
  const g = quietGame()
  const b = g.bots[0]
  const before = b.money
  const t = g.targets.find((t) => t.id === b.id)!
  complete(g, 'breach', b.id)
  complete(g, 'drain', b.id)
  assert.equal(b.money, before - t.loot)
  assert.equal(g.money, 1250 + 250 + t.loot)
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
  assert.equal(g.money, balance + 360)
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
  const gross = before + 200 + 9 * 3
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
  g.money = 10_000_000
  for (const gear of upgrades(g)) {
    assert.equal(gear.max, 8)
    for (let level = gear.level; level < gear.max; level++) {
      const row = upgrades(g).find((u) => u.id === gear.id)!
      const money = g.money
      assert.equal(buy(g, gear.id), null)
      assert.equal(g.money, money - row.cost)
      assert.equal(g.upgrades[gear.id], level + 1)
    }
    assert.ok(buy(g, gear.id))
  }
  assert.equal(slots(g), 9)
  assert.ok(actions(g, HOME)[0].duration < old[0].duration)
  assert.ok(actions(g, HOME)[1].duration < old[1].duration)
  assert.ok(actions(g, HOME)[0].trace < old[0].trace)
  assert.ok(g.targets.every((t) => !actions(g, t.id)[0].disabled))
})

test('GPU upgrades increase the actual yield of active mines immediately', () => {
  const g = quietGame()
  const t = g.targets.find((t) => t.level === 1 && t.specialty === 'Těžba')!
  complete(g, 'breach', t.id)
  complete(g, 'link', t.id)
  const past = income(g, t)
  assert.equal(buy(g, 'gpu'), null)
  assert.ok(income(g, t) > past)
  const before = g.money
  advance(g, 15)
  assert.equal(g.money, before + 15 * income(g, t))
})

test('a real bot turn issues a warning, then resolves against wallet or shield or firewall', () => {
  const g = quietGame()
  g.upgrades.decoder = 8
  const bot = g.bots.at(-1)!
  complete(g, 'breach', bot.id)
  complete(g, 'download', bot.id)
  complete(g, 'drain', bot.id)
  assert.equal(bot.grudge, 4)
  bot.nextAt = g.time + 1
  advance(g, 1)
  const delay = 20 - bot.speed
  assert.equal(g.threat?.botId, bot.id)
  assert.equal(g.threat?.at, g.time + delay)
  assert.equal(g.threat?.power, bot.attack)
  assert.equal(deposit(g, 1000), null)
  const defended = structuredClone(g)
  const fortified = structuredClone(g)
  advance(g, delay)
  assert.equal(g.threat, null)
  assert.equal(g.logs[0].tone, 'danger')
  assert.equal(g.bank, 1000)
  assert.equal(g.safeUntil, g.time + 25)
  advance(defended, delay - 4)
  assert.equal(start(defended, 'shield'), null)
  advance(defended, 4)
  assert.equal(defended.threat, null)
  assert.equal(defended.logs[0].tone, 'success')
  assert.ok(shield(defended).disabled)
  fortified.upgrades.firewall = 8
  advance(fortified, delay)
  assert.equal(fortified.money, defended.money)
  assert.ok(g.money < fortified.money)
})

test('hunter and shadow archetypes impose different penalties, and shielding protects mining', () => {
  const g = quietGame()
  const shadow = g.bots.find((b) => b.style === 'Stín' && b.power === 8)!
  const hunter = g.bots.find((b) => b.style === 'Lovec' && b.power === 8)!
  const rich = g.targets[0]
  const poor = g.targets[1]
  rich.linkUntil = poor.linkUntil = 100
  g.upgrades.decoder = 8
  rich.level = 8
  const h = structuredClone(g)
  g.threat = { botId: shadow.id, at: 8, power: 8 }
  h.threat = { botId: hunter.id, at: 8, power: 8 }
  const protectedGame = structuredClone(g)
  start(protectedGame, 'shield')
  for (const state of [g, h, protectedGame]) advance(state, 8)
  assert.equal(rich.linkUntil, 0)
  assert.equal(poor.linkUntil, 100)
  assert.equal(protectedGame.targets[0].linkUntil, 100)
  assert.ok(h.money < g.money)
  assert.ok(g.money < protectedGame.money)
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

test('sandbox keeps running beyond first place and six-figure reputation', () => {
  const g = newGame(948)
  g.rep = 100000
  assert.equal(ranking(g)[0].id, 'player')
  advance(g, 3600)
  complete(g, 'breach')
  assert.equal(g.rep, 100032)
  assert.ok(g.logs.length <= 120)
  assert.ok(g.bots.every((b) => b.money >= 0))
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
    assert.ok(
      offer.steps.includes(
        ['Těžař', 'Stín'].includes(b.style)
          ? 'link'
          : ['Lovec', 'Strážce', 'Makléř'].includes(b.style)
            ? 'drain'
            : 'download',
      ),
    )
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
  assert.equal(g.breaches, 1)
  assert.equal(challenge(g, b.id), null)
})

test('unrelated work cannot skip a duel step, cooldowns block impossible starts', () => {
  const g = quietGame()
  const b = g.bots[0]
  complete(g, 'breach', b.id)
  assert.ok(challenge(g, b.id))
  complete(g, 'link', b.id)
  complete(g, 'erase', b.id)
  assert.ok(challenge(g, b.id))
  advance(g, 120)
  assert.equal(challenge(g, b.id), null)
  complete(g, 'breach', b.id)
  assert.equal(g.breaches, 2)
  complete(g, 'download', b.id)
  assert.equal(g.duel?.progress, 1)
  complete(g, 'link', b.id)
  complete(g, 'erase', b.id)
  assert.ok(b.defeated)
})

test('a rival cannot pay more than their wallet and a later turn replenishes the vault', () => {
  const g = quietGame()
  const b = g.bots[0]
  const t = g.targets.find((t) => t.id === b.id)!
  const payout = t.loot
  b.money = 30
  complete(g, 'breach', b.id)
  const before = g.money
  complete(g, 'drain', b.id)
  assert.equal(g.money, before + 30)
  assert.equal(b.money, 0)
  assert.equal(t.loot, 0)
  advance(g, 120)
  complete(g, 'breach', b.id)
  assert.ok(start(g, 'drain', b.id))
  b.nextAt = g.time + 1
  advance(g, 1)
  assert.ok(t.loot > 0 && t.loot <= payout && t.loot <= b.money)
  assert.equal(start(g, 'drain', b.id), null)
})

test('a cautious solo player can afford meaningful growth over an hour with no outside funds', () => {
  const g = newGame(42)
  let warnings = 0
  let last = 0
  while (g.time < 3600) {
    for (const id of ['decoder', 'gpu', 'cpu', 'network', 'cloak', 'firewall', 'ram'] as const) buy(g, id)
    if (g.threat) start(g, 'shield')
    const reachable = g.targets.filter(
      (t) =>
        g.upgrades.decoder >= t.level &&
        t.accessUntil <= g.time &&
        t.refillAt <= g.time &&
        t.linkUntil <= g.time &&
        t.loot > 0,
    )
    const t = reachable.sort((a, b) => a.visits - b.visits || b.level - a.level)[0]
    const visit: Op[] = ['breach']
    if (t.specialty === 'Těžba' || t.specialty === 'Úkryt') visit.push('link')
    visit.push(t.specialty === 'Archiv' ? 'download' : 'drain', 'erase')
    for (const op of visit) {
      complete(g, op, t.id)
      advance(g, 1.5)
      warnings += g.logs.filter((l) => l.id > last && l.tone === 'warning').length
      last = g.logs[0].id
    }
    assert.ok(g.bots.every((b) => b.money >= 0))
  }
  assert.ok(g.upgrades.decoder >= 4)
  assert.ok(g.rep > 10000)
  assert.ok(g.breaches > 75)
  assert.ok(warnings > 0 && warnings < 60)
  assert.ok(g.logs.length <= 120)
})

test('each district has 16 authored sites spanning all eight tiers, with stable tradeoffs', () => {
  const g = quietGame()
  const city = g.targets.filter((t) => t.district)
  assert.equal(city.length, 464)
  const districts = new Set(city.map((t) => t.district))
  assert.equal(districts.size, 29)
  for (const name of districts) {
    const sites = city.filter((t) => t.district === name)
    assert.equal(sites.length, 16)
    assert.equal(new Set(sites.map((t) => t.trait)).size, 16)
    assert.equal(new Set(sites.map((t) => t.specialty)).size, 6)
    for (let i = 1; i <= 8; i++) assert.equal(sites.filter((t) => t.level === i).length, 2)
  }
  assert.deepEqual(
    newGame(88).targets.filter((t) => t.district),
    city,
  )
})

test('district modifiers change quoted and settled rewards, trace and duration independently of the specialty', () => {
  // Compare each site against one of the original 48 neutral sites of the same type.
  const g = quietGame()
  g.upgrades.decoder = 8
  const base = g.targets.slice(0, 48)
  const seen = new Set<string>()
  for (const t of g.targets.filter((t) => t.district)) {
    const other = base.find((n) => n.specialty === t.specialty && n.level === t.level)!
    const a = actions(g, t.id)[0]
    const b = actions(g, other.id)[0]
    const metrics: Record<string, [number, number]> = {
      'Zisk za průnik': [a.money, b.money],
      Těžba: [income(g, t), income(g, other)],
      Trezor: [t.loot, other.loot],
      'Cena dat': [downloadValue(t), downloadValue(other)],
      Reputace: [a.rep, b.rep],
      'Doba operací': [a.duration, b.duration],
      'Nárůst stopy': [a.trace, b.trace],
    }
    for (const part of t.trait!.split(' · ')) {
      const [, label, sign, value] = part.match(/^(.+) ([+−])(\d+) %$/)!
      const [actual, plain] = metrics[label]
      const percent = Number(value) * (sign === '+' ? 1 : -1)
      if (label === 'Doba operací') assert.equal(actual, Math.ceil((plain * (100 + percent)) / 100))
      else if (label === 'Nárůst stopy') assert.ok(actual > plain)
      else assert.equal(actual, Math.round((plain * (100 + percent)) / 100))
      seen.add(label)
    }
    g.trace = 0
    const cash = g.money
    const rep = g.rep
    complete(g, 'breach', t.id)
    assert.equal(g.trace, a.trace)
    assert.equal(g.money - cash, a.money)
    assert.equal(g.rep - rep, a.rep)
    complete(g, 'download', t.id)
    assert.equal(g.money - cash, a.money + downloadValue(t))
    complete(g, 'drain', t.id)
    assert.equal(g.money - cash, a.money + downloadValue(t) + t.loot)
  }
  assert.equal(seen.size, 7)
})
