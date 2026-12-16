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
  const errors = []
  p.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 7000)
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  p.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(base).origin) errors.push('External resource ' + r.url())
  })
  const $ = (s) => p.locator(s)
  const click = async (s) => $(s).click()
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const close = () => p.keyboard.press('Escape')
  async function fit(width, height = 760) {
    await p.setViewportSize({ width, height })
    const result = await p.evaluate(() => {
      const top = document.querySelector('header.top').getBoundingClientRect()
      const bar = document.querySelector('.ops-bar').getBoundingClientRect()
      const panels = [
        ...document.querySelectorAll(
          '.ops-bar, .ops-sheet[open], .ops-body, .ops-head, .ops-job, .ops-switch, .live-trace, .live-load,.ops-main',
        ),
      ]
      return {
        visible:
          top.top >= -1 &&
          top.bottom <= 80 &&
          Math.abs(bar.bottom - document.documentElement.clientHeight) <= 1 &&
          bar.height >= 44,
        clipped: panels
          .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className),
        overflow: document.documentElement.scrollWidth - innerWidth,
      }
    })
    assert.ok(result.visible, 'Status controls not anchored at ' + width)
    assert.deepEqual(result.clipped, [], 'Clipped status controls at ' + width)
    assert.ok(result.overflow <= 1, 'Page overflow at ' + width)
  }
  const now = new Date('2026-03-01T10:00:00Z')
  await p.clock.install({ time: now })
  await p.clock.pauseAt(new Date(now.getTime() + 30000))
  await p.goto(base, { waitUntil: 'networkidle' })
  await $('.ops-bar').waitFor()
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await fit(320)
  const scroll = await p.evaluate(() => scrollY)
  assert.ok(scroll > 100)
  await click('[data-ops=jobs]')
  await $('.ops-sheet')
    .getByText(/Na serveru spusť/)
    .waitFor()
  await close()
  assert.ok(Math.abs((await p.evaluate(() => scrollY)) - scroll) < 2)
  await $('#command').fill('Nexus-01')
  await $('#command').press('Enter')
  await click('dialog [data-queue=download]')
  await click('dialog [data-queue=erase]')
  await click('dialog [data-op=breach]')
  await close()
  const first = (await state()).tasks[0]
  assert.deepEqual(first.next, ['download', 'erase'])
  await p.clock.runFor(1200)
  assert.match(await $('.live-job').innerText(), /Nexus-01/)
  const pct = await $('.live-job i').evaluate((el) => parseFloat(el.style.width))
  assert.ok(pct > 0 && pct < 100)
  await click('[data-ops=jobs]')
  assert.match(await $('.ops-next').innerText(), /Stáhnout data.*Smazat otisk/)
  await fit(320)
  await click('[data-pane=trace]')
  assert.match(await $('.ops-sheet .risk-meter').innerText(), /Celková stopa[\s\S]*Otisk/)
  assert.match(await $('.ops-sheet .risk-lines').innerText(), /Nexus-01/)
  await fit(320)
  await click('[data-pane=jobs]')
  await click('.ops-jump')
  assert.equal(await $('dialog h2').textContent(), 'Nexus-01')
  assert.equal(await $('.ops-sheet').count(), 0)
  await close()
  await click('.live-job')
  await $('dialog .planned').first().waitFor()
  await close()
  await click('[data-ops=jobs]')
  await click('[data-stop]')
  await click('.ops-confirm button:first-of-type')
  assert.equal((await state()).tasks.length, 1)
  await click('[data-stop]')
  await click('[data-abort]')
  assert.equal((await state()).tasks.length, 0)
  await click('[data-pane=auto]')
  await click('.ops-more .btn')
  await p.waitForURL('**/#city/dispatch')
  await fit(1366)
  await click('[data-pilot=toggle]')
  await p.clock.runFor(1600)
  assert.equal((await state()).dispatch.enabled, true)
  assert.equal((await state()).tasks[0].auto, true)
  await click('[data-ops=auto]')
  await click('[data-ops-toggle]')
  assert.equal((await state()).dispatch.enabled, false)
  await click('[data-pane=jobs]')
  assert.equal(await $('[data-running][data-auto=true]').count(), 1)
  await close()
  console.log(
    'OK: sticky controls, keyboard close, live chain, heat projection, server jumps, cancellation and automation',
  )

  // Stress the full RAM layout without making a real player wait for nine plans.
  // Only this fresh, isolated context is seeded. The game clock stays frozen.
  await p.evaluate(() => {
    const key = 'ghostline.game.v3'
    const save = JSON.parse(localStorage.getItem(key)),
      g = save.game
    g.upgrades.ram = 8
    g.trace = 79
    g.money = 12345678
    g.rep = 9876543
    g.targets[0].linkUntil = g.time + 100
    g.targets[0].accessUntil = g.time + 75
    g.targets[0].traced = true
    g.tasks = g.targets.slice(1, 10).map((t, i) => ({
      id: ++g.serial,
      targetId: t.id,
      op: 'breach',
      trace: 9,
      rep: 6,
      money: 560,
      start: g.time,
      end: g.time + 14 - i,
      next: ['download', 'erase'],
      title: 'Proniknout',
      auto: i % 2 === 0,
    }))
    localStorage.setItem(key, JSON.stringify(save))
  })
  await p.reload({ waitUntil: 'networkidle' })
  await $('.live-job').waitFor()
  const loaded = await state()
  const nearest = loaded.targets.find((t) => t.id === loaded.tasks.at(-1).targetId)
  assert.ok((await $('.live-job').textContent()).includes(nearest.name))
  assert.equal(await $('.live-trace').getAttribute('data-warm'), 'true')
  for (const w of [1366, 1210, 1001, 915, 821, 680, 550, 450, 390, 360, 320]) await fit(w)
  await click('[data-ops=jobs]')
  assert.equal(await $('.ops-job').count(), 9)
  await fit(320)
  await click('.ops-filter button:last-child')
  assert.equal(await $('.ops-job').count(), 5)
  await click('.ops-filter button:first-of-type')
  await $('.ops-job').last().locator('[data-stop]').click()
  await click('[data-abort]')
  assert.equal((await state()).tasks.length, 8)
  assert.equal(
    (await state()).tasks.some((t) => t.id === loaded.tasks[0].id),
    false,
  )
  await fit(640, 360)
  await click('[data-pane=trace]')
  await fit(320)
  await click('.ops-sheet .risk-links button:first-child')
  await p.waitForURL('**/#network/trace')
  assert.equal(await $('.ops-sheet').count(), 0)
  await p.goto(base + '#settings')
  await p.evaluate(() => {
    sessionStorage.setItem('ghostline.selected', '["node-1"]')
    sessionStorage.setItem('ghostline.directory', '{}')
  })
  await p.getByRole('button', { name: 'Začít znovu', exact: true }).click()
  await click('dialog .reset')
  assert.equal((await state()).tasks.length, 0)
  assert.deepEqual(
    await p.evaluate(() =>
      ['ghostline.selected', 'ghostline.directory'].map((k) => sessionStorage.getItem(k)),
    ),
    [null, null],
  )
  assert.deepEqual(errors, [])
  console.log(
    'OK: nine jobs, earliest first, origin filters, narrow layout, otisky link and fresh directory reset',
  )
} finally {
  await browser.close()
}
