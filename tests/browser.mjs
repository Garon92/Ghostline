import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'

// Use an isolated browser context so running the smoke test never touches real saves.
const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 800 } })
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(base).origin) errors.push('External resource: ' + r.url())
  })
  const find = (css) => page.locator(css)
  const click = async (css) => find(css).first().click()
  const byName = (name) => page.getByRole('button', { name, exact: true }).click()
  const nav = (name) => find('nav').getByRole('button', { name, exact: true }).click()
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v1')).game)
  const start = new Date('2026-01-01T10:00:00Z')
  await page.clock.install({ time: start })
  await page.goto(base, { waitUntil: 'networkidle' })
  await find('.hero').waitFor()
  await page.clock.pauseAt(new Date(start.getTime() + 30000))
  assert.equal(await find('h1').innerText(), 'Přehled')
  assert.equal(await find('.hero h2').innerText(), 'První průnik')
  assert.equal(await find('button.net-pin').count(), 10)
  await byName('Další mise')
  assert.equal(await find('.hero h2').innerText(), 'Ztracený archiv')
  await byName('Předchozí mise')
  await byName('Spustit misi')
  await page.clock.runFor(2000)
  await byName('Pozastavit hru')
  const paused = await state()
  await page.clock.runFor(5000)
  assert.equal((await state()).time, paused.time)
  await click('dialog .btn')
  await page.reload({ waitUntil: 'networkidle' })
  await find('.task-bar').first().waitFor()
  await page.clock.runFor(4700)
  const reward = await state()
  assert.equal(reward.completed, 1)
  assert.equal(reward.rep, 103)
  assert.equal(reward.money, 1750)
  await click('.links button')
  await find('dialog[open]').waitFor()
  await click('dialog .close')
  console.log('OK: tutorial, pause, reload with active task, rewards')

  await byName('Mise 3')
  await click('.mission .btn')
  await click('.mission:nth-of-type(2) .btn')
  assert.equal((await state()).tasks.length, 2)
  await click('.mission:nth-of-type(2) .task-bar .icon-btn')
  assert.equal((await state()).tasks.length, 1)
  await page.clock.runFor(6600)
  await click('.mission .btn')
  await page.clock.runFor(9600)
  assert.equal((await state()).completed, 2)
  console.log('OK: concurrent tasks, cancellation, multi-step mission')

  await nav('Banka')
  await find('.inline input').fill('1000')
  await byName('Vložit')
  assert.equal((await state()).bank, 1000)
  await byName('Vybrat z banky')
  await byName('Vše')
  await byName('Vybrat')
  assert.equal((await state()).bank, 0)
  await byName('Hardware')
  await click('.store .btn')
  assert.equal((await state()).upgrades.cpu, 2)
  await byName('Software')
  await click('.store .btn')
  assert.equal((await state()).upgrades.decoder, 2)
  console.log('OK: bank, hardware, software')

  await byName('Síť')
  assert.equal(await find('button.net-pin').count(), 24)
  await click('button.net-pin')
  await find('dialog[open]').waitFor()
  await click('dialog .close')
  await byName('Boti')
  assert.equal(await find('.node').count(), 12)
  await find('.search input').fill('Koi')
  await click('.node')
  await click('dialog .option')
  await page.clock.runFor(6300)
  await click('dialog .option:nth-of-type(3)')
  await page.clock.runFor(9400)
  await click('dialog .option:nth-of-type(5)')
  await page.clock.runFor(5300)
  const after = await state()
  const koi = after.targets.find((t) => t.name === 'Koi')
  assert.ok(koi.refillAt > after.time)
  assert.equal(koi.traced, false)
  assert.equal(after.bots[0].grudge, 0)
  await page.keyboard.press('Escape')
  await nav('Žebříček')
  assert.equal(await find('.rank-row').count(), 13)
  assert.ok(after.bots[0].rep > 60)
  console.log('OK: map, bots, vault, trace, leaderboard')
  await find('.rank-row').filter({ hasText: 'Koi' }).click()
  await click('.duel .btn')
  assert.equal((await state()).duel.botId, koi.id)
  await page.keyboard.press('Escape')
  await click('.duel-reminder')
  for (const [option, duration] of [
    [1, 6],
    [4, 15],
    [5, 5],
  ]) {
    await click('dialog .option:nth-of-type(' + option + ')')
    await page.clock.runFor(duration * 1000 + 400)
  }
  const won = await state()
  assert.equal(won.duel, null)
  assert.equal(won.bots[0].defeated, true)
  assert.ok(won.rep >= after.rep + 60)
  await page.keyboard.press('Escape')
  console.log('OK: challenge, return to duel, win, collect rival reputation')
  await byName('Nastavení')
  await find('.inline input').fill('Noc_7')
  await byName('Uložit')
  await byName('Portrét 3')
  assert.equal((await state()).name, 'Noc_7')
  await byName('Začít znovu')
  await byName('Zrušit')
  assert.equal((await state()).completed, won.completed)
  await byName('Začít znovu')
  await byName('Smazat a hrát znovu')
  await find('.hero').waitFor()
  assert.equal((await state()).completed, 0)
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    for (const hash of [
      'home',
      'network',
      'missions',
      'processes',
      'ranking',
      'hardware',
      'software',
      'bank',
      'log',
      'guide',
      'settings',
    ]) {
      await page.evaluate((h) => (location.hash = h), hash)
      await page.waitForFunction(
        (h) => document.querySelector('h1')?.textContent === h,
        {
          home: 'Přehled',
          network: 'Síť',
          missions: 'Mise',
          processes: 'Procesy',
          ranking: 'Žebříček',
          hardware: 'Hardware',
          software: 'Software',
          bank: 'Banka',
          log: 'Systémový log',
          guide: 'Nápověda',
          settings: 'Nastavení',
        }[hash],
        { polling: 50 },
      )
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        hash + ' overflows at ' + width,
      )
    }
  }
  assert.deepEqual(errors, [])
  console.log('OK: profile, new game, all screens at 320–1440 px, no external requests or browser errors')
} catch (error) {
  console.error(errors)
  const p = browser.contexts()[0]?.pages()[0]
  if (p) console.error((await p.locator('body').innerText()).slice(0, 1000))
  throw error
} finally {
  await browser.close()
}
