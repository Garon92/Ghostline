import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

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
  page.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 5000)
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const find = (css) => page.locator(css)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const nav = (name) => find('nav').getByRole('button', { name, exact: true }).click()
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const fit = async () => {
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      'Horizontal overflow on ' + page.url(),
    )
  }
  const start = new Date('2026-01-01T10:00:00Z')
  await page.clock.install({ time: start })
  await page.goto(base + '#bank', { waitUntil: 'networkidle' })
  await find('.bank-directory').waitFor()
  await page.clock.pauseAt(new Date(start.getTime() + 30000))

  // Modify only this fresh, isolated context's real v3 save. Give two nodes
  // short live sessions to verify deep links don't select the first by default.
  await find('.bank-form input').fill('1')
  await button('Vložit').click()
  await page.evaluate(() => {
    const key = 'ghostline.game.v3'
    const save = JSON.parse(localStorage.getItem(key))
    const g = save.game
    g.money = 9000
    g.safeUntil = g.time + 180
    for (const node of g.targets.slice(0, 2)) {
      node.accessUntil = g.time + 5
      node.linkUntil = g.time + 4
    }
    localStorage.setItem(key, JSON.stringify(save))
  })
  await page.reload({ waitUntil: 'networkidle' })
  const seed = await state()
  const [first, target] = seed.targets
  await page.setViewportSize({ width: 320, height: 760 })
  await find('.bank-directory').waitFor()
  const ids = ['bank', 'kobalt', 'bastion', 'mlha', 'rift', 'most', 'kvant', 'index']
  assert.deepEqual(await find('.bank-offer').evaluateAll((nodes) => nodes.map((n) => n.dataset.bank)), ids)
  await fit()
  await button('Porovnat').click()
  assert.equal(await find('.bank-row').count(), ids.length)
  await fit()
  await page.getByLabel('Hledat banku nebo službu').fill('tezba')
  assert.equal(await find('.bank-row').count(), 1)
  await find('.bank-row[data-bank=rift]').click()
  assert.equal(await find('.bank-offer').count(), 1)
  assert.equal(await find('[data-action=target]').getAttribute('data-value'), first.id)
  await find('[data-action=target]').click()
  const bounds = await find('.gl-menu').boundingBox()
  assert.ok(
    bounds.x >= 0 && bounds.width + bounds.x <= 320 && bounds.y >= 0 && bounds.y + bounds.height <= 760,
  )
  await find('.gl-option[data-value="' + target.id + '"]').click()
  assert.equal(await find('[data-action=target]').getAttribute('data-value'), target.id)
  await fit()
  console.log('OK: eight services, comparison, accent-insensitive search and card selection at 320 px')

  const purchase = async (id, item, expected) => {
    const card = find('.bank-offer[data-bank=' + id + ']')
    await card.waitFor()
    assert.equal(new URL(page.url()).hash, '#bank/' + id + '/' + item)
    assert.equal(await find('.bank-offer').count(), 1)
    if (id !== 'kvant')
      assert.equal(await card.locator('[data-action=target]').getAttribute('data-value'), item)
    await fit()
    await card.locator('[data-action=open]').click()
    // Opening commits the latest tick, including any pending mining income.
    const before = await state()
    assert.equal(await page.getByLabel('Cílový účet').getAttribute('data-value'), id)
    assert.equal(Number(await find('.bank-form input').inputValue()), expected)
    await button('Vložit').click()
    assert.equal((await state()).banking.accounts[id], expected)
    await card.locator('[data-action=activate]').click()
    await card.locator('.bank-progress').waitFor()
    assert.equal(await card.locator('[data-action=activate]').count(), 0)
    const after = await state()
    assert.equal(after.banking.accounts[id], 0)
    assert.equal(after.money, before.money - expected)
    assert.equal(after.banking.used[id], after.time)
    await fit()
    return after
  }

  for (const [id, name, cost] of [
    ['most', 'Most', 80],
    ['rift', 'Rift', 165],
  ]) {
    await page.setViewportSize({ width: 1366, height: 800 })
    await nav('Terminál')
    await find('#command').fill('open ' + target.name)
    await find('#command').press('Enter')
    await find('dialog .server-links button').filter({ hasText: name }).click()
    await page.setViewportSize({ width: 320, height: 760 })
    const after = await purchase(id, target.id, cost)
    assert.equal(after.targets[0].accessUntil, first.accessUntil)
    assert.equal(after.targets[0].linkUntil, first.linkUntil)
    assert.equal(after.targets[1].accessUntil, target.accessUntil + 45)
    assert.equal(after.targets[1].linkUntil, target.linkUntil + (id === 'rift' ? 35 : 0))
  }
  // Both original timers have elapsed; only the selected mine still pays.
  await page.clock.runFor(8500)
  const late = await state()
  assert.ok(late.time > first.accessUntil && late.time < late.targets[1].accessUntil)
  await page.clock.runFor(3000)
  assert.ok((await state()).money > late.money)
  await page.setViewportSize({ width: 1366, height: 800 })
  await nav('Terminál')
  await find('#command').fill('open ' + target.name)
  await find('#command').press('Enter')
  assert.ok(await find('dialog [data-op=download]').isEnabled())
  await page.keyboard.press('Escape')
  console.log('OK: server links to Most and Rift, selected timers, extended access and mining payouts')

  await nav('Software')
  const veil = find('.blueprints article').filter({ hasText: 'Závoj' })
  assert.ok(await veil.locator('.research').isDisabled())
  await veil.locator('.lab-jump').filter({ hasText: 'Index' }).click()
  const categories = ['Úkryt', 'Prestiž']
  const { books } = (await state()).exchange
  const cost = categories.reduce((n, key) => n + Math.ceil((books[key].bid + books[key].ask) / 2), 0)
  const purchased = await purchase('index', 'veil', cost)
  for (const key of categories) {
    assert.equal(purchased.exchange.books[key].purchases, 1)
    assert.equal(purchased.exchange.books[key].askSize, books[key].askSize - 1)
  }
  await nav('Software')
  await veil.locator('.research').click()
  const research = await state()
  for (const key of categories) assert.equal(research.exchange.books[key].consumed, 1)
  await veil.locator('.lab-jump').filter({ hasText: 'Kvant' }).click()
  const accelerated = await purchase('kvant', 'veil', 180)
  assert.equal(accelerated.lab.project.until, research.lab.project.until - 20)
  await page.reload({ waitUntil: 'networkidle' })
  await find('[data-bank=kvant] .bank-progress').waitFor()
  await button('Moje účty · 5').click()
  assert.equal(await find('.bank-progress').count(), 4)
  await nav('Software')
  await page.clock.runFor(44000)
  await veil.getByRole('button', { name: 'Zapojit' }).click()
  const ready = await state()
  assert.equal(ready.lab.installed, 'veil')
  assert.ok(ready.time < research.lab.project.until)
  // A threat inside an open server dialog must be actionable without navigating away.
  await nav('Terminál')
  await page.evaluate(() => {
    const key = 'ghostline.game.v3'
    const save = JSON.parse(localStorage.getItem(key))
    const g = save.game
    g.money = 2222
    g.trace = 99
    g.threat = { botId: g.bots[10].id, at: Math.floor(g.time) + 10, power: 8 }
    localStorage.setItem(key, JSON.stringify(save))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await find('#command').fill('Nexus-01')
  await find('#command').press('Enter')
  await page.setViewportSize({ width: 320, height: 760 })
  const notice = find('dialog .threat')
  await notice.waitFor()
  assert.ok(
    await notice.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return rect.bottom <= innerHeight && rect.top >= 0
    }),
  )
  const before = await state()
  await notice.getByRole('button', { name: /Uložit/ }).click()
  assert.equal((await state()).bank, before.bank + 2222)
  assert.equal((await state()).money, 0)
  await notice.getByRole('button', { name: /Štít/ }).click()
  assert.ok((await state()).tasks.some((t) => t.op === 'shield'))
  const confirm = find('[data-op=breach]')
  await confirm.click()
  assert.match(await confirm.textContent(), /Potvrdit riziko/)
  assert.equal((await state()).tasks.length, 1)
  await page.keyboard.press('Escape')
  await page.clock.runFor(11000)
  assert.equal((await state()).threat, null)
  assert.ok((await state()).shieldUntil > (await state()).time)
  assert.equal((await state()).bank, before.bank + 2222)
  console.log('OK: mobile threat actions inside server dialog, protected bank and risk confirmation')
  assert.deepEqual(errors, [])
  console.log(
    'OK: research links to Index and Kvant, discounted pair, consumption, saved cooldowns and early equip',
  )
} finally {
  await browser.close()
}
