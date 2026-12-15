let context: AudioContext | undefined
export function chime(mode: 'tick' | 'done' | 'alert' = 'tick') {
  try {
    const ctx = (context ||= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume()
    const notes = mode === 'done' ? [164.81, 246.94] : mode === 'alert' ? [207.65, 146.83] : [329.63]
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      const t = ctx.currentTime + i * 0.15
      osc.type = mode === 'alert' ? 'triangle' : 'sine'
      osc.frequency.value = f
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.055, t + 0.009)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.56)
    })
  } catch {
    /* Audio is optional. */
  }
}
