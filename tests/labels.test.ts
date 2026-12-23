import assert from 'node:assert/strict'
import test from 'node:test'
import { blocks, leash, middles, roomy, settle, spread, type Label, type Spot } from '../src/gfx/labels.ts'

const label = (x: number, y: number, wide = 86, high = 60): Label => ({ x, y, wide, high, under: y + 120, push: 0, drop: 0, way: '' })
/** A node with a small label under it, or without one. */
const spot = (x: number, y: number, o: Partial<Spot> = {}): Spot => ({ x, y, tags: { left: -20, right: 20, top: 24, bottom: 44 }, ...o })
const window = { width: 1440, floor: 600 }
const apart = (a: Label, b: Label) => Math.abs(b.x + b.push - a.x - a.push) >= (a.wide + b.wide) / 2 || a.y <= b.y - b.high || b.y <= a.y - a.high

test('A label keeps its place while nothing is behind it', () => {
  const a = label(500, 300)
  spread([a], [spot(500, 420), spot(700, 280)], window)
  assert.equal(a.push, 0)
  // Its upper edge reaches just under a node with no small label.
  spread([a], [spot(500, 215, { tags: undefined })], window)
  assert.equal(a.push, 0)
})
test('A label leaves the node behind it free and does not hop between the sides', () => {
  const a = label(500, 300)
  const behind = spot(500, 280)
  spread([a], [behind], window)
  assert.ok(Math.abs(a.push) >= a.wide / 2 + 20, `moved by ${a.push}`)
  const first = a.push
  // The camera breathes, the node moves by a few pixels to either side.
  for (const x of [503, 497, 505, 495]) {
    spread([a], [spot(x, 280)], window)
    assert.equal(Math.sign(a.push), Math.sign(first))
  }
})
test('A label never steps out of the window', () => {
  for (const x of [50, 340]) {
    const a = label(x, 300)
    spread([a], [spot(x, 280)], { width: 390, floor: 600 })
    assert.ok(a.x + a.push - a.wide / 2 >= 0 && a.x + a.push + a.wide / 2 <= 390)
    assert.ok(a.push, 'there is room on the other side')
  }
})
test('A label at the edge moves in even when nothing is behind it', () => {
  const [left, right] = [label(30, 300), label(1420, 300)]
  spread([left, right], [], window)
  assert.equal(left.x + left.push - left.wide / 2, 4)
  assert.equal(right.x + right.push + right.wide / 2, window.width - 4)
})
test('Where there is no room for everything, the node in reach goes first', () => {
  const a = label(400, 300)
  const row = [-90, -45, 0, 45, 90, 135].map((x) => spot(400 + x, 280, { near: x === 0 }))
  spread([a], row, { width: 844, floor: 330 })
  assert.ok(Math.abs(a.push) >= a.wide / 2 + 20, `moved by ${a.push}`)
})
test('With nodes on both sides the label hangs under its owner, or stands higher when the programs are there', () => {
  // A boss on an upright phone: the label is wide and there is no way around.
  const row = [50, 130, 195, 270, 350].map((x) => spot(x, 280, { near: true }))
  const a = label(117, 300, 130)
  spread([a], row, { width: 390, floor: 600 })
  assert.ok(a.drop > 0 && a.y + a.drop === a.under)
  const b = label(117, 300, 130)
  spread([b], row, { width: 390, floor: 400 })
  assert.ok(b.drop < 0 && !blocks([b], row), `moved by ${b.drop}`)
})
test('A label which stands still is in the way only of a node which has to be free', () => {
  const a = label(500, 300)
  assert.equal(blocks([a], [spot(500, 280)]), false)
  assert.equal(blocks([a], [spot(500, 280, { near: true })]), true)
  spread([a], [spot(500, 280, { near: true })], window)
  assert.equal(blocks([a], [spot(500, 280, { near: true })]), false)
})
test('Only a label which stands apart from its owner is tied to him', () => {
  const none = [0, 0, 0, 0]
  assert.deepEqual(leash(86, 30, 0), none)
  // On its right, on its left and high above.
  assert.deepEqual(leash(86, 103, 0), [-43, -8, 61, 172])
  assert.deepEqual(leash(86, -103, 0), [43, -8, 61, 8])
  assert.deepEqual(leash(86, 0, -50), [0, 0, 50, 90])
  // Under the feet of its owner it is close enough.
  assert.deepEqual(leash(86, 100, 90), none)
})
test('With buttons at one side and nodes at the other a label goes up, but not into the bar on top', () => {
  const button = { left: 480, right: 634, top: 215, bottom: 320 }
  const row = [spot(183, 245, { near: true }), spot(257, 240, { near: true }), spot(360, 208, { near: true })]
  const room = { width: 640, floor: 296, walls: [button] }
  const a = label(358, 252, 96, 46)
  spread([a], row, { ...room, roof: 60 })
  assert.ok(a.drop < 0 && a.y + a.drop <= 208 - 14, `moved by ${a.push} and ${a.drop}`)
  assert.equal(blocks([a], row), false)
  spread([a], row, { ...room, roof: 190 })
  assert.equal(a.drop, 0)
})
test('Labels keep out of the buttons which stand in the scene', () => {
  const button = { left: 560, right: 720, top: 230, bottom: 330 }
  const room = { width: 1440, floor: 340, walls: [button] }
  const clear = (a: Label) => a.x + a.push + a.wide / 2 <= button.left || a.x + a.push - a.wide / 2 >= button.right || a.y + a.drop <= button.top || a.y + a.drop - a.high >= button.bottom
  // The way to the right is shorter, but the button stands there.
  const a = label(500, 300)
  spread([a], [spot(485, 280)], room)
  assert.ok(a.push < 0 && clear(a), `moved by ${a.push}`)
  // Two labels step apart and the one next to the button has nowhere to go.
  const pair = [label(480, 300), label(505, 310)]
  spread(pair, [], room)
  assert.ok(pair.every(clear) && apart(pair[0], pair[1]), `moved by ${pair.map((p) => p.push)}`)
})
test('A label pushed back over a node by another one finds a different place', () => {
  const near = [spot(424, 188, { near: true }), spot(330, 218, { near: true }), spot(302, 218, { near: true })]
  const room = { width: 800, roof: 57, floor: 262, walls: [{ left: 628, right: 790, top: 160, bottom: 204 }] }
  const [vega, parazit] = [label(547, 172, 119, 52), label(424, 219, 96, 50)]
  spread([vega, parazit], near, room)
  assert.equal(blocks([vega, parazit], near), false)
  assert.ok(apart(vega, parazit) || parazit.y + parazit.drop <= vega.y + vega.drop - vega.high || vega.y + vega.drop <= parazit.y + parazit.drop - parazit.high, `at ${vega.push}, ${vega.drop} and ${parazit.push}, ${parazit.drop}`)
})
test('Labels one behind the other step apart', () => {
  const list = [label(600, 300), label(610, 330, 120), label(900, 300)]
  spread(list, [], window)
  assert.ok(apart(list[0], list[1]) && apart(list[1], list[2]))
  assert.equal(list[2].push, 0)
})
test('Small labels move to a free side when they would hide the next node, and do not hop to and fro', () => {
  const home = { left: -26, right: 26, top: 13, bottom: 31 }
  const node = (x: number, y: number, o: Partial<Spot> = {}): Spot => ({ x, y, home, ...o })
  const covers = (s: Spot, o: Spot) => s.x + s.tags!.left < o.x + 9 && s.x + s.tags!.right > o.x - 9 && s.y + s.tags!.top < o.y + 6 && s.y + s.tags!.bottom > o.y - 6
  const phone = { width: 390, floor: 430 }
  const alone = node(195, 300)
  settle([alone, node(195, 380)], phone)
  assert.deepEqual(alone.tags, home, 'nothing is in the way')
  // The nodes of a short phone stand 24 px one above the other.
  const [upper, lower] = [node(195, 300), node(195, 324, { near: true })]
  settle([upper, lower], phone)
  assert.ok(!covers(upper, lower), `stands ${upper.side}`)
  const side = upper.side
  // The camera breathes, the way becomes a little longer or shorter.
  for (const y of [330, 333, 328, 336]) {
    lower.y = y
    settle([upper, lower], phone)
    assert.equal(upper.side, side)
  }
  // Somebody aims a program, so nothing may move under the finger.
  lower.y = 380
  settle([upper, lower], phone, true)
  assert.equal(upper.side, side)
  settle([upper, lower], phone)
  assert.deepEqual(upper.tags, home)
})
test('Small labels stay in the window, over the programs and beside the buttons', () => {
  const home = { left: -80, right: -21, top: 5, bottom: 39 }
  const button = { left: 250, right: 382, top: 380, bottom: 420 }
  for (const [x, y] of [[30, 200], [195, 420], [370, 300], [330, 350], [40, 415]]) {
    const me: Spot = { x, y, home }
    settle([me], { width: 390, floor: 440, walls: [button] })
    const b = { left: x + me.tags!.left, right: x + me.tags!.right, top: y + me.tags!.top, bottom: y + me.tags!.bottom }
    assert.ok(b.left >= 4 && b.right <= 386 && b.bottom <= 440, `at ${x}, ${y} it stands ${me.side}`)
    assert.ok(b.right <= button.left || b.left >= button.right || b.bottom <= button.top || b.top >= button.bottom, `at ${x}, ${y} it lies over the button`)
  }
})
test('A warning over the whole width of a phone lowers the roof, a narrow one does not', () => {
  const heed = { left: 8, right: 382, top: 152, bottom: 206 }
  assert.equal(roomy(390, 90, 600, [heed]).roof, 209)
  assert.equal(roomy(1440, 90, 600, [heed]).roof, 90)
  assert.equal(roomy(390, 90, 600, [{ ...heed, top: 540, bottom: 590 }]).roof, 90, 'a bar at the bottom is no roof')
})
test('Buttons on links which cross or run close together do not lie over each other', () => {
  const cross: [{ x: number; y: number }, { x: number; y: number }][] = [
    [{ x: 0, y: 0 }, { x: 200, y: 60 }],
    [{ x: 0, y: 60 }, { x: 200, y: 0 }],
    [{ x: 0, y: 200 }, { x: 200, y: 200 }],
  ]
  const at = middles(cross).map((t, i) => cross[i][0].x + (cross[i][1].x - cross[i][0].x) * t)
  assert.ok(Math.abs(at[0] - at[1]) >= 30, `at ${at}`)
  // Nothing is near the last one, so it stays in the middle.
  assert.equal(at[2], 100)
})
