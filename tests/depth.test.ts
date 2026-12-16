import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, newGame, start, type Game } from '../src/game.ts'
import {
  adjacent,
  admit,
  canMove,
  coordinate,
  distance,
  dive,
  east,
  entryCount,
  floorCap,
  height,
  kits,
  leave,
  origin,
  prize,
  rescue,
  rivalPlan,
  scout,
  sectors,
  tileLabel,
  walk,
  width,
  type Floor,
  type Kit,
} from '../src/depth.ts'

function blank(kit: Kit = 'jump') {
  const g = newGame(77)
  assert.equal(dive(g, kit), null)
  const d = g.deep!.current!,
    f = d.floor
  f.tiles = f.tiles.map((_, i) => (east(i) ? 'gate' : 'void'))
  f.rival = 5
  f.trail = [5]
  return { g, d, f }
}

// The solver reads only the visible grid. It doesn't know the generator seed,
// use equipment, open the rescue menu, or count on picking up a battery.
function route(f: Floor) {
  const queue = [[origin]]
  const seen = new Set([origin])
  for (const path of queue) {
    const from = path.at(-1)!
    if (f.tiles[from] === 'gate') return path.slice(1)
    for (const to of adjacent(from)) {
      if (seen.has(to) || f.tiles[to] === 'wall' || f.tiles[to] === 'noise') continue
      queue.push([...path, to])
      seen.add(to)
    }
  }
  assert.fail('No visible safe path in ' + JSON.stringify(f))
}

test('1,920 seeded boards offer a safe visible route including every express sprint, sector and kit', () => {
  const seen = new Set<number>()
  const layouts = new Set<string>()
  for (const kit of Object.keys(kits) as Kit[]) {
    const g = newGame(42)
    for (let i = 1; i <= 128; i++) {
      const seed = Math.imul(i, 0x9e3779b9) >>> 0
      g.seed = seed
      g.ally = { botId: g.bots[i % 100].id, until: 500 }
      const before = g.money
      assert.equal(dive(g, kit), null)
      let previous = -1,
        cargo = 0
      for (let depth = 1; depth <= floorCap; depth++) {
        const d = g.deep!.current!,
          f = d.floor
        assert.equal(f.depth, depth)
        assert.equal(f.loot, cargo)
        assert.equal(f.player, origin)
        assert.equal(f.keys, 0)
        assert.notEqual(f.foe, g.ally.botId)
        assert.notEqual(previous, f.sector)
        previous = f.sector
        seen.add(f.sector)
        assert.equal(f.tiles.length, width * height)
        assert.equal(f.tiles[f.player], 'void')
        assert.equal(f.tiles[f.rival], 'void')
        assert.equal(f.tiles.filter((t) => t === 'gate').length, depth === 1 ? 5 : depth < 4 ? 2 : 1)
        assert.equal(f.tiles.filter((t) => t === 'safe').length, f.sector === 2 ? 2 : 1)
        assert.equal(f.tiles.filter((t) => t === 'key').length, 2)
        assert.equal(f.tiles.filter((t) => t === 'cell').length, f.sector === 4 ? 0 : f.sector === 3 ? 3 : 2)
        const moves = route(f)
        assert.equal(moves.length, depth === 1 ? 5 : depth < 4 ? 6 : 7)
        if (depth === 1) {
          assert.deepEqual(moves, [13, 14, 15, 16, 17])
          layouts.add(f.tiles.join())
        } else {
          assert.equal(f.tiles[17], 'wall')
          assert.ok(f.tiles.slice(13, 17).includes('wall'))
        }
        assert.ok(moves.length <= f.steps)
        for (const to of moves) {
          const expected = rivalPlan(g, f),
            before = f.rival
          assert.ok(canMove(d, to))
          assert.equal(walk(g, to), null)
          assert.equal(f.rival, expected === -1 ? before : expected)
          assert.notEqual(f.tiles[f.rival], 'wall')
        }
        assert.ok(east(f.player))
        assert.equal(g.money, before)
        assert.equal(entryCount(g), 2)
        cargo = f.loot
        if (depth !== floorCap) {
          const a = scout(g)!
          const express = (i + depth) % 2 === 0
          assert.equal(leave(g, express ? 'express' : 'lower'), null)
          const next = d.floor
          assert.equal(next.steps, express ? a.express : a.steps)
          assert.equal(next.sector, a.sector)
          assert.equal(next.foe, a.foe)
          assert.deepEqual(
            next.tiles.flatMap((t, j) => (t === 'gate' ? [coordinate(j)] : [])),
            a.exits,
          )
        } else {
          assert.equal(scout(g), null)
          assert.ok(leave(g, 'lower'))
          assert.ok(leave(g, 'express'))
          const awarded = prize(d)
          assert.equal(leave(g, 'cash'), null)
          assert.equal(g.money, before + awarded.money)
          assert.equal(g.deep!.result!.depth, 5)
        }
      }
      assert.equal(g.seed, seed)
      assert.equal(g.time, 0)
    }
    assert.equal(g.deep!.runs, 128)
    assert.equal(g.deep!.wins, 128)
  }
  assert.equal(seen.size, sectors.length)
  assert.equal(layouts.size, 128)
})

test('entry stays free, only the first breach per server earns a signal, and the reserve caps at eight', () => {
  const g = newGame(42)
  assert.equal(entryCount(g), 2)
  for (const [op, tokens] of [
    ['breach', 3],
    ['erase', 3],
    ['breach', 3],
  ] as const) {
    assert.equal(start(g, op, 'node-1'), null)
    advance(g, g.tasks[0].end - g.time)
    assert.equal(entryCount(g), tokens)
  }
  for (let i = 0; i < 20; i++) admit(g)
  assert.equal(entryCount(g), 8)
  const cash = g.money,
    rep = g.rep
  for (let i = 0; i < 12; i++) {
    assert.equal(dive(g, 'hold'), null)
    assert.equal(leave(g, 'quit'), null)
    assert.equal(g.deep!.result!.won, false)
  }
  assert.equal(g.money, cash)
  assert.equal(g.rep, rep)
  assert.equal(entryCount(g), 8)
  assert.equal(g.deep!.runs, 12)
})

test('illegal input, jumps, holds and premature settlement reject atomically', () => {
  const g = newGame(24)
  assert.ok(dive(g, 'constructor' as Kit))
  assert.ok(walk(g, 13))
  assert.ok(rescue(g))
  assert.ok(leave(g, 'cash'))
  assert.equal(g.deep, undefined)
  assert.equal(dive(g, 'jump'), null)
  const before = JSON.stringify(g)
  for (const bad of [12, 11, 7, -1, 30, 13.4, NaN, Infinity]) {
    assert.ok(walk(g, bad))
  }
  assert.ok(walk(g, 13, true))
  assert.ok(leave(g, 'lower'))
  assert.ok(leave(g, 'cash'))
  assert.ok(dive(g, 'hold'))
  assert.ok(rescue(g))
  assert.equal(scout(g), null)
  assert.equal(JSON.stringify(g), before)
  assert.deepEqual(adjacent(0), [1, 6])
  assert.deepEqual(adjacent(29), [23, 28])
  assert.equal(distance(5, 6), 6)
  assert.equal(coordinate(29), 'F5')
})

test('jump clears a shutter, charges only for landing and never skips into sealed exits', () => {
  const { g, d, f } = blank('jump')
  f.tiles[13] = 'wall'
  f.tiles[14] = 'cache'
  f.tiles[15] = 'noise'
  f.tiles[17] = 'wall'
  assert.ok(walk(g, 13))
  assert.ok(!canMove(d, 17))
  assert.equal(walk(g, 14), null)
  assert.equal(f.loot, 4)
  assert.equal(walk(g, 16), null)
  assert.equal(f.charges, 0)
  assert.equal(f.steps, 8)
  assert.equal(f.tiles[15], 'noise')
  assert.ok(walk(g, 17))
  assert.ok(walk(g, 14))
})

test('keys and vaults are consumed exactly once, preview values match loot and cashout cannot repeat', () => {
  const { g, d, f } = blank()
  const cash = g.money,
    rep = g.rep
  f.sector = 2
  f.depth = 3
  f.tiles[13] = 'safe'
  f.tiles[7] = 'key'
  assert.match(tileLabel(d, 13), /Klíč/)
  assert.equal(walk(g, 13), null)
  assert.equal(f.tiles[13], 'safe')
  assert.equal(walk(g, 7), null)
  assert.equal(f.keys, 1)
  assert.equal(tileLabel(d, 13), '+30')
  assert.equal(walk(g, 13), null)
  assert.equal(f.keys, 0)
  assert.equal(f.tiles[13], 'void')
  assert.equal(f.loot, 30)
  for (const i of [14, 13, 14, 15, 16, 17]) assert.equal(walk(g, i), null)
  g.upgrades.decoder = 8
  const quoted = prize(d)
  assert.equal(quoted.money, 30 * 14)
  assert.equal(leave(g, 'cash'), null)
  assert.ok(leave(g, 'cash'))
  assert.equal(g.money, cash + quoted.money)
  assert.equal(g.rep, rep + quoted.rep)
  assert.equal(g.deep!.best, quoted.money)
  assert.equal(g.deep!.earned, quoted.money)
  assert.equal(g.deep!.wins, 1)
  assert.equal(dive(g, 'shell'), null)
  assert.equal(g.deep!.result, undefined)
  assert.equal(g.deep!.current!.unit, 42)
})

test('hold stalls the rival twice for two turns. Intercepting the forecast tile gives the player priority', () => {
  const { g, f } = blank('hold')
  f.rival = 7
  f.trail = [7]
  f.tiles[13] = 'cache'
  assert.equal(rivalPlan(g, f), 13)
  assert.equal(walk(g, 13), null)
  assert.equal(f.rival, 13)
  assert.equal(f.loot, 4)
  assert.equal(f.stolen, 0)
  for (let n = 0; n < 2; n++) {
    assert.equal(walk(g, 14, true), null)
    assert.equal(f.freeze, 1)
    assert.equal(rivalPlan(g, f), -1)
    assert.ok(walk(g, 13, true))
    assert.equal(walk(g, 13), null)
    assert.equal(f.rival, 13)
    assert.equal(f.freeze, 0)
  }
  assert.equal(f.charges, 0)
  assert.ok(walk(g, 14, true))
  assert.equal(f.turn, 5)
})

test('rival cash settles once on descent, exit cuts power, failure forfeits only unbanked cargo', () => {
  const { g, f, d } = blank()
  const actor = g.bots.find((b) => b.id === f.foe)!
  const cash = actor.money,
    player = g.money
  f.rival = 3
  f.trail = [3]
  f.tiles[4] = 'cache'
  f.tiles[13] = 'cash'
  f.tiles[15] = 'cell'
  assert.equal(walk(g, 13), null)
  assert.equal(f.stolen, 4)
  assert.equal(actor.money, cash)
  assert.equal(walk(g, 14), null)
  assert.equal(f.steps, 3)
  assert.equal(tileLabel(d, 15), 'Vyp.')
  for (const i of [15, 16, 17]) assert.equal(walk(g, i), null)
  assert.equal(f.steps, 0)
  assert.ok(rescue(g))
  assert.equal(leave(g, 'lower'), null)
  assert.equal(actor.money, cash + 4 * d.unit)
  assert.equal(d.floor.loot, 2)
  assert.equal(leave(g, 'quit'), null)
  assert.equal(actor.money, cash + 4 * d.unit)
  assert.equal(g.money, player)
  assert.equal(g.deep!.earned, 0)
  assert.equal(g.deep!.result!.money, 0)
})

test('shell absorbs three faults. On the last step a live cell adds time before expiry', () => {
  const { g, d, f } = blank('shell')
  f.rival = 0
  f.freeze = 12
  f.sector = 3
  f.tiles.fill('noise', 13, 17)
  for (const i of [13, 14, 15]) {
    assert.equal(tileLabel(d, i), '+2')
    assert.equal(walk(g, i), null)
  }
  assert.equal(f.loot, 6)
  assert.equal(f.steps, 7)
  assert.equal(tileLabel(d, 16), '−2 tahy')
  assert.equal(walk(g, 16), null)
  assert.equal(f.steps, 4)
  f.tiles[15] = 'cell'
  f.steps = 1
  assert.equal(walk(g, 15), null)
  assert.equal(f.steps, 4)
})

test('exactly one rescue per expedition survives reload and descent. No signal ends the run immediately', () => {
  const { g, d, f } = blank()
  f.steps = 1
  assert.equal(walk(g, 13), null)
  assert.equal(f.steps, 0)
  assert.ok(walk(g, 14))
  assert.equal(rescue(g), null)
  assert.equal(entryCount(g), 1)
  assert.equal(f.steps, 4)
  assert.ok(rescue(g))
  for (const i of [14, 15, 16, 17]) assert.equal(walk(g, i), null)
  assert.equal(leave(g, 'lower'), null)
  assert.ok(d.rescued)
  const loaded = JSON.parse(JSON.stringify(g)) as Game
  for (const run of [g, loaded]) {
    const next = run.deep!.current!.floor
    next.steps = 1
    next.tiles[13] = 'void'
    assert.equal(walk(run, 13), null)
    assert.equal(run.deep!.current, undefined)
    assert.equal(run.deep!.result!.won, false)
    assert.equal(entryCount(run), 1)
    assert.ok(rescue(run))
    run.deep!.tokens = 0
    assert.equal(dive(run, 'hold'), null)
    run.deep!.current!.floor.steps = 1
    run.deep!.current!.floor.tiles[13] = 'void'
    assert.equal(walk(run, 13), null)
    assert.equal(run.deep!.current, undefined)
  }
  assert.deepEqual(loaded.deep, g.deep)
})

test('scouting does not reroll the floor. Express pays a premium on new cargo only and disables signals and cells', () => {
  const { g, d, f } = blank()
  f.tiles[13] = 'cache'
  for (const i of [13, 14, 15, 16, 17]) assert.equal(walk(g, i), null)
  const saved = JSON.stringify(g)
  const regular = JSON.parse(saved) as Game
  assert.deepEqual(scout(g), scout(g))
  assert.equal(JSON.stringify(g), saved)
  assert.equal(leave(regular, 'lower'), null)
  assert.equal(leave(g, 'express'), null)
  const a = regular.deep!.current!.floor,
    b = d.floor
  assert.deepEqual(a.tiles, b.tiles)
  assert.equal(a.foe, b.foe)
  assert.equal(b.loot, 4)
  assert.equal(b.steps, 6)
  b.sector = 1
  b.tiles[13] = 'cell'
  b.tiles[14] = 'cache'
  assert.equal(walk(g, 13), null)
  assert.equal(b.steps, 5)
  assert.equal(tileLabel(d, 14), '+24')
  assert.equal(walk(g, 14), null)
  assert.equal(b.loot, 4 + 24)
  b.steps = 1
  assert.equal(walk(g, 13), null)
  assert.equal(g.deep!.current, undefined)
  assert.ok(rescue(g))
  assert.equal(entryCount(g), 2)
  assert.equal(g.deep!.result!.won, false)
})

test('Převozník adds two moves to normal and express budgets without changing the route or package values', () => {
  const g = newGame(45),
    ordinary = newGame(45)
  g.role = 'Převozník'
  for (const run of [g, ordinary]) assert.equal(dive(run, 'jump'), null)
  for (let i = 1; i <= 5; i++) {
    const a = g.deep!.current!.floor,
      b = ordinary.deep!.current!.floor
    assert.deepEqual(a.tiles, b.tiles)
    assert.equal(a.steps, b.steps + 2)
    for (const move of route(a)) {
      assert.equal(walk(g, move), null)
      assert.equal(walk(ordinary, move), null)
    }
    assert.deepEqual(prize(g.deep!.current!), prize(ordinary.deep!.current!))
    for (const run of [g, ordinary])
      assert.equal(leave(run, i === 5 ? 'cash' : i % 2 === 0 ? 'express' : 'lower'), null)
  }
})
