// Shared by the scenes and by the drawings, so it must not import three.js.

export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}
/** A label standing with the middle of its lower edge on the point x, y, right above the head of its owner. */
export interface Label {
  x: number
  y: number
  wide: number
  high: number
  /** The same point when the label hangs under the feet instead, the way out where nodes stand close together. */
  under: number
  /** How far it had to step aside and down. */
  push: number
  drop: number
  /** Where it stepped the last time. It stays there while it can, so it does not hop to and fro. */
  way: string
}
export interface Spot {
  x: number
  y: number
  /** Where the small labels of the node lie, measured from its middle. */
  tags?: Box
  /** Where the style sheet puts them, and the side they had to move to, see `settle`. */
  home?: Box
  side?: string
  /** The player may go there right now, so it stays free even where there is no room for all. */
  near?: boolean
}
export interface Room {
  width: number
  /** The highest place for an upper edge and the lowest one for a lower edge: the bar on top and the programs. */
  roof?: number
  floor: number
  /** Buttons standing in the scene. Nothing may go under them. */
  walls?: Box[]
}
/** The place in which labels may stand. What lies over the whole width at the top, like a warning on a phone, lowers the roof. */
export function roomy(width: number, roof: number, floor: number, walls: Box[] = []): Required<Room> {
  const wide = walls.filter((b) => b.right - b.left > width * 0.8 && b.top < floor / 2).map((b) => b.bottom + 3)
  return { width, roof: Math.max(roof, ...wide), floor, walls }
}
/** A node with a small label on its right side needs this much room there. */
export const TAGGED = 74
/** A label further away would no longer belong to its owner. */
const FAR = 136
const UP = 90

/** The place for the pointer in the middle of a node. */
const middle = (s: Spot): Box => ({ left: s.x - 24, right: s.x + 24, top: s.y - 14, bottom: s.y + 14 })
/** What a node keeps for itself: its middle and its small labels. */
const taken = (s: Spot): Box[] => {
  const t = s.tags
  return t && t.right > t.left ? [middle(s), { left: s.x + t.left - 3, right: s.x + t.right + 3, top: s.y + t.top, bottom: s.y + t.bottom }] : [middle(s)]
}
/** How far to both sides a label may go where it stands now: to the edge of the window or to the nearest button. */
function reach(a: Label, room: Room): [number, number] {
  const [x, y] = [a.x + a.push, a.y + a.drop]
  let [from, to] = [6, room.width - 6]
  for (const b of room.walls ?? []) {
    if (y <= b.top || y - a.high >= b.bottom) continue
    if (2 * x < b.left + b.right) to = Math.min(to, b.left - 4)
    else from = Math.max(from, b.right + 4)
  }
  return [Math.max(-FAR, from + a.wide / 2 - a.x), Math.min(FAR, to - a.wide / 2 - a.x)]
}
const common = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
const moved = (s: Spot, b: Box): Box => ({ left: s.x + b.left, right: s.x + b.right, top: s.y + b.top, bottom: s.y + b.bottom })
/** The visible top of a node, so much of it has to stay uncovered. */
const top = (s: Spot): Box => ({ left: s.x - 13, right: s.x + 13, top: s.y - 9, bottom: s.y + 9 })
/** Small labels stay where the style sheet put them. Where they would cover another node or its labels, they move
    to another side of their own one. `hold` leaves everybody on the side where he is. */
export function settle(spots: Spot[], { width, roof = 0, floor, walls = [] }: Room, hold = false) {
  const mine = spots.filter((s) => s.home && s.home.right > s.home.left)
  const at = (s: Spot, side = ''): Box => {
    const { left, right, top, bottom } = s.home!
    if (!side) return s.home!
    const [wide, high] = [right - left, bottom - top]
    const x = side.endsWith('right') ? 21 : side.endsWith('left') ? -21 - wide : Math.max(4 - s.x, Math.min(width - 4 - wide - s.x, -wide / 2))
    const y = side === 'under' ? 13 : side === 'over' ? -13 - high : side.startsWith('low') ? 5 : -high / 2
    return { left: x, right: x + wide, top: y, bottom: y + high }
  }
  for (const s of spots) s.tags = mine.includes(s) ? at(s, s.side) : undefined
  if (hold) return
  const cost = (s: Spot, side: string) => {
    const b = moved(s, at(s, side))
    // Home is the best place and moving to and fro is worse than staying.
    let n = (side ? 40 : 0) - (side === (s.side ?? '') ? 30 : 0) + (Math.max(0, 4 - b.left, b.right + 4 - width) + Math.max(0, b.bottom - floor, roof - b.top)) * 50
    for (const o of spots) if (o !== s) n += common(b, top(o)) * (o.near ? 4 : 2) + (o.tags ? common(b, moved(o, o.tags)) : 0)
    for (const w of walls) n += common(b, w) * 3
    return n
  }
  for (let pass = 0; pass < 3; pass++)
    for (const s of mine) {
      const list = ['', 'under', 'right', 'left', 'low right', 'low left', 'over'].map((side) => ({ side, n: cost(s, side) }))
      s.side = list.reduce((a, b) => (b.n < a.n ? b : a)).side
      s.tags = at(s, s.side)
    }
}
/** Lowest edge of a node with everything it carries. */
export const below = (s: Spot) => Math.max(...taken(s).map((b) => b.bottom))
/** How far a label at the edge has to move so that all of it stands in the window. */
const inside = (a: Label, room: Room) => Math.max(0, 4 + a.wide / 2 - a.x) || Math.min(0, room.width - 4 - a.wide / 2 - a.x)
/** The nearest free place in one direction, or nothing. */
function step(a: Label, y: number, boxes: Box[], side: number, room: Room) {
  if (y > room.floor) return
  const [left, right] = [a.x - a.wide / 2, a.x + a.wide / 2]
  const rows = boxes.filter((b) => y > b.top && y - a.high < b.bottom)
  let push = inside(a, room)
  for (let i = 0; i < 5; i++) {
    const hit = rows.filter((b) => left + push < b.right - 0.5 && right + push > b.left + 0.5)
    if (!hit.length) return Math.abs(push) <= FAR && left + push > 3 && right + push < room.width - 3 ? push : undefined
    if (!side) return
    push = side > 0 ? Math.max(...hit.map((b) => b.right)) - left : Math.min(...hit.map((b) => b.left)) - right
  }
}
/** How far up the nearest free place straight above is, or nothing. */
function lift(a: Label, boxes: Box[], room: Room) {
  const x = a.x + inside(a, room)
  const column = boxes.filter((b) => x - a.wide / 2 < b.right - 0.5 && x + a.wide / 2 > b.left + 0.5)
  let y = a.y
  for (let i = 0; i < 5; i++) {
    const hit = column.filter((b) => y > b.top && y - a.high < b.bottom)
    if (!hit.length) return y - a.high >= (room.roof ?? 0) && a.y - y <= UP ? y - a.y : undefined
    y = Math.min(...hit.map((b) => b.top))
  }
}
const ways = [
  { way: '', side: 0 },
  { way: 'right', side: 1 },
  { way: 'left', side: -1 },
  { way: 'under', side: 0, down: 80 },
  { way: 'under right', side: 1, down: 80 },
  { way: 'under left', side: -1, down: 80 },
]
/** Whether a label, where it stands now, covers a node which has to stay free. */
export function blocks(list: Label[], spots: Spot[]) {
  const near = spots.filter((s) => s.near).flatMap(taken)
  return list.some((a) => {
    const [x, y] = [a.x + a.push, a.y + a.drop]
    return near.some((b) => Math.min(x + a.wide / 2, b.right) - Math.max(x - a.wide / 2, b.left) > 4 && Math.min(y, b.bottom) - Math.max(y - a.high, b.top) > 4)
  })
}
/** A thin line from a label which had to step aside to the head of its owner: where it begins, seen from the middle of
    the lower edge, how long it is and how many degrees it turns. */
export function leash(wide: number, push: number, drop: number): [x: number, y: number, long: number, turn: number] {
  const x = Math.max(-wide / 2, Math.min(wide / 2, 0 - push))
  const y = drop < -4 ? 0 : -8
  const [across, down] = [-push - x, -drop - y]
  const long = Math.hypot(across, down)
  return drop > 4 || long < 14 ? [0, 0, 0, 0] : [Math.round(x), y, Math.round(long), Math.round((Math.atan2(down, across) * 180) / Math.PI)]
}
/** Tells a value to the style sheet, but only when it has really changed. */
export function note(el: HTMLElement, name: string, value: string) {
  if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value)
}
export function tie(el: HTMLElement, ...at: Parameters<typeof leash>) {
  const [x, y, long, turn] = leash(...at)
  note(el, '--tie', `translate(${x}px, ${y}px) rotate(${turn}deg)`)
  note(el, '--tie-long', long + 'px')
}
/** Where the style sheet puts an element, measured from the point it hangs on. What `shift` has added does not count,
    it may still be on its way. */
export function homeOf(el: HTMLElement): Box {
  const { e, f } = new DOMMatrixReadOnly(getComputedStyle(el).transform)
  const [left, top] = [el.offsetLeft + e, el.offsetTop + f]
  return { left, right: left + el.offsetWidth, top, bottom: top + el.offsetHeight }
}
/** Draws the small labels of a node where `settle` has put them. */
export function shift(el: HTMLElement, { home, tags }: Spot, last: [number, number] = [0, 0]): [number, number] {
  if (!home || !tags) return last
  const next: [number, number] = [Math.round(tags.left - home.left), Math.round(tags.top - home.top)]
  if (next[0] !== last[0] || next[1] !== last[1]) el.style.translate = `${next[0]}px ${next[1]}px`
  return next
}
/** Finds a label the nearest place where it covers nothing. With less and less room it gives way only to what is in reach,
    and in the end only to the nodes themselves. */
function place(a: Label, spots: Spot[], walls: Box[], room: Room, last: string) {
  const near = spots.filter((s) => s.near)
  const rings = [spots.flatMap(taken), near.flatMap(taken), near.map(middle)].map((boxes) => [...boxes, ...walls])
  for (const boxes of rings) {
    const best = ways
      .map((w) => ({ ...w, push: step(a, w.down ? a.under : a.y, boxes, w.side, room) }))
      .filter((w) => w.push !== undefined)
      .map((w) => ({ ...w, cost: Math.abs(w.push!) + (w.down ?? 0) - (w.way && w.way === last ? 30 : 0) }))
      .sort((p, q) => p.cost - q.cost)[0]
    if (best) {
      a.way = best.way
      a.push = best.push!
      a.drop = best.down ? a.under - a.y : 0
      return
    }
    // Up only when nothing else is left, a label high above the head could belong to somebody behind.
    const up = boxes === rings[0] ? undefined : lift(a, boxes, room)
    if (up !== undefined) {
      a.way = 'over'
      a.push = inside(a, room)
      a.drop = up
      return
    }
  }
}
const edges = (a: Label): Box => ({ left: a.x + a.push - a.wide / 2 - 4, right: a.x + a.push + a.wide / 2 + 4, top: a.y + a.drop - a.high, bottom: a.y + a.drop })
/** Labels leave the nodes behind them free and those which would lie over each other step apart. */
export function spread(list: Label[], spots: Spot[], room: Room) {
  const walls = (room.walls ?? []).map((b) => ({ left: b.left - 4, right: b.right + 4, top: b.top - 3, bottom: b.bottom + 3 }))
  const last = list.map((a) => a.way)
  for (const [i, a] of list.entries()) {
    a.way = ''
    a.push = inside(a, room)
    a.drop = 0
    place(a, spots, walls, room, last[i])
  }
  for (let pass = 0; pass < 5; pass++)
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = list[i].x + list[i].push <= list[j].x + list[j].push ? [list[i], list[j]] : [list[j], list[i]]
        const over = (a.wide + b.wide) / 2 + 4 - (b.x + b.push - a.x - a.push)
        const [low, high] = [a.y + a.drop, b.y + b.drop]
        if (over <= 0 || Math.min(low, high) - Math.max(low - a.high, high - b.high) < 3) continue
        a.push = Math.max(reach(a, room)[0], a.push - over / 2)
        b.push = Math.min(reach(b, room)[1], b.push + over / 2)
      }
  // Stepping apart may have pushed somebody back over a node, so he looks for a place where the others are not either.
  for (const [i, a] of list.entries()) if (blocks([a], spots)) place(a, spots, [...walls, ...list.filter((b) => b !== a).map(edges)], room, last[i])
}
interface Point {
  x: number
  y: number
}
/** Where along each link its button stands: in the middle, or a bit further where it would lie over another one. */
export function middles(links: [Point, Point][], gap = 34): number[] {
  const at = ([a, b]: [Point, Point], t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  const taken: Point[] = []
  const pick = (link: [Point, Point], i: number) => {
    const free = (t: number) => {
      const me = at(link, t)
      return Math.min(...taken.map((p, j) => (j === i ? gap : Math.hypot(p.x - me.x, p.y - me.y))), gap)
    }
    const best = [0.5, 0.44, 0.56, 0.38, 0.62, 0.32, 0.68, 0.26, 0.74, 0.2, 0.8].reduce((p, q) => (free(q) > free(p) ? q : p))
    taken[i] = at(link, best)
    return best
  }
  // Who came first did not know about the others, so everybody looks around a few more times.
  let list = links.map(pick)
  for (let round = 0; round < 7; round++) list = links.map(pick)
  return list
}
