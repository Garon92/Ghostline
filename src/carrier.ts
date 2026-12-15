import { hz, random } from './synth'

const range = (v: number) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0)

// A narrow wash of radio air. Changing playback speed moves the passband
// without changing its level. It is completely removed at the null.
function staticBand(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(1, 29142, 12000)
  const data = buffer.getChannelData(0),
    rand = random(0xd141)
  let treble = 0,
    bass = 0
  for (let i = 0; i < data.length; i++) {
    treble += 0.59 * (rand() - 0.5 - treble)
    bass += 0.23 * (treble - bass)
    data[i] = (treble - bass) * Math.min(1, i / 72, (data.length - 1 - i) / 72)
  }
  return buffer
}

function receiver(ctx: BaseAudioContext, out: AudioNode) {
  const carrier = ctx.createOscillator(),
    upper = ctx.createOscillator()
  const flutter = ctx.createOscillator(),
    depth = ctx.createGain(),
    tremolo = ctx.createGain()
  const tone = ctx.createGain(),
    overtone = ctx.createGain()
  const air = ctx.createBufferSource(),
    interference = ctx.createGain()
  const position = ctx.createStereoPanner(),
    channel = ctx.createGain()
  tone.gain.value = 0
  interference.gain.value = 0
  depth.gain.value = 0
  carrier.frequency.value = hz(62)
  upper.frequency.value = hz(65)
  overtone.gain.value = 0.78
  carrier.connect(tone)
  upper.connect(overtone).connect(tone)
  flutter.connect(depth).connect(tremolo.gain)
  tone.connect(tremolo).connect(position)
  air.buffer = staticBand(ctx)
  air.loop = true
  air.connect(interference).connect(position)
  position.connect(channel).connect(out)
  const sources = [carrier, upper, flutter, air]
  const now = ctx.currentTime
  channel.gain.setValueAtTime(0, now)
  channel.gain.setTargetAtTime(1, now, 0.018)
  for (const src of sources) src.start(now)

  let previousOffset: number | undefined, previousPhase: number | undefined
  function tune(offset: number, phase: number) {
    if (offset === previousOffset && phase === previousPhase) return
    const t = ctx.currentTime
    const coarse = Math.sign(offset) * Math.sqrt(Math.abs(offset))
    const fine = Math.sign(phase) * Math.sqrt(Math.abs(phase))
    const error = Math.min(1, Math.hypot(coarse, fine))
    function set(param: AudioParam, value: number) {
      if (previousOffset === undefined) param.setValueAtTime(value, t)
      else param.setTargetAtTime(value, t, 0.027)
    }
    // Both voices turn with the dial, only the upper voice drifts with
    // phase. The wobble gives a second cue on mono speakers.
    set(position.pan, 0.86 * coarse)
    set(carrier.detune, 218 * coarse)
    set(upper.detune, 218 * coarse + 114 * fine)
    set(flutter.frequency, 0.45 + 10 * Math.abs(fine))
    set(depth.gain, 0.48 * Math.abs(fine))
    set(air.playbackRate, 1 + 0.32 * coarse)
    set(interference.gain, 0.225 * error)
    set(tone.gain, 0.064 - 0.02 * error)
    previousOffset = offset
    previousPhase = phase
  }
  return {
    tune,
    close() {
      const at = ctx.currentTime
      channel.gain.setTargetAtTime(0, at, 0.016)
      for (const src of sources) src.stop(at + 0.145)
    },
  }
}

// Six opening pitches by five answers give each of the 29 districts a
// distinct call. A descending response resolves to D or A. The reflections
// are written into the short buffer, so no delay network runs between IDs.
function callSign(ctx: BaseAudioContext, zone: number) {
  const hzOut = 16000
  const n = Math.round(2.64 * hzOut)
  const buf = ctx.createBuffer(2, n, hzOut)
  const l = buf.getChannelData(0),
    r = buf.getChannelData(1)
  const rand = random(0x5010 + zone)
  const first = [57, 60, 62, 65, 67, 69][zone % 6]
  const answer = [62, 65, 69, 67, 60][Math.floor(zone / 6)]
  const returnNote = zone % 2 ? 57 : 62
  const notes = [first, answer, [65, 67, 69, 70, 72][(zone * 3) % 5], returnNote]
  const onsets = [0.065, 0.36 + (zone % 3) * 0.052, 0.82 + (zone % 4) * 0.063, 1.34]
  const dry = new Float32Array(n)
  function note(midi: number, start: number, seconds: number, volume: number, pan: number) {
    const length = Math.floor(seconds * hzOut),
      at = Math.round(start * hzOut)
    const inc = (2 * Math.PI * hz(midi)) / hzOut
    let phase = 0,
      air = 0
    const left = Math.sqrt(1 - pan),
      right = Math.sqrt(1 + pan)
    for (let i = 0; i < length; i++) {
      const progress = i / length
      // Slight tape sag at the attack, opening into a soft glass partial.
      phase += inc * (1 - 0.021 * Math.exp(-progress * 24) + 0.0017 * Math.sin(19 * progress))
      const env = Math.min(1, progress * 10) * (1 - progress) ** 2 * volume
      air += 0.39 * (rand() - 0.5 - air)
      const sample = env * (Math.sin(phase) + 0.25 * (1 - progress) * Math.sin(phase * 2.007) + 0.15 * air)
      l[at + i] += sample * left
      r[at + i] += sample * right
      dry[at + i] += sample
    }
  }
  note(50, 0, 2.4, 0.34, 0.06)
  for (let i = 0; i < notes.length; i++)
    note(notes[i], onsets[i], i === 3 ? 1.26 : 0.79, i === 3 ? 1.06 : 0.93, i % 2 ? 0.28 : -0.3)
  let haze = 0,
    power = 0
  for (let i = 0; i < n; i++) {
    haze += 0.21 * (dry[i] - haze)
    dry[i] = haze
    const fade = Math.min(1, (n - 1 - i) / 2000)
    l[i] = (l[i] + 0.27 * (dry[i - 1805] || 0) + 0.16 * (dry[i - 5432] || 0)) * fade
    r[i] = (r[i] + 0.26 * (dry[i - 2511] || 0) + 0.15 * (dry[i - 7110] || 0)) * fade
    power += l[i] ** 2 + r[i] ** 2
  }
  const gain = 0.089 * Math.sqrt((2 * n) / power)
  for (let i = 0; i < n; i++) {
    l[i] *= gain
    r[i] *= gain
  }
  return buf
}

export function createCarrier(ctx: BaseAudioContext, out: AudioNode) {
  let radio: ReturnType<typeof receiver> | undefined
  let call: { source: AudioBufferSourceNode; gain: GainNode } | undefined
  function interrupt() {
    if (!call) return
    const t = ctx.currentTime
    call.gain.gain.setTargetAtTime(0, t, 0.016)
    call.source.stop(t + 0.145)
    call = undefined
  }
  function silence() {
    radio?.close()
    radio = undefined
  }
  function scan(offset: number, phase: number) {
    interrupt()
    radio ??= receiver(ctx, out)
    radio.tune(range(offset), range(phase))
  }
  function signature(zone: number) {
    silence()
    interrupt()
    const id = Number.isFinite(zone) ? Math.max(0, Math.min(28, Math.trunc(zone))) : 0
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = callSign(ctx, id)
    source.connect(gain).connect(out)
    // Let the acknowledgement finish when the receiver modal closes.
    source.onended = () => {
      if (call?.source === source) call = undefined
    }
    call = { source, gain }
    source.start()
  }
  return { scan, silence, signature }
}
