import { hz, room, synth } from './synth.ts'

// Music of the dives. One sequencer plays every track and thickens it with the heat:
// under a third it only watches, over two thirds it runs.

type Line = [step: number, note: number, beats: number][]
export interface Track {
  bpm: number
  /** Bass note and the chord above it, one row for each bar. */
  bars: number[][]
  /** 1 root, 5 fifth, 8 octave, 7 minor seventh, 2 minor second, - holds, . rests. */
  bass: [string, string]
  growl: number
  kick: [string, string, string]
  snare: [string, string, string]
  hat: [string, string, string]
  /** Digits point into the chord, a digit after ' is an octave higher. */
  arp: string
  arpTone: OscillatorType
  arpCut: number
  /** Heat from which the arpeggio can be heard. */
  arpFrom: number
  lead: Line[]
  leadTone: 'key' | 'glass' | 'brass'
  /** Drums made of oil barrels. */
  metal?: string
  /** The station clock. */
  tick?: boolean
  /** Platform gong before every eighth bar. */
  gong?: boolean
  pad: number
}

const dm = [38, 53, 57, 60, 64]
const dms = [38, 55, 57, 60, 65]
const bb = [34, 53, 57, 62, 65]
const gm = [31, 53, 58, 62, 69]
const a7 = [33, 52, 55, 61, 64]
const f = [29, 53, 57, 60, 67]
const c = [36, 52, 55, 62, 67]
const eb = [39, 55, 58, 62, 67]
const ebd = [38, 55, 58, 63, 67]
const ab = [32, 56, 60, 63, 67]
const cm = [36, 55, 58, 63, 67]
const e0 = [40, 55, 58, 62, 64]

const rest = '................'
export const tracks: Record<string, Track> = {
  // Under the lower town. Careful steps, everything drips.
  neon: {
    bpm: 98,
    bars: [dm, dm, bb, bb, gm, gm, dms, a7, dm, f, bb, c, gm, e0, dms, a7],
    bass: ['1-----1...5-....', '1.1.8.1.1.7.5.8.'],
    growl: 420,
    kick: ['x.........x.....', 'x.....x...x.....', 'x...x...x...x.x.'],
    snare: [rest, '....x.......x...', '....x.......x..x'],
    hat: ['......x.......x.', '..x...x...x...x.', 'x.xxx.x.x.xxx.xx'],
    arp: "0.2.1.3.0.2.'0.3.",
    arpTone: 'sawtooth',
    arpCut: 900,
    arpFrom: 0.12,
    lead: [[[0, 74, 1.5], [6, 77, 1], [11, 76, 2]], [], [[3, 74, 2.2]], [], [[0, 69, 1], [4, 72, 1], [10, 70, 2.5]], [], [[2, 69, 1.2], [8, 72, 2.4]], [[4, 73, 2]]],
    leadTone: 'key',
    pad: 1,
  },
  // Above the fog. Wide, colder, more air between the notes.
  shelter: {
    bpm: 92,
    bars: [bb, gm, dm, f, bb, gm, c, cm, bb, gm, dm, dms, eb, bb, c, cm],
    bass: ['1-------....5-..', '1..1..8.1..1..5.'],
    growl: 360,
    kick: ['x...............', 'x.......x.x.....', 'x..x..x.x..x..x.'],
    snare: [rest, '........x.......', '....x.......x...'],
    hat: ['..x.......x.....', '..x..x..x..x..x.', 'x.x.x.x.x.x.x.x.'],
    arp: "0..2..'0..1..'1.3.",
    arpTone: 'triangle',
    arpCut: 1900,
    arpFrom: 0,
    lead: [[[0, 77, 3]], [[4, 74, 2], [10, 72, 2]], [[0, 69, 3.5]], [], [[2, 74, 1.5], [8, 77, 1.5], [14, 79, 2.6]], [], [[4, 76, 3]], [[0, 75, 3]]],
    leadTone: 'glass',
    pad: 1.25,
  },
  // Red zone. The machine never stops.
  alarm: {
    bpm: 112,
    bars: [dm, dm, ebd, dm, dm, gm, ebd, a7, bb, bb, eb, dm, gm, ab, ebd, a7],
    bass: ['1.1...1.1.....2.', '1.1.1.8.1.1.2.7.'],
    growl: 620,
    kick: ['x.......x.......', 'x...x...x...x...', 'x...x...x...x.xx'],
    snare: [rest, '....x.......x...', '....x..x....x.x.'],
    hat: ['....x.......x...', '..x...x...x...x.', 'xxx.xxx.xxx.xxx.'],
    arp: "0'0.1.2'0.1.3.2.1.",
    arpTone: 'square',
    arpCut: 700,
    arpFrom: 0.2,
    lead: [[[0, 62, 1], [3, 63, 2]], [], [[8, 67, 1], [11, 63, 1.6]], [], [[0, 70, 1.5], [6, 69, 1.5], [12, 63, 2]], [], [[4, 74, 1], [8, 72, 2.6]], [[8, 73, 1.6]]],
    leadTone: 'brass',
    metal: '......x.......x.',
    pad: 0.8,
  },
  // She already knows where you run.
  panther: {
    bpm: 120,
    bars: [dm, dm, dm, ebd, gm, gm, eb, a7],
    bass: ['1..1..1.1..1..1.', '1.11..1.8.11..7.'],
    growl: 700,
    kick: ['x..x..x.x.......', 'x..x..x.x..x..x.', 'x..x..x.x..x..x.'],
    snare: [rest, '....x.......x...', '....x..x....x.xx'],
    hat: ['x...x...x...x...', 'x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
    arp: "0.0.2.0.'0.0.3.2.",
    arpTone: 'sawtooth',
    arpCut: 1000,
    arpFrom: 0.1,
    lead: [[[0, 74, 0.6], [3, 74, 0.6], [6, 75, 1.4]], [[8, 72, 0.6], [11, 70, 1.4]], [[0, 74, 0.6], [3, 77, 0.6], [6, 79, 1.8]], [[8, 75, 2]], [[0, 70, 1], [6, 74, 1.4]], [], [[0, 79, 0.6], [3, 77, 0.6], [6, 75, 1.4]], [[4, 73, 2.6]]],
    leadTone: 'brass',
    metal: '..x..x....x..x..',
    pad: 0.7,
  },
  // A procession. Somebody has been crowned over an empty town.
  regent: {
    bpm: 90,
    bars: [dm, gm, dm, a7, bb, gm, eb, a7],
    bass: ['1---1---1---5---', '1-1-1-8-1-1-5-7-'],
    growl: 380,
    kick: ['x.......x.......', 'x.......x.....x.', 'x...x...x...x.x.'],
    snare: ['....x.xx....x...', '....x.xxx...x.xx', 'x.xxx.xxx.xxx.xx'],
    hat: [rest, '..x...x...x...x.', 'x.x.x.x.x.x.x.x.'],
    arp: '0...1...2...3...',
    arpTone: 'square',
    arpCut: 520,
    arpFrom: 0,
    lead: [[[0, 62, 1.5], [6, 65, 0.8], [8, 69, 2]], [[0, 70, 1.5], [6, 69, 0.8], [8, 67, 2]], [[0, 62, 1.5], [6, 65, 0.8], [8, 74, 2.4]], [[0, 73, 3]], [[0, 65, 1.5], [6, 70, 0.8], [8, 74, 2]], [[0, 70, 3]], [[0, 75, 1.5], [6, 74, 0.8], [8, 70, 2]], [[0, 69, 1], [8, 73, 1.6]]],
    leadTone: 'brass',
    pad: 1.5,
  },
  // Dreams on a cassette, wound the wrong way.
  nyx: {
    bpm: 104,
    bars: [gm, eb, cm, dms, gm, bb, ab, a7],
    bass: ['1-------..5-....', '1..1..8.1..1..7.'],
    growl: 340,
    kick: ['x...............', 'x.........x.....', 'x..x..x...x..x..'],
    snare: [rest, '........x.......', '........x....x..'],
    hat: ['...x..x..x..x...', 'x..x..x..x..x.x.', 'x.xx.xx.xx.xx.xx'],
    arp: "0..2.'0.1..'1.3.'2.",
    arpTone: 'triangle',
    arpCut: 2600,
    arpFrom: 0,
    lead: [[[0, 86, 2], [6, 82, 2]], [[3, 79, 2.6]], [[0, 87, 1.5], [6, 86, 1.5], [12, 82, 2]], [], [[0, 81, 2], [6, 86, 2]], [[3, 77, 3]], [[0, 84, 1.5], [8, 80, 2.4]], [[4, 81, 1.2], [9, 85, 2.6]]],
    leadTone: 'glass',
    pad: 1.4,
  },
  // A gate, a wall, a tower. It walks slowly because it can.
  rook: {
    bpm: 84,
    bars: [dm, dm, ab, dm, dm, eb, ab, a7],
    bass: ['1-------1---2-1-', '1---1-1-1---2-7-'],
    growl: 760,
    kick: ['x.......x.......', 'x.....x.x.......', 'x...x.x.x...x.xx'],
    snare: ['........x.......', '....x.......x...', '....x..x....x.xx'],
    hat: [rest, '....x.......x...', '..x...x...x...x.'],
    arp: '0.......2...1...',
    arpTone: 'sawtooth',
    arpCut: 460,
    arpFrom: 0.3,
    lead: [[[0, 50, 3]], [[8, 51, 2]], [[0, 56, 3]], [[0, 50, 1.4], [8, 48, 1.6]], [[0, 57, 3]], [[0, 58, 1.5], [8, 55, 1.8]], [[0, 56, 3.4]], [[0, 49, 3]]],
    leadTone: 'brass',
    metal: 'x...........x...',
    pad: 1,
  },
  // Two beats every second. The clock is the only one who keeps time here.
  vypravci: {
    bpm: 120,
    bars: [dm, dm, cm, cm, bb, bb, a7, a7, gm, gm, dm, dm, eb, bb, dms, a7],
    bass: ['1---------------', '1...1.8.1...1.7.'],
    growl: 480,
    kick: [rest, 'x.......x.......', 'x...x...x...x...'],
    snare: [rest, rest, '....x.......x...'],
    hat: [rest, '..x...x...x...x.', 'x.xxx.xxx.xxx.xx'],
    arp: "0.1.2.3.'0.3.2.1.",
    arpTone: 'triangle',
    arpCut: 1500,
    arpFrom: 0.25,
    lead: [[], [], [[0, 75, 3]], [], [[0, 77, 1.5], [8, 74, 2]], [], [[0, 73, 3]], [], [[0, 70, 2], [8, 74, 2]], [], [[0, 69, 3]], [], [[0, 79, 1.5], [8, 77, 2]], [], [[0, 77, 1.5], [8, 74, 1.5]], [[0, 73, 3]]],
    leadTone: 'glass',
    tick: true,
    gong: true,
    pad: 1.3,
  },
}
const semis: Record<string, number> = { '1': 0, '2': 1, '5': 7, '7': 10, '8': 12 }
const parsed = new Map<string, (number | null)[]>()
/** "0.'2" becomes chord steps, the high ones shifted by ten. */
function pattern(text: string) {
  let out = parsed.get(text)
  if (out) return out
  out = []
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "'") out.push(10 + Number(text[++i]))
    else out.push(text[i] === '.' ? null : Number(text[i]))
  }
  parsed.set(text, out)
  return out
}
const over = (heat: number, from: number, to: number) => Math.max(0, Math.min(1, (heat - from) / (to - from)))

export function createDrive(ctx: BaseAudioContext, out: AudioNode) {
  const pump = ctx.createGain()
  pump.connect(out)
  const space = room(ctx, pump, 60 / 100)
  const wet = synth(ctx, space.in)
  const body = synth(ctx, pump)
  const drum = synth(ctx, out)

  function pad(chord: number[], t: number, length: number, level: number, heat: number) {
    const filter = ctx.createBiquadFilter()
    const amp = ctx.createGain()
    const end = t + length * 1.25
    filter.type = 'lowpass'
    filter.Q.value = -2
    filter.frequency.setValueAtTime(260, t)
    filter.frequency.exponentialRampToValueAtTime(820 + heat * 1300, t + length * 0.6)
    filter.frequency.exponentialRampToValueAtTime(260, end)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(level, t + length * 0.3)
    amp.gain.linearRampToValueAtTime(level * 0.8, t + length * 0.8)
    amp.gain.linearRampToValueAtTime(0, end)
    filter.connect(amp).connect(space.in)
    chord.slice(1).forEach((note, i) => {
      const osc = ctx.createOscillator()
      const pos = ctx.createStereoPanner()
      pos.pan.value = (i % 2 ? 1 : -1) * (0.3 + 0.12 * i)
      osc.type = i === 3 ? 'triangle' : 'sawtooth'
      osc.frequency.value = hz(note)
      osc.detune.setValueAtTime(i % 2 ? 7 : -7, t)
      osc.detune.linearRampToValueAtTime(i % 2 ? -6 : 6, end)
      osc.connect(pos).connect(filter)
      osc.start(t)
      osc.stop(end + 0.02)
    })
  }
  function kick(t: number, v: number) {
    drum.tone(t, 146, 0.36 * v, 0.3, 'sine', 0, 0.002, 46, 0.08)
    drum.air(t, 2600, 900, 0.17 * v, 0.032)
    pump.gain.cancelScheduledValues(t)
    pump.gain.setTargetAtTime(1 - 0.42 * v, t, 0.008)
    pump.gain.setTargetAtTime(1, t + 0.07, 0.11)
  }
  function snare(t: number, v: number) {
    drum.air(t, 1900, 1100, 0.46 * v, 0.19, 0.06, 0.6)
    drum.air(t + 0.004, 5600, 3200, 0.3 * v, 0.13, -0.1, 0.7)
    drum.tone(t, 196, 0.13 * v, 0.11, 'triangle', 0, 0.002, 132, 0.05)
  }
  function lead(track: Track, t: number, note: number, length: number, pan: number, heat: number) {
    const at = hz(note)
    if (track.leadTone === 'glass') {
      wet.bell(t, at, 0.085 + heat * 0.03, length * 1.3, pan, 2.005, 1.1)
      wet.tone(t, at * 0.5, 0.03, length, 'sine', -pan, 0.02)
    } else if (track.leadTone === 'brass') {
      for (const cents of [-0.004, 0.004]) wet.pluck(t, at * (1 + cents), 0.085 + heat * 0.03, length, 760 + heat * 1900, 'sawtooth', pan * (cents > 0 ? 1 : -1), 1, 0.035)
      wet.tone(t, at * 0.5, 0.03, length, 'triangle', 0, 0.03)
    } else {
      wet.tone(t, at, 0.105, length, 'sine', pan, 0.012, at * 0.998)
      wet.tone(t, at * 2.004, 0.04, length * 0.5, 'sine', -pan, 0.008)
      wet.tone(t, at * 3.01, 0.017, 0.3, 'sine', pan, 0.002)
    }
  }
  function step(index: number, t: number, track: Track, heat: number, danger = 0) {
    const beat = 60 / track.bpm
    const part = index % 16
    const n = Math.floor(index / 16)
    const chord = track.bars[n % track.bars.length]
    const round = Math.floor(n / track.bars.length)
    const tier = heat < 0.34 ? 0 : heat < 0.67 ? 1 : 2
    const swing = part % 2 ? beat * 0.02 : 0
    if (part === 0) {
      if (n === 0) space.tempo(beat)
      pad(chord, t, beat * 4, 0.031 * track.pad, heat)
    }
    // Bass. A dash keeps the note sounding.
    const line = track.bass[tier === 2 ? 1 : 0]
    const mark = line[part]
    if (mark in semis) {
      let held = 1
      while (part + held < 16 && line[part + held] === '-') held++
      const pitch = hz(chord[0] + semis[mark])
      const length = (held * beat) / 4 + 0.05
      body.pluck(t + swing, pitch, 0.13 + heat * 0.05, Math.max(0.16, length), track.growl * (0.7 + heat * 1.4), 'sawtooth', 0, 5)
      body.tone(t + swing, pitch, 0.125, Math.max(0.2, length), 'sine', 0, 0.006)
    }
    if (track.kick[tier][part] === 'x') kick(t, 0.62 + 0.3 * heat)
    if (track.snare[tier][part] === 'x') snare(t + swing, part % 4 === 0 ? 0.5 + 0.35 * heat : 0.22 + 0.2 * heat)
    if (track.hat[tier][part] === 'x') drum.air(t + swing, 8600, 6900, (part % 4 === 2 ? 0.21 : 0.11) * (0.6 + heat * 0.6), part % 8 === 6 ? 0.13 : 0.05, part % 4 === 0 ? -0.35 : 0.3, 0.7)
    if (track.metal && heat > 0.3 && track.metal[part] === 'x') {
      const base = 170 + (part % 5) * 34
      for (const [k, x] of [1, 2.76, 5.4].entries()) wet.tone(t, base * x, (0.05 / (k + 1)) * over(heat, 0.3, 0.7), 0.42 / (k + 1), 'sine', part < 8 ? -0.5 : 0.5, 0.002)
      drum.air(t, 2600, 900, 0.07 * over(heat, 0.3, 0.7), 0.08, part < 8 ? -0.4 : 0.4)
    }
    const step_ = pattern(track.arp)[part]
    const loud = over(heat, track.arpFrom, track.arpFrom + 0.35)
    if (step_ !== null && step_ !== undefined && loud > 0.02) {
      const note = chord[1 + (step_ % 10)] + (step_ >= 10 ? 12 : 0)
      wet.pluck(t + swing, hz(note), 0.095 * (0.4 + 0.6 * loud), beat * 0.42, track.arpCut * (1.1 + heat * 2.6), track.arpTone, part % 4 < 2 ? -0.42 : 0.42, 4)
    }
    // The tune waits one round before it comes in, then it leaves every fourth.
    const phrase = track.lead[n % track.lead.length]
    if ((round > 0 || heat > 0.45 || n >= 4) && round % 4 !== 3)
      for (const [at, note, beats] of phrase) if (at === part) lead(track, t + swing, note, beats * beat, n % 2 ? 0.3 : -0.26, heat)
    if (track.tick && part % 4 === 0) {
      const tock = part % 8 === 4
      drum.tone(t, tock ? 1480 : 2050, 0.05 + 0.02 * heat, 0.035, 'triangle', tock ? 0.12 : -0.12, 0.001, tock ? 1100 : 1500, 0.02)
      drum.air(t, tock ? 3100 : 4300, 2400, 0.1, 0.02, tock ? 0.12 : -0.12, 2)
    }
    if (track.gong && n % 8 === 7 && [0, 5, 10].includes(part)) {
      const note = [74, 69, 65][[0, 5, 10].indexOf(part)]
      wet.bell(t, hz(note), 0.075, 2.6, 0, 1.0, 0.5)
      wet.tone(t, hz(note) * 2.01, 0.02, 1.2, 'sine', 0.2)
    }
    // Close to being found, the player can hear their own heart.
    if (danger > 0 && (part % 8 === 0 || part % 8 === 1)) {
      const second = part % 8 === 1
      drum.tone(t + (second ? beat * 0.12 : 0), second ? 62 : 54, (second ? 0.24 : 0.34) * danger, 0.2, 'sine', 0, 0.012, 36, 0.12)
    }
    // At full heat a thin string rises above everything.
    if (part === 0 && heat > 0.7) {
      const top = hz(chord[4] + 24)
      wet.tone(t, top * 0.985, 0.012 * over(heat, 0.7, 1), beat * 4.4, 'sawtooth', 0.4, beat * 2, top, beat * 4)
      wet.tone(t, top * 1.012, 0.012 * over(heat, 0.7, 1), beat * 4.4, 'sawtooth', -0.4, beat * 2, top, beat * 4)
    }
  }
  return { step }
}
