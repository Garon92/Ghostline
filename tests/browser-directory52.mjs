import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 840 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 7500)
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const $ = (s) => p.locator(s)
  const press = async (s) => $(s).first().click()
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const chosen = () => p.evaluate(() => JSON.parse(sessionStorage.getItem('ghostline.selected')))
  const fit = async (width) => {
    await p.setViewportSize({ width, height: 800 })
    const problems = await p.evaluate(() => {
      const bad = [
        ...document.querySelectorAll(
          '.srv,.srv-row,.srv-strip,.srv .node,.srv-tags,.srv-query,.parallel,.parallel-footer,.server-inspector,.server-mast',
        ),
      ]
        .filter((e) => e.scrollWidth - e.clientWidth > 1)
        .map((e) => [e.className, e.scrollWidth, e.clientWidth])
      if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page')
      for (const e of document.querySelectorAll('.srv-row .node')) {
        const cells = [...e.children].map((c) => c.getBoundingClientRect())
        if (
          cells.some(
            (r, i) =>
              r.width &&
              r.height &&
              cells
                .slice(i + 1)
                .some(
                  (b) =>
                    Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 &&
                    Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1,
                ),
          )
        )
          bad.push('overlap ' + e.innerText)
      }
      return bad
    })
    assert.deepEqual(problems, [], 'Layout ' + width + 'px ' + JSON.stringify(problems.slice(0, 3)))
  }
  const now = new Date('2026-03-01T10:00:00Z')
  await p.clock.install({ time: now })
  await p.clock.pauseAt(new Date(now.getTime() + 30000))
  await p.goto(base + '#network', { waitUntil: 'networkidle' })
  for (const width of [320, 375, 390, 540, 561, 645, 690, 760, 850, 870, 960, 1031, 1160, 1280, 1440])
    await fit(width)
  await press('[data-id="node-1"] .srv-star')
  await press('[data-filter=free]')
  await press('[data-filter=fav]')
  assert.equal(await $('.node').count(), 1)
  await press('.srv-check')
  await press('.srv-reset')
  await press('.pager [aria-label="Další strana"]')
  await press('.srv-check')
  const ids = await chosen()
  assert.equal(ids.length, 2)
  assert.notEqual(ids[1], ids[0])
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual(await chosen(), ids)
  assert.equal(await $('.pager [role=combobox]').first().getAttribute('data-value'), '1')
  await press('button[data-picked]')
  assert.equal(await $('.node').count(), 2)
  await press('[aria-label="Zrušit výběr"]')
  assert.equal(await $('.node').count(), 24)
  await press('[data-id="node-1"] .srv-check')
  await $('[data-id="node-3"] .srv-check').click({ modifiers: ['Shift'] })
  assert.deepEqual(await chosen(), ['node-1', 'node-2', 'node-3'])
  await p.evaluate(() => scrollTo(0, 980))
  await p.waitForFunction(
    () => document.querySelector('.srv-strip').getBoundingClientRect().top <= 62,
    undefined,
    { polling: 'raf' },
  )
  await press('[data-parallel]')
  await press('[data-mode=business]')
  assert.equal(await $('[data-skip=false]').count(), 2)
  assert.match(await $('[data-skip=true]').innerText(), /proces/i)
  await press('[data-clean]')
  assert.match(await $('.parallel-relief').innerText(), /64 b/)
  await press('[data-clean]')
  for (const width of [320, 390, 560, 780, 1080, 1366]) await fit(width)
  await press('[data-launch]')
  assert.deepEqual(await chosen(), ['node-3'])
  assert.deepEqual(
    (await state()).tasks.map((t) => t.next),
    [
      ['download', 'drain'],
      ['download', 'drain'],
    ],
  )
  await press('[data-ops=trace]')
  assert.match(await $('.ops-sheet .risk-stats').innerText(), /64 %/)
  await p.keyboard.press('Escape')
  await p.clock.runFor(25000)
  const both = await state()
  assert.ok(both.targets.slice(0, 2).every((t) => t.traced && t.downloads === 1 && t.accessUntil > both.time))
  await press('[aria-label="Zrušit výběr"]')
  await press('[data-filter=trace]')
  assert.equal(await $('.node').count(), 2)
  assert.ok(await $('.trace-info').isVisible())
  await press('[data-id="node-1"] [data-fast=erase]')
  assert.match(await $('.parallel-relief').innerText(), /32 b/)
  await press('[data-launch]')
  await p.clock.runFor(6000)
  const after = await state()
  assert.equal(after.targets[0].traced, false)
  assert.equal(after.targets[0].accessUntil, 0)
  assert.ok(after.targets[1].traced && after.targets[1].accessUntil > after.time)
  assert.ok(both.trace - after.trace >= 32 && after.trace > 0)
  assert.equal(await $('.node').count(), 1)
  await press('.node')
  await press('dialog .local-imprint summary')
  assert.match(await $('dialog .risk-stats').innerText(), /Celková stopa/)
  await fit(320)
  await press('dialog .local-imprint summary')
  await p.evaluate(() => (document.querySelector('dialog').scrollTop = 9999))
  assert.ok(await $('dialog .target-head').evaluate((el) => el.getBoundingClientRect().top >= 0))
  await press('dialog .close')
  await press('.srv-reset')
  await press('[data-id="node-3"] [data-fast=breach]')
  await press('[data-id="node-1"] [data-fast=breach]')
  assert.equal((await state()).tasks.length, 2)
  await press('[data-filter=busy]')
  assert.equal(await $('.node').count(), 2)
  await fit(320)
  await p.clock.runFor(8000)
  assert.equal(await $('.node').count(), 0)
  await press('.srv-reset')
  await press('[data-filter=access]')
  await press('[data-fill]')
  await press('[data-parallel]')
  assert.equal(await $('[data-mode=data]').getAttribute('aria-pressed'), 'true')
  await press('[data-launch]')
  assert.deepEqual(
    (await state()).tasks.map((t) => t.op),
    ['download', 'download'],
  )
  for (let i = 0; i < 2; i++) {
    await press('[data-ops=trace]')
    await press('.ops-sheet .risk-links button')
    await $('.srv-tags [data-filter=trace][aria-pressed=true]').waitFor()
    await press('.srv-reset')
  }
  await p.goto(base + '#network')
  await p.evaluate(() => {
    const key = 'ghostline.game.v3'
    const save = JSON.parse(localStorage.getItem(key))
    const g = save.game
    g.threat = { botId: g.bots[10].id, at: g.time + 14, power: 8 }
    localStorage.setItem(key, JSON.stringify(save))
  })
  await p.reload({ waitUntil: 'networkidle' })
  await $('.content>.threat').waitFor()
  await p.evaluate(() => scrollTo(0, 1250))
  await p.waitForFunction(
    () =>
      document.querySelector('.srv-strip').getBoundingClientRect().top >=
      document.querySelector('.content>.threat').getBoundingClientRect().bottom,
    undefined,
    { polling: 'raf' },
  )
  await press('[data-check-all]')
  await press('[data-parallel]')
  await fit(320)
  const alert = await $('dialog .threat').boundingBox()
  assert.ok(alert && alert.y > 0 && alert.y + alert.height < 800)
  await press('dialog .threat [title="Převést celou peněženku do Centrálu"]')
  assert.equal((await state()).money, 0)
  assert.deepEqual(errors, [])
  console.log(
    'OK: combined filters, shift range, cross-page selection, partial launch, exposure, clearing one local imprint, repeat on open servers and small-screen layout',
  )
} finally {
  await browser.close()
}
