import { createAmbience } from './ambience.ts'
import { createScore, stepTime } from './calm.ts'
import { createDrive, tracks } from './drive.ts'
import { createEffects, interfaceCues, loud, type Cue } from './effects.ts'
import { channels, standard, type Mix } from './mix.ts'
import type { Mood } from './street.ts'

export type { Cue }

const trims = { master: 1.04, music: 1.5, city: 0.8, fx: 1.3, ui: 1.15 }

/** The whole signal path. Works with a live context and with an offline one, so it can be measured. */
export function studio(ctx: BaseAudioContext, mix: Mix) {
  const gain = (to: AudioNode, value = 1) => {
    const node = ctx.createGain()
    node.gain.value = value
    node.connect(to)
    return node
  }
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10
  limiter.knee.value = 6
  limiter.ratio.value = 14
  limiter.attack.value = 0.003
  limiter.release.value = 0.24
  limiter.connect(ctx.destination)
  const master = gain(limiter, 0)
  // The bed ducks under loud events and goes dull behind an open window.
  const bed = gain(master)
  const wall = ctx.createBiquadFilter()
  wall.type = 'lowpass'
  wall.Q.value = -3
  wall.frequency.value = 19000
  wall.connect(bed)
  const music = gain(wall)
  const city = gain(bed)
  const fx = gain(master)
  const ui = gain(master)
  const buses = { master, music, city, fx, ui }
  const calmBus = gain(music, 0)
  const driveBus = gain(music, 0)
  const calm = createScore(ctx, calmBus)
  const drive = createDrive(ctx, driveBus)
  const street = createAmbience(ctx, city)
  const events = createEffects(ctx, fx)
  const controls = createEffects(ctx, ui)
  let current: Partial<Mix> = {}
  function apply(settings: Mix, active = true) {
    for (const key of channels) {
      const next = key === 'master' && !active ? 0 : settings[key]
      if (next === current[key]) continue
      const dest = buses[key].gain
      const value = trims[key] * Math.pow(next / 100, 1.42)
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
    if (loud.has(cue)) {
      bed.gain.cancelScheduledValues(at)
      bed.gain.setTargetAtTime(0.4, at, 0.03)
      bed.gain.setTargetAtTime(1, at + 0.55, 0.32)
    }
    events.play(cue, at)
  }
  function muffle(on: boolean) {
    wall.frequency.setTargetAtTime(on ? 640 : 19000, ctx.currentTime, on ? 0.06 : 0.16)
  }
  return { apply, play, muffle, calm, drive, calmBus, driveBus, street }
}

/** What each place sounds like: how loud the slow score is and how much beat it carries. */
const places: Record<string, { score: number; beat: number; mood?: Mood }> = {
  hub: { score: 1, beat: 0 },
  gate: { score: 0.9, beat: 0 },
  city: { score: 1, beat: 0.12 },
  book: { score: 0.7, beat: 0 },
  end: { score: 0.55, beat: 0 },
  konec: { score: 0.5, beat: 0 },
  dar: { score: 0.65, beat: 0 },
  mapa: { score: 1, beat: 0.34 },
  odmena: { score: 0.8, beat: 0.12 },
  trh: { score: 0.95, beat: 0.62 },
  utociste: { score: 0.9, beat: 0, mood: 'shelter' },
  vysilani: { score: 0.36, beat: 0 },
  nalez: { score: 0.5, beat: 0 },
  depo: { score: 0.6, beat: 0.28, mood: 'alarm' },
  platform: { score: 0.95, beat: 0.06, mood: 'shelter' },
}

type Session = ReturnType<typeof studio> & { ctx: AudioContext }
let desk: Session | undefined
let enabled = false
let mix = standard
let failed = false
let mood: Mood = 'neon'
let track = ''
let score = 1
let beat = 0
let heat = 0
let warmth = 0
let danger = 0
let covered = false
let index = 0
let next = 0
let playing: 'calm' | 'drive' | '' = ''
let interval: ReturnType<typeof setInterval> | undefined
let sleep: ReturnType<typeof setTimeout> | undefined
const active = () => enabled && !failed && !document.hidden

function blend() {
  if (!desk) return
  const now = desk.ctx.currentTime
  const want = track ? 'drive' : 'calm'
  desk.calmBus.gain.setTargetAtTime(want === 'calm' ? score : 0, now, want === 'calm' ? 0.8 : 0.3)
  desk.driveBus.gain.setTargetAtTime(want === 'drive' ? 1 : 0, now, want === 'drive' ? 0.12 : 0.45)
}
function schedule() {
  if (!desk || !active() || desk.ctx.state !== 'running') return
  const now = desk.ctx.currentTime
  const want = track ? 'drive' : 'calm'
  if (want !== playing) {
    playing = want
    // A dive starts from its first bar, the slow score carries on from the next one.
    index = want === 'drive' ? 0 : Math.ceil(index / 16) * 16
    next = now + (want === 'drive' ? 0.24 : 0.5)
    warmth = heat
  }
  if (next < now - 0.06) next = now + 0.018
  while (next < now + 0.31) {
    if (mix.music && mix.master) {
      if (track) {
        warmth += (heat - warmth) * 0.09
        desk.drive.step(index, next, tracks[track], warmth, danger)
      } else desk.calm.step(index, next, mood, beat)
    }
    index++
    next += track ? 15 / tracks[track].bpm : stepTime
  }
}
function wake() {
  if (!active()) return
  if (!desk) {
    let ctx: AudioContext | undefined
    try {
      ctx = new AudioContext()
      desk = { ctx, ...studio(ctx, mix) }
    } catch {
      // No sound card, no sound. The game goes on in silence.
      failed = true
      void ctx?.close().catch(() => {})
      return
    }
    desk.street.setMood(mood, !!track)
    desk.muffle(covered)
    blend()
  }
  clearTimeout(sleep)
  desk.apply(mix)
  if (desk.ctx.state !== 'running')
    void desk.ctx
      .resume()
      .then(schedule)
      .catch(() => {})
  interval ??= setInterval(schedule, 80)
  schedule()
}
function rest() {
  if (!desk) return
  clearInterval(interval)
  interval = undefined
  clearTimeout(sleep)
  desk.apply(mix, false)
  sleep = setTimeout(() => {
    if (!active()) void desk?.ctx.suspend().catch(() => {})
  }, 160)
}

/** Settings of the player. The audio device itself waits for the first click or key. */
export function mixer(on: boolean, settings: Mix) {
  const changed = on !== enabled
  enabled = on
  mix = settings
  if (!desk) return
  if (!active()) {
    if (changed) rest()
  } else if (changed) wake()
  else desk.apply(mix)
}
/** Chooses the music for the place on screen. */
export function tune(line: string, place: string, boss?: string) {
  const at = places[place]
  mood = at?.mood ?? (line in { neon: 1, alarm: 1, shelter: 1 } ? (line as Mood) : 'neon')
  track = place === 'ponor' ? (boss && boss in tracks ? boss : mood) : ''
  score = at?.score ?? 0.8
  beat = at?.beat ?? 0
  if (!track) heat = danger = 0
  if (!desk) return
  desk.street.setMood(mood, !!track)
  blend()
  if (active()) schedule()
}
/** How tight it is in the dive, both from nothing to one. */
export function tension(value: number, near = 0) {
  heat = Math.max(0, Math.min(1, value))
  danger = Math.max(0, Math.min(1, near))
}
/** Something stands between the player and the city. */
export function muffle(on: boolean) {
  if (covered === on) return
  covered = on
  desk?.muffle(on)
}

const gaps: Partial<Record<Cue, number>> = { voice: 0.05, step: 0.07, lift: 0.06, press: 0.05, hit: 0.045, hitBig: 0.06, poison: 0.06, cover: 0.07, status: 0.08 }
const recent = new Map<Cue, number>()
let spoke = 0
export function cue(name: Cue, delay = 0) {
  spoke = performance.now()
  if (!desk || !active() || desk.ctx.state !== 'running') return
  const now = desk.ctx.currentTime
  if (now - (recent.get(name) ?? -1) < (gaps[name] ?? 0.09)) return
  recent.set(name, now)
  desk.play(name, now + 0.006 + delay)
}
/** An audio device may only be opened by a gesture, never while the page is loading. */
export function connect() {
  const gesture = () => {
    if (active() && desk?.ctx.state !== 'running') wake()
  }
  const visibility = () => (active() ? desk && wake() : rest())
  // Every button makes a sound. The ones with a voice of their own have already used it.
  const click = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest('button:not(:disabled)') && performance.now() - spoke > 60) cue('press')
  }
  document.addEventListener('visibilitychange', visibility)
  document.addEventListener('pointerdown', gesture, true)
  document.addEventListener('pointerup', gesture, true)
  window.addEventListener('keydown', gesture, true)
  document.addEventListener('click', click)
  return () => {
    document.removeEventListener('visibilitychange', visibility)
    document.removeEventListener('pointerdown', gesture, true)
    document.removeEventListener('pointerup', gesture, true)
    window.removeEventListener('keydown', gesture, true)
    document.removeEventListener('click', click)
    clearInterval(interval)
    clearTimeout(sleep)
    interval = undefined
    desk?.street.stop()
    void desk?.ctx.close().catch(() => {})
    desk = undefined
    playing = ''
    recent.clear()
  }
}
