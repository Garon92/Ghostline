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
      [...document.querySelectorAll('.saleroom *')]
        .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
        .map((el) => el.className),
    )
    assert.deepEqual(clipped, [], 'Clipped saleroom elements at ' + width)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))
  }
  const now = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time: now })
  await page.goto(base + '#city/auction', { waitUntil: 'networkidle' })
  await page.clock.pauseAt(new Date(now.getTime() + 30000))
  await $('.sr-join').waitFor()
  await fit(320)
  await click('.sr-join')
  assert.equal(await $('.sr-lot').count(), 3)
  const initial = await state()
  const lot = initial.auction.lots[0]
  await $('.sr-limit').first().fill('950')
  await click('.sr-bid')
  const committed = await state()
  assert.equal(committed.auction.lots[0].leader, 'player')
  assert.equal(committed.auction.lots[0].proxy, 950)
  assert.equal(committed.money, initial.money - 950)
  await fit(390)
  await fit(685)
  await fit(785)
  await fit(1366)
  await click('.sr-start')
  assert.equal((await state()).auction.watch.remaining, 3000)
  await page.reload({ waitUntil: 'networkidle' })
  await click('.sr-stop')
  assert.equal((await state()).auction.watch, undefined)
  assert.equal((await state()).auction.lots[0].proxy, 950)
  await page.clock.runFor(27000)
  await click('.sr-equip')
  const won = await state()
  assert.equal(won.auction.equipped, lot.item)
  assert.equal(won.auction.owned[lot.item], 1)
  assert.equal(won.auction.archive[0].winner, 'player')
  assert.equal(won.money, initial.money - won.auction.archive[0].price)
  assert.ok(won.auction.archive[0].price <= 950)
  assert.equal(await $('.sr-sell').count(), 0)
  assert.equal(await $('.sr-slots button').count(), 29)
  await click('.sr-slots button:not(.sr-found)')
  assert.equal(await $('.sr-equip').count(), 0)
  await click('.sr-found')
  assert.ok(await $('.sr-equip').isDisabled())
  await click('.sr-bottom .text-button')
  assert.equal(await $('.sr-bottom .panel:first-child .sr-list .sr-row').count(), 101)
  await fit(320)
  await fit(1120)
  assert.deepEqual(errors, [])
  console.log('OK: auctions, proxy escrow, watch list, settlement, collection, ranking and responsive layout')
} finally {
  await browser.close()
}
