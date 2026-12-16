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
  p.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 6500)
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  const find = (selector) => p.locator(selector)
  const click = (selector) => find(selector).click()
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const fit = async (width) => {
    await p.setViewportSize({ width, height: 820 })
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= window.innerWidth + 1 &&
          [
            ...document.querySelectorAll('.pilot-goals button,.pilot-preview,.pilot-purpose,.pilot-next'),
          ].every((e) => e.scrollWidth <= e.clientWidth + 1),
      ),
      'priority overflow at ' + width,
    )
  }
  const time = new Date('2026-03-01T10:00:00Z')
  await p.clock.install({ time })
  await p.goto(base + '#city/dispatch/echo', { waitUntil: 'networkidle' })
  await p.clock.pauseAt(new Date(time.getTime() + 30000))
  await find('[data-intent=echo]').waitFor()
  await fit(1366)
  await fit(320)
  for (const id of ['links', 'invites', 'pressure']) {
    await click('[data-priority=' + id + ']')
    await find('.pilot-wait').waitFor()
    await fit(320)
  }
  await click('[data-priority=echo]')
  assert.match(await find('.pilot-why').innerText(), /Echo/)
  await click('[data-pilot=toggle]')
  await p.clock.runFor(2500)
  assert.equal((await state()).dispatch.rule.priority, 'echo')
  assert.equal((await state()).dispatch.started, 1)
  await p.reload({ waitUntil: 'networkidle' })
  await p.clock.runFor(50000)
  const g = await state()
  assert.equal(g.dispatch.enabled, false)
  assert.equal(g.dispatch.started, 2)
  await find('[data-complete=true]').waitFor()
  await click('.pilot-purpose button:first-child')
  await p.waitForURL('**/#software/lab')
  await p.goto(base + '#city/dispatch/bridge')
  await find('[data-intent=bridge]').waitFor()
  await fit(640)
  await click('[data-pilot=toggle]')
  await p.clock.runFor(18000)
  await find('[data-complete=true]').waitFor()
  const after = await state()
  assert.equal(after.dispatch.enabled, false)
  assert.equal(after.dispatch.copied, 1)
  assert.equal(after.drive.files[0].installed, false)
  assert.deepEqual(errors, [])
  console.log('OK: objective previews, persisted research pair, automatic stop and workshop program')
} finally {
  await browser.close()
}
