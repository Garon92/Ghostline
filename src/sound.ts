let context: AudioContext | undefined
export function chime(mode: 'tick' | 'done' | 'alert' = 'tick') {
  try {
    const ctx = (context ||= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume()
    const notes = mode === 'done' ? [523.25, 659.25, 784] : mode === 'alert' ? [294, 220] : [659]
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      const t = ctx.currentTime + i * 0.09
      osc.type = 'triangle'
      osc.frequency.value = f
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.065, t + 0.009)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.23)
    })
  } catch {
    /* Audio is optional. */
  }
}
