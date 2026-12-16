import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 840 } })
  const errors = []
  p.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 6000)
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(base).origin) errors.push(r.url())
  })
  // Read actual samples from the game's master output. No change to device volume.
  await p.addInitScript(() => {
    window.devices = []
    window.AudioContext = class extends window.AudioContext {
      constructor(...args) {
        super(...args)
        window.devices.push(this)
      }
      createAnalyser() {
        return (window.scope = super.createAnalyser())
      }
    }
    window.peak = () => {
      if (!window.scope) return 0
      const a = new Float32Array(window.scope.fftSize)
      window.scope.getFloatTimeDomainData(a)
      return Math.max(...a.map(Math.abs))
    }
  })
  const $ = (q) => p.locator(q)
  const click = async (q) => $(q).first().click()
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')))
  const heard = () =>
    p.waitForFunction(
      () => window.devices.length === 1 && window.devices[0].state === 'running' && window.peak() > 0.002,
    )
  const suspended = () =>
    p.waitForFunction(() => window.devices.length === 1 && window.devices[0].state === 'suspended')
  const mixer = 'header .audio-toggle'
  const hidden = (flag) =>
    p.evaluate((isHidden) => {
      Object.defineProperty(document, 'hidden', { value: isHidden, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, flag)
  await p.goto(base, { waitUntil: 'networkidle' })
  assert.equal(await $(mixer).getAttribute('aria-pressed'), 'false')
  await $('#command').press('m')
  assert.equal(await p.evaluate(() => window.devices.length), 0)
  await click(mixer)
  await heard()
  assert.equal((await state()).sound, true)
  await click('header .clock')
  await suspended()
  await click('dialog .btn')
  await heard()
  await hidden(true)
  await suspended()
  await hidden(false)
  await heard()
  await p.keyboard.press('m')
  await suspended()
  assert.equal((await state()).sound, false)
  await p.keyboard.press('m')
  await heard()
  await click('nav [aria-label="Nastavení"]')
  assert.equal(await $('.fader input').count(), 5)
  await click('.presets button:nth-child(2)')
  const music = $('.fader input[aria-label="Hudba"]')
  assert.equal(await music.inputValue(), '36')
  await music.press('ArrowRight')
  assert.equal(await music.inputValue(), '37')
  await $('.fader input[aria-label="Celkem"]').press('Home')
  await p.waitForFunction(() => window.peak() < 0.0001)
  await $('.fader input[aria-label="Celkem"]').press('End')
  await heard()
  for (const q of await $('.preview-cue').all()) await q.click()
  await click(mixer)
  await suspended()
  assert.equal((await state()).mix.music, 37)
  await p.reload({ waitUntil: 'networkidle' })
  assert.equal(await music.inputValue(), '37')
  assert.equal(await p.evaluate(() => window.devices.length), 0)
  await click('.preview-cue[data-sound="download"]')
  await heard()
  await p.reload({ waitUntil: 'networkidle' })
  assert.equal(await p.evaluate(() => window.devices.length), 0)
  await click('nav [aria-label="Hardware"]')
  await heard()
  await click('[data-profile=boost]')
  assert.equal((await state()).game.rig.profile, 'boost')
  assert.match(await $('.live-thermal').textContent(), /Turbo/)
  await click('[data-profile=normal]')
  console.log(
    'OK: opt-in, measured audio, pause, hidden tab, mute, presets, level recall, one device and rig',
  )
  await click('nav [aria-label="Servery"]')
  await click('[data-jump=radio]')
  await $('.srv-tags [data-filter=signal][aria-pressed=true]').waitFor()
  await click('.echo-open')
  assert.equal(await $('.capture').isDisabled(), true)
  for (const width of [320, 390, 740, 1350]) {
    await p.setViewportSize({ width, height: 720 })
    assert.equal(await $('.echo-modal').evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true)
  }
  for (const dial of await $('.tuner input').all()) {
    // Follow the same relative-strength indicator that is available to the player.
    const progress = await dial.getAttribute('aria-valuetext')
    const delta = 100 - Number(progress.match(/(\d+) %/)[1])
    await dial.fill(String(delta))
    assert.match(await dial.getAttribute('aria-valuetext'), /Shoda/)
  }
  await click('.capture')
  await $('.echo-saved').waitFor()
  const entry = (await state()).game.radioArchive
  assert.equal(entry.samples.Archiv, 1)
  assert.equal(entry.recordings.length, 1)
  await click('.echo-saved .preview-cue')
  await $('.echo-saved').getByRole('button', { name: 'Archiv ozvěn' }).click()
  await click('.collection summary')
  assert.ok((await $('.collection blockquote').textContent()).length > 50)
  await click('.collection [data-echo-story]')
  await $('.metro-line [data-stop=street][aria-current=page]').waitFor()
  assert.match(await $('.city-mail h2').innerText(), /Vůz bez čísla/i)
  await p.reload({ waitUntil: 'networkidle' })
  await click('nav [aria-label="Servery"]')
  assert.equal(await $('.srv-tags [data-filter=signal]').getAttribute('aria-pressed'), 'true')
  await click('.echo-open')
  assert.equal(await $('.capture').count(), 0)
  await click('.echo-saved .btn')
  await p.waitForURL('**/#market/Archiv')
  assert.equal((await state()).game.radioArchive.samples.Archiv, 1)
  assert.deepEqual(errors, [])
  console.log('OK: both radio axes, mobile scope, persistent archive, unique reward and market link')
} finally {
  await browser.close()
}
