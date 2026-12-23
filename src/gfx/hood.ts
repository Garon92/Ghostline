// The figure from the paintings: a dark coat with an edge lit by one colour. Used wherever the player
// is drawn without WebGL, on the flat network and in the films.

const poses = { stand: [0, 256], walk: [256, 384] } as const
const drawn = new Map<string, HTMLCanvasElement>()
let sheet: HTMLImageElement | undefined

/** Undefined until the picture arrives, `again` is called then. */
export function hood(color: string, again: () => void, pose: keyof typeof poses = 'stand'): HTMLCanvasElement | undefined {
  if (!sheet) {
    sheet = new Image()
    sheet.src = './art/walker.webp'
  }
  if (!sheet.naturalWidth) {
    sheet.addEventListener('load', again, { once: true })
    return
  }
  const known = drawn.get(pose + color)
  if (known) return known
  const [x, wide] = poses[pose]
  const c = document.createElement('canvas')
  c.width = wide
  c.height = 512
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(sheet, -x, 0)
  const d = g.getImageData(0, 0, wide, 512)
  const [cr, cg, cb] = [1, 3, 5].map((n) => parseInt(color.slice(n, n + 2), 16))
  for (let i = 0; i < d.data.length; i += 4) {
    const cold = (d.data[i] / 255) ** 2 * 130
    const edge = Math.min(1, (d.data[i + 1] / 255) ** 2 + (d.data[i + 2] / 255) ** 2 * 0.9)
    d.data[i] = Math.min(255, 8 + cold * 0.8 + cr * edge)
    d.data[i + 1] = Math.min(255, 12 + cold + cg * edge)
    d.data[i + 2] = Math.min(255, 16 + cold * 1.1 + cb * edge)
  }
  g.putImageData(d, 0, 0)
  drawn.set(pose + color, c)
  return c
}
