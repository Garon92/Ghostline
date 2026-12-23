import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CARDS,
  ICE,
  MODS,
  RULES,
  SCRIPTS,
  cardBits,
  clone,
  endTurn,
  forecast,
  jumps,
  jump,
  newDive,
  plain,
  play,
  runScript,
  scriptTargets,
  targets,
  terms,
  glossary,
  choose,
  source,
  work,
  leave,
  complete,
} from '../src/core/index.ts'
import type { Dive } from '../src/core/index.ts'
import { answer, ride, think } from '../src/core/bot.ts'
import { arena, encounter, network, place } from '../src/core/net.ts'
import { fork, pick, rng, roll } from '../src/core/rng.ts'
import { describe, newRun, station, travel, ways } from '../src/core/run.ts'
import { districts } from '../src/world/districts.ts'
import { hackers } from '../src/world/hackers.ts'
import { letters } from '../src/world/letters.ts'
import { sites } from '../src/world/sites.ts'
import { echoes } from '../src/world/echoes.ts'

const who = ['zero', 'koi', 'panther', 'echo'] as const
function sample(seed: number, o: Partial<Parameters<typeof newDive>[0]> = {}): Dive {
  const r = rng(seed)
  const act = o.act ?? 1 + (seed % 3)
  const net = network(r, act, act === 1 ? 3 : 4, 'jadro')
  return newDive({
    seed,
    act,
    who: 'zero',
    deck: ['step', 'step', 'kryt', 'kryt', 'step', 'kryt'].map((k, i) => ({ id: i + 1, k, up: 0 })),
    stopa: 0,
    mods: [],
    goal: { k: 'jadro', need: 4, done: 0 },
    ...net,
    ice: place(r, net, encounter(r, act, 1)),
    ...o,
  })
}
/** Plays any legal move. It must never matter how silly the move is. */
function fumble(d: Dive, r: ReturnType<typeof rng>, moves: number) {
  for (let m = 0; m < moves && !d.result; m++) {
    if (d.ask.length) {
      answer(d)
      continue
    }
    const x = roll(r, 10)
    if (x < 5 && d.hand.length) {
      const c = pick(r, d.hand)
      const list = targets(d, c)
      if (list.length) play(d, c.id, pick(r, list))
    } else if (x < 8) {
      const j = jumps(d)
      if (j.length) jump(d, pick(r, j).to)
    } else if (x < 9 && source(d)) work(d)
    else endTurn(d)
  }
}
const sane = (d: Dive, label: string) => {
  for (const n of [d.stopa, d.kryti, d.takty, d.poplach, ...d.ice.flatMap((i) => [i.hp, i.armor]), ...Object.values(d.p)])
    assert.ok(Number.isFinite(n), label)
  assert.ok(d.stopa >= 0 && d.stopa <= 100, label)
  assert.equal(new Set([d.pos, ...d.ice.map((i) => i.node)]).size, d.ice.length + 1, label + ': one node, one body')
  assert.ok(d.hand.length <= 10, label)
}

test('Every program works in a real network and leaves a sane state', () => {
  const r = rng(77)
  for (const k of Object.keys(CARDS))
    for (const up of [0, 1])
      for (let s = 1; s <= 3; s++) {
        const def = CARDS[k]
        const d = sample(s * 31 + up, { who: def.who === '*' ? 'zero' : def.who })
        d.hand = [{ id: 900, k, up }, ...d.hand]
        d.takty = 5
        const list = targets(d, d.hand[0])
        if (list.length) assert.equal(play(d, 900, pick(r, list)), null, k)
        fumble(d, r, 20)
        sane(d, k)
      }
})
test('Every module, rule and kind of ICE survives a random dive', () => {
  const r = rng(5)
  for (const k of Object.keys(MODS)) {
    const d = sample(roll(r, 1e6), { mods: [k] })
    fumble(d, r, 60)
    sane(d, k)
  }
  for (const k of Object.keys(RULES)) {
    const d = sample(roll(r, 1e6), { rule: k })
    fumble(d, r, 60)
    sane(d, k)
  }
  for (const k of Object.keys(ICE)) {
    if (ICE[k].rank === 'boss') {
      const a = arena(r, k, 3)
      const d = sample(3, { act: 3, ...a, boss: k, goal: { k: 'boss', need: 1, done: 0 }, ice: [{ k, node: a.boss }] })
      fumble(d, r, 90)
      sane(d, k)
      continue
    }
    const net = network(r, 2, 4, 'jadro')
    const d = sample(roll(r, 1e6), { act: 2, ...net, ice: place(r, net, [k, 'ohar']) })
    fumble(d, r, 80)
    sane(d, k)
  }
})
test('Every script does something or says that it cannot', () => {
  for (const k of Object.keys(SCRIPTS))
    for (let s = 1; s < 6; s++) {
      const d = sample(s * 7)
      const t = scriptTargets(d, k)
      if (t.length) runScript(d, k, t[0])
      sane(d, k)
    }
})
test('The forecast shown to the player is exact', () => {
  const r = rng(11)
  let checked = 0
  for (let s = 1; s < 90; s++) {
    const d = sample(s * 13, { rule: pick(r, ['', ...Object.keys(RULES)]), mods: [pick(r, Object.keys(MODS))] })
    for (let turn = 0; turn < 5 && !d.result; turn++) {
      fumble(d, r, 4)
      if (d.result || d.ask.length) break
      const f = forecast(d)
      const c = clone(d)
      c.out = []
      const before = c.stopa
      endTurn(c)
      // The district may add its own trace only after the ICE phase, everything else has to match.
      const seen = c.out.map((e) => e.e).lastIndexOf('alarm')
      const added = c.out
        .slice(0, seen < 0 ? undefined : seen)
        .reduce((n, e) => n + (e.e === 'hurt' ? e.n : e.e === 'heal' ? -e.n : 0), 0)
      if (!f.caught && !f.saved) assert.equal(f.n, Math.max(-before, added), `seed ${s}`)
      checked++
      endTurn(d)
    }
  }
  assert.ok(checked > 150)
})
test('Looking ahead never changes the real dive', () => {
  const r = rng(17)
  const freeze = (d: Dive) => JSON.stringify({ ...d, out: null })
  let looked = 0
  for (const w of who)
    for (let s = 1; s < 14; s++) {
      const d = sample(s * 29 + w.length, { who: w, mods: [pick(r, Object.keys(MODS))] })
      // This one draws and then changes the price of what is in hand.
      d.hand = [{ id: 9000, k: 'dvojrychlost', up: 0 }, ...d.hand.slice(0, 5)]
      d.takty = 9
      fumble(d, r, 3)
      if (d.result || d.ask.length) continue
      const before = freeze(d)
      forecast(d)
      think(d, [])
      for (const c of d.hand) {
        for (const t of targets(d, c).slice(0, 3)) {
          const x = clone(d)
          if (play(x, c.id, t)) continue
          while (x.ask.length) if (choose(x, x[x.ask[0].from].slice(0, x.ask[0].n).map((y) => y.id))) x.ask.shift()
          if (!x.result) {
            endTurn(x)
            fumble(x, rng(s), 4)
          }
          looked++
        }
      }
      assert.equal(freeze(d), before, `${w}, seed ${s}`)
    }
  assert.ok(looked > 100, String(looked))
})
test('A dive restored from a save continues with the same future', () => {
  const a = sample(41)
  fumble(a, rng(3), 25)
  const b = JSON.parse(JSON.stringify(a)) as Dive
  fumble(a, rng(9), 60)
  fumble(b, rng(9), 60)
  a.out = b.out = null
  assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)))
})
test('Leaving early drops the loot and the goal can be finished', () => {
  const d = sample(8)
  d.loot.money = 30
  assert.equal(leave(d), null)
  assert.equal(d.result, 'utek')
  assert.equal(d.loot.money, 0)
  const e = sample(9)
  e.pos = e.nodes.find((n) => n.k === 'jadro')!.id
  e.ice = []
  for (let i = 0; i < 3; i++) assert.equal(work(e), null)
  assert.match(work(e) ?? '', /takt/, 'three takts, three parts')
  endTurn(e)
  e.ice = []
  assert.equal(work(e), null)
  assert.ok(complete(e))
  leave(e)
  assert.equal(e.result, 'splneno')
})
test('A choice asked by a program waits for a valid answer', () => {
  const d = sample(4, { who: 'echo' })
  d.hand = [{ id: 900, k: 'nahravka', up: 1 }, { id: 901, k: 'step', up: 1 }]
  assert.equal(play(d, 900), null)
  assert.equal(d.ask.length, 1)
  assert.match(play(d, 901, d.ice[0].uid) ?? '', /vyber/i)
  assert.match(choose(d, [12345]) ?? '', /není/)
  assert.equal(choose(d, [901]), null)
  endTurn(d)
  assert.ok(d.result || d.hand.some((c) => c.k === 'step' && c.cost === 0 && c.eth))
})
test('Texts use every number and only known terms', () => {
  for (const [k, c] of Object.entries(CARDS))
    for (const up of [0, 1]) {
      const text = plain(cardBits({ k, up }))
      assert.ok(!/[{}*]|undefined|NaN/.test(text), k + ': ' + text)
      const used = new Set([...c.text.matchAll(/\{[zk]?(\d)/g)].map((m) => Number(m[1])))
      for (const i of used) assert.ok(c.n?.[i], k + ' number ' + i)
      if (c.type !== 'smeti') for (let i = 0; i < (c.n?.length ?? 0); i++) assert.ok(used.has(i) || ['zkratky', 'koren', 'odposlech', 'prazdna'].includes(k), `${k} hides number ${i}`)
      for (const m of c.text.matchAll(/\*([^*]+)\*/g)) assert.ok(terms('*' + m[1] + '*').length, `${k}: ${m[1]}`)
    }
  for (const s of Object.values(SCRIPTS)) for (const m of s.text.matchAll(/\*([^*]+)\*/g)) assert.ok(terms('*' + m[1] + '*').length)
  for (const t of Object.values(glossary)) assert.ok(t.text.length > 10)
})
test('The world is complete and every reference exists', () => {
  assert.equal(districts.length, 29)
  assert.equal(letters.length, 29)
  assert.equal(hackers.length, 100)
  for (const d of districts) {
    assert.ok(d.id === 'konec' || RULES[d.rule], d.id)
    assert.ok(MODS[d.mod], d.mod)
    for (const k of d.cards) assert.ok(CARDS[k], k)
    assert.ok(echoes[d.id])
    assert.equal(sites[d.id].length, 16)
  }
  for (const l of letters) for (const code of [...l.a, ...l.b]) assert.ok(!/undefined|NaN/.test(describe(code)) && describe(code), l.id + ' ' + code)
})
test('Maps always lead from the first column to the end station', () => {
  for (let seed = 1; seed < 120; seed++) {
    const run = newRun({ seed, who: who[seed % 4] })
    run.stage = 'mapa'
    const kinds = new Set(run.map.map((s) => s.k))
    for (const k of ['elita', 'trh', 'vysilani', 'utociste', 'depo', 'boss']) assert.ok(kinds.has(k as 'boss'), `${seed} ${k}`)
    for (const s of run.map) {
      if (s.k !== 'boss') assert.ok(s.next.length, 'no dead end')
      if (s.col > 1) assert.ok(run.map.some((x) => x.next.includes(s.id)), 'no orphan')
      for (const n of s.next) assert.equal(run.map[n].col, s.col + 1)
    }
    const r = fork(seed, 'test')
    for (let i = 0; i < 9; i++) {
      const w = ways(run)
      if (!w.length) break
      travel(run, pick(r, w))
      run.stage = 'mapa'
      run.picks = []
    }
    assert.equal(station(run)?.k, 'boss')
  }
})
test('Whole rides end, whatever the character', { timeout: 60_000 }, () => {
  for (const [i, w] of who.entries()) {
    const { run } = ride(newRun({ seed: 4242 + i, who: w }))
    assert.equal(run.stage, 'konec', w)
    assert.ok(run.stats.dives > 2)
    assert.ok(run.stopa >= 0 && run.stopa <= 100)
  }
})
