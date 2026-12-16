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
  page.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 7500)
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
          '.deal-pane, .deal-peer, .deal-answer, .deal-row, .deal-body, .deal-active, .deal-actions',
        ),
      ]
        .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
        .map((el) => el.className),
    )
    assert.deepEqual(clipped, [], 'Clipped direct desk elements at ' + width)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))
  }
  const now = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time: now })
  await page.goto(base + '#market/Archiv', { waitUntil: 'networkidle' })
  await page.clock.pauseAt(new Date(now.getTime() + 30000))
  await click('.deal-enter')
  await $('.deal-sign').waitFor()
  const widths = async () => {
    for (const width of [320, 375, 465, 680, 820, 980, 1366]) await fit(width)
  }
  await widths()
  await click('.deal-counter')
  await click('.deal-sign')
  await click('.deal-sign')
  const signed = await state()
  const order = signed.exchange.agreements[0]
  assert.equal(order.kind, 'buy')
  assert.ok(order.extra > 0)
  await widths()
  await page.goto(base + '#bank/escrow')
  await click('.deal-cancel')
  const after = await state()
  assert.equal(after.exchange.agreements.length, 0)
  assert.equal(after.money, signed.money + order.cash)
  await widths()
  await page.goto(base + '#market/Archiv/' + order.dealer)
  await click('.deal-sign')
  await click('.deal-sign')
  const next = await state()
  await page.reload({ waitUntil: 'networkidle' })
  await page.clock.runFor(12200)
  await $('.deal-active').waitFor({ state: 'detached' })
  const settled = await state()
  assert.equal(settled.exchange.agreements.length, 0)
  assert.equal(settled.exchange.receipts[0].outcome, 'done')
  assert.equal(settled.exchange.books.Archiv.purchases, 1)
  assert.equal(settled.money, next.money)
  assert.equal(settled.memories.threads[order.dealer].events[0].act, 'trade')
  await click('[data-deal-kind="sell"]')
  await page.getByRole('button', { name: 'Doporučit' }).click()
  await click('.deal-sign')
  await click('.deal-sign')
  for (const mode of ['swap', 'pass']) {
    await click('[data-deal-kind="' + mode + '"]')
    await fit(320)
  }
  assert.deepEqual(errors, [])
  console.log('OK: direct negotiation, escrow, cancellation, reload, named delivery, market and bank layouts')
} finally {
  await browser.close()
}
