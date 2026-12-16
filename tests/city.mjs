import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 850 } })
  p.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 15000)
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  p.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(base).origin) errors.push('External resource ' + r.url())
  })
  const $ = (s) => p.locator(s)
  const click = (s) => $(s).first().click()
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const fit = async (width) => {
    await p.setViewportSize({ width, height: 855 })
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      'width ' + width + ' ' + p.url(),
    )
  }
  const now = new Date('2026-03-01T10:00:00Z')
  await p.clock.install({ time: now })
  await p.goto(base, { waitUntil: 'networkidle' })
  await p.clock.pauseAt(new Date(now.getTime() + 30000))
  assert.equal(await $('nav [aria-label=Podsvětí]').count(), 1)
  await click('[data-city=street]')
  await $('.city-mail').waitFor()
  assert.equal(await $('[data-reply]').count(), 3)
  for (const width of [320, 390, 540, 720, 940, 1024, 1440]) await fit(width)
  await click('[data-reply="0"]')
  assert.equal((await state()).life.serial, 1)
  await click('[data-vote="2"]')
  await click('[data-meet]')
  await click('[data-backer]')
  const g = await state()
  assert.ok(g.echoes.active.agent)
  assert.equal(g.life.support, 2)
  await click('[data-invite]')
  await click('dialog [data-op=breach]')
  await p.clock.runFor(16500)
  await click('[data-record="tip"]')
  await click('[data-help=shelter]')
  assert.ok((await state()).shieldUntil > (await state()).time)
  await p.keyboard.press('Escape')
  await click('[data-sky]')
  await $('.city-dawn').waitFor()
  await p.goBack()
  await $('.city-mail').waitFor()
  await p.goForward()
  await $('.city-dawn').waitFor()
  await fit(320)
  assert.equal(await $('.district-lights button').count(), 29)
  await click('.district-lights button:nth-child(23)')
  assert.equal(await $('[data-build]').count(), 3)
  await click('.index-toggle')
  await click('[data-street=grid]')
  await click('[data-kit-run=jump]')
  await fit(320)
  for (const i of [13, 14, 15, 16, 17]) await click('[data-cell="' + i + '"]')
  await click('[data-cashout]')
  assert.equal((await state()).deep.wins, 1)
  await p.reload({ waitUntil: 'networkidle' })
  assert.equal((await state()).deep.wins, 1)
  await click('.index-toggle')
  await click('[data-street=street]')
  await p.clock.runFor(32000)
  await click('[data-reply="1"]')
  const letter = (await state()).life.archive[0]
  assert.equal(letter.path, 0)
  assert.equal(letter.ending, 1)
  await click('.index-toggle')
  await click('[data-street=db]')
  await $('.city-records').waitFor()
  await fit(320)
  await click('.db-line summary')
  await click('.index-toggle')
  await click('[data-street=hall]')
  assert.equal(await $('[data-role]').count(), 10)
  for (const width of [320, 390, 720, 1030, 1330]) await fit(width)
  assert.deepEqual(errors, [])
  console.log(
    'OK: stories, elections, personal contacts, invitations, records, tactical board, archive and identity hall',
  )
} finally {
  await browser.close()
}
