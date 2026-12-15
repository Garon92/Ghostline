import { createCarrier } from './carrier'
import type { Game } from './game'
import { createAmbience } from './ambience'
import { type Cue, createEffects, interfaceCues } from './fx'
import { createScore, type Mood, stepTime } from './score'
import { detect, listenTo, moodOf } from './soundEvents'

export const standard = { master: 76, music: 76, city: 54, fx: 84, ui: 58 }
export type Mix = typeof standard
export const channels = Object.keys(standard) as (keyof Mix)[]
export function levels(saved?: Mix) {
  const clean = { ...standard }
  for (const id of channels) {
    if (saved && Number.isFinite(saved[id])) clean[id] = Math.min(100, Math.max(0, Math.round(saved[id])))
  }
  return clean
}

// The live console and offline mastering tests use the same signal path.
export function studio(ctx: BaseAudioContext, mix: Mix) {
  const master = ctx.createGain(),
    limiter = ctx.createDynamicsCompressor(),
    meter = ctx.createAnalyser()
  limiter.threshold.value = -10
  limiter.knee.value = 6
  limiter.ratio.value = 14
  limiter.attack.value = 0.003
  limiter.release.value = 0.24
  meter.fftSize = 2048
  meter.smoothingTimeConstant = 0.75
  meter.minDecibels = -86
  meter.maxDecibels = -19
  master.gain.value = 0
  master.connect(limiter).connect(meter).connect(ctx.destination)
  const bed = ctx.createGain(),
    monitor = ctx.createGain()
  bed.connect(monitor).connect(master)
  function channel(out: AudioNode) {
    const node = ctx.createGain()
    node.connect(out)
    return node
  }
  const music = channel(bed),
    city = channel(bed),
    fx = channel(master),
    ui = channel(master)
  const buses = { master, music, city, fx, ui }
  const trims = { master: 1.04, music: 1.65, city: 0.83, fx: 1.36, ui: 1.25 }
  const score = createScore(ctx, music),
    street = createAmbience(ctx, city)
  const events = createEffects(ctx, fx),
    controls = createEffects(ctx, ui)
  let current: Partial<Mix> = {}
  function apply(settings: Mix, active = true) {
    for (const key of channels) {
      const next = key === 'master' && !active ? 0 : settings[key]
      if (next === current[key]) continue
      const dest = buses[key].gain,
        value = trims[key] * Math.pow(next / 100, 1.42)
      if (current[key] === undefined && key !== 'master') dest.value = value
      else dest.setTargetAtTime(value, ctx.currentTime, 0.022)
      current[key] = next
    }
  }
  apply(mix)
  function play(cue: Cue, at = ctx.currentTime + 0.006) {
    if (interfaceCues.has(cue)) {
      if (current.ui) controls.play(cue, at)
      return
    }
    if (!current.fx) return
    if (['threat', 'urgent', 'loss', 'hot', 'trace', 'duel'].includes(cue)) {
      bed.gain.cancelScheduledValues(at)
      bed.gain.setTargetAtTime(0.42, at, 0.036)
      bed.gain.setTargetAtTime(1, at + 0.51, 0.29)
    }
    events.play(cue, at)
  }
  const carrier = createCarrier(ctx, fx)
  let monitoring = false
  function duck(value: boolean) {
    if (monitoring === value) return
    monitoring = value
    monitor.gain.setTargetAtTime(value ? 0.52 : 1, ctx.currentTime, value ? 0.08 : 0.36)
  }
  return { apply, play, meter, score, street, carrier, duck }
}

type Session = ReturnType<typeof studio> & { ctx: AudioContext }
let desk: Session | undefined,
  enabled = false,
  paused = false,
  mix = standard
let mood: Mood = 'neon',
  activity = 0,
  index = 0,
  next = 0
let interval: number | undefined, timeout: number | undefined, frame: ReturnType<typeof listenTo> | undefined
const active = () => enabled && !paused && !document.hidden
export function meter() {
  return active() && desk?.ctx.state === 'running' ? desk.meter : undefined
}
function schedule() {
  if (!desk || !active() || desk.ctx.state !== 'running') return
  const now = desk.ctx.currentTime
  if (next < now - 0.06) next = now + 0.018
  while (next < now + 0.31) {
    if (mix.music && mix.master) desk.score.step(index, next, mood, activity)
    index++
    next += stepTime
  }
}
function resume() {
  if (!active()) return
  if (!desk) {
    const ctx = new AudioContext()
    try {
      desk = { ctx, ...studio(ctx, mix) }
    } catch (e) {
      void ctx.close()
      throw e
    }
    next = ctx.currentTime + 0.04
  }
  clearTimeout(timeout)
  desk.apply(mix)
  desk.street.setMood(mood)
  if (desk.ctx.state !== 'running')
    void desk.ctx
      .resume()
      .then(schedule)
      .catch(() => {})
  if (interval === undefined) interval = window.setInterval(schedule, 80)
  schedule()
}
function adjust() {
  if (!desk) return
  if (active()) {
    resume()
    return
  }
  clearInterval(interval)
  interval = undefined
  clearTimeout(timeout)
  desk.apply(mix, false)
  timeout = window.setTimeout(() => {
    if (!active()) void desk?.ctx.suspend().catch(() => {})
  }, 140)
}
export function scan(x: number, y: number) {
  if (!active() || !desk) return
  desk.duck(true)
  desk.carrier.scan(x, y)
}
export function silence() {
  desk?.duck(false)
  desk?.carrier.silence()
}
export function signature(zone: number) {
  if (!active() || !desk) return
  desk.carrier.signature(zone)
}
export function audioPreference(on: boolean, settings: Mix, boot = true) {
  enabled = on
  mix = settings
  if (!enabled) {
    adjust()
    return true
  }
  try {
    resume()
    if (boot) desk?.play('boot')
    return true
  } catch {
    enabled = false
    return false
  }
}
export function syncAudio(g: Game, page: string, target: string, on: boolean, halt: boolean, settings: Mix) {
  const changed = enabled !== on || paused !== halt
  enabled = on
  paused = halt
  mix = settings
  const nextFrame = listenTo(g, page, target)
  const cue = frame && detect(frame, nextFrame)
  frame = nextFrame
  mood = moodOf(g)
  activity = Math.min(1, g.tasks.length * 0.32 + g.trace * 0.008)
  if (changed) adjust()
  if (desk && active()) {
    desk.apply(settings)
    desk.street.setMood(mood)
    if (cue && !changed) play(cue)
  }
}
const recent = new Map<Cue, number>()
export function play(cue: Cue) {
  if (!desk || !active()) return
  const now = desk.ctx.currentTime
  const gap = cue === 'hover' ? 0.115 : cue === 'type' ? 0.046 : interfaceCues.has(cue) ? 0.07 : 0.16
  if (now - (recent.get(cue) ?? -1) < gap) return
  recent.set(cue, now)
  desk.play(cue)
}

// A saved opt-in starts on the first gesture. Never construct an audio device on page load.
export function connectControls(toggle: () => void, unavailable: () => void) {
  function gesture() {
    if (!active() || desk?.ctx.state === 'running') return
    try {
      resume()
    } catch {
      enabled = false
      unavailable()
    }
  }
  function key(e: KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
    gesture()
    const field = e.target instanceof Element ? e.target : null
    if (field?.closest('input:not([type="range"]),textarea,[contenteditable="true"]')) {
      if (field.matches('input') && !e.repeat) {
        if (e.key === 'Enter') play('send')
        else if (e.key.length === 1 || e.key === 'Backspace') play('type')
      }
      return
    }
    if (
      e.key.toLowerCase() === 'm' &&
      !e.repeat &&
      !e.defaultPrevented &&
      !field?.closest('.gl-menu,.gl-select')
    ) {
      e.preventDefault()
      toggle()
    }
  }
  function click(e: MouseEvent) {
    const button = e.target instanceof Element ? e.target.closest('button,[role="option"]') : null
    if (
      !button ||
      button.matches(
        ':disabled,.audio-toggle,.preview-cue,[data-op],[data-profile],.contact,.node,.net-pin,.clock,.nav-btn',
      )
    )
      return
    if (button.matches('.gl-select')) play('menu')
    else if (button.matches('.gl-option')) play('choose')
    else if (button.matches('[data-queue]')) play('queue')
    else play('press')
  }
  function hover(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || !enabled || !(e.target instanceof Element)) return
    const b = e.target.closest('button:not(:disabled),.gl-option')
    if (b && !(e.relatedTarget instanceof Node && b.contains(e.relatedTarget))) play('hover')
  }
  document.addEventListener('visibilitychange', adjust)
  document.addEventListener('pointerdown', gesture, true)
  document.addEventListener('pointerup', gesture, true)
  document.addEventListener('click', click, true)
  document.addEventListener('pointerover', hover)
  window.addEventListener('keydown', key)
  return () => {
    document.removeEventListener('visibilitychange', adjust)
    document.removeEventListener('pointerdown', gesture, true)
    document.removeEventListener('pointerup', gesture, true)
    document.removeEventListener('click', click, true)
    document.removeEventListener('pointerover', hover)
    window.removeEventListener('keydown', key)
    clearInterval(interval)
    clearTimeout(timeout)
    interval = undefined
    silence()
    desk?.street.stop()
    void desk?.ctx.close()
    desk = undefined
    frame = undefined
    recent.clear()
  }
}
