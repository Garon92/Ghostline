import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 840 }, hasTouch: true })
  page.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 15000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(base).origin) errors.push('External resource ' + r.url())
  })
  const $ = (selector) => page.locator(selector)
  const click = (selector) => $(selector).first().click()
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const fit = async (width) => {
    await page.setViewportSize({ width, height: 855 })
    const clipped = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.bb-inset, .bb-card, .bb-job, .bb-status, .bb-effects > div, .bb-controls',
        ),
      ]
        .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
        .map((el) => el.className),
    )
    assert.deepEqual(clipped, [], 'Clipped backbone elements at ' + width)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))
  }
  const now = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time: now })
  await page.goto(base + '#city/backbone', { waitUntil: 'networkidle' })
  await page.clock.pauseAt(new Date(now.getTime() + 30000))
  await $('.bb-power').waitFor()
  await fit(320)
  await click('.bb-power')
  const before = await state()
  assert.equal(await $('.bb-tile').count(), 9)
  assert.equal(await $('.bb-tile[data-lit=true]').count(), 4)
  assert.equal(await $('.bb-card').count(), 29)
  assert.equal(await $('.bb-card[data-locked=false]').count(), 4)
  await click('.bb-turn')
  assert.equal((await state()).backbone.tiles[0].turn, 1)
  assert.match(await $('.bb-status').innerText(), /8 \/ s/)
  await click('[data-utility="4"]')
  await page.clock.runFor(2500)
  await click('[data-utility="0"]')
  const charging = await state()
  assert.ok(charging.backbone.charge[4] >= 16)
  assert.equal(charging.money, before.money)
  await click('.bb-remove')
  assert.equal(await $('.bb-tile[data-lit=true]').count(), 3)
  await click('.bb-undo')
  assert.equal(await $('.bb-tile[data-lit=true]').count(), 4)
  await click('[data-cell="8"]')
  await click('[data-area="0"]')
  await click('.bb-place')
  assert.equal(await $('.bb-tile[data-lit=true]').count(), 0)
  await click('.bb-undo')
  await click('[data-area="4"]')
  await $('.bb-visit').waitFor()
  for (const width of [320, 390, 540, 720, 820, 940, 1366]) await fit(width)
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal((await state()).backbone.charge[4], charging.backbone.charge[4])
  assert.equal(await $('.bb-tile[data-lit=true]').count(), 4)
  assert.deepEqual(errors, [])
  console.log('OK: power grid, rotations, live services, placement, undo, persistence and responsive layout')
} finally {
  await browser.close()
}
