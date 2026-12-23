// Shared synthesis primitives. Times are AudioContext seconds, including in offline renders.
export const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export type Synth = ReturnType<typeof synth>

export function synth(ctx: BaseAudioContext, out: AudioNode) {
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 2), ctx.sampleRate)
  const samples = noise.getChannelData(0)
  const rand = random(0xd0c)
  for (let i = 0; i < samples.length; i++) samples[i] = rand() * 2 - 1

  function voice(src: AudioScheduledSourceNode, last: AudioNode, t: number, duration: number, level: number, attack: number, pan: number) {
    const amp = ctx.createGain()
    const v = amp.gain
    v.setValueAtTime(0, t)
    v.linearRampToValueAtTime(level, t + attack)
    v.exponentialRampToValueAtTime(level * 0.002, t + duration)
    v.linearRampToValueAtTime(0, t + duration + 0.01)
    last.connect(amp)
    if (pan !== 0) {
      const p = ctx.createStereoPanner()
      p.pan.value = pan
      amp.connect(p).connect(out)
    } else amp.connect(out)
    src.start(t)
    src.stop(t + duration + 0.02)
  }
  function tone(
    t: number,
    frequency: number,
    level: number,
    duration: number,
    shape: OscillatorType = 'sine',
    pan = 0,
    attack = 0.006,
    end = frequency,
    glide = duration * 0.7,
  ) {
    const osc = ctx.createOscillator()
    osc.type = shape
    osc.frequency.setValueAtTime(frequency, t)
    if (frequency !== end) osc.frequency.exponentialRampToValueAtTime(end, t + glide)
    voice(osc, osc, t, duration, level, attack, pan)
  }
  function air(t: number, f: number, end: number, volume: number, duration: number, pan = 0, width = 1, attack = 0.004) {
    const src = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    src.buffer = noise
    src.loop = true
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(f, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + duration * 0.75)
    filter.Q.value = width
    src.connect(filter)
    voice(src, filter, t, duration, volume, attack, pan)
  }
  /** Oscillator through a closing low pass, from a soft pluck to a growl. */
  function pluck(t: number, frequency: number, level: number, duration: number, cut: number, shape: OscillatorType = 'sawtooth', pan = 0, sharp = 2, attack = 0.004) {
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    osc.type = shape
    osc.frequency.value = frequency
    filter.type = 'lowpass'
    filter.Q.value = sharp
    filter.frequency.setValueAtTime(cut, t)
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, cut * 0.28), t + duration * 0.8)
    osc.connect(filter)
    voice(osc, filter, t, duration, level, attack, pan)
  }
  /** Two operators: glass, bells and struck metal. */
  function bell(t: number, frequency: number, level: number, duration: number, pan = 0, ratio = 3.52, depth = 2.4) {
    const osc = ctx.createOscillator()
    const mod = ctx.createOscillator()
    const index = ctx.createGain()
    osc.frequency.value = frequency
    mod.frequency.value = frequency * ratio
    index.gain.setValueAtTime(frequency * depth, t)
    index.gain.exponentialRampToValueAtTime(frequency * 0.02, t + duration * 0.55)
    mod.connect(index).connect(osc.frequency)
    mod.start(t)
    mod.stop(t + duration + 0.02)
    voice(osc, osc, t, duration, level, 0.003, pan)
  }
  return { tone, air, pluck, bell }
}

/** A dark stereo room with unequal reflections, and a filtered dotted-eighth tape return. */
export function room(ctx: BaseAudioContext, out: AudioNode, beat: number) {
  const bus = ctx.createGain()
  const wet = ctx.createGain()
  const space = ctx.createConvolver()
  const decay = ctx.createBuffer(2, Math.round(ctx.sampleRate * 2.7), ctx.sampleRate)
  const rand = random(0x71ca)
  for (let channel = 0; channel < 2; channel++) {
    const data = decay.getChannelData(channel)
    let last = 0
    for (let i = 0; i < data.length; i++) {
      last += 0.24 * (rand() - 0.5 - last)
      const s = i / ctx.sampleRate
      if (s > 0.024) data[i] = last * Math.exp(-2 * s)
    }
    for (const ms of [33, 52, 79, 141]) data[Math.round((ctx.sampleRate * (ms + channel * 9)) / 1000)] += 1.3
  }
  space.buffer = decay
  wet.gain.value = 0.42
  bus.connect(out)
  bus.connect(space).connect(wet).connect(out)
  const echo = ctx.createDelay()
  const damp = ctx.createBiquadFilter()
  const feedback = ctx.createGain()
  echo.delayTime.value = beat * 0.75
  damp.frequency.value = 2050
  feedback.gain.value = 0.27
  bus.connect(echo).connect(damp).connect(feedback)
  feedback.connect(out)
  feedback.connect(echo)
  return {
    in: bus,
    tempo(next: number) {
      echo.delayTime.setTargetAtTime(next * 0.75, ctx.currentTime, 0.05)
    },
  }
}
