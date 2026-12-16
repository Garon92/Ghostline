import { hz, synth, random } from './synth'
import type { Op } from './game'

export type Cue =
  | 'boot'
  | 'navigate'
  | 'server'
  | 'hacker'
  | 'leave'
  | 'hover'
  | 'press'
  | 'menu'
  | 'choose'
  | 'type'
  | 'send'
  | 'queue'
  | 'error'
  | 'abort'
  | 'threat'
  | 'urgent'
  | 'safe'
  | 'loss'
  | 'trace'
  | 'duel'
  | 'win'
  | 'draw'
  | 'strike'
  | 'guard'
  | 'feint'
  | 'pact'
  | 'wire'
  | 'sell'
  | 'buy'
  | 'order'
  | 'fill'
  | 'research'
  | 'unlock'
  | 'install'
  | 'tune'
  | 'boost'
  | 'quiet'
  | 'normal'
  | 'hot'
  | 'cooled'
  | 'incoming'
  | 'route'
  | 'split'
  | 'rival'
  | 'retune'
  | 'counter'
  | Op
  | `start-${Op}`
export const interfaceCues = new Set<Cue>([
  'navigate',
  'server',
  'hacker',
  'leave',
  'hover',
  'press',
  'menu',
  'choose',
  'type',
  'send',
  'queue',
])
export function createEffects(ctx: BaseAudioContext, out: AudioNode) {
  const { tone, air } = synth(ctx, out)
  const rand = random(0xdada)
  function play(cue: Cue, t = ctx.currentTime) {
    // Short mechanical transients, followed by a diegetic resonant tail.
    function latch(pitch = 238, gain = 1, pos = 0) {
      air(t, 3100, 380, 0.24 * gain, 0.059, pos)
      tone(t, pitch, 0.115 * gain, 0.093, 'triangle', pos, 0.002, pitch * 0.45, 0.028)
      air(t + 0.022, 1200, 680, 0.08 * gain, 0.046, -pos)
    }
    function line(notes: number[], spacing = 0.094, duration = 0.48, amount = 0.107) {
      notes.forEach((note, i) => {
        const pan = i % 2 === 0 ? -0.24 : 0.24
        const at = t + i * spacing
        tone(at, hz(note), amount, duration, 'sine', pan)
        tone(at + 0.003, hz(note) * 2.002, amount * 0.18, duration * 0.43, 'triangle', -pan)
      })
    }
    function stream(from: number, to: number, n: number, interval: number, amount = 0.106) {
      for (let j = 0; j < n; j++) {
        const f = from * Math.pow(to / from, j / (n - 1))
        tone(t + j * interval, f, amount, 0.074, 'triangle', j / (n - 1) - 0.5, 0.003, f * 1.16)
      }
    }
    function hum(start: number, end: number, len = 0.54, vol = 0.16) {
      tone(t, start, vol, len, 'sine', 0, 0.012, end, len * 0.48)
      tone(t + 0.025, start * 2, vol * 0.36, len * 0.78, 'triangle', -0.12, 0.015, end * 2, len * 0.5)
    }
    switch (cue) {
      case 'boot':
        air(t, 260, 1840, 0.13, 0.92, 0.17, 0.7, 0.29)
        hum(47, 73, 1.3)
        line([50, 57, 64, 65], 0.153, 1.34, 0.096)
        break
      case 'hover':
        air(t, 2400 + rand() * 550, 1070, 0.062, 0.047, rand() - 0.5)
        break
      case 'press':
        latch(227 + rand() * 21, 0.72)
        break
      case 'type':
        latch(343 + rand() * 140, 0.5, rand() * 0.54 - 0.27)
        break
      case 'send':
        latch()
        stream(390, 900, 3, 0.034, 0.072)
        break
      case 'navigate':
        air(t, 472, 1740, 0.15, 0.25, -0.22, 0.75, 0.03)
        hum(198, 107, 0.26, 0.091)
        break
      case 'menu':
        latch(385, 0.68)
        air(t, 670, 3030, 0.095, 0.2, 0.26)
        break
      case 'choose':
        latch(285)
        tone(t + 0.012, 586, 0.059, 0.18)
        break
      case 'leave':
        air(t, 1550, 270, 0.14, 0.22)
        tone(t, 294, 0.065, 0.185, 'sine', 0, 0.003, 96)
        break
      case 'server':
        stream(260, 620, 5, 0.029, 0.084)
        air(t, 3400, 700, 0.097, 0.34, 0.2)
        break
      case 'hacker':
        air(t, 760, 1660, 0.131, 0.21, -0.18, 2)
        line([55, 62], 0.078, 0.34, 0.086)
        break
      case 'queue':
        latch(455, 0.81)
        tone(t + 0.046, 440, 0.056, 0.17, 'triangle')
        break
      case 'error':
        line([51, 50], 0.116, 0.38, 0.115)
        latch(157)
        break
      case 'abort':
        hum(302, 61, 0.38)
        air(t, 1800, 410, 0.095, 0.23)
        break
      case 'start-breach':
        latch(180)
        hum(65, 148)
        stream(330, 790, 5, 0.046, 0.078)
        break
      case 'start-download':
        air(t, 3600, 400, 0.126, 0.42)
        stream(1090, 440, 6, 0.037, 0.071)
        break
      case 'start-drain':
        latch(180)
        line([53, 48], 0.098, 0.39)
        break
      case 'start-link':
        hum(42, 98, 0.86)
        line([45, 52, 57], 0.094, 0.32)
        break
      case 'start-erase':
        air(t, 2700, 190, 0.18, 0.51, -0.25)
        hum(154, 58)
        break
      case 'start-shield':
        air(t, 440, 2300, 0.185, 0.68, 0, 0.8, 0.15)
        hum(87, 218, 0.6)
        break
      case 'breach':
        latch(190)
        line([50, 57, 62], 0.086, 0.73)
        break
      case 'download':
        stream(240, 680, 4, 0.04)
        tone(t + 0.16, hz(69), 0.119, 1)
        tone(t + 0.24, hz(76), 0.066, 0.73)
        break
      case 'drain':
        latch(135)
        line([57, 65, 69], 0.078, 0.74)
        break
      case 'link':
        hum(54, 73, 0.92)
        line([57, 62, 57, 65], 0.117, 0.37)
        break
      case 'erase':
        air(t, 3200, 120, 0.165, 0.64, 0.31, 1, 0.098)
        line([69, 62, 50], 0.076, 0.55, 0.09)
        break
      case 'shield':
        hum(98, 146, 0.92)
        line([50, 57, 65, 69], 0.072, 0.96, 0.092)
        break
      // World events sit below the warnings, with open intervals for ownership.
      case 'incoming':
        // A narrow radio gate and two syllables over a fading carrier.
        air(t, 1840, 780, 0.085, 0.28, -0.07, 2.2, 0.012)
        tone(t + 0.019, 522, 0.068, 0.19, 'triangle', -0.08, 0.013, 587, 0.042)
        tone(t + 0.13, 784, 0.074, 0.32, 'sine', 0.09, 0.015, 740, 0.096)
        air(t + 0.268, 1340, 580, 0.063, 0.11, 0.1, 1.6, 0.014)
        break
      case 'route':
        // The approaching ping resolves to a short, centered lock.
        tone(t, hz(52), 0.08, 0.32, 'sine', -0.23, 0.009, hz(57), 0.064)
        air(t + 0.068, 1170, 380, 0.068, 0.125, 0.09)
        tone(t + 0.084, hz(62), 0.081, 0.47, 'triangle', 0.12, 0.009)
        tone(t + 0.088, hz(50), 0.05, 0.52, 'sine', 0, 0.017)
        break
      case 'split':
        // A single note branches out into two distinct stereo paths.
        tone(t, hz(62), 0.068, 0.31, 'sine', 0, 0.012)
        tone(t + 0.058, hz(62), 0.067, 0.55, 'sine', -0.52, 0.024, hz(57), 0.113)
        tone(t + 0.069, hz(62), 0.064, 0.55, 'sine', 0.52, 0.024, hz(69), 0.113)
        tone(t + 0.19, hz(76), 0.03, 0.29, 'sine', 0, 0.013)
        break
      case 'rival':
        air(t, 1060, 196, 0.073, 0.41, 0.18, 1.4, 0.017)
        tone(t, hz(58), 0.086, 0.36, 'triangle', 0.1, 0.014, hz(57), 0.095)
        tone(t + 0.124, hz(51), 0.095, 0.59, 'sine', -0.08, 0.013, hz(45), 0.17)
        tone(t + 0.129, hz(63), 0.036, 0.44, 'triangle', -0.12, 0.018, hz(57), 0.17)
        break
      case 'retune':
        // Pass a distant station before the new band comes into focus.
        air(t, 320, 2360, 0.117, 0.55, -0.36, 1.8, 0.105)
        tone(t + 0.051, 406, 0.049, 0.24, 'sine', -0.24, 0.032, 640, 0.132)
        air(t + 0.13, 2060, 410, 0.084, 0.48, 0.34, 1.55, 0.063)
        tone(t + 0.21, 336, 0.068, 0.55, 'sine', 0.14, 0.024, hz(65), 0.059)
        tone(t + 0.243, hz(72), 0.038, 0.48, 'sine', -0.14, 0.026)
        break
      case 'counter':
        // Two runners trading the lead, closer together with each pass.
        for (const [dt, pitch, pan] of [
          [0, 52, -0.35],
          [0.087, 55, 0.35],
          [0.16, 59, -0.28],
          [0.218, 62, 0.28],
        ]) {
          const note = hz(pitch)
          tone(t + dt, note * 1.38, 0.079, 0.174, 'triangle', pan, 0.006, note, 0.026)
          air(t + dt, 1320, 520, 0.046, 0.075, pan, 1.2, 0.005)
        }
        break
      case 'threat':
        for (const dt of [0, 0.28, 0.66]) {
          tone(t + dt, 220, 0.146, 0.49, 'triangle', -0.18, 0.018, 294, 0.15)
          tone(t + dt, 224, 0.057, 0.52, 'sine', 0.22, 0.02, 297, 0.15)
          tone(t + dt, 111, 0.141, 0.46, 'sine', 0, 0.015, 148, 0.14)
          air(t + dt, 1700, 460, 0.131, 0.17, 0, 0.8)
        }
        air(t, 380, 1900, 0.1, 0.97, 0.18, 0.75, 0.28)
        break
      case 'urgent':
        line([63, 63, 63], 0.155, 0.256, 0.15)
        hum(148, 52, 0.73)
        break
      case 'trace':
        line([57, 58, 57], 0.134, 0.43)
        air(t, 1320, 300, 0.12, 0.43)
        break
      case 'safe':
        hum(208, 74, 0.86)
        line([62, 57, 65], 0.128, 0.9)
        break
      case 'loss':
        hum(177, 38, 1.44, 0.205)
        air(t, 3270, 270, 0.24, 1)
        line([54, 51, 45, 38], 0.139, 0.62)
        break
      case 'duel':
        latch(172)
        hum(50, 97, 0.75)
        line([50, 51, 57, 51], 0.105, 0.41)
        break
      case 'strike':
        air(t, 2300, 180, 0.23, 0.33, -0.32)
        hum(205, 43, 0.41)
        break
      case 'guard':
        latch(176)
        line([49, 56], 0.049, 0.5)
        break
      case 'feint':
        air(t, 285, 1500, 0.21, 0.46, 0.37, 1, 0.063)
        stream(711, 360, 4, 0.048)
        break
      case 'win':
        line([50, 57, 62, 65, 69], 0.122, 0.96)
        hum(41, 73, 1.1)
        break
      case 'draw':
        line([50, 57, 50], 0.165, 0.55)
        break
      case 'pact':
        line([58, 65, 69, 72], 0.122, 1.22, 0.095)
        break
      case 'wire':
        latch(160)
        line([62, 69, 74], 0.066, 0.35, 0.094)
        break
      case 'sell':
        line([60, 67, 72], 0.052, 0.46)
        break
      case 'buy':
        line([72, 67, 60], 0.052, 0.46)
        break
      case 'order':
        latch(292)
        tone(t + 0.06, 392, 0.087, 0.32)
        break
      case 'fill':
        line([67, 72, 76, 79], 0.087, 0.61, 0.087)
        break
      case 'research':
        stream(198, 884, 9, 0.056, 0.072)
        air(t, 280, 840, 0.11, 0.57)
        break
      case 'unlock':
        line([62, 69, 76, 77, 81], 0.108, 1.1, 0.084)
        break
      case 'install':
        latch(170)
        hum(111, 74, 0.39)
        line([50, 62], 0.132, 0.4)
        break
      case 'tune':
        air(t, 374, 3780, 0.17, 0.82, 0.16, 2, 0.19)
        stream(1240, 260, 6, 0.051, 0.056)
        tone(t + 0.33, 383, 0.082, 0.48, 'sine', -0.19, 0.021, 440, 0.155)
        break
      case 'boost':
        hum(65, 146, 0.8)
        air(t, 340, 2700, 0.19, 0.64, 0.23, 1, 0.17)
        break
      case 'quiet':
        hum(146, 65, 0.81)
        air(t, 1900, 280, 0.14, 0.54, -0.17)
        break
      case 'normal':
        latch()
        hum(117, 98, 0.52)
        break
      case 'hot':
        line([60, 54, 60, 54], 0.15, 0.42, 0.13)
        air(t, 930, 180, 0.23, 1.1)
        break
      case 'cooled':
        line([57, 62], 0.183, 0.68, 0.085)
        break
      default: {
        const exhaustive: never = cue
        return exhaustive
      }
    }
  }
  return { play }
}
