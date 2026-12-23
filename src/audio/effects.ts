import { hz, random, synth, type Synth } from './synth.ts'

/** Sounds of the controls have their own fader. */
const controls = ['press', 'error', 'lift', 'drop', 'voice', 'tab'] as const
const events = [
  // Taking a turn
  'turn',
  'enemy',
  'jump',
  'door',
  'strikeCard',
  'trickCard',
  'powerCard',
  'script',
  'cover',
  'heal',
  'work',
  'goal',
  'money',
  'memory',
  'shuffle',
  'module',
  'build',
  'link',
  'cut',
  'water',
  'boom',
  // Blows on both sides
  'hit',
  'hitBig',
  'poison',
  'armor',
  'die',
  'eliteDie',
  'bossDie',
  'hurt',
  'hurtBig',
  'block',
  'miss',
  'decoy',
  'step',
  'rewind',
  'spawn',
  'repair',
  'freeze',
  'virus',
  'status',
  'alarm',
  'reinforce',
  'blast',
  'train',
  'dead',
  'escape',
  'done',
  // The ride
  'depart',
  'doors',
  'gate',
  'gift',
  'card',
  'buy',
  'rest',
  'answer',
  'print',
  'weld',
  'bet',
  'board',
  'arrive',
  'ride',
  'gong',
  'change',
  'terminus',
  'upgrade',
  'erase',
  'light',
  'minute',
  'win',
  'lost',
  'thunder',
] as const
export type Cue = (typeof controls)[number] | (typeof events)[number]
export const interfaceCues: ReadonlySet<string> = new Set(controls)
export const cues: readonly Cue[] = [...controls, ...events]
/** The music steps back for these. */
export const loud: ReadonlySet<string> = new Set<Cue>(['hurtBig', 'bossDie', 'eliteDie', 'train', 'gong', 'dead', 'reinforce', 'minute', 'terminus', 'light', 'goal', 'win', 'lost'])

/** Measured corrections, so that small sounds are heard on small speakers and big ones do not clip. */
const trim: Partial<Record<Cue, number>> = {
  lift: 1.7,
  drop: 1.5,
  voice: 1.35,
  strikeCard: 2,
  trickCard: 1.7,
  script: 1.3,
  cover: 1.45,
  work: 1.8,
  money: 2,
  shuffle: 2.6,
  module: 1.5,
  link: 1.4,
  cut: 1.3,
  hit: 1.1,
  poison: 1.8,
  armor: 1.5,
  miss: 2,
  decoy: 1.5,
  step: 1.25,
  repair: 2,
  freeze: 1.5,
  virus: 1.6,
  status: 1.7,
  alarm: 2,
  answer: 1.5,
  card: 1.35,
  buy: 1.3,
  boom: 0.85,
  eliteDie: 0.78,
  bossDie: 0.72,
  hurtBig: 0.88,
  minute: 0.85,
}

export function createEffects(ctx: BaseAudioContext, out: AudioNode) {
  const raw = synth(ctx, out)
  const rand = random(0xdada)
  /** The same sound never comes twice exactly the same. */
  const vary = (x: number, part = 0.05) => x * (1 - part + rand() * part * 2)
  let syllable = 0

  function play(cue: Cue, t = ctx.currentTime) {
    const k = trim[cue] ?? 1
    const tone: Synth['tone'] = (at, f, level, ...rest) => raw.tone(at, f, level * k, ...rest)
    const pluck: Synth['pluck'] = (at, f, level, ...rest) => raw.pluck(at, f, level * k, ...rest)
    const bell: Synth['bell'] = (at, f, level, ...rest) => raw.bell(at, f, level * k, ...rest)
    const air: Synth['air'] = (at, f, end, level, ...rest) => raw.air(at, f, end, level * k, ...rest)
    function latch(pitch = 238, gain = 1, pos = 0) {
      air(t, 3100, 380, 0.24 * gain, 0.059, pos)
      tone(t, pitch, 0.115 * gain, 0.093, 'triangle', pos, 0.002, pitch * 0.45, 0.028)
      air(t + 0.022, 1200, 680, 0.08 * gain, 0.046, -pos)
    }
    function line(notes: number[], spacing = 0.094, duration = 0.48, amount = 0.107) {
      notes.forEach((note, i) => {
        const pan = i % 2 === 0 ? -0.24 : 0.24
        const at = t + i * spacing
        tone(at, hz(note), amount, duration, 'sine', pan)
        tone(at + 0.003, hz(note) * 2.002, amount * 0.18, duration * 0.43, 'triangle', -pan)
      })
    }
    function glass(notes: number[], spacing: number, length: number, level: number) {
      notes.forEach((note, i) => bell(t + i * spacing, hz(note), level, length, i % 2 ? 0.32 : -0.28, 2.005, 1.2))
    }
    function hum(start: number, end: number, len = 0.54, vol = 0.16) {
      tone(t, start, vol, len, 'sine', 0, 0.012, end, len * 0.48)
      tone(t + 0.025, start * 2, vol * 0.36, len * 0.78, 'triangle', -0.12, 0.015, end * 2, len * 0.5)
    }
    function chord(notes: number[], length: number, level: number, attack = 0.25) {
      notes.forEach((note, i) => {
        const pan = (i % 2 ? 1 : -1) * 0.14 * i
        tone(t, hz(note) * 0.998, level, length, 'triangle', pan, attack)
        tone(t, hz(note) * 1.003, level * 0.7, length, 'sine', -pan, attack * 1.3)
      })
    }
    switch (cue) {
      // ------------------------------------------------ controls
      case 'press':
        latch(vary(236), 0.72)
        break
      case 'tab':
        latch(vary(330), 0.5)
        break
      case 'lift':
        air(t, vary(2500, 0.12), 1300, 0.085, 0.055, rand() * 0.4 - 0.2)
        tone(t, vary(415), 0.026, 0.07, 'sine', 0, 0.004, 520)
        break
      case 'drop':
        air(t, 1500, 420, 0.075, 0.08)
        tone(t, 230, 0.032, 0.08, 'triangle', 0, 0.002, 150)
        break
      case 'error':
        line([51, 50], 0.1, 0.32, 0.1)
        latch(157, 0.7)
        break
      case 'voice': {
        // Half of a syllable, the melody of speech without the words.
        const melody = [0, 2, -1, 3, 0, -2, 1, -3]
        const f = hz(50 + melody[syllable++ % melody.length] + (rand() < 0.16 ? 5 : 0))
        pluck(t, f, 0.05, 0.075, vary(980, 0.3), 'sawtooth', 0, 3, 0.008)
        air(t, vary(1900, 0.2), 900, 0.018, 0.05, 0, 2.4)
        break
      }
      // ------------------------------------------------ my turn
      case 'turn':
        glass([62, 69], 0.075, 0.6, 0.05)
        air(t, 480, 1500, 0.05, 0.26, 0, 0.8, 0.06)
        break
      case 'enemy':
        hum(124, 62, 0.5, 0.12)
        air(t, 1300, 260, 0.075, 0.34, 0, 0.9, 0.03)
        break
      case 'jump':
        air(t, 520, vary(2100, 0.1), 0.13, 0.2, -0.16, 0.8, 0.05)
        tone(t + 0.02, vary(196), 0.07, 0.17, 'triangle', 0.1, 0.004, 330, 0.11)
        tone(t + 0.15, 98, 0.12, 0.13, 'sine', 0, 0.003, 60)
        break
      case 'rewind':
        // A tape pulled back with a finger.
        for (let j = 0; j < 8; j++) pluck(t + j * 0.019, vary(190 * Math.pow(1.19, j)), 0.055, 0.05, 1900 + j * 420, 'square', 0.4 - j / 9, 3, 0.002)
        air(t, 800, 5200, 0.08, 0.2, 0, 1.5, 0.12)
        latch(300, 0.5)
        break
      case 'door':
        air(t, 3400, 300, 0.15, 0.3, -0.4, 1.2, 0.09)
        air(t + 0.16, 380, 3800, 0.13, 0.3, 0.4, 1.2, 0.02)
        glass([57, 69, 76], 0.055, 0.7, 0.045)
        break
      case 'strikeCard':
        air(t, 5600, 800, 0.14, 0.13, 0.2, 1.1)
        tone(t, vary(680), 0.055, 0.12, 'triangle', -0.1, 0.002, 170, 0.07)
        break
      case 'trickCard':
        glass([62, 65, 69], 0.034, 0.34, 0.036)
        air(t, 1500, 3300, 0.05, 0.13)
        break
      case 'powerCard':
        chord([50, 57, 62, 65, 69], 1.1, 0.034, 0.1)
        air(t, 260, 1900, 0.09, 0.7, 0, 0.8, 0.25)
        tone(t, 49, 0.17, 0.8, 'sine', 0, 0.03, 73, 0.4)
        break
      case 'script':
        for (let j = 0; j < 6; j++) tone(t + j * 0.032, 420 * Math.pow(1.17, (j * 5) % 7), 0.055, 0.05, 'square', j / 5 - 0.5, 0.002)
        latch(285, 0.6)
        break
      case 'cover':
        air(t, 420, 1500, 0.1, 0.2, 0, 0.7, 0.05)
        tone(t, hz(57), 0.07, 0.3, 'triangle', -0.15, 0.012)
        tone(t + 0.035, hz(62), 0.055, 0.32, 'sine', 0.15, 0.012)
        break
      case 'heal':
        glass([65, 69, 74], 0.075, 0.8, 0.045)
        tone(t, hz(53), 0.08, 0.7, 'sine', 0, 0.05)
        break
      case 'work':
        latch(420, 0.5)
        for (let j = 0; j < 4; j++) tone(t + 0.03 + j * 0.036, 330 * Math.pow(2, j / 4), 0.05, 0.06, 'triangle', j / 3 - 0.5)
        break
      case 'goal':
        glass([62, 69, 74, 78], 0.085, 1.5, 0.062)
        chord([50, 57, 62, 66], 1.7, 0.04, 0.12)
        break
      case 'money':
        bell(t, vary(1890, 0.02), 0.045, 0.3, -0.2, 2.76, 1.2)
        bell(t + 0.06, vary(2370, 0.02), 0.04, 0.42, 0.2, 2.76, 1.2)
        break
      case 'memory':
        // A music box behind a wall.
        glass([74, 81, 77, 86], 0.13, 1.7, 0.05)
        tone(t, hz(50), 0.06, 1.8, 'sine', 0, 0.25)
        break
      case 'shuffle':
        for (let j = 0; j < 9; j++) air(t + j * 0.026 + rand() * 0.006, 1800 + j * 170, 700, 0.07, 0.035, j / 8 - 0.5)
        break
      case 'module':
        glass([69, 76], 0.05, 0.55, 0.036)
        break
      case 'build':
        latch(186, 0.9)
        tone(t + 0.07, hz(57), 0.07, 0.34, 'triangle', 0.1)
        tone(t + 0.12, hz(64), 0.05, 0.4, 'sine', -0.1)
        break
      case 'link':
        tone(t, hz(62), 0.07, 0.3, 'triangle', -0.55)
        tone(t + 0.09, hz(69), 0.07, 0.42, 'triangle', 0.55)
        air(t, 900, 2100, 0.05, 0.16)
        break
      case 'cut':
        air(t, 5200, 500, 0.21, 0.075)
        tone(t, 830, 0.09, 0.12, 'sawtooth', 0.15, 0.001, 90, 0.05)
        air(t + 0.07, 3600, 1400, 0.07, 0.17, -0.3, 2)
        break
      case 'water':
        air(t, 700, 210, 0.2, 0.9, -0.3, 0.8, 0.14)
        air(t + 0.12, 320, 900, 0.14, 0.9, 0.35, 0.8, 0.2)
        tone(t, 58, 0.18, 0.9, 'sine', 0, 0.08, 43)
        break
      case 'boom':
        tone(t, 118, 0.4, 0.55, 'sine', 0, 0.002, 34, 0.18)
        air(t, 1600, 130, 0.34, 0.5, -0.1, 0.6)
        air(t + 0.05, 420, 90, 0.26, 0.8, 0.2, 0.6)
        break
      // ------------------------------------------------ blows
      case 'hit':
        tone(t, vary(196, 0.09), 0.23, 0.17, 'sine', 0, 0.001, 58, 0.055)
        air(t, vary(2500, 0.12), 480, 0.2, 0.085, 0.08, 0.8)
        pluck(t, vary(147), 0.06, 0.1, 1900, 'square', 0, 2)
        break
      case 'hitBig':
        tone(t, vary(152, 0.08), 0.37, 0.36, 'sine', 0, 0.001, 38, 0.12)
        air(t, 3300, 260, 0.27, 0.2, -0.1, 0.7)
        pluck(t, vary(98), 0.11, 0.24, 1500, 'sawtooth', 0, 3)
        for (let j = 0; j < 4; j++) air(t + 0.06 + j * 0.03 + rand() * 0.02, 3800 + rand() * 2200, 1700, 0.07, 0.03, rand() * 1.4 - 0.7)
        break
      case 'poison':
        for (let j = 0; j < 3; j++) tone(t + j * 0.047, vary(330 - j * 52, 0.08), 0.052, 0.07, 'sine', rand() - 0.5, 0.004, 190 - j * 24, 0.05)
        air(t, 900, 1700, 0.045, 0.16, 0, 3)
        break
      case 'armor':
        bell(t, vary(660, 0.06), 0.085, 0.24, 0.1, 2.76, 2.2)
        air(t, 4300, 2100, 0.1, 0.045)
        break
      case 'block':
        tone(t, vary(132), 0.2, 0.2, 'triangle', 0, 0.002, 82, 0.07)
        bell(t, vary(392, 0.04), 0.06, 0.3, -0.12, 1.41, 1.6)
        air(t, 1300, 520, 0.12, 0.08)
        break
      case 'miss':
        air(t, 1100, 3400, 0.12, 0.16, -0.65, 1.1, 0.05)
        air(t + 0.07, 3200, 900, 0.1, 0.2, 0.65, 1.1, 0.02)
        break
      case 'decoy':
        bell(t, vary(523, 0.05), 0.075, 0.42, 0.25, 1.53, 2)
        air(t, 2700, 800, 0.1, 0.12, 0.2)
        break
      case 'hurt':
        pluck(t, vary(118, 0.06), 0.16, 0.26, 1300, 'sawtooth', 0, 5)
        tone(t, 172, 0.21, 0.26, 'sine', 0, 0.002, 52, 0.09)
        air(t, 1700, 300, 0.17, 0.17, 0.12, 0.8)
        break
      case 'hurtBig':
        pluck(t, 87, 0.23, 0.5, 1700, 'sawtooth', 0, 7)
        tone(t, 148, 0.4, 0.62, 'sine', 0, 0.002, 33, 0.2)
        air(t, 2900, 180, 0.3, 0.42, 0, 0.6)
        tone(t + 0.02, 932, 0.05, 0.5, 'square', 0.35, 0.003, 466, 0.4)
        break
      case 'die':
        for (let j = 0; j < 7; j++) tone(t + j * 0.026, vary(880 * Math.pow(0.8, j), 0.06), 0.06, 0.07, 'triangle', rand() * 1.2 - 0.6)
        air(t, 3900, 240, 0.17, 0.32, 0, 0.8)
        tone(t, 110, 0.18, 0.3, 'sine', 0, 0.003, 41)
        break
      case 'eliteDie':
        tone(t, 122, 0.36, 0.9, 'sine', 0, 0.002, 31, 0.3)
        air(t, 4200, 170, 0.27, 0.8, 0.1, 0.6)
        line([69, 65, 62, 57, 50], 0.085, 0.8, 0.09)
        break
      case 'bossDie':
        air(t, 190, 3800, 0.19, 0.62, 0, 0.7, 0.55)
        tone(t + 0.56, 112, 0.5, 2.2, 'sine', 0, 0.003, 27, 0.7)
        air(t + 0.56, 3400, 90, 0.38, 1.7, -0.1, 0.5)
        for (const [i, n] of [38, 50, 57, 62, 66, 69, 74].entries()) {
          tone(t + 0.8 + i * 0.05, hz(n), 0.075, 3.4, 'triangle', (i % 2 ? 1 : -1) * 0.09 * i, 0.24)
          bell(t + 1.05 + i * 0.09, hz(n + 12), 0.032, 2.4, (i % 2 ? -1 : 1) * 0.1 * i, 2.005, 1)
        }
        break
      // ------------------------------------------------ their turn
      case 'step':
        tone(t, vary(92, 0.08), 0.1, 0.08, 'sine', rand() - 0.5, 0.002, 58)
        air(t, vary(1500, 0.2), 700, 0.05, 0.035, rand() - 0.5)
        break
      case 'spawn':
        pluck(t, 55, 0.13, 0.5, 900, 'sawtooth', 0, 6, 0.12)
        tone(t, 62, 0.15, 0.5, 'sine', 0, 0.06, 124, 0.4)
        air(t, 260, 1500, 0.1, 0.42, 0.2, 1.4, 0.2)
        break
      case 'repair':
        for (let j = 0; j < 3; j++) {
          air(t + j * 0.06, 2600, 1300, 0.09, 0.03, 0.2)
          tone(t + j * 0.06, 300 + j * 70, 0.05, 0.05, 'triangle', 0.2)
        }
        break
      case 'freeze':
        glass([86, 91, 93, 98], 0.028, 0.75, 0.03)
        air(t, 7200, 4300, 0.09, 0.38, 0, 1.6, 0.02)
        break
      case 'virus':
        tone(t, vary(208), 0.07, 0.17, 'sawtooth', -0.2, 0.004, 139, 0.12)
        tone(t + 0.05, vary(211), 0.06, 0.2, 'square', 0.2, 0.004, 104, 0.16)
        break
      case 'status':
        tone(t, vary(440), 0.05, 0.13, 'triangle', 0.1)
        tone(t + 0.035, vary(587), 0.036, 0.14, 'sine', -0.1)
        break
      case 'alarm':
        tone(t, hz(70), 0.052, 0.2, 'triangle', -0.2, 0.006, hz(69), 0.1)
        tone(t, hz(58), 0.06, 0.26, 'sine', 0.1, 0.006)
        break
      case 'reinforce':
        for (const dt of [0, 0.27, 0.54]) {
          tone(t + dt, 220, 0.13, 0.34, 'triangle', -0.2, 0.014, 294, 0.13)
          tone(t + dt, 111, 0.15, 0.34, 'sine', 0, 0.012, 148, 0.13)
          air(t + dt, 1700, 460, 0.12, 0.16, 0.1, 0.8)
        }
        air(t, 320, 2100, 0.1, 0.8, 0.2, 0.75, 0.28)
        break
      case 'blast':
        air(t, 6200, 420, 0.24, 0.24, 0, 0.7)
        tone(t, 1240, 0.09, 0.22, 'sawtooth', 0.12, 0.001, 105, 0.12)
        tone(t, 94, 0.3, 0.34, 'sine', 0, 0.002, 38, 0.12)
        break
      case 'train': {
        // It goes from one ear to the other over eight joints of the rail.
        for (let j = 0; j < 8; j++) {
          const pan = -0.85 + (1.7 * j) / 7
          const near = 1 - Math.abs(j - 3.4) / 5.2
          tone(t + j * 0.105, 86, 0.3 * near, 0.13, 'sine', pan, 0.002, 47)
          air(t + j * 0.105, 1900, 620, 0.2 * near, 0.07, pan)
          air(t + j * 0.105 + 0.045, 1300, 500, 0.13 * near, 0.06, pan)
        }
        air(t, 320, 760, 0.3, 1.05, 0, 0.5, 0.36)
        for (const n of [57, 58.05, 64, 69.1]) tone(t + 0.02, hz(n), 0.05, 0.95, 'sawtooth', 0.1, 0.12, hz(n) * 0.93, 0.8)
        break
      }
      case 'dead':
        hum(177, 38, 1.7, 0.24)
        air(t, 3270, 200, 0.26, 1.2)
        line([57, 54, 51, 45, 38], 0.19, 0.95)
        tone(t + 0.3, hz(74), 0.05, 1.8, 'sawtooth', 0, 0.01, hz(38), 1.5)
        break
      case 'escape':
        air(t, 2600, 240, 0.18, 0.42, -0.2)
        line([69, 62, 57], 0.07, 0.42, 0.085)
        latch(170, 0.8)
        break
      case 'done':
        line([50, 57, 62, 65, 69], 0.1, 1, 0.1)
        hum(49, 73, 1.1)
        break
      // ------------------------------------------------ the ride
      case 'depart':
        // The motor climbs its three gears.
        tone(t, 71, 0.13, 2.1, 'sawtooth', 0, 0.3, 236, 1.9)
        tone(t, 142, 0.045, 2.1, 'triangle', 0.2, 0.4, 472, 1.9)
        air(t, 190, 620, 0.24, 2.3, 0, 0.5, 0.7)
        for (const [j, at] of [0.52, 0.94, 1.25, 1.49, 1.69, 1.86].entries()) {
          tone(t + at, 82, 0.2, 0.11, 'sine', 0, 0.002, 46)
          air(t + at, 1500, 600, 0.11, 0.05, -0.2 + j * 0.08)
          air(t + at + 0.05, 1200, 500, 0.08, 0.05, 0.1)
        }
        break
      case 'doors':
        air(t, 5200, 2100, 0.12, 0.34, -0.3, 0.8, 0.02)
        air(t + 0.03, 4400, 1500, 0.1, 0.3, 0.35, 0.8, 0.02)
        tone(t + 0.31, 96, 0.26, 0.16, 'sine', 0, 0.002, 52)
        air(t + 0.31, 1600, 400, 0.17, 0.07)
        break
      case 'gate':
        for (let j = 0; j < 4; j++) {
          air(t + j * 0.052, 2700, 900, 0.13, 0.028, 0.1)
          tone(t + j * 0.052, 190 + j * 22, 0.09, 0.04, 'triangle', 0.1)
        }
        tone(t + 0.3, hz(81), 0.055, 0.17, 'square', 0, 0.003)
        tone(t + 0.3, 88, 0.2, 0.18, 'sine', 0, 0.002, 55)
        break
      case 'gift':
        glass([69, 74, 78, 81, 86], 0.06, 1.3, 0.045)
        air(t, 1600, 5200, 0.06, 0.5, 0, 1, 0.16)
        break
      case 'card':
        air(t, 1800, 4200, 0.1, 0.12, -0.2)
        glass([69, 74], 0.06, 0.7, 0.045)
        latch(260, 0.5)
        break
      case 'buy':
        bell(t, 1890, 0.045, 0.28, -0.2, 2.76, 1.2)
        bell(t + 0.055, 2370, 0.045, 0.34, 0.15, 2.76, 1.2)
        tone(t + 0.13, 180, 0.14, 0.12, 'triangle', 0, 0.002, 95)
        air(t + 0.13, 2100, 700, 0.12, 0.07)
        break
      case 'rest':
        chord([46, 53, 58, 62, 65], 3.4, 0.045, 0.9)
        air(t, 420, 190, 0.1, 2.2, 0, 0.6, 0.8)
        break
      case 'answer':
        air(t, 1840, 780, 0.09, 0.24, -0.07, 2.2, 0.012)
        tone(t + 0.02, hz(65), 0.07, 0.24, 'triangle', -0.1, 0.012)
        tone(t + 0.13, hz(72), 0.07, 0.4, 'sine', 0.1, 0.012)
        break
      case 'print':
        // The printer of the ticket machine and the knife behind it.
        for (let j = 0; j < 7; j++) {
          air(t + j * 0.038, vary(2500, 0.2), 1300, 0.19, 0.024, -0.1)
          tone(t + j * 0.038, 170 + (j % 3) * 24, 0.09, 0.03, 'square', 0.1)
        }
        air(t + 0.3, 5200, 900, 0.3, 0.06, 0.15)
        break
      case 'weld':
        // Oil under pressure, the ram, and sparks which fall for a while.
        tone(t, 58, 0.12, 0.56, 'sawtooth', 0, 0.2, 116, 0.5)
        air(t, 700, 2600, 0.12, 0.5, -0.1, 1.1, 0.34)
        tone(t + 0.5, 104, 0.36, 0.5, 'sine', 0, 0.001, 34)
        air(t + 0.5, 3000, 240, 0.34, 0.2)
        bell(t + 0.5, 311, 0.075, 1.3, 0, 1.41, 2)
        for (let j = 0; j < 9; j++) air(t + 0.56 + j * 0.045 + rand() * 0.03, 6200 - j * 260, 3600, 0.1 - j * 0.008, 0.03, rand() - 0.5)
        air(t + 0.95, 5200, 1500, 0.09, 0.6, 0.2, 0.7, 0.05)
        break
      case 'bet':
        bell(t, 1890, 0.05, 0.4, -0.25, 2.76, 1.2)
        line([62, 69, 74, 81], 0.075, 0.6, 0.085)
        bell(t + 0.3, 2520, 0.05, 0.7, 0.25, 2.76, 1.2)
        break
      case 'board':
        // Two steps up and the warmth of the carriage.
        tone(t, 92, 0.13, 0.09, 'sine', -0.2, 0.002, 58)
        tone(t + 0.22, 98, 0.13, 0.09, 'sine', -0.05, 0.002, 60)
        chord([50, 57, 62, 66], 1.9, 0.05, 0.25)
        glass([74, 78, 81], 0.12, 1.2, 0.035)
        break
      case 'arrive':
        // Wind first, then the joints slow down and the brakes sing.
        air(t, 240, 720, 0.3, 1.5, -0.3, 0.5, 0.9)
        for (const [j, at] of [0.3, 0.46, 0.64, 0.85, 1.1, 1.42].entries()) {
          tone(t + at, 84, 0.24, 0.12, 'sine', -0.4 + j * 0.08, 0.002, 46)
          air(t + at, 1700, 600, 0.12, 0.06, -0.4 + j * 0.08)
        }
        tone(t + 0.7, 1480, 0.03, 1.05, 'sine', 0.1, 0.35, 1290, 0.9)
        tone(t + 0.75, 2230, 0.015, 0.95, 'triangle', -0.1, 0.35, 1960, 0.8)
        tone(t + 1.72, 90, 0.3, 0.26, 'sine', 0, 0.002, 44)
        air(t + 1.74, 4200, 900, 0.15, 0.5, 0, 0.7, 0.02)
        break
      case 'ride':
        air(t, 260, 620, 0.2, 1.5, 0, 0.5, 0.4)
        for (const [j, at] of [0.06, 0.2, 0.42, 0.56, 0.8, 0.95, 1.24].entries()) {
          tone(t + at, 84, 0.17, 0.11, 'sine', j % 2 ? 0.12 : -0.12, 0.002, 47)
          air(t + at, 1500, 560, 0.09, 0.05, j % 2 ? 0.15 : -0.15)
        }
        break
      case 'gong':
        tone(t, 110, 0.24, 2.8, 'sine', 0, 0.002, 98, 1.6)
        bell(t, 147, 0.11, 3, 0, 1.41, 2.6)
        bell(t + 0.02, 220, 0.06, 2.4, 0.2, 2.76, 1.8)
        air(t, 1300, 160, 0.2, 1.3, 0, 0.7)
        break
      case 'change':
        // Steps in a tiled corridor, then the leaves of the board fall and the next line hums.
        for (let j = 0; j < 9; j++) {
          const at = 0.12 + j * 0.5
          const pan = j % 2 ? 0.16 : -0.16
          tone(t + at, vary(104, 0.05), 0.15, 0.1, 'sine', pan, 0.002, 58)
          air(t + at, 1900, 700, 0.085, 0.045, pan)
          air(t + at + 0.13, 1500, 600, 0.022, 0.06, -pan)
        }
        for (let j = 0; j < 16; j++) air(t + 1.7 + j * 0.028, 3300 - j * 60 + rand() * 700, 1500, 0.085, 0.022, -0.3 + j * 0.04)
        chord([38, 50, 57, 62], 3.6, 0.034, 1.5)
        break
      case 'terminus':
        // The lamps of the whole line come on one after another.
        for (let j = 0; j < 8; j++) {
          tone(t + j * 0.12, 90 + j * 9, 0.16, 0.09, 'sine', -0.35 + j * 0.1, 0.002, 50)
          bell(t + j * 0.12, hz([62, 64, 66, 69, 71, 74, 76, 78][j]), 0.036, 0.9, -0.35 + j * 0.1, 2.005, 1)
        }
        chord([38, 50, 57, 62, 66, 69], 3.8, 0.045, 0.9)
        break
      case 'upgrade':
        for (let j = 0; j < 5; j++) air(t + j * 0.045, 2300 + j * 260, 1200, 0.1, 0.026, 0.15)
        tone(t + 0.24, hz(62), 0.085, 0.5, 'triangle', -0.2)
        tone(t + 0.32, hz(69), 0.085, 0.8, 'triangle', 0.2)
        bell(t + 0.32, hz(81), 0.045, 1.1, 0, 2.005, 1.2)
        break
      case 'erase':
        for (let j = 0; j < 10; j++) air(t + j * 0.032, 3900 - j * 260 + rand() * 500, 1100, 0.12, 0.04, -0.5 + j * 0.1)
        air(t, 2700, 170, 0.15, 0.6, 0.2, 0.9, 0.12)
        break
      case 'light':
        // A main switch, the ballast catches, then a whole street of windows.
        tone(t, 82, 0.34, 0.2, 'sine', 0, 0.001, 44)
        air(t, 3200, 500, 0.27, 0.075)
        tone(t + 0.1, 100, 0.045, 1.6, 'sawtooth', 0, 0.15)
        glass([62, 66, 69, 74, 78, 81, 86], 0.115, 2.2, 0.05)
        chord([38, 50, 57, 62, 66], 3.4, 0.045, 0.6)
        break
      case 'minute':
        // The hand moves for the first time in nine years.
        tone(t, 74, 0.5, 0.42, 'sine', 0, 0.001, 36)
        air(t, 2300, 500, 0.38, 0.09)
        bell(t, 392, 0.09, 2.6, 0, 1.41, 1.7)
        for (const [i, n] of [38, 50, 57, 62, 66, 69, 74, 78, 81].entries()) {
          tone(t + 1.1 + i * 0.12, hz(n), 0.06, 6, 'triangle', (i % 2 ? 1 : -1) * 0.08 * i, 1)
        }
        break
      case 'win':
        glass([62, 66, 69, 74, 78, 81], 0.15, 2.6, 0.055)
        chord([38, 50, 57, 62, 66, 69], 4.4, 0.05, 0.5)
        break
      case 'lost':
        chord([38, 50, 53, 57, 60], 4.2, 0.045, 0.7)
        tone(t, hz(69), 0.055, 2, 'sine', 0.2, 0.05)
        tone(t + 0.9, hz(65), 0.055, 2, 'sine', -0.2, 0.05)
        tone(t + 1.8, hz(62), 0.055, 3, 'sine', 0, 0.05)
        break
      case 'thunder': {
        const pan = rand() * 1.2 - 0.6
        for (const [at, f, level, length] of [
          [0, 210, 0.34, 1.5],
          [0.22, 120, 0.42, 2.3],
          [0.85, 90, 0.36, 3.1],
          [1.7, 74, 0.27, 3.6],
        ])
          air(t + at, f, f * 0.55, level, length, pan * (1 - at / 3), 0.5, 0.05 + at * 0.12)
        tone(t + 0.05, 47, 0.2, 2.6, 'sine', 0, 0.1, 31)
        break
      }
      default: {
        const exhaustive: never = cue
        return exhaustive
      }
    }
  }
  return { play }
}
