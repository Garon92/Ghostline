type Mood = 'neon' | 'alarm' | 'shelter'
type Levels = Record<Mood, number>
type Field = {
  l: Float32Array
  r: Float32Array
  hz: number
  rand: () => number
}
const tau = Math.PI * 2
const d = 73.4162

// A small room reflection is baked into the close sounds. Distant sounds
// have their own reflections and travel times, so the space is not uniform.
function scatter(field: Field, mono: Float32Array, start: number, pan: number, gain: number) {
  const { hz, l, r } = field
  const i = Math.round(start * hz)
  const left = i + Math.round(hz * 0.00055 * Math.max(0, pan))
  const right = i + Math.round(hz * 0.00055 * Math.max(0, -pan))
  const a = gain * Math.sqrt(1 - pan),
    b = gain * Math.sqrt(1 + pan)
  const n = Math.min(mono.length, l.length - Math.max(left, right))
  for (let j = 0; j < n; j++) {
    l[left + j] += a * mono[j]
    r[right + j] += b * mono[j]
  }
}

// The diffuse rain behind the building. A darker common wash underneath two
// independent, brighter sheets of water. The roof edges catch individual hits.
function rain(field: Field) {
  const { l, r, hz, rand } = field
  let xl = 0,
    xr = 0,
    yl = 0,
    yr = 0,
    low = 0,
    rumble = 0
  for (let i = 0; i < l.length; i++) {
    const u = rand() - 0.5,
      v = rand() - 0.5
    xl += 0.49 * (u - xl)
    xr += 0.49 * (v - xr)
    yl += 0.16 * (xl - yl)
    yr += 0.16 * (xr - yr)
    low += 0.24 * (xl + xr - low)
    rumble += 0.055 * (low - rumble)
    l[i] = xl - yl + 0.36 * (low - rumble)
    r[i] = xr - yr + 0.36 * (low - rumble)
  }
  // Many short, differently damped impacts rather than a wash of treble.
  const splash = new Float32Array(Math.round(hz * 0.013))
  for (let t = 0.02; t < l.length / hz - 0.04; t += 0.0018 + rand() * 0.0045) {
    const damping = 0.939 + 0.032 * rand()
    const brightness = 0.32 + 0.42 * rand()
    const gain = 0.17 + rand() ** 3 * 1.1
    let x = 0,
      y = 0,
      env = 1
    for (let i = 0; i < splash.length; i++) {
      x += brightness * (rand() - 0.5 - x)
      y += 0.22 * (x - y)
      splash[i] = (x - y) * env
      env *= damping
    }
    scatter(field, splash, t, rand() * 1.9 - 0.95, gain)
  }
}

// An uneven trickle landing on bent sheet metal. The initial splash excites
// a pair of short inharmonic modes. The next drop can land in a different spot.
function awning(field: Field) {
  const { hz, l, rand } = field
  const drop = new Float32Array(Math.round(hz * 0.155))
  for (let t = 0.3; t < l.length / hz - 0.8; t += 0.24 + rand() ** 2 * 1.52) {
    const pan = (rand() > 0.5 ? 1 : -1) * (0.35 + rand() * 0.56)
    const weight = 0.24 + 0.76 * rand()
    const repeats = 1 + Math.floor(rand() ** 2 * 4)
    for (let k = 0; k < repeats; k++) {
      const when = t + k * (0.045 + rand() * 0.07)
      const damping = 0.983 + rand() * 0.012
      const pitch = pan > 0 ? d * 6 : d * 4
      const body = (tau * pitch * (0.95 + rand() * 0.1)) / hz
      let x = 0,
        y = 0,
        amp = 1,
        ring = 0,
        phase = 0
      for (let i = 0; i < drop.length; i++) {
        x += 0.68 * (rand() - 0.5 - x)
        y += 0.28 * (x - y)
        ring += 0.03 * (amp - ring)
        phase += body * (1 + 0.18 * amp)
        drop[i] = (x - y) * amp + ring * (0.094 * Math.sin(phase) + 0.055 * Math.sin(phase * 2.71))
        amp *= damping
      }
      const volume = weight / (1 + k * 0.72)
      scatter(field, drop, when, pan, volume)
      scatter(field, drop, when + 0.029, -pan * 0.58, 0.18 * volume)
      scatter(field, drop, when + 0.084, pan * 0.2, 0.09 * volume)
      scatter(field, drop, when + 0.147, -pan * 0.83, 0.05 * volume)
    }
  }
}

// Turbulence in three parts of the roof. The opening in each vent breathes
// in the wind; its resonant frequency and position drift with the gust.
function rooftop(field: Field) {
  const { hz, l, r, rand } = field
  for (const pan of [-0.85, 0.85, 0]) {
    const a = rand() * tau,
      b = rand() * tau
    let body = 0,
      whistle = 0,
      edge = 0,
      mid = 0,
      gust = 0,
      speed = 0,
      target = 0,
      tone = 0.2
    for (let i = 0; i < l.length; i++) {
      if ((i & 63) === 0) {
        const t = (i + 64) / hz
        target = 0.54 + 0.29 * Math.sin(t * 0.86 + a) + 0.15 * Math.sin(t * 1.51 + b)
        speed = (target - gust) / 64
        tone = 0.19 + 0.12 * target + 0.04 * Math.sin(0.53 * t + b)
      }
      gust += speed
      const source = rand() - 0.5
      mid += 0.18 * (source - mid)
      edge += 0.103 * (mid - edge)
      body += tone * whistle
      whistle += tone * (mid - body - 0.39 * whistle)
      const sound = (mid - edge + whistle * 0.47) * gust
      l[i] += (1 - pan) * sound
      r[i] += (1 + pan) * sound
    }
  }
}

// Low, diffuse rumbles with several distinct wavefronts and reflected tails.
// The bass travels together; the upper rumble spreads across the skyline.
function thunder(field: Field) {
  const { hz, rand } = field
  for (const [start, pan, power] of [
    [6.2, -0.55, 1],
    [32.7, 0.58, 0.72],
    [47.1, -0.12, 0.42],
  ]) {
    const roll = new Float32Array(Math.round(hz * 8))
    for (const [at, size, duration] of [
      [0, 1, 1.9],
      [0.18, 0.75, 1.5],
      [0.68, 0.78, 2.4],
      [1.13, 0.91, 4.2],
      [2.5, 0.58, 4.7],
    ]) {
      const offset = Math.floor(hz * (at + rand() * 0.13))
      const decay = Math.exp(-4 / (hz * duration))
      let low = 0,
        high = 0,
        sub = 0,
        env = 0,
        tail = power * size
      for (let j = offset; j < roll.length; j++) {
        high += 0.285 * (rand() - 0.5 - high)
        low += 0.28 * (high - low)
        sub += 0.12 * (low - sub)
        env += 0.012 * (tail - env)
        roll[j] += (low - sub) * env
        tail *= decay
      }
    }
    scatter(field, roll, start, pan, 0.9)
    scatter(field, roll, start + 0.091, -pan * 0.73, 0.52)
    scatter(field, roll, start + 0.32, -pan, 0.31)
    scatter(field, roll, start + 0.84, pan * 0.31, 0.22)
  }
}

// A transformer audible from inside the shelter. On the other side of the
// street a distant rail carriage crosses from left to right, then recedes.
function railway(field: Field) {
  const { hz, l, r, rand } = field
  let phase = 0,
    rumble = 0,
    air = 0,
    slow = 0,
    pan = 0,
    level = 0,
    current = 0,
    radius = 0
  for (let i = 0; i < l.length; i++) {
    const t = i / hz
    if ((i & 31) === 0) {
      const u = (t - 17) / 3.1
      radius = Math.sqrt(1 + u * u)
      pan = (0.86 * u) / radius
      level = 1 / (radius * radius)
      current = (0.58 + 0.21 * Math.sin(t * 0.66) + 0.2 * Math.sin(t * 1.45)) * 0.043
    }
    const hum = tau * d * t
    const grid = current * (Math.sin(hum) + 0.48 * Math.sin(hum * 2) + 0.18 * Math.sin(hum * 3))
    air += 0.57 * (rand() - 0.5 - air)
    rumble += 0.32 * (air - rumble)
    slow += 0.11 * (rumble - slow)
    phase += (tau * d * 1.5 * (1 - 0.055 * pan)) / hz
    const axle = t * 1.13 - 0.17 * radius
    const gap = axle - Math.floor(axle)
    const joint = Math.exp(-27 * gap) + (gap > 0.14 ? 0.65 * Math.exp(-32 * (gap - 0.14)) : 0)
    const wheels = (rumble - slow) * (0.81 + joint) + 0.056 * Math.sin(phase) + 0.024 * Math.sin(phase * 2.01)
    const hiss = (air - rumble) * 0.28
    l[i] += grid + level * (1 - pan) * (wheels + hiss)
    r[i] += grid * 0.91 + level * (1 + pan) * (wheels - hiss * 0.52)
  }
}

// An alarm reflected off the far facade. Slow swells from D4 to F4, a
// delayed answer, then long stretches of silence, even in the alarm state.
function warning(field: Field) {
  const { hz, rand } = field
  for (const [at, volume] of [
    [1.12, 1],
    [6.36, 0.63],
    [21.4, 0.74],
  ]) {
    const call = new Float32Array(Math.round(hz * 5))
    let phase = 0,
      air = 0
    for (let i = 0; i < call.length; i++) {
      const t = i / hz
      const arc = Math.sin((Math.PI * t) / 5) ** 2
      air += 0.17 * (rand() - 0.5 - air)
      phase += (tau * (4 * d + (349.228 - 4 * d) * arc + air * 4)) / hz
      call[i] = arc * (Math.sin(phase) + 0.12 * Math.sin(phase * 2))
    }
    scatter(field, call, at, -0.52, volume)
    scatter(field, call, at + 0.213, 0.65, volume * 0.52)
    scatter(field, call, at + 0.422, 0.21, volume * 0.28)
  }
}

// Join the two ends of continuous loops with an equal-power crossfade.
// Sparse event loops already begin and end in silence.
function spliceLoop(samples: Float32Array, length: number) {
  const overlap = samples.length - length
  for (let i = 0; i < overlap; i++) {
    const phase = (i / overlap) * Math.PI * 0.5
    samples[i] = Math.cos(phase) * samples[i + length] + Math.sin(phase) * samples[i]
  }
}

export function createAmbience(ctx: BaseAudioContext, out: AudioNode) {
  const start = ctx.currentTime
  const master = ctx.createGain()
  const roof = ctx.createBiquadFilter()
  roof.type = 'lowpass'
  roof.Q.value = -3
  roof.frequency.value = 5300
  roof.connect(master).connect(out)
  const layers: { source: AudioBufferSourceNode; gain: GainNode; levels: Levels }[] = []
  let mood: Mood = 'neon',
    stopped = false
  let modulation: OscillatorNode | undefined
  let seed = 0x311fde87
  const rand = () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return seed / 4294967296 + 0.5
  }
  function layer(
    synth: (field: Field) => void,
    hz: number,
    seconds: number,
    blend: number,
    target: number,
    levels: Levels,
  ) {
    const length = Math.round(hz * seconds)
    const size = length + Math.round(blend * hz)
    const l = new Float32Array(size),
      r = new Float32Array(size)
    synth({ hz, rand, l, r })
    spliceLoop(l, length)
    spliceLoop(r, length)
    let energy = 0,
      peak = 0
    for (let i = 0; i < length; i++) {
      energy += l[i] ** 2 + r[i] ** 2
      peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]))
    }
    const scale = Math.min(target * Math.sqrt((2 * length) / energy), 0.23 / peak)
    const buffer = ctx.createBuffer(2, length, Math.max(hz, 8000))
    const left = buffer.getChannelData(0),
      right = buffer.getChannelData(1)
    for (let i = 0; i < length; i++) {
      left[i] = l[i] * scale
      right[i] = r[i] * scale
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    // Bass-only loops are stored at the minimum Web Audio sample rate
    // and played slower to avoid wasting memory on inaudible bandwidth.
    source.playbackRate.value = hz / buffer.sampleRate
    source.loop = true
    const gain = ctx.createGain()
    // Slow gusts play against the short, dense impact loop. In a long
    // session the same shower rarely passes at precisely the same level.
    if (synth === rain) {
      const gust = ctx.createOscillator()
      gust.frequency.value = 0.077
      const amount = ctx.createGain()
      amount.gain.value = 0.16
      const modulated = ctx.createGain()
      gust.connect(amount).connect(modulated.gain)
      source.connect(modulated).connect(gain)
      gust.start()
      modulation = gust
    } else source.connect(gain)
    gain.connect(roof)
    const now = ctx.currentTime
    gain.gain.setValueAtTime(0, now)
    gain.gain.setTargetAtTime(levels[mood], now, 0.125)
    source.start(now, (now - start) * source.playbackRate.value)
    layers.push({ source, gain, levels })
  }
  const plan: Parameters<typeof layer>[] = [
    [rain, 14400, 9.73, 0.17, 0.041, { neon: 1, alarm: 1.04, shelter: 0.54 }],
    [rooftop, 3200, 23.18, 0.4, 0.023, { neon: 1, alarm: 1.1, shelter: 0.86 }],
    [awning, 14400, 19.41, 0, 0.007, { neon: 1, alarm: 0.97, shelter: 0.67 }],
    [railway, 3200, 42.59, 0.61, 0.013, { neon: 1, alarm: 0.78, shelter: 1.45 }],
    [thunder, 2400, 59.23, 0, 0.015, { neon: 1, alarm: 1.08, shelter: 0.8 }],
    [warning, 4000, 37.57, 0, 0.008, { neon: 0, alarm: 1, shelter: 0 }],
  ]
  // Yield between the six one-off builds in a live context. Late sources
  // fade into the same timeline; the audio thread handles all looping.
  let pending: ReturnType<typeof setTimeout> | undefined
  function build() {
    if (stopped) return
    const params = plan.shift()
    if (params) layer(...params)
    if (plan.length) pending = setTimeout(build, 24)
  }
  if ('startRendering' in ctx) for (const params of plan) layer(...params)
  else build()
  return {
    setMood(next: Mood) {
      if (stopped || next === mood) return
      mood = next
      const now = ctx.currentTime
      roof.frequency.setTargetAtTime(next === 'shelter' ? 1460 : 5300, now, 0.45)
      for (const { gain, levels } of layers) gain.gain.setTargetAtTime(levels[next], now, 0.43)
    },
    stop() {
      if (stopped) return
      stopped = true
      clearTimeout(pending)
      const now = ctx.currentTime
      master.gain.setTargetAtTime(0, now, 0.05)
      modulation?.stop(now + 0.45)
      for (const { source } of layers) source.stop(now + 0.45)
    },
  }
}
