import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ALARM,
  HOLD,
  ICE,
  calm,
  clone,
  complete,
  endTurn,
  forecast,
  guest,
  halt,
  jump,
  jumps,
  minutes,
  newDive,
  raise,
  redLine,
  search,
  spawn,
  work,
} from '../src/core/index.ts'
import type { Dive, Goal, Setup } from '../src/core/index.ts'
import { network } from '../src/core/net.ts'
import { rng } from '../src/core/rng.ts'

/** A dive without any ICE unless asked for. */
function dive(seed: number, goal: Goal, ice: Setup['ice'] = [], o: Partial<Setup> = {}): Dive {
  return newDive({
    seed,
    act: 1,
    who: 'zero',
    deck: Array.from({ length: 8 }, (_, i) => ({ id: i + 1, k: i % 2 ? 'kryt' : 'step', up: 0 })),
    stopa: 0,
    mods: [],
    goal,
    ...network(rng(seed), 1, 4, goal.k),
    ice,
    ...o,
  })
}
const core: Goal = { k: 'jadro', need: 4, done: 0 }
const out: Goal = { k: 'pasazer', need: 2, done: 0 }
const deep = (d: Dive) => d.nodes.find((n) => n.k === 'jadro' || n.k === 'spac')!.id

test('Help is announced a turn ahead and then really comes', () => {
  for (let seed = 1; seed < 40; seed++) {
    const d = dive(seed, core)
    raise(d, ALARM[0])
    assert.equal(d.next.length, 1)
    assert.equal(d.ice.length, 0, 'nobody is here yet')
    const x = d.next[0]
    assert.notEqual(x.node, d.pos)
    const soon = forecast(d)
    endTurn(d)
    // The call came during this turn, so there is one whole turn left to react.
    assert.equal(d.next.some((y) => y.node === x.node && y.k === x.k), true)
    assert.equal(soon.n, d.sum.stopa)
    endTurn(d)
    assert.ok(d.ice.some((i) => i.k === x.k && i.node === x.node), 'seed ' + seed)
  }
})
test('Whoever stands in the way keeps the door shut', () => {
  const d = dive(3, core)
  raise(d, ALARM[0])
  endTurn(d)
  d.pos = d.next[0].node
  const before = d.stopa
  assert.equal(forecast(d).n, HOLD[0])
  endTurn(d)
  assert.equal(d.ice.length, 0)
  assert.equal(d.stopa - before, HOLD[0])

  const e = dive(3, core)
  raise(e, ALARM[0])
  endTurn(e)
  e.decoys.push({ uid: 999, node: e.next[0].node, hp: 20 })
  endTurn(e)
  assert.equal(e.ice.length, 0)
  assert.equal(e.decoys[0].hp, 20 - HOLD[0])
  assert.equal(e.stopa, 0)

  const f = dive(3, core, [], { mods: ['v_vydreva'] })
  raise(f, ALARM[0])
  endTurn(f)
  f.pos = f.next[0].node
  endTurn(f)
  assert.equal(f.stopa, 0)
  assert.equal(f.takty, 4, 'a prop turns the blow into a takt')
})
test('Below the red line there are minutes, above it the network searches', () => {
  const d = dive(5, core)
  const line = redLine(d)
  for (let n = 0; n < 14; n++) {
    d.poplach = n
    assert.equal(minutes(d), Math.max(0, line - n))
    assert.equal(search(d), Math.max(0, n - line + 1))
    assert.ok(!(minutes(d) && search(d)), 'never both')
    d.kryti = 50
    assert.equal(forecast(d).n, search(d), 'cover does not help')
  }
  assert.equal(redLine({ ...d, hard: 5 }), line - 1)
})
test('Walking through an empty network is free', () => {
  const d = dive(7, core)
  assert.ok(calm(d))
  d.skoky = 0
  for (let i = 0; i < 6; i++) {
    const [j] = jumps(d)
    assert.equal(j.cost, 0)
    assert.equal(jump(d, j.to), null)
  }
  assert.equal(d.takty, 3)
  spawn(d, 'hlidka', d.nodes.find((n) => n.id !== d.pos)!.id)
  assert.equal(jumps(d)[0].cost, 1)
})
test('The stopped clock holds everybody but the player, once in a dive', () => {
  const d = dive(9, core, [{ k: 'ohar', node: 1 }])
  d.ice[0].node = jumps(d)[0].to
  endTurn(d)
  const ready = clone(d)
  assert.ok(forecast(ready).n > 0)
  assert.equal(halt(d), null)
  assert.equal(forecast(d).n, 0)
  assert.ok(halt(d), 'only once')
  const before = d.stopa
  const minute = d.poplach
  endTurn(d)
  assert.equal(d.stopa, before)
  assert.equal(d.poplach, minute, 'the hands stood as well')
  assert.ok(forecast(d).n > 0, 'and then it goes on')
  endTurn(d)
  assert.equal(d.poplach, minute + 1)
})
test('A jammed dial holds the clock every fourth turn', () => {
  const d = dive(9, core, [], { rule: 'zavahani' })
  for (let turn = 1; turn < 9; turn++) {
    const before = d.poplach
    endTurn(d)
    assert.equal(d.poplach - before, turn % 4 ? 1 : 0, `turn ${turn}`)
  }
})
test('A sleeper follows the player to the entry', () => {
  for (let seed = 1; seed < 30; seed++) {
    const d = dive(seed, { ...out })
    d.pos = deep(d)
    assert.equal(d.nodes[d.pos].k, 'spac')
    assert.equal(work(d), null)
    assert.equal(guest(d)!.node, d.pos)
    assert.ok(!complete(d))
    const map = (n: number): number[] => d.links.flatMap((l) => (l.a === n ? [l.b] : l.b === n ? [l.a] : []))
    for (let i = 0; i < 12 && d.pos; i++) {
      const from = d.pos
      const back = map(d.pos).sort((a, b) => d.nodes[a].layer - d.nodes[b].layer)[0]
      assert.equal(jump(d, back), null)
      if (d.pos) assert.equal(guest(d)!.node, from, 'one node behind')
    }
    assert.ok(complete(d), 'seed ' + seed)
    assert.ok(!guest(d), 'they are out')
  }
})
test('ICE goes for the follower too and a lost one can be woken again', () => {
  const d = dive(4, { ...out }, [{ k: 'ohar', node: 1 }])
  d.pos = deep(d)
  work(d)
  const g = guest(d)!
  g.hp = 1
  // The dog stands right next to the sleeper and further from the player.
  jump(d, jumps(d).find((j) => d.nodes[j.to].layer < d.nodes[d.pos].layer)!.to)
  d.ice[0].node = d.nodes.find((n) => n.id !== d.pos && n.id !== g.node && d.links.some((l) => (l.a === n.id && l.b === g.node) || (l.b === n.id && l.a === g.node)))!.id
  d.ice[0].intent = { t: 'chase', steps: 2, dmg: 8 }
  endTurn(d)
  assert.ok(!guest(d))
  assert.equal(d.goal.done, 0)
  const bed = d.nodes[deep(d)]
  assert.ok(bed.need === 1 && !bed.done)
  d.ice = []
  d.pos = bed.id
  assert.equal(work(d), null)
  assert.ok(guest(d))
})
test('A courier gives back what he took and never lands on the player', () => {
  for (let seed = 1; seed < 60; seed++) {
    const d = dive(seed, core, [], { stopa: 0 })
    const cache = d.nodes.find((n) => n.k === 'data')
    if (!cache) continue
    d.pos = cache.id
    const i = spawn(d, 'kuryr', d.nodes.find((n) => n.id && n.id !== cache.id)!.id)
    i.intent = { t: 'grab', node: cache.id, steps: 9 }
    endTurn(d)
    assert.ok(!d.ice.some((x) => x.node === d.pos), 'seed ' + seed)
    const e = dive(seed, core)
    const j = spawn(e, 'kuryr', e.nodes.find((n) => n.id && n.id !== cache.id)!.id)
    j.mem.pamet = 2
    j.mem.kapsa = 9
    ICE.kuryr.die!(e, j)
    assert.equal(e.loot.memories, 2)
    assert.equal(e.loot.money, 9)
  }
})
test('A transfer calls for company with every finished part', () => {
  const d = dive(6, { k: 'prenos', need: 3, done: 0 })
  d.pos = deep(d)
  endTurn(d)
  assert.equal(d.goal.done, 1)
  assert.ok(d.next.length >= 1)
})
test('Things from the platform work inside a dive', () => {
  const shadow = dive(8, core, [], { mods: ['v_lodicka'] })
  jump(shadow, jumps(shadow)[0].to)
  assert.deepEqual(shadow.decoys.map((x) => [x.node, x.hp, x.trail]), [[0, 7, true]])
  const from = shadow.pos
  jump(shadow, jumps(shadow).find((j) => j.to)!.to)
  assert.equal(shadow.decoys[0].node, from)

  const sword = dive(8, core, [{ k: 'mnozitel', node: 1 }], { mods: ['v_mec'] })
  sword.ice[0].node = jumps(sword)[0].to
  sword.ice[0].intent = { t: 'none' }
  sword.kryti = 9
  const hp = sword.ice[0].hp
  endTurn(sword)
  assert.equal(sword.ice[0].hp, hp - 9)

  const quiet = dive(8, core, [], { mods: ['v_prukaz'] })
  endTurn(quiet)
  endTurn(quiet)
  assert.equal(quiet.poplach, 0)
  endTurn(quiet)
  assert.equal(quiet.poplach, 1)

  const watch = dive(8, core, [{ k: 'ohar', node: 1 }], { mods: ['v_hodinky2'] })
  for (let i = 0; i < 3; i++) endTurn(watch)
  assert.equal(watch.turn, 4)
  assert.ok(watch.ice.every((i) => i.st.zmraz))

  const orange = dive(8, core, [], { mods: ['v_pomeranc'], stopa: 59 })
  orange.p.teplo = 5
  endTurn(orange)
  assert.equal(orange.stopa, 59 + 5 - 12)
})
