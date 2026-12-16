import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
const errors = []
const koi = 'bot-1'
const panther = 'bot-13'
const endstop = 'node-49'
const board = (g) => g.pulse.boards[g.pulse.zone]
const link = (g) => board(g).links[0]

// A new context gives every branch a fresh game. The test only reads the save.
// Freeze before navigation so even a slow page load cannot resolve the first move.
async function play(scenario) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 15000)
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(base).origin) errors.push('External resource ' + r.url())
  })
  const $ = (selector) => page.locator(selector)
  const click = (selector) => $(selector).click()
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const fit = async (width) => {
    await page.setViewportSize({ width, height: width <= 390 ? 780 : 850 })
    const bounds = await $('.pc-live').evaluate((live) => {
      const map = live.querySelector('.pc-sky').getBoundingClientRect()
      const pins = [...live.querySelectorAll('[data-pin]')]
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        clipped: pins
          .filter((pin) => {
            const rect = pin.getBoundingClientRect()
            return (
              rect.left < map.left || rect.top < map.top || rect.right > map.right || rect.bottom > map.bottom
            )
          })
          .map((pin) => pin.ariaLabel),
      }
    })
    assert.ok(bounds.overflow <= 1, 'Page overflow at ' + width + ' px')
    assert.deepEqual(bounds.clipped, [], 'Off-map pin at ' + width + ' px')
  }
  try {
    const now = new Date('2026-03-01T10:00:00Z')
    await page.clock.install({ time: now })
    await page.clock.pauseAt(new Date(now.getTime() + 30000))
    await page.goto(base, { waitUntil: 'networkidle' })
    await $('.pc-live').waitFor()
    assert.equal(await $('.pc-live [data-pin]').count(), 7)
    assert.equal(await $('.pc-live [aria-pressed=true][data-pin]').getAttribute('data-pin'), '0')
    assert.match(await $('[data-pin="0"]').innerText(), /Endstop\s+Koi/i)
    assert.match(await $('.pc-intent').innerText(), /Panther.*Endstop/is)
    await scenario({ page, $, click, state, fit })
    assert.deepEqual(errors, [])
  } finally {
    await page.context().close()
  }
}

try {
  await play(async ({ page, $, click, state, fit }) => {
    for (const width of [1440, 1050, 970, 720, 640, 390, 320]) await fit(width)
    await click('.pc-question')
    assert.equal(await $('.pc-question').getAttribute('aria-expanded'), 'true')
    assert.ok(await $('.pc-guide').isVisible())
    await fit(320)
    await click('.pc-guide button')
    assert.equal(await $('.pc-question').getAttribute('aria-expanded'), 'false')
    await click('[data-pin="1"]')
    assert.equal(await $('[data-pin="1"]').getAttribute('aria-pressed'), 'true')
    assert.match(await $('.pc-info').innerText(), /Windowseat/i)
    await click('.pc-intent')
    assert.match(await $('[data-play=rescue]').innerText(), /Koi/)
    await click('[data-play=rescue]')
    const shared = await state()
    assert.equal(shared.pulse.last.act, 'rescue')
    assert.equal(shared.pulse.debts[koi], 1)
    assert.equal(link(shared).site, endstop)
    assert.equal(link(shared).holder, 'player')
    assert.equal(link(shared).partner, koi)
    assert.ok(shared.pulse.last.money > 0 && shared.pulse.last.rep > 0)
    assert.equal(shared.money, 1250 + shared.pulse.last.money)
    assert.equal(shared.rep, shared.pulse.last.rep)
    assert.match(await $('[data-pin="0"]').innerText(), /Ty\s*\+\s*Koi/i)
    assert.equal(shared.memories.threads[koi].score, 2)
    const message = shared.memories.threads[koi].events[0]
    assert.equal(message.act, 'rescue')
    assert.equal(message.subject, 'Endstop')
    const reply = $('.pc-tx[data-reaction=bot-1]')
    assert.equal(await reply.locator('small').innerText(), message.text)
    await reply.click()
    const profile = $('dialog .person-memory')
    await profile.waitFor()
    assert.equal(await profile.getAttribute('data-feeling'), 'warm')
    assert.equal(await profile.getByRole('meter').getAttribute('aria-valuenow'), '2')
    assert.equal(await profile.locator('.memory-note p').first().innerText(), message.text)
    await fit(320)
    await page.keyboard.press('Escape')
    await profile.waitFor({ state: 'hidden' })
    await page.reload({ waitUntil: 'networkidle' })
    await reply.waitFor()
    const loaded = await state()
    assert.deepEqual(loaded.pulse, shared.pulse)
    assert.deepEqual(loaded.memories.threads[koi], shared.memories.threads[koi])
    await page.clock.runFor(6500)
    const paid = await state()
    assert.equal(paid.pulse.banked, 5)
    assert.equal(paid.money, shared.money + 5)
    await page.getByRole('button', { name: 'Další čtvrť' }).click()
    assert.equal((await state()).pulse.zone, 1)
    assert.match(await $('.pc-zones h2').textContent(), /Sídliště Jasan/i)
    assert.equal(await $('.pc-live [data-pin]').count(), 7)
    assert.doesNotMatch(await $('[data-pin="0"]').innerText(), /Endstop/i)
    await fit(320)
    await page.clock.runFor(6500)
    assert.equal((await state()).pulse.banked, 5)
    await page.getByRole('button', { name: 'Předchozí čtvrť' }).click()
    const home = await state()
    assert.equal(home.pulse.zone, 0)
    assert.deepEqual(link(home), link(shared))
    assert.equal(home.pulse.debts[koi], 1)
    await fit(1366)
    console.log('OK: map, help, shared signal, Koi memory, save, income and district travel')
  })

  await play(async ({ page, $, click, state, fit }) => {
    await click('[data-play=take]')
    const taken = await state()
    assert.equal(link(taken).holder, 'player')
    assert.equal(link(taken).partner, undefined)
    assert.equal(taken.memories.threads[koi].events[0].act, 'steal')
    assert.equal(taken.memories.threads[koi].score, -2)
    const plan = board(taken).plan
    assert.equal(plan.actor, koi)
    assert.equal(plan.accomplice, panther)
    assert.equal(plan.reason, 'ambush')
    assert.equal(plan.to, 0)
    assert.match(await $('.pc-intent').innerText(), /Koi.*Panther.*Endstop/is)
    assert.match(await $('[data-play=keep]').innerText(), /Udržet spoj/i)
    await fit(320)
    await click('[data-play=keep]')
    const kept = await state()
    assert.equal(kept.pulse.last.act, 'keep')
    assert.equal(link(kept).holder, 'player')
    assert.equal(link(kept).partner, undefined)
    assert.equal(kept.pulse.moves, 2)
    assert.deepEqual(kept.pulse.held, [endstop])
    assert.equal(kept.money, taken.money)
    assert.equal(kept.rep, taken.rep)
    await page.clock.runFor(6500)
    assert.equal((await state()).money, kept.money + 10)
    console.log('OK: solo takeover, Koi and Panther retaliation, defense and single reward')
  })

  await play(async ({ page, $, click, state, fit }) => {
    await click('[data-play=take]')
    await click('[data-offer=switch]')
    const g = await state()
    assert.equal(link(g).partner, panther)
    assert.equal(g.pulse.rifts[koi], panther)
    await click('[data-route=deal]')
    await $('.deal-face').waitFor()
    assert.match(await $('.deal-face').innerText(), /Panther/)
    await click('nav [aria-label="Terminál"]')
    await click('[data-route=dive]')
    assert.equal(await $('[data-escort=bot-13]').getAttribute('aria-pressed'), 'true')
    await click('[data-kit-run=hold]')
    await $('[data-team=bot-13]').waitFor()
    const run = (await state()).deep.current
    assert.equal(run.floor.foe, koi)
    assert.equal(run.escort.id, panther)
    const control = $('[data-order]').last()
    const to = Number(await control.getAttribute('data-order'))
    await control.click()
    await click('[data-cell="13"]')
    const after = (await state()).deep.current
    assert.equal(after.escort.at, to)
    await page.reload({ waitUntil: 'networkidle' })
    assert.deepEqual((await state()).deep.current, after)
    for (const i of [14, 15, 16, 17]) await click('[data-cell="' + i + '"]')
    await page.setViewportSize({ width: 320, height: 780 })
    assert.equal(
      await $('.plunge').evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth + 1 &&
          document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
      true,
    )
    const finish = await state()
    const payout = finish.deep.current.unit * finish.deep.current.floor.loot
    await click('[data-cashout]')
    const out = await state()
    assert.equal(out.money, finish.money + payout - Math.floor(payout / 4))
    assert.equal(out.bots[12].money, finish.bots[12].money + Math.floor(payout / 4))
    assert.equal(out.deep.current, undefined)
    console.log(
      'OK: a private betrayal carries the same two people into a trade and a cooperative expedition',
    )
  })

  await play(async ({ page, $, state, fit }) => {
    await page.clock.runFor(30000)
    const waiting = await state()
    assert.equal(link(waiting).holder, koi)
    const due = board(waiting).plan.due
    assert.ok(due > waiting.time)
    await page.clock.runFor(Math.ceil((due - waiting.time + 3) * 1000))
    const after = await state()
    assert.equal(after.pulse.moves, 0)
    assert.equal(board(after).step, 1)
    assert.equal(link(after).holder, panther)
    assert.equal(after.pulse.banked, 0)
    assert.equal(after.money, waiting.money)
    assert.match(await $('[data-pin="0"]').innerText(), /Endstop\s+Panther/i)
    assert.match(await $('.pc-report').innerText(), /Panther.*Endstop/is)
    await fit(320)
    console.log('OK: the announced takeover resolves without a player action')
  })
  await play(async ({ page, $, click, fit, state }) => {
    await fit(320)
    assert.match(await $('.pc-lesson').first().innerText(), /průchod přes hlídku/i)
    await click('.index-toggle')
    const query = $('.index-panel input')
    await query.fill('kryti')
    assert.match(await $('.index-term').first().textContent(), /Krytí/)
    await query.fill('laskavost')
    const term = $('.index-items button').first()
    assert.equal(await term.locator('b').textContent(), 'Laskavost')
    assert.match(await term.textContent(), /Databáze/)
    await term.click()
    await $('.city-records').waitFor()
    assert.match(await $('.path-purpose').innerText(), /laskavosti/i)
    assert.equal(await $('.metro-routes [data-stop]').count(), 12)
    assert.equal(await $('[data-stop=db]').getAttribute('aria-current'), 'page')
    assert.ok(
      await $('[data-stop=db] b').evaluate((e) => e.clientHeight < 26),
      'Databáze should fit on a single line',
    )
    await click('[data-stop=grid]')
    await $('.plunge').waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    await click('.path-back')
    await $('.pc-live').waitFor()
    await click('[data-play=rescue]')
    await click('.pc-decision [data-route=server]')
    assert.match(await $('.target-modal').innerText(), /Tvůj spoj tě pustí přes hlídku/i)
    await page.keyboard.press('Escape')
    await $('.target-modal').waitFor({ state: 'hidden' })
    await fit(320)
    await click('[data-action=district]')
    assert.match(await $('.gl-hint').textContent(), /Dílna/)
    await click('.gl-option[data-value="1"]')
    await $('#command').fill('Endstop')
    await $('#command').press('Enter')
    assert.equal((await state()).pulse.zone, 1)
    await click('[data-retune="0"]')
    assert.equal((await state()).pulse.zone, 0)
    assert.match(await $('.target-modal').innerText(), /Tvůj spoj tě pustí přes hlídku/i)
    console.log('OK: mobile glossary, contextual routes, server access, map return and district recovery')
  })
} finally {
  await browser.close()
}
