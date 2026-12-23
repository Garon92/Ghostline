// The painted city of the title has one window for every district. They stand on its dark houses, in pixels of neon.webp.

export const PAINTING: [number, number] = [1961, 802]
type Pane = [x: number, y: number, w: number, h: number]
export const panes: Pane[] = [
  [738, 92, 8, 12],
  [922, 146, 5, 7],
  [1042, 52, 4, 5],
  [770, 118, 8, 12],
  [1112, 200, 4, 6],
  [933, 188, 5, 7],
  [1358, 78, 4, 6],
  [962, 34, 4, 6],
  [741, 168, 8, 12],
  [946, 262, 5, 7],
  [1140, 112, 4, 5],
  [1066, 64, 4, 5],
  [960, 204, 5, 7],
  [1392, 92, 4, 6],
  [786, 196, 7, 11],
  [1146, 214, 4, 6],
  [922, 228, 5, 7],
  [1053, 88, 4, 5],
  [975, 152, 5, 7],
  [1416, 130, 4, 6],
  [984, 62, 4, 6],
  [1180, 202, 4, 6],
  [944, 160, 5, 7],
  [1070, 104, 4, 5],
  [1168, 126, 4, 5],
  [928, 300, 5, 7],
  [1128, 234, 4, 6],
  [1372, 148, 4, 6],
  [736, 250, 8, 11],
]
/** The part of the painting which can shine, the rest needs no memory. */
export const BOX: [number, number, number, number] = [690, 0, 1450, 340]
export function shine(lit: boolean[]): HTMLCanvasElement {
  const c = document.createElement('canvas')
  const k = 1024 / (BOX[2] - BOX[0])
  c.width = 1024
  c.height = Math.round((BOX[3] - BOX[1]) * k)
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  g.globalCompositeOperation = 'lighter'
  panes.forEach(([x, y, w, h], i) => {
    if (!lit[i]) return
    const [cx, cy] = [(x + w / 2 - BOX[0]) * k, (y + h / 2 - BOX[1]) * k]
    const r = h * k * 4
    const halo = g.createRadialGradient(cx, cy, 0, cx, cy, r)
    halo.addColorStop(0, 'rgba(255,176,84,0.34)')
    halo.addColorStop(1, 'rgba(255,150,60,0)')
    g.fillStyle = halo
    g.fillRect(cx - r, cy - r, r * 2, r * 2)
    g.fillStyle = '#ffd998'
    g.fillRect((x - BOX[0]) * k, (y - BOX[1]) * k, w * k, h * k)
    // The frame of the window.
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = 'rgba(70,36,10,0.75)'
    g.fillRect(cx - 0.6, (y - BOX[1]) * k, 1.2, h * k)
    g.globalCompositeOperation = 'lighter'
  })
  return c
}
