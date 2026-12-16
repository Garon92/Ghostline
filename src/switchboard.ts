import type { Task } from './game.ts'

export const lamps = [0, 1, 2, 3, 4]
export const keys = ['A', 'S', 'D']
export const allOn = 0b11111
export type Circuit = { initial: number; pairs: number[][] }

const toggle = (row: number, pair: number[]) => row ^ (1 << pair[0]) ^ (1 << pair[1])

// Shuffle locally. Opening the panel or making a mistake cannot roll the city RNG.
export function circuit(job: Pick<Task, 'id' | 'start' | 'end' | 'targetId' | 'op'>): Circuit {
  let seed = job.id
  for (const c of job.op + job.targetId) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619)
  const draw = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  const pins = [...lamps]
  for (let i = pins.length - 1; i > 0; i--) {
    const j = draw(i + 1)
    const pin = pins[i]
    pins[i] = pins[j]
    pins[j] = pin
  }
  // Each switch has at least one private lamp. This guarantees a unique solution.
  const [a, b, c, d, e] = pins
  const pairs = [
    [a, b],
    [b, c],
  ]
  pairs.splice(draw(3), 0, [d, e])
  for (const pair of pairs) pair.sort((p, q) => p - q)
  const duration = job.end - job.start
  const pick = 1 << draw(3)
  const solution = duration <= 3 ? pick : duration >= 12 && draw(3) === 0 ? 7 : 7 ^ pick
  return { pairs, initial: signal({ pairs, initial: allOn }, solution) }
}

export function signal(board: Circuit, pressed: number) {
  return board.pairs.reduce((row, pair, i) => (pressed & (1 << i) ? toggle(row, pair) : row), board.initial)
}

// Only eight positions exist. Return one move on the shortest route, even after a wrong turn.
export function hint(board: Circuit, pressed: number) {
  for (let change = 1; change < 8; change++) {
    if (signal(board, pressed ^ change) === allOn) return board.pairs.findIndex((_, i) => change & (1 << i))
  }
  return -1
}
