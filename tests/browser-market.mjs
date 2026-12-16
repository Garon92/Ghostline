import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 840 } })
  page.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 6000)
  const errors = []
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(base).origin) errors.push('External resource ' + r.url())
  })
  const find = (selector) => page.locator(selector)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const fit = async (width) => {
    await page.setViewportSize({ width, height: 800 })
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      'Horizontal market overflow at ' + width,
    )
  }
  const time = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time })
  await page.goto(base + '#bank', { waitUntil: 'networkidle' })
  await page.clock.pauseAt(new Date(time.getTime() + 30000))
  // Use only the isolated browser's local save. Set a budget and deterministic
  // upward pressure for the next auction. No orders, stock or fills are seeded.
  await find('.bank-form input').fill('1')
  await click('Vložit')
  await page.evaluate(() => {
    const key = 'ghostline.game.v3'
    const save = JSON.parse(localStorage.getItem(key))
    const g = save.game
    g.money = 20_000_000
    g.safeUntil = 500
    g.time = 56
    g.exchange.last = 54
    Object.assign(g.exchange.books.Archiv, { bid: 440, ask: 460, shock: 25, demand: 25, playerFlow: 0 })
    localStorage.setItem(key, JSON.stringify(save))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.goto(base + '#market')
  await find('.mx-buy').click()
  const quantity = find('#mx-qty')
  const submit = find('.mx-ticket .sales button')
  const total = async () => Number((await submit.textContent()).replace(/\D/g, ''))
  await click('Max')
  const max = Number(await quantity.inputValue())
  assert.ok(max > 12345 && (await total()) <= 20_000_000)
  await quantity.fill(String(max + 1))
  assert.ok(await submit.isDisabled())
  await quantity.fill('12345')
  assert.equal(await quantity.inputValue(), '12345')
  assert.equal(await find('.mx-breakdown .mx-line').count(), 5)
  await find('.mx-depth summary').click()
  await fit(320)
  const spent = await total()
  await submit.click()
  const bought = await state()
  assert.equal(bought.money, 20_000_000 - spent)
  assert.equal(bought.exchange.books.Archiv.invested, spent)
  assert.equal(bought.exchange.trades[0].amount, 12345)
  assert.equal(bought.exchange.trades[0].total, spent)
  await find('.mx-sell').click()
  for (const [name, n] of [
    ['¼', '3086'],
    ['½', '6172'],
    ['Max', '12345'],
  ]) {
    await click(name)
    assert.equal(await quantity.inputValue(), n)
  }
  assert.ok((await total()) < spent)
  await quantity.fill('345')
  const proceeds = await total()
  await submit.click()
  assert.equal((await state()).money, bought.money + proceeds)
  console.log('OK: five price levels, exact total and wallet, large orders, fractions and Max')

  await click('Max')
  assert.equal(await quantity.inputValue(), '12000')
  await click('Hlídač')
  await find('#mx-stop').fill('450')
  assert.ok(await submit.isDisabled())
  await find('#mx-stop').fill('400')
  await find('#mx-goal').fill('480')
  await find('.mx-gauge').waitFor()
  await fit(375)
  await submit.click()
  assert.equal((await state()).exchange.orders[0].remaining, 12000)
  await fit(320)
  await find('.mx-order-cancel').click()
  assert.equal((await state()).exchange.orders.length, 0)
  await submit.click()
  const reserved = await state()
  const [order] = reserved.exchange.orders
  assert.equal(order.stop, 400)
  assert.equal(order.limit, 480)
  await page.reload({ waitUntil: 'networkidle' })
  await find('.mx-order-cancel').waitFor()
  await find('.mx-sell').click()
  assert.ok(await submit.isDisabled())
  await fit(1366)
  await page.clock.runFor(8000)
  const closed = await state()
  assert.equal(closed.exchange.orders.length, 0)
  assert.equal(closed.exchange.books.Archiv.invested, 0)
  const sale = closed.exchange.trades[0]
  assert.equal(sale.trigger, 'target')
  assert.equal(sale.order, order.id)
  assert.equal(sale.amount, 12000)
  assert.equal(closed.money, reserved.money + sale.total)
  await click('Mé obchody')
  assert.match(await find('.mx-mine').innerText(), /Cíl/)
  await fit(320)
  assert.deepEqual(errors, [])
  console.log('OK: paired sell validation, reservation, cancellation, reload and automatic target sale')
} finally {
  await browser.close()
}
