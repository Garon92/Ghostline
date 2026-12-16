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
      [...document.querySelectorAll('.sw-top *, .sw-keys *, .sw-help, .sw-lamps span[data-lit]')]
        .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
        .map((el) => el.className),
    )
    assert.deepEqual(clipped, [], 'Clipped switchboard elements at ' + width)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))
  }
  const now = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time: now })
  await page.goto(base + '#home', { waitUntil: 'networkidle' })
  await page.clock.pauseAt(new Date(now.getTime() + 30000))
  await $('#command').fill('open Nexus-01')
  await $('#command').press('Enter')
  await click('[data-queue=download]')
  assert.equal(await $('.switchboard').count(), 0)
  await click('dialog [data-op=breach]')
  await $('.switchboard').waitFor()
  const g = await state()
  const job = g.tasks[0]
  assert.equal(job.op, 'breach')
  assert.deepEqual(job.next, ['download'])
  assert.equal(await $('.sw-lamps [data-lit]').count(), 5)
  assert.equal(await $('.sw-keys button').count(), 3)
  for (const width of [320, 390, 540, 720, 1366]) await fit(width)
  const lit = () => $('.sw-lamps [data-lit=true]').count()
  const initial = await lit()
  await page.keyboard.press('a')
  assert.equal(await $('.sw-keys [aria-pressed=true]').count(), 1)
  await page.keyboard.press('a')
  assert.equal(await lit(), initial)
  assert.deepEqual((await state()).tasks, g.tasks)
  const solve = async (id, input) => {
    for (let i = 0; i < 3; i++) {
      await click('.sw-hint')
      const guide = $('.sw-guide')
      if (input === 'keyboard') {
        await page.keyboard.press((await guide.getAttribute('aria-keyshortcuts')).toLowerCase())
      } else await guide.tap()
      if ((await state()).rushed === id) return
    }
    assert.fail('Hints did not solve this circuit in three moves')
  }
  await solve(job.id, 'keyboard')
  const middle = await state()
  assert.equal(middle.tasks.length, 1)
  assert.equal(middle.tasks[0].op, 'download')
  assert.equal(middle.tasks[0].start, g.time)
  assert.equal(middle.money, g.money + job.money)
  assert.equal(middle.trace, g.trace + job.trace)
  assert.equal(await $('.sw-keys [aria-pressed=true]').count(), 0)
  assert.match(await $('dialog .toast').innerText(), /Signál sladěn/)
  await fit(320)
  await solve(middle.tasks[0].id, 'touch')
  const done = await state()
  assert.equal(done.time, g.time)
  assert.equal(done.tasks.length, 0)
  assert.equal(done.money, middle.money + middle.tasks[0].money)
  assert.equal(done.targets[0].downloads, g.targets[0].downloads + 1)
  assert.equal(await $('.switchboard').count(), 0)
  // Ignoring the controls must still permit normal completion.
  await click('dialog [data-op=erase]')
  await $('.switchboard').waitFor()
  await page.clock.runFor(9500)
  assert.equal((await state()).rushed, middle.tasks[0].id)
  assert.equal(await $('.switchboard').count(), 0)
  assert.deepEqual(errors, [])
  console.log('OK: optional switchboard, keyboard, touch, hints, queued jobs, normal completion')
} finally {
  await browser.close()
}
