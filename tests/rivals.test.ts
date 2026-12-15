import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  type Game,
  type Style,
  type Move,
  newGame,
  actions,
  owner,
  start,
  advance,
  challenge,
  duelOffer,
  moves,
  play,
  partner,
  partnerOffer,
  income,
  downloadValue,
  defense,
  deposit,
  withdraw,
  ranking,
} from '../src/game.ts'

const HOME = 'node-1'
const FIRST_CLAIM = 'node-49'
const KOI = 'bot-1'
const counter = (m: Move) => moves.find((x) => x.beats === m)!.id
const quote = (g: Game) => actions(g, HOME)
const target = (g: Game, id: string) => g.targets.find((t) => t.id === id)!
const rival = (g: Game, id: string) => g.bots.find((b) => b.id === id)!
function sign(g: Game, style: Style) {
  const b = g.bots.find((b) => b.style === style)!
  assert.equal(partner(g, b.id), null)
  return b
}

test('every rival has a unique territory and a profile, with no server operations', () => {
  const g = newGame(3)
  assert.equal(new Set(g.bots.map((b) => b.holding)).size, 100)
  assert.equal(owner(g, target(g, FIRST_CLAIM))?.id, KOI)
  for (const node of g.targets.slice(0, 48)) assert.equal(owner(g, node), undefined)
  for (const b of g.bots) {
    const t = target(g, b.holding)
    assert.equal(t.level, b.power)
    assert.equal(owner(g, t), b)
    assert.ok(t.district)
    assert.deepEqual(actions(g, b.id), [])
    assert.ok(start(g, 'breach', b.id))
    assert.ok(start(g, 'download', b.id))
    assert.equal(income(g, target(g, b.id)), 0)
    assert.equal(downloadValue(target(g, b.id)), 0)
    assert.ok(partnerOffer(g, b.id).benefit)
  }
  assert.equal(g.tasks.length, 0)
  assert.ok(actions(g, FIRST_CLAIM)[0].disabled?.includes('Koi'))
  assert.ok(start(g, 'breach', FIRST_CLAIM))
  assert.ok(challenge(g, HOME))
  assert.ok(partner(g, HOME))
})

test('commit both moves independently and settle the stake without touching deposits', () => {
  const g = newGame(45)
  deposit(g, 500)
  const before = g.money
  const b = rival(g, KOI)
  const rivalBefore = b.money,
    repBefore = b.rep
  const offer = duelOffer(g, b.id)
  assert.equal(challenge(g, b.id), null)
  assert.equal(g.duel!.holding, FIRST_CLAIM)
  assert.equal(g.money, before - offer.stake)
  assert.equal(b.money, rivalBefore - offer.money)
  assert.ok(challenge(g, 'bot-2'))
  assert.ok(partner(g, b.id))
  const rivalMove = g.duel!.pending
  for (const { id } of moves) {
    const branch = structuredClone(g)
    assert.equal(play(branch, id), null)
    assert.equal(branch.duel!.rounds[0].rival, rivalMove)
  }
  for (let n = 0; n < 3; n++) assert.equal(play(g, counter(g.duel!.pending)), null)
  assert.equal(g.duel, null)
  assert.equal(g.lastDuel?.result, 'win')
  assert.equal(g.lastDuel?.rounds.length, 3)
  assert.equal(g.lastDuel?.holding, FIRST_CLAIM)
  assert.equal(g.money, before + offer.money)
  assert.equal(g.bank, 500)
  assert.equal(b.rep, repBefore - offer.rep)
  assert.equal(g.rep, offer.rep)
  assert.equal(b.wins, 1)
  assert.equal(b.losses, 0)
  assert.equal(b.defeated, true)
  assert.equal(b.holding, '')
  assert.equal(b.grudge, 2)
  assert.ok(play(g, 'strike'))
  assert.ok(challenge(g, b.id))
  advance(g, 120)
  assert.equal(owner(g, target(g, FIRST_CLAIM)), undefined)
  assert.equal(start(g, 'breach', FIRST_CLAIM), null)
  assert.equal(challenge(g, b.id), null)
  assert.equal(g.lastDuel, null)
})

test('losing and timing out only forfeit the quoted stake, leaving servers playable', () => {
  for (const timeout of [false, true]) {
    const g = newGame(17)
    advance(g, 0.135)
    const b = rival(g, KOI)
    const offer = duelOffer(g, KOI)
    assert.equal(deposit(g, g.money - offer.stake), null)
    const bank = g.bank
    assert.equal(challenge(g, KOI), null)
    if (timeout) {
      advance(g, offer.duration - 0.01)
      assert.ok(g.duel)
      advance(g, 0.01)
    } else {
      for (let n = 0; n < 3; n++) play(g, counter(counter(g.duel!.pending)))
    }
    assert.equal(g.duel, null)
    assert.equal(g.lastDuel?.result, timeout ? 'timeout' : 'loss')
    assert.equal(b.retryAt, g.time + 60)
    assert.equal(b.wins, 0)
    assert.equal(b.losses, 1)
    assert.equal(b.grudge, 1)
    assert.equal(g.money, 0)
    assert.equal(g.bank, bank)
    assert.equal(owner(g, target(g, FIRST_CLAIM)), b)
    assert.ok(challenge(g, KOI))
    assert.equal(start(g, 'breach', HOME), null)
    advance(g, 6)
    assert.equal(g.money, 500)
    assert.equal(withdraw(g, bank), null)
  }
})

test('seven tied rounds refund escrow, result history survives reload, repeats are remembered', () => {
  const g = newGame(714)
  const before = g.money
  const b = rival(g, KOI)
  const cash = b.money
  challenge(g, b.id)
  for (let i = 0; i < 7; i++) play(g, g.duel!.pending)
  assert.equal(g.lastDuel?.result, 'draw')
  assert.equal(g.money, before)
  assert.equal(b.money, cash)
  assert.equal(b.retryAt, 30)
  assert.deepEqual(
    b.memory,
    g.lastDuel!.rounds.slice(-4).map((r) => r.you),
  )
  advance(g, 30)
  assert.equal(challenge(g, KOI), null)
  play(g, 'strike')
  const loaded = JSON.parse(JSON.stringify(g))
  for (const state of [g, loaded]) {
    advance(state, 1.25)
    play(state, 'guard')
    advance(state, 85)
  }
  assert.deepEqual(loaded, g)
})

test('adaptive rivals punish a repeated move more than using the probabilistic hint', () => {
  const g = newGame(87)
  g.money = 1_000_000
  const strategies = ['strike', 'guard', 'feint', 'hint'] as const
  const wins: number[] = []
  for (const strategy of strategies) {
    const state = structuredClone(g)
    for (const b of state.bots) {
      assert.equal(challenge(state, b.id), null)
      while (state.duel) {
        const hint = moves.find((m) => state.duel!.hint.includes(m.title))!.id
        assert.equal(play(state, strategy === 'hint' ? counter(hint) : strategy), null)
      }
    }
    wins.push(state.bots.filter((b) => b.defeated).length)
  }
  assert.ok(wins[3] > 45)
  assert.ok(wins.slice(0, 3).every((n) => n < 40 && n < wins[3]))
})

test('a rival remembers grievances, accepts a negotiated pact, then releases its benefits at expiry', () => {
  const g = newGame(61)
  const b = rival(g, KOI)
  const short = partnerOffer(g, b.id)
  const long = partnerOffer(g, b.id, 300)
  assert.ok(long.duration > short.duration && long.cost / long.duration < short.cost / short.duration)
  b.grudge = 3
  const offer = partnerOffer(g, b.id)
  assert.ok(offer.cost > short.cost)
  g.threat = { botId: b.id, at: 8, power: 4 }
  const before = g.money
  assert.equal(partner(g, b.id), null)
  assert.equal(g.money, before - offer.cost)
  assert.equal(b.grudge, 0)
  assert.equal(g.threat, null)
  assert.ok(partner(g, 'bot-2'))
  assert.ok(challenge(g, b.id))
  assert.equal(start(g, 'breach', FIRST_CLAIM), null)
  advance(g, 120)
  assert.equal(g.ally, null)
  assert.ok(start(g, 'breach', FIRST_CLAIM))
  assert.equal(partner(g, b.id, 300), null)
})

test('all eight alliance specialties change gameplay and no pact re-prices work in progress', () => {
  const g = newGame(500)
  const baseline = quote(g)
  const mine = structuredClone(g)
  sign(mine, 'Těžař')
  assert.ok(income(mine, mine.targets[0]) > income(g, g.targets[0]))
  const fast = structuredClone(g)
  sign(fast, 'Kurýr')
  assert.ok(quote(fast)[1].duration < baseline[1].duration && quote(fast)[3].duration < baseline[3].duration)
  const duel = structuredClone(g)
  sign(duel, 'Lovec')
  assert.ok(duelOffer(duel, KOI).money > duelOffer(g, KOI).money)
  const safe = structuredClone(g)
  sign(safe, 'Strážce')
  assert.equal(defense(safe), 8)
  const funds = safe.money
  safe.threat = { botId: KOI, at: 2, power: 8 }
  advance(safe, 2)
  assert.equal(safe.money, funds)
  assert.equal(safe.threat, null)
  const vault = structuredClone(g)
  sign(vault, 'Makléř')
  assert.ok(quote(vault)[2].money > baseline[2].money)
  const quiet = structuredClone(g)
  sign(quiet, 'Stín')
  assert.ok(quote(quiet)[0].trace < baseline[0].trace)
  const points = structuredClone(g)
  sign(points, 'Duelant')
  assert.ok(quote(points)[0].rep > baseline[0].rep)
  const data = structuredClone(g)
  sign(data, 'Archivář')
  advance(data, 110)
  start(data, 'breach', HOME)
  advance(data, 6)
  const quoteNow = quote(data)[1]
  assert.ok(quoteNow.money > baseline[1].money)
  assert.equal(start(data, 'download', HOME), null)
  const wallet = data.money
  advance(data, quoteNow.duration)
  assert.equal(data.ally, null)
  assert.equal(data.money, wallet + quoteNow.money)
})

test('open server territory rotates without claiming occupied sites or duplicate owners', () => {
  const g = newGame(84)
  const claims = g.bots.map((b) => b.holding)
  const mine = g.targets.find((t) => !t.bot && t.district && !owner(g, t))!
  mine.linkUntil = 900
  advance(g, 600)
  assert.ok(g.bots.some((b, i) => b.holding !== claims[i]))
  assert.equal(new Set(g.bots.map((b) => b.holding)).size, 100)
  assert.equal(owner(g, mine), undefined)
  assert.equal(ranking(g).length, 101)
})

test('pacts and software stack on the affected operation only', () => {
  const g = newGame(38)
  const t = target(g, HOME)
  const baseline = quote(g)
  const mine = structuredClone(g)
  const data = structuredClone(g)
  const trace = structuredClone(g)
  mine.lab = { installed: 'pulse', unlocked: ['pulse'] }
  data.lab = { installed: 'echo', unlocked: ['echo'] }
  trace.lab = { installed: 'veil', unlocked: ['veil'] }
  assert.equal(quote(data)[1].money, Math.round(1.5 * baseline[1].money))
  assert.equal(income(mine, t), Math.round(1.5 * income(g, t)))
  assert.equal(quote(trace)[0].trace, Math.ceil(0.7 * baseline[0].trace))
  assert.equal(quote(trace)[4].trace, baseline[4].trace)
  sign(mine, 'Těžař')
  sign(data, 'Archivář')
  sign(trace, 'Stín')
  assert.equal(quote(data)[1].money, Math.round(2.25 * baseline[1].money))
  assert.equal(income(mine, t), Math.round(2.25 * income(g, t)))
  assert.equal(quote(trace)[0].trace, Math.ceil(0.7 * 0.6 * baseline[0].trace))
  assert.equal(quote(trace)[4].trace, baseline[4].trace)
  assert.equal(quote(data)[2].money, baseline[2].money)
  target(mine, HOME).linkUntil = 120
  const start = mine.money
  const perSecond = income(mine, t)
  advance(mine, 120)
  assert.equal(mine.money - start, 120 * perSecond)
  assert.equal(mine.ally, null)
})

test('cross-rival challenge interrupts neither an active server transfer nor free access to the first hub', () => {
  const g = newGame(82)
  const b = g.bots.at(-1)!
  assert.equal(start(g, 'breach', HOME), null)
  assert.equal(challenge(g, b.id), null)
  advance(g, 6)
  assert.equal(g.breaches, 1)
  assert.ok(g.duel)
  assert.equal(start(g, 'download', HOME), null)
  for (let n = 0; n < 3; n++) play(g, counter(g.duel!.pending))
  advance(g, 9)
  assert.equal(g.targets[0].downloads, 1)
  assert.equal(g.ally, null)
  assert.ok(g.lastDuel?.holding)
  assert.ok(actions(g, g.lastDuel!.holding)[0].disabled?.includes('dekodér'))
  assert.equal(owner(g, g.targets[0]), undefined)
})

test('pacts keep the introductory price, then charge for additional coverage when renewed', () => {
  const g = newGame(42)
  assert.equal(partnerOffer(g, KOI).cost, 165)
  assert.equal(partner(g, KOI), null)
  const wallet = g.money
  g.upgrades.decoder = 8
  advance(g, 120)
  assert.equal(g.money, wallet)
  assert.equal(g.ally, null)
  assert.equal(partnerOffer(g, KOI).cost, 2125)
  assert.ok(partner(g, KOI))
  assert.equal(g.money, wallet)
})

test('holding a site earns extraction REP and a rival cannot change stakes during a rematch', () => {
  const g = newGame(42)
  const b = rival(g, KOI)
  for (const other of g.bots) other.nextAt = 999
  b.nextAt = 1
  const rep = b.rep
  const unheld = structuredClone(g)
  rival(unheld, KOI).holding = ''
  rival(unheld, KOI).retryAt = 2
  advance(g, 1)
  advance(unheld, 1)
  assert.ok(rival(unheld, KOI).rep > rep)
  assert.equal(b.rep - rival(unheld, KOI).rep, 14)
  const foe = rival(unheld, KOI)
  advance(unheld, 1)
  assert.equal(challenge(unheld, KOI), null)
  assert.equal(unheld.duel?.holding, '')
  foe.nextAt = 3
  advance(unheld, 1)
  assert.equal(foe.holding, '')
  for (let i = 0; i < 3; i++) play(unheld, counter(unheld.duel!.pending))
  assert.equal(unheld.lastDuel?.holding, '')
  assert.equal(target(unheld, FIRST_CLAIM).freeUntil, undefined)
})
