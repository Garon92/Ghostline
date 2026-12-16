import { useLayoutEffect, useRef } from 'react'

type Ink = string | CanvasGradient
type Context = CanvasRenderingContext2D
const width = 1320,
  height = 320
const moods = [
  ['#64dfef', '#ff9e43', '#153841', '#537980'],
  ['#8bbaff', '#f96c43', '#192c41', '#43647d'],
  ['#64e5c4', '#ffc365', '#153834', '#496c6a'],
]
function paint(c: Context, line: number, active: boolean) {
  const [ice, ember, metal, steel] = moods[line] ?? moods[0]
  let seed = 21717
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function fill(color: Ink, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function gradient(x: number, y: number, X: number, Y: number, ...colors: string[]) {
    const g = c.createLinearGradient(x, y, X, Y)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  function band(y: number, Y: number, ...colors: string[]) {
    return gradient(0, y, 0, Y, ...colors)
  }
  function shape(color: Ink, ...v: number[]) {
    c.beginPath()
    c.moveTo(v[0], v[1])
    for (let i = 2; i < v.length; i += 2) c.lineTo(v[i], v[i + 1])
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  function path(color: Ink, d: string) {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  function stroke(color: Ink, size: number, ...v: number[]) {
    c.beginPath()
    c.moveTo(v[0], v[1])
    for (let i = 2; i < v.length; i += 2) c.lineTo(v[i], v[i + 1])
    c.strokeStyle = color
    c.lineWidth = size
    c.stroke()
  }
  function glow(x: number, y: number, w: number, h: number, color: string, power = 1) {
    c.save()
    c.globalAlpha = power
    c.translate(x, y)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(0.24, color + '72')
    g.addColorStop(0.58, color + '24')
    g.addColorStop(1, color + '00')
    fill(g, -1, -1, 2, 2)
    c.restore()
  }
  function bulb(x: number, y: number, r: number, color: string) {
    glow(x, y, r * 10, r * 8, color, 0.42)
    glow(x, y, r * 3, r * 3, color, 0.9)
    c.beginPath()
    c.arc(x, y, r, 0, 2 * Math.PI)
    c.fillStyle = '#fffbec'
    c.fill()
  }
  function stripe(x: number, y: number, X: number, Y: number, r: number, color: string) {
    stroke(color + '38', r * 4, x, y, X, Y)
    stroke(color + 'b0', r * 1.7, x, y, X, Y)
    stroke('#e7fffb', r, x, y, X, Y)
  }
  const vp = 530,
    horizon = 142
  function project(x: number, y: number, t: number) {
    return [vp + (x - vp) * t, horizon + (y - horizon) * t] as const
  }
  fill(band(0, 210, '#030810', metal, '#03090f'), 0, 0, width, height)
  glow(565, 131, 375, 148, ice, 0.65)
  // Service corridor. The paired trusses, lamps and platform converge at one station throat.
  for (let k = 19; k >= 0; k--) {
    const t = 1.22 * Math.pow(0.845, k)
    c.save()
    c.translate(vp, horizon)
    c.scale(t, t)
    c.translate(-vp, -horizon)
    for (const x of [180, 1165]) {
      const end = x < 500 ? 240 : 1117
      fill('#06101a', x - 11, -38, 30, 342)
      fill(metal, x + 10, -38, 5, 333)
      fill(steel, x + 8, -38, 1.3, 338)
      fill('#091116', x - 20, 194, 41, 95)
      fill('#577979', x - 19, 198, 40, 2)
      stroke('#040c11', 12, x, 50, end, -18)
      stroke('#4e737c', 1, x + 5, 53, end + 5, -15)
    }
    fill('#02070c', 130, -37, 1120, 23)
    fill(steel, 135, -14, 1110, 2)
    fill('#040b10', 135, -9, 1110, 8)
    if (k % 2 === 1) {
      fill('#0c1a21', 373, -3, 227, 11)
      stripe(394, 9, 559, 9, 3.8, ice)
      glow(480, 13, 220, 43, ice, 0.31)
    }
    if (k % 2 === 0) {
      fill('#050b12', 151, 73, 93, 21)
      fill(ember, 165, 83, 56, 1.8)
      bulb(213, 82, 2, ember)
    }
    c.restore()
  }
  for (let i = 0; i < 31; i++) {
    const x = -150 + i * 64
    stroke(i % 2 ? metal : '#02070a', i % 3 === 0 ? 8 : 3, x, -7, ...project(x, -7, 0.14))
    stroke('#64909865', 0.8, x + 4, -7, ...project(x + 4, -7, 0.14))
  }
  for (let i = 0; i < 8; i++) {
    const h = 12 + random() * 60
    c.beginPath()
    c.moveTo(143, -8)
    c.quadraticCurveTo(590, h * 2, 1060, -49)
    c.strokeStyle = i === 4 ? steel : '#020b0f'
    c.lineWidth = random() * 2 + 0.6
    c.stroke()
  }
  for (let i = 0; i < 28; i++) {
    const x = 150 + random() * 985
    const y = 8 + random() * 111
    stroke('#01090d', 1, x, 0, x, y)
    if (i % 4 === 0) bulb(x, y, 1, ember)
  }
  glow(495, 130, 280, 132, ice, 0.54)
  // The deck, rail bed, sleepers and rails
  fill(band(140, 310, '#446774', '#0d2028', '#03070b'), 0, 142, width, height - 142)
  shape('#020811', vp, horizon, 1320, 241, 1320, 320, 791, 320)
  for (let i = 0; i < 47; i++) {
    const t = 1.93 / (1 + i * 0.087)
    stroke('#12212a', t * 8, ...project(710, 248, t), ...project(1164, 241, t))
    stroke('#385559', t * 0.75, ...project(710, 245, t), ...project(1164, 238, t))
  }
  for (const x of [817, 881, 984]) {
    stroke('#010508', 9, vp, horizon, ...project(x, 248, 2.1))
    stroke(steel, 3.5, vp, horizon, ...project(x, 248, 2.1))
    stripe(vp, 142, ...project(x - 2, 248, 2.1), 1.1, x === 817 ? ice : ember)
  }
  for (let i = 0; i < 340; i++) {
    const x = random() * 1320,
      y = 142 + random() * 178
    fill(random() < 0.63 ? '#0205086c' : '#b7d6c519', x, y, 1 + random() * 12, 0.2 + random() * 1.7)
  }
  // Distant pools of light, reflected in broken streaks across the concrete.
  shape(band(142, 320, steel, metal, '#06131c', '#142932'), 0, 142, vp, 142, 928, 320, 0, 320)
  for (let i = 0; i < 16; i++) {
    const x = -560 + i * 96
    stroke('#030b116c', 1.8, vp, horizon, x, 320)
    stroke('#93c7ce46', 0.55, vp, horizon, x + 3, 320)
  }
  for (let i = 0; i < 12; i++) {
    const t = 1 / (1 + i * 0.44)
    stroke('#02081083', 2 * t, 0, 142 + 178 * t, 530 + 398 * t, 142 + 178 * t)
  }
  function reflection(x: number, y: number, size: number, color: string) {
    glow(x, y + 47, size * 1.8, 137, color, 0.33)
    for (let i = 0; i < 342; i++) {
      const d = random(),
        w = (1 + random() * random() * size) * (0.33 + d)
      fill(
        color + ['22', '33', '14', '59', '95'][i % 5],
        x + (random() - 0.5) * size * (1 + d) - w / 2,
        y + 159 * d,
        w,
        random() * 1.3,
      )
    }
  }
  reflection(506, 145, 48, ice)
  reflection(659, 197, 47, ember)
  reflection(822, 242, 58, ice)
  reflection(945, 253, 47, ember)
  for (let i = 0; i < 2000; i++) {
    const x = random() * 1090,
      y = 141 + random() * 179
    fill(random() < 0.63 ? '#030a12a1' : '#c7eaf016', x, y, 1 + random() * 19, 0.4 + random())
  }
  for (let i = 0; i < 25; i++) {
    const x = 326 + random() * 553,
      y = 186 + random() * 147
    c.beginPath()
    c.ellipse(x, y, random() * 14 + 2, 1.2, 0, 0, Math.PI * 2)
    c.strokeStyle = '#cbeaff3d'
    c.lineWidth = 0.6
    c.stroke()
  }
  shape('#091116', 530, 142, 930, 320, 985, 320)
  stripe(530, 142, 930, 320, 0.8, ice)
  shape('#fbab45aa', 530, 142, 895, 320, 870, 320)
  for (let i = 0; i < 37; i++) {
    const t = 1 / (1 + i * 0.064)
    stroke('#070e15', 1.9 * t, ...project(862, 320, t), ...project(912, 320, t))
  }
  glow(550, 137, 219, 83, ice, 0.53)
  // Passenger cars, decreasing in depth. Vertical divisions get closer toward the throat.
  function side(t: number, y: number) {
    return project(858, y, t)
  }
  function pane(a: number, b: number, y: number, Y: number, color: Ink) {
    shape(color, ...side(a, y), ...side(b, y), ...side(b, Y), ...side(a, Y))
  }
  for (let j = 0; j < 4; j++) {
    const m = j * 11
    const d = (i: number) => 1 / (1 + (m + 11 - i) * 0.125)
    const a = d(0.22),
      b = d(11)
    pane(a, b, 57, 212, band(67, 230, '#26434d', metal, '#0d1e26', '#213943', '#051117'))
    pane(a, b, 209, 225, '#03070d')
    pane(a, b, 58, 62, steel)
    pane(a, b, 71, 76, '#040c10')
    pane(a, b, 136, 149, '#060e16')
    pane(a, b, 149, 152, ember + 'ce')
    for (const y of [83, 132, 176, 185, 192, 201]) pane(a, b, y, y + 1.4, '#86adad76')
    for (let i = 0; i < 11; i++) {
      const door = i === 3 || i === 8
      const begin = d(i + 0.16),
        end = d(i + 0.92)
      pane(begin, end, 82, door ? 203 : 135, '#03090f')
      if (door) {
        pane(d(i + 0.2), d(i + 0.85), 84, 201, metal)
        pane(d(i + 0.49), d(i + 0.56), 84, 201, '#010710')
      }
      if (random() > 0.18) {
        const bright = door || random() > 0.34
        const tone = bright ? ember : ice
        const y = side(end, 88)[1],
          Y = side(end, 128)[1]
        pane(d(i + 0.23), d(i + 0.82), 88, 128, band(y, Y, tone + '75', tone, '#fff5cd', tone + '9b'))
        pane(d(i + 0.62), d(i + 0.72), 88, 116, '#1321299d')
        pane(d(i + 0.21), d(i + 0.85), 96, 99, '#08101b98')
        if (door) pane(d(i + 0.49), d(i + 0.55), 84, 201, '#071219')
        glow(...side(d(i + 0.52), 105), end * 46, end * 77, tone, 0.22)
      }
      pane(d(i + 0.95), d(i + 0.99), 71, 209, '#000816')
    }
    for (const i of [1, 9]) {
      glow(...side(d(i), 219), d(i) * 13, d(i) * 23, '#000000', 0.95)
    }
  }
  glow(633, 142, 142, 146, ice, 0.23)
  // Cab face
  c.save()
  c.translate(849, 44)
  fill('#010509', 13, 126, 133, 67)
  fill('#11212b', 24, 170, 113, 15)
  for (let i = 0; i < 4; i++) {
    fill('#03080f', 16 + 32 * i, 172, 26, 23)
    fill('#38515b', 19 + 32 * i, 175, 25, 2)
  }
  path(
    gradient(0, 0, 165, 0, '#1d3a42', metal, '#10252d', '#1b3540', '#071119'),
    'M0 164 L1 42 Q1 11 22 5 Q64 -4 131 6 Q150 9 154 33 L158 151 L144 174 L19 180Z',
  )
  path(
    band(0, 41, steel, '#122832', '#030b10'),
    'M1 43 Q1 14 24 6 Q81 -2 131 6 Q154 13 154 44 L149 28 Q80 17 10 29Z',
  )
  stroke(ice + 'b0', 1.4, 1, 148, 1, 41, 6, 24, 17, 11, 43, 5, 93, 4)
  stroke('#7e9c9b', 2, 14, 24, 70, 19, 137, 23)
  fill('#02070d', 45, 11, 68, 11)
  for (let i = 0; i < 22; i++) {
    fill(ember + (i % 3 ? 'da' : '52'), 49 + i * 2.7, 14, 1.1, 4.1)
  }
  glow(77, 15, 53, 15, ember, 0.42)
  fill('#03080c', 8, 30, 140, 73)
  for (let i = 0; i < 2; i++) {
    const x = 13 + 70 * i
    const glass = band(35, 100, '#15222d', '#294853', '#162e38', '#070e14')
    shape(glass, x, 35, x + 58, 35, x + 59, 96, x - 1, 98)
    shape('#76959932', x, 35, x + 41, 35, x + 15, 95, x, 96)
    stroke('#85a7b3', 1, x, 95, x, 35, x + 58, 35)
    for (let k = 0; k < 33; k++) {
      const X = x + random() * 55
      stroke('#abcdef25', 0.8, X, 40, X + random() * 1.5, 50 + random() * 41)
    }
    stroke('#03070b', 2, x + 45, 96, x + 13, 72, x + 44, 80)
    stroke('#0b1014', 2, x + 11, 68, x + 39, 79)
    if (i === 1) {
      glow(x + 24, 65, 41, 35, ember, 0.27)
      fill(ember + 'c6', x + 11, 43, 33, 1.6)
    }
  }
  for (let i = 0; i < 24; i++) fill('#020d11', 12 + i * 5.7, 107, 3, 7)
  for (let i = 0; i < 250; i++)
    fill(
      random() > 0.74 ? '#6c8c8a47' : '#0106093f',
      4 + random() * 146,
      117 + random() * 40,
      1,
      1 + random() * 16,
    )
  shape('#c77b36', 0, 118, 156, 115, 156, 120, 0, 124)
  shape('#081017', 0, 131, 157, 126, 157, 155, 2, 164)
  fill('#0e191d', 58, 121, 39, 28)
  for (let i = 0; i < 4; i++) fill(steel, 62, 125 + i * 6, 31, 1.4)
  for (let i = 0; i < 2; i++) {
    const x = i ? 129 : 24
    fill('#01060b', x - 15, 129, 30, 20)
    fill('#6d818a', x - 13, 130, 26, 15)
    fill('#030810', x - 12, 131, 24, 13)
    bulb(x - 5, 137, 4.8, ice)
    bulb(x + 6, 137, 4.3, ice)
    bulb(x, 118, 1.8, active ? ember : '#ec4d42')
  }
  fill('#030810', 47, 154, 60, 30)
  fill('#394952', 48, 156, 58, 3)
  fill('#121b21', 63, 160, 29, 25)
  fill('#010509', 66, 165, 24, 19)
  c.restore()
  for (const x of [873, 978]) {
    for (let k = 0; k < 16; k++) {
      const gap = k * 4
      shape(
        gradient(x, 181, x - 91, 300, '#e1fffd15', ice + '03', ice + '00'),
        x - 8,
        181,
        x + 8,
        181,
        x - 76 + gap,
        313,
        x - 115 - gap,
        318,
      )
    }
    for (let k = 0; k < 60; k++) {
      const d = random()
      fill('#f1fff953', x - d * (29 + 118 * random()), 182 + d * 91, 0.35 + random(), 0.7)
    }
    glow(x, 181, 160, 57, ice, 0.39)
    glow(x, 181, 75, 1.7, '#cfffff', 0.94)
    glow(x, 181, 11, 11, '#ffffff', 0.98)
  }
  glow(740, 169, 211, 137, ember, 0.24)
  // Foreground ironwork and old signal box
  for (const x of [252, 1092]) {
    const dir = x < 500 ? -1 : 1
    c.save()
    c.translate(x, 0)
    c.scale(dir, 1)
    shape('#050a11', -28, 0, 66, 0, 61, 320, -34, 320)
    fill(metal, -28, 0, 6, 320)
    fill('#638589', -28, 0, 1.5, 320)
    fill('#233640', 27, 0, 4, 320)
    for (let i = 0; i < 12; i++) {
      fill('#263d47', -28, i * 29, 12, 2.6)
      fill('#02080e', -27, i * 29 + 1, 9, 2)
    }
    for (let i = 0; i < 12; i++) {
      const X = 74 + random() * 155
      fill('#020710', X, 0, 13, 320)
      fill('#30404b', X, 0, 1, 320)
    }
    for (let i = 0; i < 4; i++) {
      c.strokeStyle = '#01060b'
      c.lineWidth = 4
      c.beginPath()
      c.moveTo(-2, 33 + i * 9)
      c.bezierCurveTo(131, 171 + i * 11, 145, 72, 296, 29 + i * 10)
      c.stroke()
    }
    fill('#07131c', -49, 65, 65, 124)
    fill('#374c53', -49, 65, 62, 3)
    fill('#293f47', -48, 68, 3, 120)
    fill('#1d2c34', -40, 74, 45, 103)
    fill('#060a10', -38, 76, 43, 100)
    for (let k = 0; k < 4; k++) {
      const color = k === 0 && active ? ice : ember
      fill(k === 0 || (k === 1 && active) ? color : metal, -31, 88 + k * 14, 28, 5)
      if (k === 0 || (k === 1 && active)) glow(-17, 90 + k * 14, 43, 23, color, 0.62)
    }
    for (let k = 0; k < 5; k++) fill('#36434b', -30, 150 + k * 4, 25, 1)
    c.restore()
  }
  // Oil, smoke, and rust along the platform edge
  for (let i = 0; i < 42; i++) {
    const x = random() * 870 + 250,
      y = 111 + random() * 74
    glow(x, y, 44 + random() * 60, 2 + random() * 16, i % 3 ? ice : '#a6e2fc', 0.014 + random() * 0.04)
  }
  for (let i = 0; i < 570; i++) {
    const x = 531 + 382 * random()
    const y = 142 + 0.49 * (x - 530) + (random() - 0.5) * 8
    fill(i % 3 ? '#030a13b0' : '#b48146b8', x, y, 1 + random() * 2, 0.8)
  }
  // Lone passenger, turned towards the oncoming headlights
  c.save()
  c.translate(-24, -5)
  glow(702, 158, 76, 81, ember, 0.31)
  glow(682, 246, 68, 6, '#01060b', 1)
  shape('#010911aa', 687, 236, 714, 237, 663, 320, 621, 320)
  c.save()
  c.translate(699, 234)
  path('#02070d', 'M-12 -41 L10 -40 L13 -6 L20 -1 Q21 3 8 3 L4 1 L0 -27 L-7 -5 L-6 2 L-18 2 L-13 -6Z')
  path(
    '#02070c',
    'M-11 -88 Q-15 -99 -8 -106 Q-4 -113 5 -110 Q11 -108 14 -95 L10 -88 L17 -80 L20 -49 L17 -41 L14 -44 L16 -25 L-9 -23 L-27 -30 L-19 -58 L-21 -69 L-17 -82Z',
  )
  path('#102029', 'M-13 -87 L-6 -83 L4 -84 L-11 -75 L-14 -47 L-21 -32 L-18 -62 L-18 -78 Z')
  path('#121c24', 'M-9 -103 Q-2 -112 7 -107 L-1 -104 L-5 -92 L8 -90 L1 -86 L-10 -90Z')
  path('#111e24', 'M7 -84 L15 -80 L19 -51 L15 -49 L10 -62 L9 -50 L2 -39 L8 -60Z')
  path('#0e181e', 'M-5 -66 L-9 -32 L0 -27 L14 -28 L9 -36 L0 -32 L-8 -31Z')
  stroke(ember, 1.2, 1, -110, 7, -108, 10, -104, 14, -95, 11, -89, 17, -80, 19, -64)
  stroke('#f6d5aa', 1.1, 19, -60, 20, -50, 17, -42)
  stroke(ice + '98', 1, -13, -86, -19, -79, -21, -65, -18, -56, -26, -30)
  stroke('#f8dfbe99', 1, 15, -42, 16, -25, 11, -24, 13, -7, 19, -2)
  stroke('#38535a', 1.5, -11, -85, -5, -80, 8, -86)
  c.restore()
  c.restore()
  // Lens falloff and static analog grain
  fill(gradient(0, 0, 718, 0, '#01060af5', '#040d14e9', '#0210179e', '#0f202300'), 0, 0, 719, 320)
  fill(gradient(1320, 0, 997, 0, '#01060afa', '#02060b60', '#02070d00'), 996, 0, 325, 320)
  fill(band(0, 85, '#02070dd3', '#02070d00'), 0, 0, 1320, 85)
  fill(band(247, 320, '#01060a00', '#01050be4'), 0, 247, 1320, 73)
  for (let i = 0; i < 28000; i++) {
    fill(
      i % 2 ? '#eeffff10' : '#02060826',
      random() * width,
      random() * height,
      random() * 1.4 + 0.5,
      random() + 0.5,
    )
  }
}
// The heavy illustration remains a single bitmap. Only dust, light and vapour
// are painted again, on a separate low-resolution transparent layer.
function animate(c: Context, line: number, active: boolean, t: number) {
  const [ice, ember] = moods[line] ?? moods[0]
  c.clearRect(0, 0, width, height)
  const glow = (x: number, y: number, w: number, h: number, tone: string, a: number) => {
    c.save()
    c.globalAlpha = a
    c.translate(x, y)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, tone)
    g.addColorStop(0.4, tone + '53')
    g.addColorStop(1, tone + '00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  for (let i = 0; i < 10; i++) {
    const p = (t * 0.041 + i * 0.138) % 1
    glow(
      1070 - 530 * p,
      205 + 22 * Math.sin(i * 3 + p * 6),
      120 + i * 6,
      7 + 14 * Math.abs(Math.sin(i)),
      i % 3 ? ice : '#b0d7dc',
      Math.sin(p * Math.PI) * 0.085,
    )
  }
  for (const x of [873, 978]) {
    glow(x, 181, 114, 17, ice, 0.13 + 0.06 * Math.sin(t * 1.6))
    glow(x, 181, 29, 24, '#dfedff', 0.18 + 0.09 * Math.sin(t * 2.7))
  }
  glow(1075, 90, 54, 30, active ? ice : ember, 0.38 + 0.32 * Math.sin(t * 3))
  c.fillStyle = '#baddef6e'
  for (let i = 0; i < 104; i++) {
    const a = (i * 17.517 + t * (0.016 + (i % 7) * 0.006)) % 1
    const x = 408 + ((i * 137) % 602) - Math.cos(t + i) * 4 - 37 * a
    const y = 40 + 233 * a
    c.globalAlpha = Math.sin(a * 3.141)
    c.fillRect(x, y, 1, i % 3 ? 0.7 : 1.75)
  }
  c.globalAlpha = 1
}

export function PlatformArt({ line, active }: { line: number; active: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = ref.current!
    const [base, front] = root.querySelectorAll('canvas')
    const c = base.getContext('2d', { alpha: false })
    const layer = front.getContext('2d')
    if (!c || !layer) return
    base.width = width * 1.75
    base.height = height * 1.75
    c.scale(1.75, 1.75)
    paint(c, line, active)
    front.width = width
    front.height = height
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false,
      frame = 0,
      last = 0,
      t = 0
    const tick = (now: number) => {
      if (now - last > 64) {
        t += Math.min(0.1, (now - last) / 1000)
        animate(layer, line, active, t)
        last = now
      }
      frame = requestAnimationFrame(tick)
    }
    function sync() {
      cancelAnimationFrame(frame)
      if (!document.hidden && !media.matches && visible) frame = requestAnimationFrame(tick)
    }
    function fit() {
      const aspect = root.clientWidth / Math.max(1, root.clientHeight)
      // Keep both the traveller and the engine in view even on a narrow phone.
      for (const node of [base, front]) {
        node.style.objectFit = aspect > 5.3 ? 'fill' : 'cover'
        node.style.objectPosition = (aspect < 2.1 ? '64%' : '60%') + ' 48%'
      }
    }
    fit()
    animate(layer, line, active, 0)
    const resize = new ResizeObserver(fit)
    resize.observe(root)
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    view.observe(root)
    media.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelAnimationFrame(frame)
      view.disconnect()
      resize.disconnect()
      media.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [line, active])
  const style = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    overflow: 'hidden',
  } as const
  return (
    <div ref={ref} aria-hidden style={style}>
      <canvas style={style} />
      <canvas style={style} />
    </div>
  )
}
