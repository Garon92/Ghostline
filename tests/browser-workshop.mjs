import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 780 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 12000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const $ = (selector) => page.locator(selector)
  const click = async (selector) => {
    await $(selector).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await $(selector).click()
  }
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const fit = async () => {
    for (const width of [320, 390, 760, 1366]) {
      await page.setViewportSize({ width, height: 820 })
      const result = await page.evaluate(() => ({
        over: document.documentElement.scrollWidth - window.innerWidth,
        cropped: [...document.querySelectorAll('.wk-row,.wk-body,.wk-map,.wk-products>*,.wk-select>div')]
          .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 2)
          .map((el) => el.className),
      }))
      assert.ok(result.over <= 1, 'Overflow at ' + width + 'px')
      assert.deepEqual(result.cropped, [], 'Clipped workshop at ' + width + 'px')
    }
  }
  const now = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time: now })
  await page.clock.pauseAt(new Date(now.getTime() + 30000))
  await page.goto(base, { waitUntil: 'networkidle' })
  await click('[data-play="rescue"]')
  const plan = (await state()).pulse.boards[0].plan
  await click('.wk-map summary')
  await click('.wk-map .text-button')
  if (await $('.whisper-close').isVisible()) await click('.whisper-close')
  await click('.bb-power')
  await $('[data-workshop=start]').waitFor()
  await fit()
  await click('[data-workshop=start]')
  await click('[data-express=cash]')
  await click('[data-product=archive]')
  await click('[data-express=cash]')
  const w = (await state()).backbone.workshop
  assert.equal(w.line.kind, 'bridge')
  assert.deepEqual(
    w.bins.map((b) => b.kind),
    ['bridge', 'archive'],
  )
  await page.reload({ waitUntil: 'networkidle' })
  await click('.wk .panel-title button')
  await click('[data-pin="1"]')
  await click('.wk-map summary')
  await fit()
  await page.setViewportSize({ width: 320, height: 780 })
  await click('[data-supply=bridge]')
  await click('[data-supply=archive]')
  const result = await state()
  const b = result.pulse.boards[0]
  assert.equal(b.links[1].holder, 'player')
  assert.equal(result.drive.files[0].id, b.links[1].site)
  assert.deepEqual(b.plan, plan)
  assert.equal(
    result.backbone.workshop.bins.reduce((n, x) => n + x.quantity, 0),
    0,
  )
  assert.deepEqual(errors, [])
  console.log(
    'OK: shared map source, workshop line, expedited orders, save, extra map move and program delivery',
  )
} finally {
  await browser.close()
}
