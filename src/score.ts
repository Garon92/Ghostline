import { hz, room, synth } from './synth'
export type Mood = 'neon' | 'alarm' | 'shelter'
export const stations = { neon: 'Poslední spoj', alarm: 'Červená zóna', shelter: 'Nad mlhou' }
export const beat = 60 / 76
export const stepTime = beat / 4

// Bass, then four inner voices. Common tones let the scene change on any bar.
const d = [38, 53, 57, 60, 64],
  bb = [34, 53, 57, 62, 65],
  g = [31, 53, 58, 62, 69],
  a = [33, 52, 55, 61, 64]
const f = [29, 53, 57, 60, 67],
  c = [36, 52, 55, 62, 67],
  ds = [38, 55, 57, 60, 65],
  e = [40, 55, 58, 62, 65]
const changes = {
  neon: [d, d, bb, bb, g, g, ds, a, d, f, bb, c, g, e, ds, a],
  shelter: [bb, bb, c, d, bb, f, g, c, f, f, c, d, bb, g, c, c],
  alarm: [d, e, d, bb, d, e, ds, a, g, e, d, a, bb, g, e, a],
}
// Call and response. Rest bars leave space for the rain, radio and event signals.
type Line = [number, number, number][] // sixteenth, MIDI, sustain in beats
const phrases: Line[] = [
  [
    [0, 69, 2.4],
    [6, 72, 1.3],
    [10, 76, 3.8],
  ],
  [
    [5, 74, 2.7],
    [12, 69, 1.8],
  ],
  [
    [1, 65, 4.2],
    [11, 64, 1.6],
    [14, 62, 4.3],
  ],
  [],
  [
    [3, 62, 2],
    [8, 69, 4.6],
  ],
  [
    [2, 67, 2.6],
    [10, 65, 2.7],
  ],
  [
    [0, 64, 1.8],
    [5, 65, 1.6],
    [9, 62, 4.2],
  ],
  [
    [11, 61, 1.8],
    [14, 64, 1.4],
  ],
  [[0, 62, 6]],
  [
    [6, 60, 1.8],
    [11, 65, 3],
  ],
  [
    [4, 69, 1.6],
    [7, 72, 3.2],
    [14, 69, 1.4],
  ],
  [[2, 67, 4.6]],
  [
    [0, 65, 2.5],
    [6, 62, 3.8],
  ],
  [
    [8, 64, 2],
    [11, 65, 1.5],
    [14, 67, 2],
  ],
  [[3, 69, 5.4]],
  [],
]

export function createScore(ctx: BaseAudioContext, out: AudioNode) {
  const wet = room(ctx, out, beat)
  const lead = synth(ctx, wet)
  const dry = synth(ctx, out)
  // Slow pairs of oscillators drift in opposite directions through a moving low pass.
  function strings(chord: number[], t: number, bright: boolean, bar: number) {
    const filter = ctx.createBiquadFilter(),
      amp = ctx.createGain(),
      end = t + beat * 6
    filter.type = 'lowpass'
    filter.Q.value = -2
    filter.frequency.setValueAtTime(310, t)
    filter.frequency.exponentialRampToValueAtTime(bright ? 1350 : 740, t + beat * 2.7)
    filter.frequency.exponentialRampToValueAtTime(290, end)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(0.025, t + beat * 1.35)
    amp.gain.linearRampToValueAtTime(0.019, t + beat * 4)
    amp.gain.linearRampToValueAtTime(0, end)
    filter.connect(amp).connect(wet)
    chord.slice(1).forEach((note, i) => {
      const source = ctx.createOscillator(),
        pos = ctx.createStereoPanner()
      pos.pan.value = (i % 2 === 0 ? -1 : 1) * (0.33 + 0.11 * i)
      source.type = i === 3 ? 'triangle' : 'sawtooth'
      source.frequency.value = hz(note)
      const drift = (i % 2 ? 1 : -1) * (3 + (bar % 5))
      source.detune.setValueAtTime(drift, t)
      source.detune.linearRampToValueAtTime(-drift, end)
      source.connect(pos).connect(filter)
      source.start(t)
      source.stop(end + 0.02)
    })
  }
  // A breathy counterline with delayed vibrato. It floats above alternate verses
  // and falls away completely during alerts so the low warning pulses read clearly.
  function bow(t: number, note: number, pan: number) {
    const shape = ctx.createBiquadFilter(),
      amp = ctx.createGain(),
      vibrato = ctx.createOscillator(),
      depth = ctx.createGain(),
      position = ctx.createStereoPanner()
    const pitch = hz(note),
      end = t + beat * 6
    vibrato.frequency.value = 4.16 + pan * 0.27
    depth.gain.setValueAtTime(0, t)
    depth.gain.linearRampToValueAtTime(8, t + 1.6)
    vibrato.connect(depth)
    shape.frequency.value = pitch * 1.85
    shape.Q.value = -2
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(0.043, t + 1.26)
    amp.gain.exponentialRampToValueAtTime(0.0001, end)
    position.pan.value = pan
    shape.connect(amp).connect(position).connect(wet)
    for (const cents of [-6, 6]) {
      const string = ctx.createOscillator()
      string.type = 'triangle'
      string.frequency.setValueAtTime(pitch * 0.971, t)
      string.frequency.exponentialRampToValueAtTime(pitch, t + 0.4)
      string.detune.value = cents
      depth.connect(string.detune)
      string.connect(shape)
      string.start(t)
      string.stop(end + 0.02)
    }
    vibrato.start(t)
    vibrato.stop(end + 0.02)
  }
  function key(at: number, note: number, level: number, length: number, pan: number) {
    const pitch = hz(note)
    lead.tone(at, pitch, level, length, 'sine', pan, 0.014, pitch * 0.998)
    lead.tone(at, pitch * 2.004, level * 0.29, length * 0.52, 'sine', -pan, 0.008)
    lead.tone(at, pitch * 3.012, level * 0.09, 0.36, 'sine', pan, 0.002)
    lead.air(at, 650, 160, level * 0.29, 0.16, pan)
  }
  function step(index: number, t: number, mood: Mood, activity: number) {
    const part = index % 16,
      bar = Math.floor(index / 16) % 16,
      passage = Math.floor(index / 256) % 4
    const alarm = mood === 'alarm',
      shelter = mood === 'shelter'
    const chord = changes[mood][bar]
    const root = hz(chord[0]),
      swing = part % 2 ? 0.017 : 0
    if (part === 0) {
      strings(chord, t, shelter, bar)
      if (!alarm && (shelter || passage === 1 || passage === 3 || bar === 3) && bar % 4 !== 1) {
        const voice = chord[[2, 4, 3, 1][bar % 4]]
        bow(t + 0.23, voice + (shelter || passage === 3 ? 12 : 0), bar % 2 ? 0.36 : -0.32)
      }
      dry.tone(t, root, 0.087, beat * 6, 'sine', 0, 0.08, root * 0.998)
      dry.tone(t, root * 2, 0.031, beat * 4.5, 'triangle', 0, 0.12)
      if (bar % 4 === 0) lead.air(t, 250, 1380, 0.022, 5, 0.43, 1, 1.7)
    }
    if (alarm) {
      // A low double pulse, a narrow metallic sequence and a displaced accent.
      if ([0, 3, 8, 11].includes(part))
        dry.tone(t, 118, part % 8 === 0 ? 0.18 : 0.1, 0.34, 'sine', 0, 0.004, 46, 0.094)
      if (part % 2 === 0 || (bar % 4 === 3 && part > 12)) {
        const n = chord[[2, 1, 3, 1, 2, 4, 2, 3][Math.floor(part / 2)]]
        key(
          t + swing,
          n + (part === 10 ? 12 : 0),
          part % 4 === 0 ? 0.071 : 0.038,
          0.49,
          part < 8 ? -0.37 : 0.37,
        )
      }
      if (part === 14 && bar % 2) lead.air(t, 480, 2400, 0.085, 0.37, -0.47, 1.6, 0.18)
    } else {
      const line = phrases[(bar + (passage === 2 ? 8 : 0)) % 16]
      for (const [offset, note, duration] of line) {
        if (offset !== part || (passage === 1 && bar < 4)) continue
        // The refuge replaces the minor dominant by a suspended major colour.
        const pitch = shelter ? (note === 61 ? 62 : note) + (bar % 4 === 0 ? 12 : 0) : note
        const rest = passage === 3 && bar >= 8 && !shelter
        if (!rest)
          key(t + swing, pitch, passage === 1 ? 0.069 : 0.092, duration * beat, bar % 2 ? 0.28 : -0.24)
      }
      if ((passage % 2 === 1 || shelter) && [3, 11].includes(part)) {
        key(t + swing, chord[part === 3 ? 2 : 4] + 12, 0.028, 2.3, part === 3 ? -0.63 : 0.62)
      }
      if (!shelter && (activity > 0.1 || (bar >= 8 && passage !== 1))) {
        if (part === 0 || part === 10 || (part === 7 && bar % 2))
          dry.tone(t, 123, 0.14, 0.51, 'sine', 0, 0.004, 46, 0.105)
        if (part === 8) {
          dry.tone(t, 172, 0.048, 0.19, 'triangle', 0, 0.002, 109)
          lead.air(t + 0.008, 1750, 700, 0.095, 0.35, 0.15, 0.65)
        }
      }
    }
    if (!shelter && (alarm || activity > 0.15) && (part % 4 === 2 || (activity > 0.6 && part % 3 === 0))) {
      dry.air(
        t + swing,
        7000,
        3800,
        part % 4 === 2 ? 0.049 : 0.022,
        0.105,
        part % 3 === 0 ? -0.44 : 0.28,
        0.8,
      )
      if (part === 6 || part === 14) dry.tone(t, root * 2, 0.047, 0.39, 'triangle')
    }
  }
  return { step }
}
