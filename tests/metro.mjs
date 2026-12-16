import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const browser = await (process.env.WEBKIT ? webkit : chromium).launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 840 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 15000)
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const $ = (s) => p.locator(s),
    click = (s) => $(s).click()
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const now = new Date('2026-03-01T10:00:00Z')
  await p.clock.install({ time: now })
  await p.clock.pauseAt(new Date(now.getTime() + 30000))
  await p.goto(base, { waitUntil: 'networkidle' })
  await click('[aria-label="Další čtvrť"]')
  await click('[data-play=rescue]')
  const partner = (await save()).pulse.boards[1].links[0].partner
  await click('[data-route=story]')
  await $('.metro-panorama canvas').first().waitFor()
  assert.equal(await $('.metro-panorama canvas').count(), 2)
  assert.equal(await $('[data-stop]').count(), 12)
  assert.equal(await $('[data-channel=local]').getAttribute('aria-pressed'), 'true')
  assert.match(await $('.city-mail h2').innerText(), /Okna v Jasanu/i)
  await click('[data-channel=city]')
  assert.match(await $('.city-mail h2').innerText(), /Vůz bez čísla/i)
  await click('[data-channel=local]')
  const fit = async (width) => {
    await p.setViewportSize({ width, height: 820 })
    const result = await p.evaluate(() => ({
      page: document.documentElement.scrollWidth - innerWidth,
      bad: [...document.querySelectorAll('.metro-line button b')]
        .filter((el) => el.scrollWidth > el.parentElement.clientWidth + 1)
        .map((el) => el.innerText),
    }))
    assert.ok(result.page <= 1, 'overflow at ' + width + ' on ' + p.url())
    assert.deepEqual(result.bad, [], 'labels at ' + width)
  }
  for (const width of [1440, 1080, 941, 790, 690, 390, 320]) await fit(width)
  await click('.metro-compact')
  assert.equal(await $('.metro-compact').getAttribute('aria-expanded'), 'false')
  await click('[data-reply="0"]')
  const l = (await save()).life
  assert.equal(l.caller, partner)
  await click('[data-invite]')
  await click('dialog [data-op=breach]')
  await p.clock.runFor(17000)
  await click('[data-record="tip"]')
  await p.keyboard.press('Escape')
  await click('[data-reply="2"]')
  const before = await save()
  assert.equal(before.life.archive[0].caller, partner)
  await click('[data-restore]')
  await $('[data-build-joint]').waitFor()
  await fit(320)
  await click('[data-build-joint]')
  const after = await save()
  assert.equal(after.renewal['Sídliště Jasan'], 2)
  assert.equal(after.life.favors[partner], before.life.favors[partner] - 1)
  assert.equal(after.money, before.money)
  assert.equal(await $('[data-build-joint]').count(), 0)
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual((await save()).renewal, after.renewal)
  console.log(
    'OK: shared signal → local caller → named record → instant reply → community building, save and reload',
  )
  for (const id of [
    'street',
    'db',
    'clans',
    'hall',
    'drive',
    'backbone',
    'estate',
    'dispatch',
    'grid',
    'auction',
    'dawn',
  ]) {
    await click('[data-stop=' + id + ']')
    await $('.metro-line [aria-current=page][data-stop=' + id + ']').waitFor()
    assert.ok(await $('.metro-floor').isVisible())
    await fit(320)
  }
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await click('.top-metro')
  assert.equal(await p.evaluate(() => scrollY), 0)
  await click('[data-stop=home]')
  await $('.pc-live').waitFor()
  await click('[data-route=links]')
  await $('[data-intent=links]').waitFor()
  assert.equal((await save()).dispatch?.enabled ?? false, false)
  assert.deepEqual(errors, [])
  console.log('OK: direct metro links for all eleven destinations, mobile fit and safe automation draft')
} finally {
  await browser.close()
}
