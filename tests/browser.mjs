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
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v2.city')).game)
  const start = new Date('2026-01-01T10:00:00Z')
  await page.clock.install({ time: start })
  await page.goto(base, { waitUntil: 'networkidle' })
  await find('.hero').waitFor()
  await page.clock.pauseAt(new Date(start.getTime() + 30000))
  assert.equal(await find('h1').innerText(), 'Přehled')
  assert.match(await find('.hero h2').innerText(), /ghostline/i)
  assert.equal(await find('button.net-pin').count(), 12)
  assert.ok(!/\bmise\b/i.test(await find('body').innerText()))
  const cmd = async (text) => {
    await find('#command').fill(text)
    await find('#command').press('Enter')
  }
  assert.match(await find('.live-counts').innerText(), /512 serverů/)
  const signal = (await find('.signal button b').textContent()).trim()
  await click('.signal button')
  assert.equal(await find('dialog h2').textContent(), signal)
  assert.ok(await find('dialog .tradeoff').isVisible())
  await page.keyboard.press('Escape')
  await cmd('signal')
  assert.equal(await find('dialog h2').textContent(), signal)
  await page.keyboard.press('Escape')
  await cmd('help')
  assert.match(await find('.result').innerText(), /random/)
  await cmd('status')
  assert.match(await find('.result').innerText(), /10\.0\.0\.42/)
  await cmd('open Nexus-01')
  await byName('Uložit do oblíbených')
  await click('dialog .option')
  await page.keyboard.press('Escape')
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
  assert.equal(reward.breaches, 1)
  assert.equal(reward.rep, 32)
  assert.equal(reward.money, 1750)
  assert.ok(!('missions' in reward) && !('wonAt' in reward))
  await click('.links button')
  await find('dialog[open]').waitFor()
  await click('dialog .option:nth-of-type(2)')
  await page.keyboard.press('Escape')
  console.log('OK: terminal, pause, reload with active task, first-visit bonus')
  await cmd('Lumen')
  await click('dialog .option')
  assert.equal((await state()).tasks.length, 2)
  await click('dialog .task-bar .icon-btn')
  assert.equal((await state()).tasks.length, 1)
  await page.keyboard.press('Escape')
  await page.clock.runFor(9500)
  const data = await state()
  assert.equal(data.targets[0].downloads, 1)
  await cmd('market')
  await find('.sales').waitFor()
  await click('.sales button')
  const trade = await state()
  assert.equal(trade.soldSamples['Rozcestník'], 1)
  assert.ok(trade.money > data.money)
  console.log('OK: concurrent tasks, cancellation, data exchange')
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

  await nav('Síť')
  assert.equal(await find('button.net-pin').count(), 18)
  assert.equal(await find('.node').count(), 24)
  assert.match(await find('.pager span').first().textContent(), /z 612$/)
  await click('button.net-pin')
  assert.equal(await find('.net-endpoint').count(), 9)
  const first = await find('.net-endpoint b').first().textContent()
  await click('.net-next')
  assert.notEqual(await find('.net-endpoint b').first().textContent(), first)
  await click('.net-prev')
  assert.equal(await find('.net-endpoint b').first().textContent(), first)
  await click('button.net-endpoint')
  await find('dialog[open]').waitFor()
  await click('dialog .close')
  await byName('Servery')
  assert.match(await find('.pager span').first().textContent(), /z 512$/)
  const directory = find('.pager select').first()
  assert.equal(await directory.locator('option').count(), 22)
  const ips = []
  for (let i = 0; i < 22; i++) {
    await directory.selectOption(String(i))
    ips.push(...(await find('.node-name small').allTextContents()))
  }
  assert.equal(ips.length, 512)
  assert.equal(new Set(ips).size, 512)
  const last = (await state()).targets.find((t) => t.id === 'node-512')
  await find('.search input').fill(last.ip)
  assert.equal(await find('.node').count(), 1)
  await click('.node')
  assert.equal(await find('dialog h2').textContent(), last.name)
  assert.ok((await find('dialog .location').textContent()).includes(last.district))
  await click('dialog .close')
  await find('.search input').fill('')
  await page.getByLabel('Čtvrť', { exact: true }).selectOption(last.district)
  assert.equal(await find('.node').count(), 16)
  await page.getByLabel('Úroveň', { exact: true }).selectOption('8')
  assert.equal(await find('.node').count(), 2)
  await byName('Zrušit filtry')
  await find('.search input').fill('gronsko')
  assert.equal(await find('.net-pin.is-cluster').count(), 1)
  await byName('Zrušit filtry')
  console.log('OK: 512 unique servers across 22 directory pages, region and district filters, cluster paging')
  await byName('Oblíbené')
  assert.equal(await find('.node').count(), 1)
  assert.match(await find('.node').innerText(), /Nexus-01/)
  await byName('Boti')
  assert.match(await find('.pager span').first().textContent(), /z 100$/)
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
  assert.equal(await find('.rank-row').count(), 101)
  assert.ok(after.bots.some((bot, i) => bot.rep > reward.bots[i].rep))
  const signatures = (css) =>
    find(css).evaluateAll((els) =>
      els.map((el) => {
        const style = getComputedStyle(el)
        return [style.backgroundImage, style.backgroundPosition, style.backgroundSize].join('|')
      }),
    )
  const opponents = await signatures('.rank-row:not(.me) .avatar')
  assert.equal(new Set(opponents).size, 100)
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
  const avatars = await signatures('.avatars .avatar')
  assert.equal(avatars.length, 14)
  assert.equal(new Set([...avatars, ...opponents]).size, 114)
  await byName('Portrét 14')
  assert.equal((await signatures('.profile .avatar'))[0], avatars.at(-1))
  console.log('OK: 100 distinct bot avatars, 14 distinct player-only portraits')
  assert.equal((await state()).name, 'Noc_7')
  await byName('Začít znovu')
  await byName('Zrušit')
  assert.equal((await state()).breaches, won.breaches)
  await byName('Začít znovu')
  await byName('Smazat a hrát znovu')
  await find('.hero').waitFor()
  assert.equal((await state()).breaches, 0)
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    for (const hash of [
      'home',
      'network',
      'market',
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
          market: 'Burza dat',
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
