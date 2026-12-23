import assert from 'node:assert/strict'
import test from 'node:test'
import {
  KEYS,
  SPARE,
  calm,
  clone,
  collect,
  complete,
  endTurn,
  forecast,
  guest,
  haul,
  jump,
  jumps,
  locked,
  newDive,

  ready,
  spare,
  spawn,
  stroll,
  walkTo,
  work,
  wound,
} from '../src/core/index.ts'
import type { Dive, Goal, Setup } from '../src/core/index.ts'
import * as M from '../src/core/meta.ts'
import { ahead } from '../src/core/platform.ts'
import { route } from '../src/core/ice.ts'
import { encounter, network, place } from '../src/core/net.ts'
import { pick, rng } from '../src/core/rng.ts'
import { depart, describe, gift, grow, leaps, newRun, plunge, surface, tier, trace, travel, ways } from '../src/core/run.ts'
import { known, rewind } from '../src/core/undo.ts'
import { postcard } from '../src/view/postcard.ts'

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
const keys = (): Goal => ({ k: 'klice', need: KEYS + 3, done: 0 })
const mail = (): Goal => ({ k: 'posel', need: 2, done: 0 })

test('The core stays shut until both keys are found', () => {
  for (let seed = 1; seed < 60; seed++) {
    const d = dive(seed, keys())
    const held = d.nodes.filter((n) => n.k === 'klic')
    assert.equal(held.length, KEYS, 'seed ' + seed)
    const core = d.nodes.find((n) => n.k === 'jadro')!
    d.pos = core.id
    assert.ok(locked(d) && !ready(d, core))
    assert.ok(work(d), 'nothing comes out of a cage')
    for (const n of held) {
      d.takty = 3
      assert.ok(stroll(d, n.id).length, 'a key can always be reached')
      assert.equal(walkTo(d, n.id), null)
      assert.equal(work(d), null)
    }
    assert.ok(!locked(d) && ready(d, core))
    assert.equal(d.goal.done, KEYS)
    assert.equal(walkTo(d, core.id), null)
    for (let i = 0; i < 3; i++) {
      d.takty = 3
      assert.equal(work(d), null)
    }
    assert.ok(complete(d))
  }
})
/** Time goes on, but the night does not get worse and nobody else comes. */
function rest(d: Dive) {
  const alone = <T extends { k: string }>(list: T[]) => list.filter((x) => x.k === 'posel')
  Object.assign(d, { stopa: 0, poplach: 1, ice: alone(d.ice), next: alone(d.next) })
  endTurn(d)
}
test('Messengers run for the exit, wait for a free doorway and two stopped ones are enough', () => {
  for (let seed = 1; seed < 60; seed++) {
    const d = dive(seed, mail())
    const out = d.nodes.find((n) => n.k === 'vychod')!
    const first = d.nodes.find((n) => n.layer === 1)!
    const i = spawn(d, 'posel', first.id)
    // He goes along links and gets closer with every step.
    let steps = 0
    while (d.ice.includes(i) && steps++ < 14) {
      const from = i.node
      const next = route(d, i)
      assert.ok(next >= 0, `seed ${seed}: he knows the way`)
      const alarm = d.poplach
      Object.assign(d, { pos: 0, stopa: 0 })
      endTurn(d)
      if (d.ice.includes(i)) assert.ok(d.links.some((l) => (l.a === from && l.b === i.node) || (l.b === from && l.a === i.node)) || i.node === from)
      else {
        assert.equal(next, out.id, 'he left through the exit')
        assert.ok(d.poplach > alarm + 1, 'and told somebody')
      }
    }
    assert.ok(!d.ice.includes(i), `seed ${seed}: he gets there`)
    assert.equal(d.goal.done, 0)
    // The next one is announced at the entry. Whoever stands there only makes him wait.
    assert.ok(d.next.some((x) => x.k === 'posel' && x.node === 0))
    d.pos = 0
    for (let n = 0; n < 3; n++) rest(d)
    assert.ok(!d.ice.some((x) => x.k === 'posel'), 'the doorway is taken')
    d.pos = first.id
    rest(d)
    const second = d.ice.find((x) => x.k === 'posel')
    assert.ok(second, `seed ${seed}: he comes as soon as it is free`)
    wound(d, second, 999, 'rana', true)
    assert.equal(d.goal.done, 1)
    assert.ok(!complete(d))
    d.pos = out.id
    for (let n = 0; n < 3 && !d.ice.some((x) => x.k === 'posel'); n++) rest(d)
    wound(d, d.ice.find((x) => x.k === 'posel')!, 999, 'rana', true)
    assert.ok(complete(d))
  }
})
test('What a turn does to whoever walks behind is known in advance', () => {
  let lost = 0
  let hurt = 0
  for (let seed = 1; seed < 260; seed++) {
    const r = rng(seed)
    const act = 1 + (seed % 3)
    const net = network(r, act, 3, 'pasazer')
    const d = dive(seed, { k: 'pasazer', need: 2, done: 0 }, place(r, net, encounter(r, act, 1)), { ...net, act })
    const bed = d.nodes.find((n) => n.k === 'spac')!
    d.ice = d.ice.filter((i) => i.node !== bed.id)
    d.pos = bed.id
    if (work(d)) continue
    for (let turn = 0; turn < 5 && guest(d) && !d.result; turn++) {
      const ways = jumps(d).filter((j) => j.cost <= d.takty)
      // The number on a node which is one jump away has to be as good as the one for this place.
      const to = ways.length ? pick(r, ways).to : d.pos
      const there = forecast(d, to).guest
      if (to !== d.pos) jump(d, to)
      const f = forecast(d)
      assert.equal(there, f.guest, `seed ${seed}`)
      if (!guest(d)) {
        assert.equal(f.guest, undefined, 'they are out')
        break
      }
      const { hp } = guest(d)!
      endTurn(d)
      if (d.result) break
      const left = guest(d)?.hp ?? 0
      assert.equal(left, f.guest, `seed ${seed}, turn ${turn}`)
      if (!left) lost++
      else if (left < hp) hurt++
    }
  }
  assert.ok(lost > 20 && hurt > 20, `${lost} lost, ${hurt} hurt`)
})
test('In an empty network one step leads anywhere and one press picks up everything within reach', () => {
  for (let seed = 1; seed < 120; seed++) {
    const goal: Goal = seed % 3 ? { k: 'jadro', need: 4, done: 0 } : seed % 2 ? keys() : { k: 'vymaz', need: 3, done: 0 }
    const d = dive(seed, goal)
    assert.ok(calm(d))
    for (const n of d.nodes) {
      const x = clone(d)
      const path = stroll(x, n.id)
      if (n.id === x.pos) assert.equal(path.length, 0)
      else {
        assert.equal(path.at(-1), n.id)
        assert.equal(walkTo(x, n.id), null)
        assert.equal(x.pos, n.id)
        assert.equal(x.takty, d.takty, 'walking is free')
      }
    }
    // The promise on the button is exact.
    for (let turn = 0; turn < 12 && !d.result; turn++) {
      const before = JSON.stringify(d)
      const load = haul(d)
      assert.equal(JSON.stringify(d), before, 'looking changes nothing')
      if (!load.to.length) {
        endTurn(d)
        continue
      }
      const { takty } = d
      assert.equal(collect(d), null)
      assert.equal(takty - d.takty, load.cost)
      assert.ok(load.cost <= takty)
      assert.ok(!haul(d).to.length || d.takty === 0 || !calm(d), 'nothing within reach is left behind')
      if (!calm(d)) break
      endTurn(d)
    }
    if (calm(d)) assert.ok(complete(d), `seed ${seed}: a few presses finish the job`)
  }
})
test('A walk for the loot goes around the sensors, only the goal is worth waking one', () => {
  let around = 0
  for (let seed = 1; seed < 160; seed++) {
    const d = dive(seed, { k: 'jadro', need: 4, done: 0 })
    if (!d.nodes.some((n) => n.k === 'senzor')) continue
    const alarm = d.poplach
    const seen = d.nodes.filter((n) => n.k === 'senzor' && n.seen).length
    const { to } = haul(d)
    collect(d)
    const woken = d.nodes.filter((n) => n.k === 'senzor' && n.seen).length > seen
    if (!woken) around++
    else assert.ok(to.some((n) => d.nodes[n].k === 'jadro' || d.nodes[n].k === 'klic'), 'only for the goal')
    assert.ok(woken || d.poplach === alarm)
  }
  assert.ok(around > 20)
})
test('Collecting can be taken back like any other step', () => {
  for (let seed = 1; seed < 40; seed++) {
    const d = dive(seed, { k: 'jadro', need: 4, done: 0 })
    if (!haul(d).to.length) continue
    const old = clone(d)
    collect(d)
    if (!known(old, d)) continue
    rewind(d, old)
    assert.equal(d.pos, old.pos)
    assert.equal(d.takty, old.takty)
    assert.deepEqual(d.loot, old.loot)
  }
})
test('Help against a trace which is not there is paid in money', () => {
  assert.equal(spare(0, 10), 10 * SPARE)
  assert.equal(spare(7, 10), 3 * SPARE)
  assert.equal(spare(30, 10), 0)
  const run = newRun({ seed: 5, who: 'zero' })
  const { money } = run
  run.stopa = 4
  trace(run, -10)
  assert.equal(run.stopa, 0)
  assert.equal(run.money, money + 6 * SPARE)
  run.stopa = 40
  trace(run, -10)
  assert.equal(run.stopa, 30)
  assert.equal(run.money, money + 6 * SPARE)
  // Whoever reads the offer knows about it.
  assert.ok(!/\$/.test(describe('s-6', 20)))
  assert.ok(describe('s-6', 2).includes(`${4 * SPARE}\u00a0$`))
})
test('The first stops of a ride are four different jobs and every line starts easier than the last one ended', () => {
  for (let i = 0; i < 80; i++) {
    const run = newRun({ seed: i * 7919 + 1, who: 'zero' })
    const goals = run.map.filter((s) => s.col === 1).map((s) => s.goal)
    assert.equal(new Set(goals).size, goals.length, goals.join())
    assert.ok(!goals.includes('pasazer') || run.map.some((s) => s.guest), 'a sleeper has a name')
  }
  for (let col = 2; col <= 7; col++) assert.ok(grow(col) > grow(col - 1))
  const run = newRun({ seed: 3, who: 'koi' })
  for (const s of run.map.filter((s) => s.col === 1)) assert.equal(tier(s), 0)
})
test('The very first ride goes straight into a simple network and the gifts come after it', () => {
  for (let seed = 1; seed < 40; seed++) {
    const run = M.begin(M.freshMeta(), 'zero', 0, seed * 104729)
    assert.ok(run.first)
    plunge(run)
    assert.equal(run.stage, 'ponor')
    const d = run.dive!
    assert.equal(d.goal.k, 'jadro')
    assert.deepEqual(d.ice.map((i) => i.k).sort(), ['hlidka', 'ulomek'])
    assert.ok(!d.rule && !d.bet)
    assert.ok(run.gifts?.length)
    // Both ways out of the first network lead to the conductor.
    d.result = seed % 2 ? 'splneno' : 'utek'
    surface(run)
    if (seed % 2) depart(run)
    assert.equal(run.stage, 'dar')
    gift(run, 1)
    run.picks = []
    assert.equal(run.stage, 'mapa')
    assert.equal(run.gifts, undefined)
    assert.ok(ways(run).length)
    // From now on it is a ride like any other.
    assert.equal(travel(run, ways(run)[0]), null)
    plunge(run)
    assert.equal(run.path.length, 2)
  }
  const later = M.begin({ ...M.freshMeta(), rides: 1 }, 'zero', 0, 5)
  assert.ok(!later.first && later.stage === 'dar')
})
test('The ticket remembers every stop', () => {
  const run = newRun({ seed: 77, who: 'zero' })
  gift(run, 0)
  run.picks = []
  for (let i = 0; i < 6 && run.stage === 'mapa'; i++) {
    const to = i % 2 && leaps(run).length ? leaps(run)[0] : ways(run)[0]
    travel(run, to)
    if (run.dive) {
      run.dive.stopa = run.stopa + 5
      run.dive.result = 'splneno'
      surface(run)
    }
    run.letter = undefined
    run.picks = []
    run.finds = undefined
    depart(run)
    assert.equal(run.tale!.length, i + 1)
    assert.equal(run.tale!.at(-1)!.stopa, run.stopa)
    assert.equal(run.tale!.at(-1)!.k, run.map[run.at].k)
  }
  assert.ok(run.tale!.length > 3)
})
test('A finished ride fits into a few lines for somebody else', () => {
  const run = newRun({ seed: 9, who: 'echo', hard: 2, daily: '2026-12-03' })
  const stop = { k: 'server' as const, d: 'smycka' }
  run.tale = [
    { ...stop, act: 1, stopa: 0 },
    { ...stop, act: 1, stopa: 30 },
    { ...stop, act: 1, stopa: 74 },
    { ...stop, act: 2, stopa: 99 },
    { ...stop, act: 2, stopa: 100 },
  ]
  run.act = 2
  assert.equal(postcard(run, 404, 'https://x.cz/'), 'Ghostline, denní jízda 3. 12.\nEcho, výluka 2, konec na lince B\nA 🟩🟨🟧\nB 🟥⬛\nSkóre 404\nhttps://x.cz/')
  Object.assign(run, { won: true, daily: undefined, hard: 0 })
  assert.equal(postcard(run, 9, 'x').split('\n').slice(0, 2).join(), 'Ghostline, noční jízda,Echo, dojeto na konečnou')
  assert.ok(postcard(run, 9, 'x').includes('B 🟥🟥'))
})
test('There is always something within reach and it is really the nearest', () => {
  const meta = M.freshMeta()
  assert.deepEqual(ahead(meta).map((x) => x.k), ['postava', 'dar'])
  meta.seen = ['smycka', 'pasaz', 'konec']
  meta.memories = 1
  const light = ahead(meta)[0]
  assert.ok(light.k === 'svetlo' && light.have <= light.need)
  meta.memories = 99
  const now = ahead(meta)[0]
  assert.ok(now.k === 'svetlo' && now.have === now.need)
  assert.equal(M.canLight(meta, now.id), null)
  // Somebody on the platform waits for exactly this light, so it goes first.
  meta.people.oldrich = { heard: 1, ride: 0, at: 1 }
  const asked = ahead(meta)[0]
  assert.ok(asked.k === 'svetlo' && asked.id === 'smycka' && asked.for === 'oldrich')
})
test('Every jump stays on the links while somebody is watching', () => {
  const d = dive(4, keys(), [{ k: 'hlidka', node: 3 }])
  assert.ok(!calm(d))
  assert.deepEqual(stroll(d, 5), [])
  assert.equal(haul(d).to.length, 0)
  assert.ok(collect(d))
  const near = new Set(jumps(d).map((j) => j.to))
  for (const n of d.nodes) if (n.id && !near.has(n.id) && n.id !== d.pos) assert.ok(jump(clone(d), n.id))
})
