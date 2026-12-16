import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 840 } })
  p.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 6000)
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  const find = (selector) => p.locator(selector)
  const click = (selector) => find(selector).click()
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3'))?.game)
  async function fit(width) {
    await p.setViewportSize({ width, height: 820 })
    const overflow = await p.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          '.pilot-scope,.pilot-header,.pilot-budget,.pilot-results,.pilot-preview,.pilot-jobs,.pilot-draft,.pilot-picker,.pilot-amounts,.pilot-lanes',
        ),
      ]
        .filter(
          (e) => e.scrollWidth > (e === document.documentElement ? window.innerWidth : e.clientWidth) + 1,
        )
        .map((e) => [e.className, e.scrollWidth, e.clientWidth]),
    )
    assert.deepEqual(overflow, [], 'Overflow ' + width + 'px ' + JSON.stringify(overflow))
  }
  const time = new Date('2026-03-01T10:00:00Z')
  await p.clock.install({ time })
  await p.goto(base + '#network', { waitUntil: 'networkidle' })
  await p.clock.pauseAt(new Date(time.getTime() + 30000))
  await click('[data-id="node-1"] .srv-check')
  await click('[data-id="node-2"] .srv-check')
  await click('[data-automate="selection"]')
  await find('[data-site-open="node-2"]').waitFor()
  await fit(1366)
  await fit(320)
  await click('[data-pilot-jump=limits]')
  const sticky = await p.evaluate(() => {
    const nav = document.querySelector('.pilot-jumps')
    const box = nav.getBoundingClientRect()
    const heading = document.getElementById('pilot-limits').getBoundingClientRect()
    return (
      Math.abs(box.top - parseFloat(getComputedStyle(nav).top)) < 2 &&
      box.height <= 74 &&
      heading.top >= box.bottom
    )
  })
  assert.equal(sticky, true)
  await click('[data-pilot-jump=live]')
  assert.ok((await find('#pilot-live').boundingBox()).y >= 57)
  assert.ok(!(await state())?.dispatch?.enabled)
  const once = find('[data-pilot=once]')
  assert.equal(await once.getAttribute('aria-checked'), 'true')
  await once.click()
  assert.equal(await once.getAttribute('aria-checked'), 'false')
  await once.click()
  assert.match(await find('[data-pilot=progress]').innerText(), /0 \/ 2/)
  await click('[data-site-remove="node-1"]')
  await click('[data-pilot=edit-sites]')
  await fit(320)
  const search = find('.pilot-picker input')
  await search.fill('bitforge')
  await click('[data-site-toggle="node-3"]')
  await click('[data-pilot=edit-sites]')
  await find('[data-pilot=stop-after]').fill('2')
  await click('[data-pilot=collect]')
  await click('[data-pilot=save]')
  const draft = await state()
  assert.deepEqual(draft.dispatch.rule.sites, ['node-2', 'node-3'])
  assert.equal(draft.dispatch.enabled, false)
  assert.equal(draft.dispatch.rule.once, true)
  await p.reload({ waitUntil: 'networkidle' })
  await find('[data-site-open="node-3"]').waitFor()
  assert.match(await find('.pilot-lanes').innerText(), /Rezerva/)
  await click('[data-pilot=toggle]')
  await p.clock.runFor(2500)
  assert.equal((await state()).tasks[0].targetId, 'node-2')
  await find('[data-auto-id]').waitFor()
  assert.match(await find('[data-pilot=progress]').innerText(), /1 \/ 2/)
  await click('[data-pilot=all-sites]')
  assert.equal(await once.count(), 0)
  await find('[data-pilot=stop-after]').fill('7')
  await fit(320)
  await fit(680)
  await fit(1024)
  assert.match(await find('[data-pilot=live]').innerText(), /Lumen/)
  assert.match(await find('[data-pilot=draft]').innerText(), /Celý adresář/)
  assert.equal((await state()).dispatch.rule.stopAfter, 2)
  await click('[data-pilot=discard]')
  assert.equal(await find('[data-pilot=stop-after]').inputValue(), '2')
  await p.reload({ waitUntil: 'networkidle' })
  await p.clock.runFor(54000)
  const result = await state()
  assert.equal(result.dispatch.started, 2)
  assert.equal(result.dispatch.stopped, 'limit')
  assert.match(await find('[data-pilot=progress]').innerText(), /2 \/ 2/)
  assert.equal(result.dispatch.copied, 2)
  assert.equal(result.dispatch.enabled, false)
  assert.deepEqual(
    result.drive.files.map((f) => f.id),
    ['node-2', 'node-3'],
  )
  await p.evaluate(() => sessionStorage.setItem('ghostline.selected', 'not valid JSON'))
  await p.goto(base + '#city/dispatch/selection')
  await find('.pilot-picker').waitFor()
  assert.equal(await find('[data-pilot=toggle]').isDisabled(), true)
  await click('[data-pilot=all-sites]')
  assert.equal(await find('[data-pilot=toggle]').isDisabled(), false)
  // A fresh tab with three selected sites, one lane and no numerical cap.
  // Seed the directory handoff only. The game itself starts from scratch.
  const second = await browser.newPage({ viewport: { width: 360, height: 800 } })
  second.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 6000)
  second.on('pageerror', (e) => errors.push(String(e)))
  await second.clock.install({ time })
  await second.addInitScript(() =>
    sessionStorage.setItem('ghostline.selected', JSON.stringify(['node-1', 'node-2', 'node-3'])),
  )
  await second.goto(base + '#city/dispatch/selection', { waitUntil: 'networkidle' })
  await second.clock.pauseAt(new Date(time.getTime() + 30000))
  await second.locator('[data-pilot=toggle]').click()
  await second.clock.runFor(2500)
  await second.reload({ waitUntil: 'networkidle' })
  await second.clock.runFor(53000)
  const finished = await second.evaluate(
    () => JSON.parse(localStorage.getItem('ghostline.game.v3')).game.dispatch,
  )
  assert.deepEqual(finished.runSites, ['node-1', 'node-2', 'node-3'])
  assert.equal(finished.started, 3)
  assert.equal(finished.stopped, 'selection')
  assert.equal(finished.enabled, false)
  assert.match(await second.locator('[data-pilot=progress]').innerText(), /3 \/ 3/)
  assert.match(await second.locator('[data-pilot=live]').innerText(), /Výběr vyčerpán/)
  assert.deepEqual(errors, [])
  console.log(
    'OK: directory handoff, scoped draft edits, lane reserve, stop after two plans, reload safe fallback and one pass over three servers',
  )
} finally {
  await browser.close()
}
