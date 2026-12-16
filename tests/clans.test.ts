import { test } from 'node:test'
import { startPlan } from '../src/chain.ts'
import assert from 'node:assert/strict'
import { actions, advance, newGame, partner, start, type Game } from '../src/game.ts'
import {
  automate,
  banners,
  bounty,
  clanJob,
  clanMods,
  deploy,
  forces,
  joinClan,
  leaveClan,
  loyalty,
  projectedLead,
  rivalFocus,
  recruit,
  recruitOffer,
  release,
  sameClan,
  sideOf,
  siteBonus,
  tickClans,
} from '../src/clans.ts'

function joined(side = 0) {
  const g = newGame(42)
  assert.equal(joinClan(g, side, 'Soumrak'), null)
  return g
}
function assign(g: Game, slot: number) {
  for (const id of g.clans!.team) assert.equal(deploy(g, id, slot), null)
}

test('the 100 rivals have stable affiliations before opt-in without changing economy, simulation or RNG', () => {
  const g = newGame(42)
  const snapshot = structuredClone(g)
  const t = g.targets[49]
  assert.deepEqual(
    banners().map((_, i) => g.bots.filter((b) => sideOf(g, b) === i).length),
    [25, 25, 25, 25],
  )
  assert.equal(sameClan(g, g.bots[0]), false)
  assert.deepEqual(clanMods(g, t, 'download'), { money: 1, duration: 1, heat: 1, rep: 1 })
  tickClans(g)
  clanJob(g, t, 'breach')
  assert.deepEqual(g, snapshot)
  advance(g, 1000)
  assert.equal(g.clans, undefined)
  assert.equal(g.money, 1250)
  assert.equal(g.rep, 0)
})

test('founding validates atomically, pays real rivals and never duplicates members', () => {
  const g = newGame(42)
  const original = structuredClone(g)
  assert.ok(joinClan(g, 5))
  assert.ok(joinClan(g, 4, ' '))
  assert.ok(joinClan(g, 4, 'Ozvěna'))
  assert.deepEqual(g, original)
  const sum = () => g.money + g.bots.reduce((n, b) => n + b.money, 0)
  const before = sum()
  assert.equal(joinClan(g, 4, '  Soumrak  '), null)
  assert.equal(g.clans!.name, 'Soumrak')
  assert.equal(g.clans!.team.length, 2)
  assert.equal(g.bots.filter((b) => sameClan(g, b)).length, 2)
  assert.equal(sum(), before)
  assert.equal(g.money, 950)
  assert.ok(joinClan(g, 0))
  const b = g.bots.find((b) => !recruitOffer(g, b).disabled)!
  const { price } = recruitOffer(g, b),
    cash = b.money
  assert.equal(recruit(g, b.id), null)
  assert.equal(b.money, cash + price)
  assert.equal(sum(), before)
  assert.ok(sameClan(g, b))
  assert.equal(loyalty(g, b), 45)
  assert.ok(recruit(g, b.id))
  assert.equal(deploy(g, b.id, 1), null)
  assert.equal(release(g, b.id), null)
  assert.equal(g.clans!.orders[b.id], undefined)
  assert.ok(!sameClan(g, b))
  assert.ok(release(g, g.clans!.team[0]))
  assert.equal(leaveClan(g), null)
  assert.equal(g.clans, undefined)
  assert.equal(sum(), before)
})

test('field commitments and loyalty constrain poaching while a personal pact can turn a loyal rival', () => {
  const g = joined()
  const s = g.clans!
  const busy = g.bots.find((b) => s.orders[b.id] !== undefined)!
  const loyal = g.bots.find((b) => !sameClan(g, b) && s.orders[b.id] === undefined && loyalty(g, b) >= 70)!
  assert.ok(recruit(g, busy.id))
  assert.ok(recruit(g, loyal.id))
  g.money = 5000
  assert.equal(partner(g, loyal.id), null)
  assert.equal(recruit(g, loyal.id), null)
  assert.equal(deploy(g, loyal.id, 2), null)
  assert.equal(
    forces(g, s)[2][s.side],
    3 +
      loyal.speed +
      1 +
      3 +
      (g.targets.find((t) => t.id === loyal.holding)?.district === s.fronts[2].district ? 3 : 0),
  )
  loyal.grudge = 1
  assert.equal(forces(g, s)[2][s.side], 0)
  assert.ok(deploy(g, loyal.id, 1))
  assert.equal(deploy(g, loyal.id, null), null)
  for (const id of s.team.slice(0, 3)) assert.equal(deploy(g, id, 1), null)
  loyal.grudge = 0
  assert.ok(deploy(g, loyal.id, 1))
  assert.ok(deploy(g, 'bad', 0))
  assert.ok(deploy(g, s.team[0], -1))
})

test('orders are reversible before settlement, opponents adapt, then fatigue enforces one rest wave', () => {
  const g = joined(),
    s = g.clans!,
    id = s.team[0]
  assert.equal(deploy(g, id, 2), null)
  assign(g, 0)
  const gains = forces(g, s)
  const first = { ...s.orders }
  advance(g, 59.9)
  assert.equal(s.wave, 1)
  assert.equal(s.fronts[0].score[0], 0)
  advance(g, 0.1)
  assert.equal(s.wave, 2)
  assert.deepEqual(
    s.fronts.map((f) => f.score),
    gains,
  )
  assert.ok(Object.keys(s.orders).some((id) => s.orders[id] !== first[id]))
  assert.equal(s.shifts[id], 1)
  advance(g, 120)
  assert.equal(s.shifts[id], 3)
  assert.ok(deploy(g, id, 1))
  assert.equal(s.orders[id], 0)
  assert.equal(forces(g, s)[0][s.side], 0)
  advance(g, 60)
  assert.equal(s.shifts[id], 0)
  assert.equal(s.orders[id], 0)
  assert.ok(forces(g, s)[0][s.side] > 0)
  assert.equal(deploy(g, id, 1), null)
})

test('allocation can change the winner, a successful campaign pays once and its territory affects actual quotes', () => {
  const g = joined(),
    s = g.clans!
  const idle = structuredClone(g)
  const district = s.fronts[0].district
  const t = g.targets.find((t) => t.district === district && t.level === 1)!
  const base = actions(g, t.id)[0]
  const reward = bounty(g)
  assign(g, 0)
  advance(g, 240)
  assign(g, 0)
  advance(g, 120)
  advance(idle, 360)
  assert.equal(s.territory[district], s.side)
  assert.notEqual(idle.clans!.territory[district], s.side)
  assert.equal(idle.money, 1250)
  assert.equal(s.wins, 1)
  assert.equal(g.money, 1250 + reward.money)
  assert.equal(g.rep, reward.rep)
  assert.equal(s.round, 2)
  assert.equal(s.history.length, 3)
  assert.ok(s.team.every((id) => s.orders[id] === 0))
  assert.equal(actions(g, t.id)[0].money, Math.round(base.money * 1.25))
  assert.equal(clanMods(g, t, 'download').duration, 0.9)
  assert.equal(clanMods(g, t, 'erase').duration, 1)
  tickClans(g)
  assert.equal(g.money, 1250 + reward.money)
})

test('each completed breach earns identical influence on repeat visits', () => {
  const g = joined(),
    s = g.clans!
  const f = s.fronts[0]
  const t = g.targets.find(
    (t) => t.district === f.district && t.level === 1 && !g.bots.some((b) => b.holding === t.id),
  )!
  assert.equal(clanMods(g, t, 'breach').heat, 1.2)
  let count = 0
  for (const op of ['breach', 'download', 'erase', 'breach'] as const) {
    assert.equal(start(g, op, t.id), null)
    advance(g, g.tasks[0].end - g.time)
    if (op === 'breach') count++
    assert.equal(f.score[s.side], siteBonus * count)
  }
})

test('a delegated campaign persists through reload and runs for two hours without unbounded history', () => {
  const g = joined(4)
  assert.equal(automate(g, true), null)
  advance(g, 73.125)
  const save = JSON.parse(JSON.stringify(g)) as Game
  advance(g, 7200)
  for (let i = 0; i < 2880; i++) advance(save, 2.5)
  assert.deepEqual(g, save)
  const s = g.clans!
  assert.equal(s.round, 21)
  assert.equal(s.history.length, 18)
  assert.equal(Object.keys(s.territory).length, 29)
  assert.ok(Object.values(s.trust).every((n) => n >= 20 && n <= 100))
  assert.ok(s.wins > 0)
  assert.equal(g.money, 950 + s.wins * bounty(g).money)
  assert.equal(s.auto, true)
  assert.equal(deploy(g, s.team[0], null), null)
  assert.equal(s.auto, false)
  assert.ok(new Set(Object.values(s.territory)).size >= 3)
  assert.ok(s.history.some((h) => h.previous !== null && h.previous !== h.winner))
})

test('rotating priorities change orders only, and the displayed lead matches the settled wave', () => {
  const g = joined(),
    s = g.clans!
  for (let side = 1; side < 4; side++) {
    assert.equal(new Set([1, 2, 3].map((round) => rivalFocus(side, round))).size, 3)
  }
  assert.equal(automate(g, true), null)
  for (let wave = 0; wave < 5; wave++) {
    const gains = forces(g, s)
    const leads = s.fronts.map((_, i) => projectedLead(s, i, gains))
    advance(g, 60)
    for (const [i, f] of s.fronts.entries()) {
      assert.equal(leads[i], f.score[s.side] - Math.max(...f.score.slice(1)))
      for (const side of [0, 1, 2, 3])
        assert.ok(g.bots.filter((b) => sideOf(g, b) === side && s.orders[b.id] !== undefined).length <= 3)
    }
  }
})

test('targeted work can secure all three districts with ordinary starting gear', () => {
  const g = joined(),
    s = g.clans!
  assert.equal(automate(g, true), null)
  const idle = structuredClone(g)
  for (let second = 0; second < 360; second++) {
    if (s.team.length < 5) {
      const strong = g.bots.find((b) => b.power === 8 && !recruitOffer(g, b).disabled)
      if (strong) assert.equal(recruit(g, strong.id), null)
    }
    if (g.tasks.length < 2) {
      const gains = forces(g, s)
      const fronts = s.fronts
        .map((f, i) => ({ district: f.district, lead: projectedLead(s, i, gains) }))
        .sort((a, b) => a.lead - b.lead)
      for (const front of fronts) {
        const t = g.targets.find(
          (t) =>
            t.level === 1 &&
            t.district === front.district &&
            !g.tasks.some((job) => job.targetId === t.id) &&
            !g.bots.some((b) => b.holding === t.id),
        )
        if (t && !startPlan(g, t.id, ['erase'])) break
      }
    }
    advance(g, 1)
  }
  advance(idle, 360)
  assert.ok(idle.clans!.wins < 3)
  assert.equal(s.wins, 3)
})
