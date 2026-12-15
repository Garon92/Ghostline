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
  const context = await browser.newContext({ viewport: { width: 1366, height: 800 } })
  const page = await context.newPage()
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
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const start = new Date('2026-01-01T10:00:00Z')
  await page.clock.install({ time: start })
  await page.goto(base, { waitUntil: 'networkidle' })
  await find('.scene').waitFor()
  await page.clock.pauseAt(new Date(start.getTime() + 30000))
  assert.equal(await find('h1').textContent(), 'Terminál')
  assert.match(await find('.scene h2').textContent(), /ghostline/i)
  assert.equal(await find('button.net-pin').count(), 12)
  assert.ok(!/\bmise\b/i.test(await find('body').innerText()))
  const cmd = async (text) => {
    await find('#command').fill(text)
    await find('#command').press('Enter')
  }
  const escape = () => page.keyboard.press('Escape')
  const operate = (op) => click('dialog [data-op="' + op + '"]')
  const enter = (name) => find('.entrypoints button').filter({ hasText: name }).click()
  assert.match(await find('.entrypoints').textContent(), /Servery 512/)
  assert.match(await find('.entrypoints').textContent(), /Hackeři 100/)
  await enter('Servery')
  assert.equal(await find('.node').count(), 24)
  await nav('Terminál')
  await enter('Hackeři')
  assert.equal(await find('.contact').count(), 100)
  await page.keyboard.press('/')
  await find('#quick-command').fill('home')
  await find('#quick-command').press('Enter')
  await find('.scene').waitFor()
  await find('#command').fill('Ko')
  assert.match(await find('.suggest').textContent(), /Koi/)
  await find('#command').press('ArrowDown')
  assert.equal(await find('.suggest .picked').count(), 1)
  await find('#command').press('Escape')
  const signal = (await find('.intercept b').textContent()).trim()
  await click('.intercept')
  assert.equal(await find('dialog h2').textContent(), signal)
  assert.ok(await find('dialog .tradeoff').isVisible())
  await escape()
  await cmd('signal')
  assert.equal(await find('dialog h2').textContent(), signal)
  await escape()
  await cmd('help')
  assert.match(await find('.result').innerText(), /random/)
  await cmd('status')
  assert.match(await find('.result').innerText(), /10\.0\.0\.42/)
  await cmd('open Nexus-01')
  await byName('Uložit do oblíbených')
  await operate('breach')
  await escape()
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
  await operate('download')
  await escape()
  console.log('OK: terminal, pause, reload with active task, first-visit bonus')
  await cmd('Lumen')
  await operate('breach')
  assert.equal((await state()).tasks.length, 2)
  await click('dialog .task-bar .icon-btn')
  assert.equal((await state()).tasks.length, 1)
  await escape()
  await page.clock.runFor(9500)
  const data = await state()
  assert.equal(data.targets[0].downloads, 1)
  await cmd('Nexus-01')
  await operate('drain')
  await page.clock.runFor(9500)
  const looted = await state()
  assert.ok(looted.targets[0].refillAt > looted.time)
  assert.ok(looted.money > data.money)
  await operate('erase')
  await page.clock.runFor(5500)
  assert.equal((await state()).targets[0].traced, false)
  await escape()
  await cmd('market')
  await find('.sales').waitFor()
  await click('.sales button')
  const trade = await state()
  assert.equal(trade.soldSamples['Rozcestník'], 1)
  assert.ok(trade.money > looted.money)
  await click('.mx-buy')
  await click('.mx-limit')
  await find('#mx-qty').fill('3')
  await find('#mx-limit').fill('2')
  await click('.sales button')
  const reserved = await state()
  assert.equal(reserved.exchange.orders.length, 1)
  assert.equal(reserved.exchange.orders[0].remaining, 3)
  assert.equal(reserved.money, trade.money - 6)
  await page.reload({ waitUntil: 'networkidle' })
  await click('.mx-order-cancel')
  assert.equal((await state()).money, trade.money)
  assert.equal((await state()).exchange.orders.length, 0)
  console.log('OK: concurrent tasks, cancellation, data exchange')
  await nav('Banky')
  await find('.inline input').fill('1000')
  await byName('Vložit')
  assert.equal((await state()).bank, 1000)
  await byName('Vybrat z banky')
  await byName('Vše')
  await byName('Vybrat')
  assert.equal((await state()).bank, 0)
  await click('[data-bank=bastion] [data-action=open]')
  await byName('Vložit')
  assert.equal((await state()).banking.accounts.bastion, 150)
  await click('[data-bank=bastion] [data-action=activate]')
  const protectedGame = await state()
  assert.equal(protectedGame.banking.accounts.bastion, 0)
  assert.ok(protectedGame.shieldUntil > protectedGame.time)
  assert.equal(protectedGame.money, trade.money - 150)
  await nav('Hardware')
  await click('.store .btn')
  assert.equal((await state()).upgrades.cpu, 2)
  await nav('Software')
  await click('.store .btn')
  assert.equal((await state()).upgrades.decoder, 2)
  console.log('OK: bank, hardware, software')

  assert.equal(await find('.research').count(), 3)
  await nav('Servery')
  assert.equal(await find('button.net-pin').count(), 18)
  assert.equal(await find('.node').count(), 24)
  assert.match(await find('.pager span').first().textContent(), /z 512$/)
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
  const directory = find('.pager select').first()
  assert.equal(await directory.locator('option').count(), 22)
  const ips = []
  for (let i = 0; i < 22; i++) {
    await directory.selectOption(String(i))
    ips.push(...(await find('.node-name small.mono').allTextContents()))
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
  await byName('Zrušit filtry')
  await find('.search input').fill('Endstop')
  await click('.node')
  assert.ok(await find('[data-op=breach]').isDisabled())
  assert.match(await find('.guard-link').textContent(), /Koi/)
  await click('.guard-link')
  assert.equal(await find('.rival-intro h2').textContent(), 'Koi')
  const beforePact = await state()
  await click('dialog .ally')
  const pact = await state()
  assert.equal(pact.ally.botId, pact.bots[0].id)
  assert.ok(pact.money < beforePact.money)
  assert.ok(await find('dialog .challenge').isDisabled())
  await click('dialog .held')
  assert.equal(await find('dialog h2').textContent(), 'Endstop')
  await operate('breach')
  await page.clock.runFor(7000)
  const after = await state()
  assert.ok(after.targets.find((t) => t.name === 'Endstop').accessUntil > after.time)
  await escape()
  await nav('Hackeři')
  await page.getByLabel('Vztah').selectOption({ label: 'Spojenec' })
  assert.equal(await find('.contact').count(), 1)
  assert.match(await find('.contact').textContent(), /Koi/)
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
  console.log('OK: map, vault, trace, guard, pact, protected server access, roster and leaderboard')
  await find('.rank-row').filter({ hasText: 'Sparrow' }).click()
  await click('dialog .challenge')
  const started = await state()
  assert.equal(started.duel.botId, after.bots.find((b) => b.name === 'Sparrow').id)
  assert.equal(started.money, after.money - started.duel.stake)
  assert.equal(await find('[data-move]').count(), 3)
  await escape()
  await click('.duel-reminder')
  // Counter the move already committed in the save to verify a win without depending on random hints.
  const counter = { strike: 'guard', guard: 'feint', feint: 'strike' }
  const shortcuts = { strike: '1', guard: '2', feint: '3' }
  for (let turn = 0; turn < 3; turn++) {
    const duel = (await state()).duel
    assert.equal(duel.yours, turn)
    const move = counter[duel.pending]
    if (turn === 1) await page.keyboard.press(shortcuts[move])
    else await click('[data-move="' + move + '"]')
  }
  const won = await state()
  assert.equal(won.duel, null)
  assert.equal(won.lastDuel.result, 'win')
  assert.equal(won.rep, after.rep + started.duel.rep)
  assert.equal(won.money, after.money + started.duel.money)
  assert.equal(won.ally.botId, pact.ally.botId)
  assert.ok(won.targets.find((t) => t.id === started.duel.holding).freeUntil > won.time)
  assert.match(await find('.settled').textContent(), /Výhra/)
  await escape()
  console.log('OK: duel escrow, close and resume, moves and hotkeys, payout, server release')
  await nav('Terminál')
  for (const [op, delay] of [
    ['breach', 5500],
    ['download', 9500],
  ]) {
    for (const name of ['Lumen', 'Bitforge']) {
      await cmd(name)
      await operate(op)
      await escape()
    }
    await page.clock.runFor(delay)
  }
  await nav('Software')
  await click('.research')
  const research = await state()
  assert.equal(research.lab.project.id, 'echo')
  assert.equal(research.exchange.books.Archiv.consumed, 1)
  assert.equal(research.exchange.books.Trezor.consumed, 1)
  await page.clock.runFor(42000)
  await byName('Zapojit')
  const installed = await state()
  assert.equal(installed.lab.installed, 'echo')
  assert.ok(installed.lab.unlocked.includes('echo'))
  console.log('OK: two parallel downloads, materials consumed, research timer, activate Echo')
  await nav('Nastavení')
  await find('.inline input').fill('Noc_7')
  await byName('Uložit')
  const avatars = await signatures('.avatars .avatar')
  assert.equal(avatars.length, 14)
  assert.equal(new Set([...avatars, ...opponents]).size, 114)
  await byName('Portrét 14')
  assert.equal((await signatures('.profile .avatar'))[0], avatars.at(-1))
  console.log('OK: 100 distinct hacker avatars, 14 distinct player-only portraits')
  assert.equal((await state()).name, 'Noc_7')
  await find('.inline input').fill('WWWWWWWWWWWWWWWW')
  await byName('Uložit')
  await nav('Terminál')
  await page.setViewportSize({ width: 320, height: 745 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await cmd('Koi')
  const closeRect = await find('dialog .close').boundingBox()
  const pinRect = await find('.rival-intro .icon-btn').boundingBox()
  assert.ok(closeRect.y + closeRect.height <= pinRect.y)
  await byName('Uložit do oblíbených')
  await click('dialog .close')
  await page.setViewportSize({ width: 1366, height: 800 })
  await nav('Nastavení')
  await byName('Začít znovu')
  await byName('Zrušit')
  assert.equal((await state()).breaches, installed.breaches)
  await byName('Začít znovu')
  await byName('Smazat a hrát znovu')
  await find('.scene').waitFor()
  assert.equal((await state()).breaches, 0)
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    for (const hash of [
      'home',
      'network',
      'hackers',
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
          home: 'Terminál',
          network: 'Servery',
          hackers: 'Hackeři',
          market: 'Burza dat',
          processes: 'Procesy',
          ranking: 'Žebříček',
          hardware: 'Hardware',
          software: 'Software',
          bank: 'Banky',
          log: 'Log',
          guide: 'Nápověda',
          settings: 'Nastavení',
        }[hash],
        { polling: 'raf' },
      )
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        hash + ' overflows at ' + width,
      )
    }
  }
  // A second tab made a change while this one was still running.
  await nav('Terminál')
  await find('.scene').waitFor()
  const second = await context.newPage()
  await second.goto(base, { waitUntil: 'networkidle' })
  await second.locator('.intercept').click()
  await second.getByRole('button', { name: 'Uložit do oblíbených' }).click()
  await page.clock.runFor(2500)
  await find('dialog[aria-label="Novější uložená hra"]').waitFor()
  await second.close()
  await byName('Načíst poslední pozici')
  await find('.scene').waitFor()
  await click('.intercept')
  await find('dialog [aria-label="Odebrat z oblíbených"]').waitFor()
  await escape()
  console.log('OK: stale tab pauses and reloads the latest game')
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
