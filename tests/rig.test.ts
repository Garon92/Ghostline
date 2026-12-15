import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  actions,
  advance,
  cancel,
  income,
  newGame,
  shield,
  start,
  LINK,
  type Game,
  type Op,
} from '../src/game.ts'
import {
  cooling,
  fitCooler,
  limit,
  profileLock,
  profiles,
  readRig,
  resumeAt,
  rigModifiers,
  switchProfile,
  thermal,
  tickRig,
  workload,
  type Profile,
  type RigState,
} from '../src/rig.ts'
import { restore, write } from '../src/storage.ts'

const quote = (g: Game, op: Op) => actions(g, 'node-1').find((a) => a.op === op)!
function mining(count = 1, until = 120) {
  const g = newGame(42)
  g.upgrades.gpu = 8 // A $10 baseline exposes rounding differences at every profile.
  for (const t of g.targets.slice(0, count)) t.linkUntil = until
  assert.equal(switchProfile(g, 'boost'), null)
  return g
}

test('a pre-rig v3 save restores in standard mode without changing a running job or its rewards', (t) => {
  const game = newGame(42)
  assert.equal(start(game, 'breach', 'node-1'), null)
  advance(game, 2.5)
  delete game.rig
  let slot = JSON.stringify({ game, avatar: 2, paused: false, sound: false, favorites: [] })
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => slot,
      setItem: (_key: string, value: string) => {
        slot = value
      },
    },
  })
  const saved = restore()!
  const g = saved.game
  assert.deepEqual(readRig(g), { profile: 'normal', heat: 36, cooler: 0, trips: 0 })
  assert.deepEqual(rigModifiers(g), profiles.normal)
  assert.equal(income(g, g.targets[0]), 3)
  assert.deepEqual(g, game)
  assert.ok(switchProfile(g, 'boost'))
  advance(g, 3.5)
  assert.equal(g.money, game.money + 500)
  assert.equal(g.breaches, 1)
  assert.equal(g.trace, 9)
  assert.ok(readRig(g).heat > 36)
  assert.equal(write(saved), true)
  assert.deepEqual(restore()!.game, g)
})

test('profile quotes change duration, trace and mining, preserving shield, cleanup and task payouts', () => {
  const g = newGame(42)
  g.upgrades.gpu = 8
  const erase = quote(g, 'erase')
  const defense = shield(g)
  const expected = { normal: [6, 9, 10], quiet: [8, 7, 8], boost: [5, 12, 12] }
  for (const mode of ['quiet', 'boost', 'normal'] as const) {
    assert.equal(switchProfile(g, mode), null)
    const b = quote(g, 'breach')
    const rate = income(g, g.targets[0])
    assert.deepEqual([b.duration, b.trace, rate], expected[mode])
    assert.equal(b.money, 500)
    assert.equal(quote(g, 'download').money, 200)
    assert.match(quote(g, 'link').description, new RegExp('\\$' + rate + '/s'))
    assert.deepEqual(quote(g, 'erase'), erase)
    assert.deepEqual(shield(g), defense)
  }
  g.lab = { installed: 'pulse', unlocked: ['pulse'] }
  assert.equal(switchProfile(g, 'boost'), null)
  assert.equal(income(g, g.targets[0]), 19)
  assert.equal(
    income(
      g,
      g.targets.find((t) => t.bot)!,
    ),
    0,
  )
})

test('invalid profiles and mid-task flips are atomic, and cancelling a single job cannot unlock the other', () => {
  const g = newGame(42)
  const pristine = structuredClone(g)
  for (const id of ['fast', 'constructor', '__proto__', 'toString']) {
    assert.ok(switchProfile(g, id as Profile))
  }
  assert.deepEqual(g, pristine)
  assert.equal(switchProfile(g, 'boost'), null)
  assert.equal(start(g, 'breach', 'node-1'), null)
  assert.equal(start(g, 'shield'), null)
  advance(g, 0.99)
  assert.equal(readRig(g).heat, 36)
  const snapshot = structuredClone(g)
  assert.ok(profileLock(g))
  assert.ok(switchProfile(g, 'quiet'))
  assert.deepEqual(g, snapshot)
  advance(g, 0.01)
  assert.equal(workload(g), 2)
  const hot = readRig(g).heat
  assert.ok(hot > 36)
  assert.equal(cancel(g, g.tasks[0].id), null)
  assert.ok(switchProfile(g, 'quiet'))
  advance(g, 3)
  assert.equal(workload(g), 0)
  assert.equal(profileLock(g), null)
  assert.ok(readRig(g).heat > hot)
  const before = readRig(g).heat
  assert.equal(switchProfile(g, 'quiet'), null)
  assert.equal(readRig(g).heat, before)
  assert.equal(g.breaches, 0)
  assert.equal(g.money, pristine.money)
})

test('the trip and recovery boundaries pay the outgoing rate, lock turbo and return to standard once', () => {
  const g = mining(1, 65)
  const initial = g.money
  const eta = thermal(readRig(g), workload(g)).eta
  assert.equal(eta, 41)
  advance(g, eta - 0.25)
  assert.ok(readRig(g).heat < limit)
  assert.equal(g.money, initial + 40 * 12)
  advance(g, 0.25)
  assert.equal(g.money, initial + 41 * 12)
  assert.ok(readRig(g).heat >= limit)
  assert.equal(readRig(g).profile, 'normal')
  assert.equal(readRig(g).trips, 1)
  assert.equal(readRig(g).throttled, true)
  assert.equal(income(g, g.targets[0]), 6)
  assert.equal(quote(g, 'breach').duration, 9)
  const snapshot = JSON.parse(JSON.stringify(g)) as Game
  for (const id of ['normal', 'quiet', 'boost'] as const) assert.ok(switchProfile(g, id))
  assert.deepEqual(g, snapshot)
  const recovery = thermal(readRig(g), 1).eta!
  assert.ok(recovery > 1 && recovery < 24)
  advance(g, recovery - 1)
  assert.ok(readRig(g).heat > resumeAt)
  assert.ok(profileLock(g))
  advance(g, 1)
  assert.equal(g.money, initial + 41 * 12 + recovery * 6)
  assert.equal(readRig(g).throttled, false)
  assert.ok(readRig(g).heat <= resumeAt)
  assert.equal(profileLock(g), null)
  assert.deepEqual(rigModifiers(g), profiles.normal)
  advance(g, 65 - g.time)
  assert.equal(g.money, initial + 41 * 12 + recovery * 6 + (24 - recovery) * 10)
  assert.equal(workload(g), 0)
  assert.equal(readRig(g).trips, 1)
  const temperature = readRig(g).heat
  const balance = g.money
  advance(g, 1)
  assert.equal(g.money, balance)
  assert.ok(readRig(g).heat < temperature)
  for (let i = 0; i < 100; i++) advance(snapshot, 0.25)
  assert.deepEqual(snapshot, g)
})

test('switching a live mine around a tick cannot separate a boosted payment from its heat', () => {
  const g = mining(1, 2)
  const balance = g.money
  const first = thermal(readRig(g), 1).next
  advance(g, 1)
  assert.equal(g.money, balance + 12)
  assert.equal(readRig(g).heat, first)
  assert.equal(switchProfile(g, 'quiet'), null)
  const second = thermal(readRig(g), 1).next
  advance(g, 1)
  assert.equal(g.money, balance + 12 + 8)
  assert.equal(readRig(g).heat, second)
  assert.equal(workload(g), 0)
})

test('an automatic trip cannot alter a locked job quote, even when a cooler is fitted mid-job', () => {
  const g = newGame(42)
  g.rig = { profile: 'boost', heat: 93.9, cooler: 0, trips: 0 }
  g.money = 5000
  const b = quote(g, 'breach')
  assert.equal(start(g, 'breach', 'node-1'), null)
  const task = structuredClone(g.tasks[0])
  advance(g, 1)
  assert.ok(readRig(g).throttled)
  assert.equal(fitCooler(g), null)
  assert.deepEqual(g.tasks[0], task)
  assert.ok(profileLock(g))
  advance(g, b.duration - 1)
  assert.equal(g.tasks.length, 0)
  assert.equal(g.trace, b.trace)
  assert.equal(g.rep, b.rep)
  assert.equal(g.money, 5000 - cooling[0].cost + b.money)
  assert.equal(readRig(g).trips, 1)
})

test('coolers charge the wallet exactly once, preserve heat, and prevent a real sustained overload', () => {
  const g = mining()
  g.bank = 100000
  g.money = cooling[0].cost - 1
  const poor = structuredClone(g)
  assert.ok(fitCooler(g))
  assert.deepEqual(g, poor)
  g.money = cooling.reduce((n, part) => n + part.cost, 0)
  advance(g, 25)
  const baseline = structuredClone(g)
  const heat = readRig(g).heat
  const wallet = g.money
  assert.equal(fitCooler(g), null)
  assert.equal(g.money, wallet - cooling[0].cost)
  assert.equal(readRig(g).cooler, 1)
  assert.equal(readRig(g).heat, heat)
  assert.equal(thermal(readRig(g), 1).eta, null)
  advance(baseline, 60)
  advance(g, 60)
  assert.equal(readRig(baseline).trips, 1)
  assert.equal(readRig(g).trips, 0)
  assert.ok(g.money + cooling[0].cost > baseline.money)
  for (let i = 1; i < cooling.length; i++) {
    const balance = g.money
    assert.equal(fitCooler(g), null)
    assert.equal(g.money, balance - cooling[i].cost)
    assert.equal(readRig(g).cooler, i + 1)
  }
  const full = structuredClone(g)
  assert.ok(fitCooler(g))
  assert.deepEqual(g, full)
  assert.equal(g.bank, poor.bank)
})

test('constant-load ETA agrees with every cooler and profile through saturation and auto-recovery', () => {
  const g = newGame(42)
  for (const profile of ['normal', 'quiet', 'boost'] as const) {
    for (let cooler = 0; cooler <= cooling.length; cooler++) {
      for (const load of [0, 1, 2, 3, 4, 5, 6, 12]) {
        const r: RigState = { profile, heat: 36, cooler, trips: 0 }
        g.rig = r
        const { eta } = thermal(r, load)
        const stableLoads = [0, 1, 2, 4] // maximum sustained Turbo load at each cooling tier
        assert.equal(eta === null, profile !== 'boost' || load <= stableLoads[cooler])
        if (load > 6) assert.deepEqual(thermal(r, load), thermal(r, 6))
        for (let i = 1; i < (eta ?? 500); i++) tickRig(g, load)
        assert.equal(r.trips, 0)
        if (eta === null) continue
        tickRig(g, load)
        assert.equal(r.trips, 1)
        const wait = thermal(r, load).eta!
        assert.ok(wait > 0)
        for (let i = 1; i < wait; i++) tickRig(g, load)
        assert.ok(r.throttled)
        tickRig(g, load)
        assert.equal(r.throttled, false)
        assert.equal(r.profile, 'normal')
      }
    }
  }
})

test('a completed installation replaces its process with one paying link, without a free tick or a second load', () => {
  const g = newGame(42)
  g.upgrades.gpu = 8
  g.targets[0].accessUntil = 90
  assert.equal(switchProfile(g, 'boost'), null)
  const before = g.money
  const link = quote(g, 'link')
  assert.equal(start(g, 'link', 'node-1'), null)
  advance(g, link.duration - 0.01)
  assert.ok(switchProfile(g, 'normal'))
  const lastInstallTick = thermal(readRig(g), 1).next
  advance(g, 0.01)
  assert.equal(readRig(g).heat, lastInstallTick)
  assert.equal(workload(g), 1)
  assert.equal(g.tasks.length, 0)
  assert.equal(g.targets[0].linkUntil, link.duration + LINK)
  assert.equal(g.money, before)
  assert.match(g.logs.find((e) => e.text.includes('Nexus-01'))!.text, /\+\$12\/s/)
  const miningTick = thermal(readRig(g), 1).next
  advance(g, 1)
  assert.equal(readRig(g).heat, miningTick)
  assert.equal(g.money, before + 12)
  assert.equal(switchProfile(g, 'normal'), null)
  advance(g, LINK)
  assert.equal(workload(g), 0)
  assert.equal(g.money, before + 12 + (LINK - 1) * 10)
})
