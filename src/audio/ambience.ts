import { bake, plan, type Mood } from './street.ts'

/** Plays the loops of the city. They are computed in a worker, so starting them never holds up the game. */
export function createAmbience(ctx: BaseAudioContext, out: AudioNode) {
  const start = ctx.currentTime
  const master = ctx.createGain()
  const roof = ctx.createBiquadFilter()
  roof.type = 'lowpass'
  roof.Q.value = -3
  roof.frequency.value = 5300
  roof.connect(master).connect(out)
  const layers: { source: AudioBufferSourceNode; gain: GainNode; i: number }[] = []
  let mood: Mood = 'neon'
  let deep = false
  let stopped = false
  let gust: OscillatorNode | undefined
  let worker: Worker | undefined

  function lay(i: number, l: Float32Array<ArrayBuffer>, r: Float32Array<ArrayBuffer>) {
    if (stopped) return
    const { hz, levels, name } = plan[i]
    const buffer = ctx.createBuffer(2, l.length, Math.max(hz, 8000))
    buffer.copyToChannel(l, 0)
    buffer.copyToChannel(r, 1)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    // Bass-only loops are stored at the minimum Web Audio sample rate
    // and played slower to avoid wasting memory on inaudible bandwidth.
    source.playbackRate.value = hz / buffer.sampleRate
    source.loop = true
    const gain = ctx.createGain()
    // Slow gusts play against the short, dense impact loop. In a long
    // session the same shower rarely passes at precisely the same level.
    if (name === 'rain') {
      gust = ctx.createOscillator()
      gust.frequency.value = 0.077
      const amount = ctx.createGain()
      amount.gain.value = 0.16
      const modulated = ctx.createGain()
      gust.connect(amount).connect(modulated.gain)
      source.connect(modulated).connect(gain)
      gust.start()
    } else source.connect(gain)
    gain.connect(roof)
    const now = ctx.currentTime
    gain.gain.setValueAtTime(0, now)
    gain.gain.setTargetAtTime(levels[mood], now, 0.4)
    source.start(now, (now - start) * source.playbackRate.value)
    layers.push({ source, gain, i })
  }
  if ('startRendering' in ctx) plan.forEach((_, i) => lay(i, ...bake(i)))
  else {
    // Without a worker the loops are built here, one at a time with pauses between them.
    let next = 0
    const here = () => {
      if (stopped || next >= plan.length) return
      const i = next++
      if (!layers.some((x) => x.i === i)) lay(i, ...bake(i))
      setTimeout(here, 60)
    }
    try {
      worker = new Worker(new URL('./street.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<{ i: number; l: Float32Array<ArrayBuffer>; r: Float32Array<ArrayBuffer> }>) => lay(data.i, data.l, data.r)
      worker.onerror = here
    } catch {
      here()
    }
  }
  return {
    /** `under` muffles the street, the player is deep inside a network. */
    setMood(next: Mood, under = false) {
      if (stopped || (next === mood && under === deep)) return
      mood = next
      deep = under
      const now = ctx.currentTime
      roof.frequency.setTargetAtTime(under ? 520 : next === 'shelter' ? 1460 : 5300, now, under ? 0.25 : 0.6)
      master.gain.setTargetAtTime(under ? 0.55 : 1, now, 0.4)
      for (const { gain, i } of layers) gain.gain.setTargetAtTime(plan[i].levels[next], now, 0.43)
    },
    stop() {
      if (stopped) return
      stopped = true
      worker?.terminate()
      const now = ctx.currentTime
      master.gain.setTargetAtTime(0, now, 0.05)
      gust?.stop(now + 0.45)
      for (const { source } of layers) source.stop(now + 0.45)
    },
  }
}
