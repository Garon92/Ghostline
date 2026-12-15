import { build } from 'vite'
import { chromium, webkit } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Render the production synthesis graph to PCM, without opening a sound device.
const library = await build({
  configFile: false,
  logLevel: 'error',
  build: { write: false, lib: { entry: 'src/sound.ts', formats: ['iife'], name: 'Studio' } },
})
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const p = await browser.newPage()
  await p.addScriptTag({ content: library[0].output.find((f) => f.type === 'chunk').code })
  for (const name of ['music', 'city', 'neon', 'alarm', 'shelter', 'stress', 'demo']) {
    const data = await p.evaluate(async (name) => {
      const full = name === 'demo',
        rate = 44100,
        duration = full ? 32 : 16
      const c = new OfflineAudioContext(2, duration * rate, rate)
      const settings = { ...Studio.standard }
      if (name === 'music') settings.city = 0
      if (name === 'city') settings.music = 0
      if (name === 'stress') for (const bus in settings) settings[bus] = 100
      const { score, street, play, carrier, duck } = Studio.studio(c, settings)
      const mood = name === 'alarm' || name === 'stress' ? 'alarm' : name === 'shelter' ? 'shelter' : 'neon'
      street.setMood(mood)
      for (let i = 0; i < (duration * 76) / 15; i++) {
        const t = (i * 15) / 76
        score.step(i, t, full ? (t > 22 ? 'shelter' : t > 13 ? 'alarm' : 'neon') : mood, t > 6 ? 0.67 : 0)
      }
      if (full) {
        for (const [t, sound] of [
          [0.18, 'boot'],
          [3.67, 'type'],
          [3.9, 'type'],
          [4.13, 'send'],
          [4.42, 'server'],
          [5.1, 'start-breach'],
          [11.1, 'breach'],
          [13.51, 'threat'],
          [17.45, 'start-shield'],
          [21.45, 'shield'],
          [23.51, 'safe'],
          [27.34, 'download'],
        ])
          play(sound, t)
        for (const [at, state] of [
          [13.51, 'alarm'],
          [23.51, 'shelter'],
        ])
          c.suspend(at).then(() => {
            street.setMood(state)
            c.resume()
          })
        for (const [at, x, y] of [
          [6, -0.65, 0.6],
          [6.68, -0.22, 0.5],
          [7.25, 0, 0.32],
          [7.61, 0, 0],
        ])
          c.suspend(at).then(() => {
            duck(true)
            carrier.scan(x, y)
            c.resume()
          })
        c.suspend(8.23).then(() => {
          carrier.signature(0)
          duck(false)
          c.resume()
        })
      }
      if (name === 'stress') {
        const cues = [
          'threat',
          'urgent',
          'hot',
          'loss',
          'boot',
          'win',
          'duel',
          'wire',
          'sell',
          'boost',
          'download',
          'start-breach',
          'shield',
          'cooled',
          'trace',
          'draw',
          'pact',
          'queue',
          'server',
          'tune',
        ]
        for (let i = 0; i < 50; i++) play(cues[i % cues.length], i * 0.31)
      }
      const audio = await c.startRendering()
      const l = audio.getChannelData(0),
        r = audio.getChannelData(1)
      let peak = 0,
        l2 = 0,
        r2 = 0,
        stereo = 0,
        quiet = 0,
        block = 0
      const pcm = new Int16Array(l.length * 2)
      for (let i = 0; i < l.length; i++) {
        const x = l[i],
          y = r[i]
        peak = Math.max(peak, Math.abs(x), Math.abs(y))
        l2 += x * x
        r2 += y * y
        stereo += (x - y) ** 2
        block += x * x + y * y
        if (i % rate === rate - 1) {
          if (block < 0.3) quiet++
          block = 0
        }
        if (full) {
          const fade = Math.min(1, (l.length - i) / rate / 2.5)
          pcm[2 * i] = Math.round(x * fade * 32767)
          pcm[2 * i + 1] = Math.round(y * fade * 32767)
        }
      }
      const db = (v) => Math.round(1000 * Math.log10(v)) / 100
      if (full) window.pcm = new Uint8Array(pcm.buffer)
      return {
        name,
        rms: db((l2 + r2) / (2 * l.length)),
        side: db(stereo / (4 * l.length)),
        pan: db(l2 / r2),
        peak: db(peak * peak),
        quiet,
        rate,
      }
    }, name)
    console.log(data.name, 'RMS', data.rms, 'dBFS · peak', data.peak, '· side', data.side, '· L/R', data.pan)
    assert.ok(Number.isFinite(data.peak) && data.peak < -0.3, 'clipped or non-finite output')
    assert.ok(data.rms > -42 && data.rms < -10 && data.side > -55 && Math.abs(data.pan) < 2)
    assert.equal(data.quiet, 0, 'unexpected gap in audio')
    if (name === 'demo' && process.env.WAV) {
      const parts = await p.evaluate(() => {
        const slices = []
        for (let i = 0; i < window.pcm.length; i += 32768)
          slices.push(btoa(String.fromCharCode(...window.pcm.subarray(i, i + 32768))))
        return slices
      })
      const pcm = Buffer.concat(parts.map((chunk) => Buffer.from(chunk, 'base64')))
      const header = Buffer.alloc(44)
      header.write('RIFF', 0)
      header.write('WAVEfmt ', 8)
      header.write('data', 36)
      for (const [offset, n] of [
        [4, 36 + pcm.length],
        [16, 16],
        [24, data.rate],
        [28, data.rate * 4],
        [40, pcm.length],
      ])
        header.writeUInt32LE(n, offset)
      for (const [offset, n] of [
        [20, 1],
        [22, 2],
        [32, 4],
        [34, 16],
      ])
        header.writeUInt16LE(n, offset)
      writeFileSync(process.env.WAV, Buffer.concat([header, pcm]))
    }
  }
} finally {
  await browser.close()
}
