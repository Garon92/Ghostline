import { useLayoutEffect, useRef } from 'react'
import './nightscape.css'

type MapPoint = { x: number; y: number }
type XY = [number, number]
type Surface = CanvasRenderingContext2D
type Tint = string | CanvasGradient
type Flyover = { x: number; y: number; span: number; end: number; rail: boolean }
type Lamp = { x: number; y: number; delay: number }
type Lot = { u: number; v: number; a: number; b: number; h: number; landmark: boolean }

// World axes follow the two street directions. Positive z is vertical elevation.
const pitch = 0.455
const block = 76
const ice = '#6fecff'
const sodium = '#ffb759'
const beacon = '#ff4b3b'

function randomStream(seed: number) {
  let n = seed >>> 0
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0
    return n / 4294967296
  }
}
function line(c: Surface, a: XY, b: XY, color: string, width = 1) {
  c.beginPath()
  c.moveTo(...a)
  c.lineTo(...b)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function shape(c: Surface, vertices: XY[], color: Tint) {
  c.beginPath()
  for (const [x, y] of vertices) c.lineTo(x, y)
  c.closePath()
  c.fillStyle = color
  c.fill()
}
function glow(c: Surface, x: number, y: number, r: number, color: string, strength: number, squash = 1) {
  c.save()
  c.translate(x, y)
  c.scale(1, squash)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, color)
  g.addColorStop(0.4, color + '5b')
  g.addColorStop(1, color + '00')
  c.globalAlpha *= strength
  c.fillStyle = g
  c.fillRect(-r, -r, r * 2, r * 2)
  c.restore()
}
function light(c: Surface, x: number, y: number, color: string, width = 1.5) {
  c.fillStyle = color
  c.fillRect(x - width / 2, y - 0.65, width, 1.3)
}
function fade(c: Surface, length: number, from: string, to: string) {
  const g = c.createLinearGradient(0, 0, 0, length)
  g.addColorStop(0, from)
  g.addColorStop(1, to)
  return g
}

// Facades are painted in their own local coordinates. The two sides of each
// roof share a window rhythm and floor heights, but face different light.
function facade(
  c: Surface,
  rand: () => number,
  x: number,
  y: number,
  w: number,
  h: number,
  dir: number,
  style: number,
  tint: string,
  bright: boolean,
) {
  c.save()
  c.transform(dir, pitch, 0, 1, x, y)
  const lit = dir === 1
  c.fillStyle = fade(
    c,
    h,
    lit ? (bright ? '#254150' : '#162936') : bright ? '#122331' : '#0b1722',
    lit ? '#07101b' : '#030810',
  )
  c.fillRect(0, 0, w, h)
  const step = style === 0 ? 4.8 : style === 1 ? 6.5 : 5.7
  const story = style === 2 ? 6.5 : 4.7
  const rows = Math.floor((h - 4) / story)
  const columns = Math.max(1, Math.floor((w - 3) / step))
  const span = (w - 3) / columns
  const warmth = rand() > 0.66
  for (let j = 0; j < columns; j++) {
    const offset = 1.5 + span * j
    c.globalAlpha = 1
    if (style === 1 || j % 3 === 0) {
      c.fillStyle = style === 1 ? '#030a13b8' : '#02091460'
      c.fillRect(offset, 0, style === 1 ? span * 0.82 : 1, h)
    }
    const empty = rand() < 0.16
    for (let i = 0; i < rows; i++) {
      const v = 3 + i * story
      const chance = rand()
      const on = !empty && chance < (style === 2 ? 0.19 : 0.134)
      if (!on && chance > 0.6) continue
      c.fillStyle = on ? (warmth && rand() > 0.32 ? sodium : tint) : chance > 0.28 ? '#020a11' : '#6199af'
      c.globalAlpha = on ? 0.43 + rand() * 0.55 : chance > 0.28 ? 0.6 : 0.18
      c.fillRect(offset + 0.45, v, style === 1 ? 1.35 : span - 1.6, style === 2 ? 1.3 : 2.05)
    }
  }
  c.globalAlpha = 1
  if (style !== 1) {
    for (let y = 2; y < h - 5; y += story * (style === 2 ? 1 : 4)) {
      c.fillStyle = style === 2 ? '#02091499' : '#080f18c2'
      c.fillRect(0, y, w, 1.1)
    }
  }
  if (h > 40) {
    const spine = rand() > 0.55 ? 3 : w - 6
    c.fillStyle = '#06101b'
    c.fillRect(spine, 0, 3.8, h)
    c.fillStyle = '#55708075'
    c.fillRect(spine, 0, 0.7, h)
    if (rand() < 0.43) {
      const size = h * (0.12 + rand() * 0.45)
      const value = rand() > 0.79 ? sodium : tint
      c.fillStyle = value + '28'
      c.fillRect(spine - 0.8, 4, 5, size)
      c.fillStyle = value + 'cb'
      c.fillRect(spine + 1, 4, 1.2, size)
      for (let y = 10; y < size; y += 6) {
        c.fillStyle = '#092236'
        c.fillRect(spine + 1, y, 1.3, 1)
      }
    }
  }
  if (bright || rand() < 0.15) {
    c.fillStyle = tint + (lit ? '9e' : '56')
    c.fillRect(0, 1, w, 0.8)
    c.fillStyle = tint + '26'
    c.fillRect(0, 2, w, 2)
  }
  c.fillStyle = lit ? '#6da4b480' : '#44607554'
  c.fillRect(0, 0, 0.7, h)
  c.fillStyle = '#040911'
  c.fillRect(w - 1.2, 0, 1.2, h)
  c.restore()
}

function city(c: Surface, w: number, h: number, phase: number, points: MapPoint[]) {
  const finish = randomStream(0x182fe + phase * 919)
  const rand = randomStream(0x4821e3 + phase * 1103515245)
  // The waterfront, mills and transmission districts have their own skyline.
  const port = [2, 4, 19, 21].includes(phase)
  const mills = [8, 16, 17].includes(phase)
  const aerials = [3, 10, 14, 25, 28].includes(phase)
  const towers = [1, 6, 11, 18, 24].includes(phase)
  const bank = port ? 94 : mills ? 41 : towers ? 48 : 60
  const atmosphere = mills ? '#663c38' : phase === 13 ? '#125855' : phase === 27 ? '#504360' : '#1b5366'
  const midX = w * 0.5 + (rand() - 0.5) * 35
  const midY = h * (0.53 + rand() * 0.09)
  const reflected = phase % 2 === 1
  const riverLight = port ? '#246f82' : '#275970'
  const lamps: Lamp[] = []
  const bridges: Flyover[] = []
  function p(u: number, v: number, z = 0): XY {
    return [midX + u - v, midY + pitch * (u + v) - z]
  }
  function slab(u: number, v: number, a: number, b: number, z: number, color: Tint) {
    shape(c, [p(u, v, z), p(u + a, v, z), p(u + a, v + b, z), p(u, v + b, z)], color)
  }
  // Small unlit prisms form service cores, rooftop plant and bridge piers.
  function box(u: number, v: number, a: number, b: number, z: number, rise: number, roof = '#1c3441') {
    const top = z + rise
    shape(c, [p(u, v + b, z), p(u + a, v + b, z), p(u + a, v + b, top), p(u, v + b, top)], '#0e202e')
    shape(c, [p(u + a, v, z), p(u + a, v + b, z), p(u + a, v + b, top), p(u + a, v, top)], '#030913')
    slab(u, v, a, b, top, roof)
    line(c, p(u, v, top), p(u, v + b, top), '#65879b88', 0.7)
  }
  function tower(
    u: number,
    v: number,
    a: number,
    b: number,
    z: number,
    rise: number,
    tint: string,
    style: number,
    bright = false,
  ) {
    const top = z + rise
    facade(c, rand, ...p(u, v + b, top), a, rise, 1, style, tint, bright)
    facade(c, rand, ...p(u + a, v, top), b, rise, -1, style, tint, bright)
    slab(u, v, a, b, top, bright ? '#2c4958' : '#233847')
    slab(u + 1.5, v + 1.5, a - 3, b - 3, top, bright ? '#172b39' : '#0f1c29')
    line(c, p(u, v + b, top), p(u + a, v + b, top), '#7797a59e', 0.7)
    line(c, p(u, v, top), p(u, v + b, top), bright ? '#a2edfa' : '#57899aa8', 0.8)
    line(c, p(u, v, top), p(u + a, v, top), '#44647798', 0.65)
  }
  function mast(u: number, v: number, z: number, height: number) {
    const [x, y] = p(u, v, z)
    const tip = y - height
    line(c, [x, y], [x, tip], '#060b15', height > 30 ? 1.9 : 1)
    line(c, [x - 0.7, y], [x - 0.7, tip], '#9cbbca9c', 0.55)
    if (height > 25) {
      line(c, [x - 4, y], [x, tip + 10], '#0a111a', 0.9)
      line(c, [x + 4, y], [x, tip + 10], '#27414b', 0.8)
      for (let k = 0; k < 4; k++) {
        line(c, [x - 2, tip + 9 + k * 3], [x + 2, tip + 9 + k * 3], '#040a0e', 1)
      }
      lamps.push({ x, y: tip, delay: rand() * 8 })
      glow(c, x, tip, 8, beacon, 0.52)
      light(c, x, tip, '#ff8361', 2)
    }
  }
  function transmitter(u: number, v: number, z: number) {
    const [x, y] = p(u, v, z)
    const top = y - 81
    for (const dir of [-1, 1]) {
      line(c, [x + dir * 11, y], [x, top], '#05131f', 2)
      line(c, [x + dir * 32, y], [x, top + 14], '#789aab80', 0.55)
      for (let i = 0; i < 8; i++) {
        const span = 10 - i
        line(c, [x + dir * span, y - 8 * i], [x - dir * (span - 1), y - 8 * (i + 1)], '#06141c', 1.7)
        line(c, [x + dir * span, y - 8 * i], [x - dir * (span - 1), y - 8 * (i + 1)], '#6a8e9c', 0.5)
      }
    }
    for (const level of [16, 45]) {
      c.fillStyle = '#061220'
      c.fillRect(x - 13, y - level, 26, 4)
      c.fillStyle = '#86c8d5'
      c.fillRect(x - 13, y - level, 26, 0.8)
      for (const dir of [-1, 1]) {
        c.fillStyle = '#20384a'
        c.fillRect(x + dir * 10 - 1.6, y - level - 9, 3.2, 12)
        light(c, x + dir * 10, y - level - 8, beacon, 2)
      }
    }
    mast(u, v, z + 36, 62)
  }
  function furnace(u: number, v: number, z: number) {
    const [x, y] = p(u, v, z)
    const high = 60 + finish() * 55
    const color = c.createLinearGradient(x - 6, 0, x + 6, 0)
    color.addColorStop(0, '#2c4958')
    color.addColorStop(0.33, '#192937')
    color.addColorStop(1, '#040c18')
    shape(
      c,
      [
        [x - 7, y],
        [x - 4, y - high],
        [x + 4, y - high],
        [x + 7, y],
      ],
      color,
    )
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i === 0 ? '#d25535' : '#070d14'
      c.fillRect(x - 5, y - high + i * 5, 10, 1.5)
    }
    glow(c, x, y - high, 21, beacon, 0.52)
    for (let i = 1; i <= 8; i++) glow(c, x + 2 * i, y - high - 6 * i, 8 + i * 2, '#94716b', 0.2)
  }
  function crane(u: number) {
    const [x, y] = p(u, -bank + 1)
    for (const dir of [-1, 1]) {
      line(c, [x + dir * 10, y], [x + dir * 4, y - 56], '#050f1b', 4)
      line(c, [x + dir * 10, y], [x + dir * 4, y - 56], '#31536a', 0.9)
      line(c, [x + dir * 8, y - 10], [x - dir * 6, y - 39], '#0a1a28', 2)
    }
    box(u - 7, -bank - 4, 17, 11, 54, 10, '#436075')
    const left: XY = [x - 65, y - 49],
      right: XY = [x + 27, y - 70]
    line(c, left, right, '#060d16', 7)
    line(c, left, right, '#df9546', 0.7)
    line(c, [x, y - 87], [x, y - 62], '#152632', 3)
    for (const edge of [left, right]) line(c, [x, y - 87], edge, '#88a4a9', 0.7)
    line(c, [x - 52, y - 50], [x - 52, y - 6], '#081624', 1.4)
    line(c, [x - 53, y - 49], [x - 53, y - 6], '#4c6873', 0.6)
    light(c, x - 52, y - 6, sodium, 3)
    light(c, ...left, sodium, 3)
    light(c, x, y - 87, beacon)
    glow(c, ...left, 12, sodium, 0.34)
  }
  function skyline(lot: Lot) {
    const { u, v, a, b, h: high, landmark } = lot
    const [x, y] = p(u, v)
    const tint = rand() < 0.16 ? sodium : rand() < 0.58 ? ice : '#98bce3'
    const style = Math.floor(rand() * 3)
    const variation = rand()
    if (landmark) {
      glow(c, x, y - high * 0.67, high * 0.57, '#259ab0', 0.18, 1.36)
      const base = high * 0.22
      tower(u, v, a, b, 0, base, tint, 2)
      if (aerials) {
        tower(u + 9, v + 9, a - 18, b - 18, base, high * 0.45, tint, 2, true)
        transmitter(u + a * 0.5, v + b * 0.5, base + high * 0.45)
      } else if (mills) {
        furnace(u + a * 0.27, v + b * 0.24, base)
        furnace(u + a * 0.69, v + b * 0.37, base)
        furnace(u + a * 0.37, v + b * 0.74, base)
      } else if (variation > 0.45 || (v < -bank && u < 0)) {
        // Two separate shafts and two open air galleries. The city behind is
        // visible through the gaps at every scale.
        const side = a * 0.225,
          depth = 14,
          offset = (b - depth) / 2
        tower(u + 4, v + offset, side, depth, base, high - base - 12, tint, 1, true)
        mast(u + 4 + side * 0.6, v + b * 0.45, high - 12, 44)
        for (const z of [0.48, 0.84]) {
          tower(u + side + 4, v + offset + 2, a - 8 - 2 * side, depth - 4, high * z, 12, ice, 0, true)
        }
        tower(u + a - side - 4, v + offset, side, depth, base, high - base, tint, 1, true)
        mast(u + a - side * 0.5 - 5, v + b * 0.5, high, 28)
        line(
          c,
          p(u + 4, v + offset + depth, high - 12),
          p(u + 4, v + offset + depth, base + 4),
          '#9fe7fb91',
          0.8,
        )
        glow(c, ...p(u + a * 0.52, v + b * 0.5, high * 0.84), 34, ice, 0.3, 0.38)
      } else {
        tower(u + 6, v + 7, a - 12, b - 14, base, high * 0.56, tint, style, true)
        tower(u + 11, v + 12, a - 22, b - 24, high * 0.78, high * 0.22, tint, 1, true)
        box(u + 17, v + 17, a - 34, b - 34, high, 8)
        mast(u + a * 0.5, v + b * 0.5, high + 8, 54)
        mast(u + a * 0.6, v + b * 0.4, high + 8, 21)
      }
      return
    }
    tower(u, v, a, b, 0, high, tint, style)
    if (high > 66 && a > 26 && b > 25 && variation < 0.42) {
      const extra = high * 0.24
      tower(u + 4, v + 4, a - 8, b - 8, high, extra, tint, 1, true)
      box(u + 8, v + 8, a - 16, b - 16, high + extra, 5)
      mast(u + a * 0.45, v + b * 0.48, high + extra + 5, 18 + rand() * 30)
    } else {
      const ducts = 1 + Math.floor(rand() * 3)
      for (let n = 0; n < ducts; n++) {
        const s = Math.min(a, b) * (0.13 + 0.15 * rand())
        box(u + 2 + (a - s - 4) * rand(), v + 2 + (b - s - 4) * rand(), s, s * 0.75, high, 2 + rand() * 6)
      }
      if (high > 45 && rand() < 0.39) mast(u + a * 0.6, v + b * 0.45, high, 9 + rand() * 35)
    }
    // Bright mechanical floors, sodium service lights and concrete rails.
    if (high > 40 && finish() < 0.39) {
      const z = high * (0.35 + 0.32 * finish())
      const color = finish() < 0.32 ? sodium : ice
      const upper = finish() > 0.5
      const edgeA = p(upper ? u + a : u, upper ? v : v + b, z)
      const edgeB = p(u + a, v + b, z)
      line(c, edgeA, edgeB, color + '47', 4)
      c.setLineDash([3.5, 1.3])
      line(c, edgeA, edgeB, color + 'ae', 1.45)
      c.setLineDash([])
      glow(c, (edgeA[0] + edgeB[0]) * 0.5, (edgeA[1] + edgeB[1]) * 0.5, 28, color, 0.2, 0.6)
    }
    if (finish() < 0.28) {
      const lamp = sodium
      const side = finish() > 0.65
      const corner = p(u + a * 0.84, v + b, high + 1)
      if (side) {
        const edge = p(u + a, v, high * 0.45)
        line(c, p(u + a, v, high - 2), edge, lamp + '59', 3)
        line(c, p(u + a, v, high - 2), edge, lamp + 'b9', 0.85)
      }
      glow(c, ...corner, 17, lamp, 0.34, 0.6)
      light(c, ...corner, lamp, 3)
    }
    if (variation > 0.68) {
      const [x, y] = p(u + a - 1, v + b - 1, high)
      glow(c, x, y, 8, tint, 0.28, 0.7)
      light(c, x, y, tint)
    }
  }

  c.save()
  if (reflected) {
    c.translate(w, 0)
    c.scale(-1, 1)
  }
  c.fillStyle = fade(c, h, '#112433', '#081320')
  c.fillRect(0, 0, w, h)
  const radius = Math.ceil((w * 0.55 + (h * 0.55 + 275) / pitch) / (2 * block)) + 2
  const limit = radius * block
  const far: Lot[] = [],
    near: Lot[] = []
  for (let col = -radius; col < radius; col++) {
    const u = col * block
    slab(u - 6, -limit, 12, limit * 2, 0, '#030913')
    slab(u - 5, -limit, 2, limit * 2, 0, '#354152')
    slab(u + 4, -limit, 0.75, limit * 2, 0, '#436577')
    for (let row = -radius; row <= radius; row++) {
      const v = row * block + (row < 0 ? -bank : bank)
      const [x, y] = p(u, v)
      if (x < -block || x > w + block || y < -block || y > h + 310) continue
      if (row !== -1) {
        slab(u, v - 5, block, 10, 0, '#06101b')
        slab(u, v - 2, block, 1, 0, '#1c303c')
        slab(u, v + 4, block, 0.8, 0, '#45647a')
      }
      const lane = rand() > 0.73 ? sodium : ice
      for (let i = 0; i < 6; i++) light(c, ...p(u + 2, v + rand() * block), lane + 'ac', 1.8)
      glow(c, x, y, 18, lane, 0.23, 0.7)
      const landmark =
        (row === -1 && col === -2) ||
        (row === -2 && col === 1) ||
        (row === 2 && col === -2) ||
        (row === 0 && col === Math.floor((w * 0.5) / block)) ||
        (row === 3 && col === 1)
      const nx = landmark ? 1 : rand() > (mills ? 0.6 : 0.29) ? 2 : 1
      const ny = landmark ? 1 : rand() > (towers ? 0.15 : 0.29) ? 2 : 1
      const a = (block - 12) / nx,
        b = (block - 12) / ny
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) {
          const startU = u + 7 + i * a
          const startV = v + 7 + j * b
          const edge = row === 0 ? 32 : row === 1 ? 70 : row === -1 ? 64 : 124
          const high = landmark
            ? (row === -1 ? 146 : row === 0 ? 158 : 196) + rand() * 28
            : 11 + Math.pow(rand(), 1.7) * edge * (mills ? 0.58 : port ? 0.73 : towers ? 1.27 : 1)
          const [cx, cy] = p(startU, startV)
          if (cx < -a || cx > w + b || cy < -(a + b) * pitch || cy > h + high * 1.28 + 42) continue
          const lot = {
            u: startU,
            v: startV,
            a: a - 3 - rand() * 5,
            b: b - 3 - rand() * 5,
            h: high,
            landmark,
          }
          ;(row < 0 ? far : near).push(lot)
        }
    }
  }
  const byDepth = (a: Lot, b: Lot) => a.u + a.v - b.u - b.v
  function neighbourhood(lots: Lot[]) {
    for (const lot of lots.sort(byDepth)) {
      if (finish() < 0.22) {
        const [x, y] = p(lot.u, lot.v)
        const bright = finish() < 0.76
        glow(c, x, y, bright ? 130 : 90, bright ? '#28758e' : '#c46e39', bright ? 0.17 : 0.14, 0.65)
      }
      skyline(lot)
    }
  }
  neighbourhood(far)
  // The water sits below street level. Paint a strip of ripples, then the
  // scattered reflections of lights along the far quay.
  slab(-limit, -bank, 2 * limit, bank * 2, 0, '#092433')
  for (let n = 0; n < 45; n++) {
    const u = (rand() - 0.5) * (w + 160)
    const v = (rand() - 0.5) * bank * 1.6
    glow(c, ...p(u, v), 30 + rand() * 84, riverLight, 0.26, 0.26)
  }
  for (let i = 0; i < Math.floor(w * 1.6); i++) {
    const [x, y] = p((rand() - 0.5) * (w + 180), (rand() - 0.5) * bank * 1.9)
    c.fillStyle = rand() > 0.42 ? '#5292a725' : '#010a1366'
    c.fillRect(x, y, rand() * 13, 0.5 + rand() * 0.45)
  }
  slab(-limit, -bank, limit * 2, 7, 0, '#07101b')
  slab(-limit, -bank + 6, limit * 2, 1.4, 0, '#5e8294')
  for (let u = -limit; u < limit; u += 13) {
    const tint = rand() < 0.25 ? sodium : ice
    const [x, y] = p(u, -bank + 7)
    if (rand() > 0.36) {
      line(c, [x, y], [x, y - 6], '#081621', 1)
      light(c, x, y - 6, tint, 2)
      glow(c, x, y - 6, 9, tint, 0.45)
      glow(c, x, y + 17, 17, tint, 0.16, 1.4)
      const length = 20 + rand() * 64
      for (let j = 2; j < length; j += 1 + rand() * 2) {
        c.globalAlpha = rand() * 0.79 * (1 - j / length)
        c.fillStyle = tint
        c.fillRect(x - 1 - j * 0.04 + rand() * 6, y + j, rand() * (3 + j * 0.13), 1.2)
      }
      c.globalAlpha = 1
    }
  }
  for (let u = -limit; u < limit; u += 60) {
    const color = finish() < 0.27 ? sodium : ice
    const [x, y] = p(u, -bank + 7)
    glow(c, x, y - 4, 36, color, 0.24, 0.63)
    glow(c, x, y - 4, 9, color, 0.74, 0.92)
    light(c, x, y - 4, '#e1faff', 2.4)
    glow(c, x, y + 26, 21, color, 0.28, 1.5)
    for (let i = 0; i < 42; i++) {
      const len = 2 + finish() * 10
      const pos = finish() * 76
      c.fillStyle = color
      c.globalAlpha = 0.72 * (1 - pos / 76) * finish()
      c.fillRect(x + finish() * 9 - 4 - len * 0.5, y + pos, len, 0.65)
    }
    c.globalAlpha = 1
  }
  if (port) {
    for (let u = -Math.floor(radius / 4) * block * 4 + block * 1.6; u < limit; u += block * 4) {
      crane(u)
      const d = u + 42
      slab(d, 10, 58, 14, 0, '#0c1826')
      box(d, 10, 58, 14, 0, 4)
      box(d + 36, 12, 12, 9, 4, 7)
      for (let j = 0; j < 3; j++) box(d + 3 + 10 * j, 12, 8, 9, 4, 2, '#49362e')
      light(c, ...p(d + 36, 21, 8), sodium, 4)
      light(c, ...p(d + 3, 19, 6), beacon)
      const [x, y] = p(d + 35, 20, 7)
      glow(c, x, y + 12, 11, sodium, 0.33, 1.7)
    }
  }
  for (let i = -radius; i < radius; i++) {
    if (i % 4 !== 0) continue
    const u = i * block,
      rail = i === 0 && phase !== 7
    const elevation = rail ? 15 : 7
    const [x, y] = p(u, 0, elevation)
    // Clip moving lights where a foreground roof crosses the viaduct.
    let end = bank
    for (const lot of near) {
      const [cx, cy] = p(lot.u, lot.v, lot.h)
      if (cx + lot.a < x - bank || cx - lot.b > x + bank) continue
      for (let d = Math.max(-bank, x - cx - lot.a); d < Math.min(end, x - cx + lot.b); d += 2) {
        if (y + pitch * d > cy + Math.abs(x - d - cx) * pitch) {
          end = d - 1
          break
        }
      }
    }
    bridges.push({ x, y, span: bank, end, rail })
    slab(u - 8, -bank, 24, bank * 2, 0, '#020611a8')
    for (let i = -48; i < bank; i += 46) box(u - 6, i, 12, 5, -4, elevation + 4)
    box(u - 8, -bank - 8, 16, bank * 2 + 16, elevation - 5, 5, '#223240')
    for (const lane of [-7, 7]) {
      slab(u + lane, -bank - 8, 1, bank * 2 + 16, elevation + 1, rail ? '#668897' : '#ad9869')
      for (let v = -bank + 2; v < bank; v += 11) {
        light(c, ...p(u + lane, v, elevation + 1), rail ? ice : sodium)
      }
    }
    if (rail) {
      for (let v = -bank; v < bank; v += 3) slab(u - 4, v, 8, 1, elevation, '#03111b')
      for (const lane of [-3, 3]) slab(u + lane, -bank - 8, 0.8, bank * 2 + 16, elevation + 1, '#93b7c7')
      for (const edge of [-7, 7]) {
        for (const v of [-40, 40]) {
          box(u + edge - 1.6, v - 1.6, 3.2, 3.2, elevation, 35, '#52768a')
          light(c, ...p(u + edge, v, elevation + 35), beacon, 2)
          for (let offset = -23; offset <= 23; offset += 11)
            line(c, p(u + edge, v, elevation + 32), p(u + edge, v + offset, elevation + 1), '#406875c9', 0.7)
        }
      }
    }
    glow(c, x, y + 12, 44, rail ? ice : sodium, 0.12, 0.65)
  }
  slab(-limit, bank - 5, 2 * limit, 5, 0, '#314955')
  for (let u = -limit; u < limit; u += 19) {
    light(c, ...p(u, bank - 3), rand() > 0.6 ? sodium : ice, 2)
  }
  neighbourhood(near)
  c.restore()

  // Fog and a dark foreground keep the map symbols readable.
  c.fillStyle = fade(c, h * 0.63, atmosphere + '77', '#0e354300')
  c.fillRect(0, 0, w, h)
  for (const point of points) {
    const x = (point.x * w) / 100,
      y = (point.y * h) / 100
    glow(c, x, y, 55, '#1ccdeb', 0.13)
    glow(c, x, y, 30, '#06101a', 0.58)
  }
  const shade = c.createRadialGradient(w / 2, h / 2, 0.22 * h, w / 2, h / 2, Math.hypot(w, h) * 0.54)
  shade.addColorStop(0, '#00081408')
  shade.addColorStop(1, '#00041280')
  c.fillStyle = shade
  c.fillRect(0, 0, w, h)
  // A subtle, seeded film grain softens flat roof planes and fog banding.
  const tile = document.createElement('canvas')
  tile.width = tile.height = 96
  const grain = tile.getContext('2d')
  if (grain) {
    const sample = grain.createImageData(96, 96)
    for (let i = 0; i < sample.data.length; i += 4) {
      const bright = finish() > 0.54
      sample.data[i] = bright ? 166 : 0
      sample.data[i + 1] = bright ? 202 : 0
      sample.data[i + 2] = bright ? 218 : 0
      sample.data[i + 3] = Math.floor(finish() * (bright ? 6 : 23))
    }
    grain.putImageData(sample, 0, 0)
    const pattern = c.createPattern(tile, 'repeat')
    if (pattern) {
      c.save()
      c.resetTransform()
      c.fillStyle = pattern
      c.fillRect(0, 0, c.canvas.width, c.canvas.height)
      c.restore()
    }
  }
  return { lamps, bridges, reflected }
}

type Streets = ReturnType<typeof city>
function movement(c: Surface, w: number, h: number, { lamps, bridges, reflected }: Streets) {
  const rand = randomStream(402918)
  const rain = Array.from({ length: Math.floor((w * h) / 3700) }, () => ({
    x: rand() * w,
    y: rand() * h,
    s: rand(),
  }))
  return (time: number) => {
    c.clearRect(0, 0, w, h)
    c.save()
    if (reflected) {
      c.translate(w, 0)
      c.scale(-1, 1)
    }
    for (const lamp of lamps) {
      const on = Math.sin(lamp.delay + time * 2.7)
      if (on > 0.7) {
        c.globalAlpha = (on - 0.7) * 3
        light(c, lamp.x, lamp.y, '#ffb284', 2)
        glow(c, lamp.x, lamp.y, 8, beacon, 0.72)
      }
    }
    c.globalAlpha = 1
    for (const road of bridges) {
      c.save()
      if (road.end <= -road.span) {
        c.restore()
        continue
      }
      c.transform(-1, pitch, 1, pitch, road.x, road.y)
      c.beginPath()
      c.rect(-road.span, -6, road.span + road.end, 12)
      c.clip()
      const len = 2 * road.span
      for (let i = 0; i < (road.rail ? 1 : 6); i++) {
        const along = road.rail ? 1 : i % 2 === 0 ? 1 : -1
        const d =
          ((time * (road.rail ? 27 : 16 + i) + (road.rail ? road.span + 21 : i * 41)) %
            (road.rail ? len + 145 : len)) -
          road.span
        if (road.rail) {
          for (let k = 0; k < 4; k++) {
            const start = Math.max(-road.span, d - 13 * k - 12),
              end = Math.min(road.span, d - 13 * k)
            if (end <= start) continue
            c.fillStyle = '#476473'
            c.fillRect(start, -4, end - start, 7)
            c.fillStyle = '#81d5e0'
            c.fillRect(start, 2, end - start, 1.5)
            if (k === 0) light(c, end, 0, '#d5faff', 2)
          }
        } else {
          const x = d * along,
            y = along * 3
          light(c, x, y, along > 0 ? '#99e3fe' : '#ff846b', 2.4)
          light(c, x - 4 * along, y, along > 0 ? '#a14839' : '#467886')
        }
      }
      c.restore()
    }
    c.restore()
    c.beginPath()
    for (const r of rain) {
      const dy = time * (125 + r.s * 130)
      const x = (((r.x - 0.22 * dy) % w) + w) % w
      const y = (r.y + dy) % h
      c.moveTo(x, y)
      c.lineTo(x - 1.5 - r.s, y + 6 + r.s * 6)
    }
    c.lineWidth = 0.6
    c.strokeStyle = '#9ec8dc32'
    c.stroke()
  }
}

export function Nightscape({ points, phase }: { points: MapPoint[]; phase: number }) {
  const layer = useRef<HTMLDivElement>(null)
  // Repeated renders of the game clock should never redraw the buildings.
  const signature = JSON.stringify(points.map(({ x, y }) => ({ x, y })))
  useLayoutEffect(() => {
    const root = layer.current!
    const canvases = root.querySelectorAll('canvas')
    const back = canvases[0],
      front = canvases[1]
    const sceneContext = back.getContext('2d', { alpha: false })
    const overlayContext = front.getContext('2d')
    if (!sceneContext || !overlayContext) return
    const scene: Surface = sceneContext
    const overlay: Surface = overlayContext
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = true
    let frame = 0,
      last = -1,
      previousWidth = 0,
      previousHeight = 0
    let draw: ((time: number) => void) | undefined
    let elapsed = 0
    function animate(now: number) {
      if (now - last > 48) {
        elapsed += Math.min(now - last, 100) / 1000
        draw?.(elapsed)
        last = now
      }
      frame = requestAnimationFrame(animate)
    }
    function sync() {
      cancelAnimationFrame(frame)
      if (visible && !media.matches && !document.hidden && draw) frame = requestAnimationFrame(animate)
    }
    function resize() {
      const width = root.clientWidth,
        height = root.clientHeight
      if (!width || !height || (previousWidth === width && previousHeight === height)) return
      previousWidth = width
      previousHeight = height
      const zoom = Math.max(0.56, Math.min(1.35, width / 900, height / 555))
      const w = width / zoom,
        h = height / zoom
      const scale = Math.min(2, Math.max(1.25, devicePixelRatio), Math.sqrt(4_000_000 / (width * height)))
      back.width = Math.round(width * scale)
      back.height = Math.round(height * scale)
      front.width = width
      front.height = height
      scene.setTransform(back.width / w, 0, 0, back.height / h, 0, 0)
      overlay.setTransform(zoom, 0, 0, zoom, 0, 0)
      const details = city(scene, w, h, phase, JSON.parse(signature))
      draw = movement(overlay, w, h, details)
      draw(0)
      sync()
    }
    resize()
    const size = new ResizeObserver(resize)
    size.observe(root)
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    view.observe(root)
    media.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      view.disconnect()
      size.disconnect()
      media.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      cancelAnimationFrame(frame)
    }
  }, [phase, signature])
  return (
    <div ref={layer} className="nightscape" aria-hidden="true">
      <canvas />
      <canvas />
    </div>
  )
}
