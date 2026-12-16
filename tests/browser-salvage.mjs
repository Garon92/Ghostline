import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 840 }, reducedMotion: 'reduce' })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 9000)
  const now = new Date('2026-03-01T10:00:00Z')
  await p.clock.install({ time: now })
  await p.clock.pauseAt(new Date(now.getTime() + 30000))
  const $ = (selector) => p.locator(selector)
  const click = (selector) => $(selector).click()
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const fit = async () => {
    for (const width of [1440, 1010, 740, 390, 320]) {
      await p.setViewportSize({ width, height: 800 })
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      assert.ok(overflow <= 1, 'Overflow at ' + width + 'px on ' + p.url())
    }
  }
  await p.goto(base, { waitUntil: 'networkidle' })
  await click('[data-play="rescue"]')
  await click('[data-route="dive"]')
  assert.equal(await $('[data-escort=bot-1]').getAttribute('aria-pressed'), 'true')
  assert.match(await $('.depth-relic').innerText(), /Žeton na konečnou · Dolní smyčka/)
  await fit()
  await click('[data-kit-run=hold]')
  const mark = Number(await $('[data-cell][data-relic]').getAttribute('data-cell'))
  assert.ok(mark >= 14 && mark <= 16)
  for (let n = 13; n <= mark; n++) await click('[data-cell="' + n + '"]')
  const before = (await state()).deep.current.floor.steps
  await fit()
  await click('[data-find-pay="steps"]')
  const carrying = await state()
  assert.equal(carrying.deep.current.floor.steps, before - 2)
  assert.equal(carrying.deep.current.recovery.packed, true)
  assert.equal(carrying.auction, undefined)
  await p.reload({ waitUntil: 'networkidle' })
  assert.equal((await state()).deep.current.recovery.packed, true)
  for (let n = mark + 1; n <= 17; n++) await click('[data-cell="' + n + '"]')
  await click('[data-cashout]')
  const result = await state()
  assert.equal(result.deep.result.artifact, 0)
  assert.deepEqual(result.deep.recovered, [0])
  assert.equal(result.auction.owned[0], 1)
  await fit()
  await click('[data-collection]')
  assert.ok(p.url().endsWith('#city/auction/collection'))
  await $('.sr-found[title="Žeton na konečnou"]').waitFor()
  await click('.sr-equip')
  assert.equal((await state()).auction.equipped, 0)
  assert.deepEqual(errors, [])
  console.log('OK: shared Koi connection, field choice, save/load, extraction, auction inventory and display')
} finally {
  await browser.close()
}
