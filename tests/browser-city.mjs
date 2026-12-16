import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const base = process.env.BASE_URL || 'http://127.0.0.1:4173/'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch({
  channel: process.env.BROWSER_CHANNEL,
  executablePath: process.env.BROWSER_PATH,
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 840 } })
  page.setDefaultTimeout(Number(process.env.UI_TIMEOUT) || 6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(base).origin) errors.push('External resource ' + r.url())
  })
  const $ = (selector) => page.locator(selector)
  const click = (selector) => $(selector).first().click()
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('ghostline.game.v3')).game)
  const route = async (hash, selector) => {
    await page.goto(base + '#' + hash)
    await $(selector).first().waitFor()
  }
  const fit = async (width) => {
    await page.setViewportSize({ width, height: 800 })
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      page.url() + ' overflows at ' + width,
    )
  }
  const time = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time })
  await page.goto(base + '#bank', { waitUntil: 'networkidle' })
  await page.clock.pauseAt(new Date(time.getTime() + 30000))
  // Supply an isolated save with a budget and peaceful first minutes. No prebuilt
  // programs, membership, property or completed actions are injected.
  await $('.bank-form input').fill('1')
  await page.getByRole('button', { name: 'Vložit', exact: true }).click()
  await page.evaluate(() => {
    const key = 'ghostline.game.v3'
    const save = JSON.parse(localStorage.getItem(key))
    save.game.money = 40000
    save.game.safeUntil = 500
    save.game.time = 0
    localStorage.setItem(key, JSON.stringify(save))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await route('city/clans', '.clan-picks')
  await fit(320)
  await click('.clan-picks .clan-act')
  assert.equal((await state()).clans.team.length, 3)
  await fit(1366)
  await click('.clan-recruit .clan-act:enabled')
  const recruited = await state()
  assert.equal(recruited.clans.team.length, 4)
  assert.ok(recruited.money < 40000)
  const firstWave = $('.clan-assign button:first-child')
  for (let i = 0; i < 3; i++) await firstWave.nth(i).click()
  const assigned = (await state()).clans
  assert.ok(assigned.team.slice(0, 3).every((id) => assigned.orders[id] === 0))
  await fit(320)
  console.log('OK: clan membership, recruitment and district deployment')

  await route('city/estate', '.estate')
  await fit(320)
  await click('.estate [data-site=ice]')
  await click('.es-dispatch')
  const started = await state()
  assert.equal(started.estate.rooms[0].id, 'ice')
  assert.equal(started.money, recruited.money - 840 - 288)
  await page.clock.runFor(10500)
  // Reassigning a slot must not change the running shift before dispatch.
  await $('.es-slot').nth(1).locator('[data-service=relay]').click()
  const mined = await state()
  assert.equal(mined.estate.run.rooms[0].slots[1], 'rent')
  assert.equal(mined.estate.rooms[0].slots[1], 'relay')
  assert.equal(mined.estate.wallet, 1500)
  assert.equal(mined.money, started.money + 40)
  await click('.es-dispatch')
  const switched = await state()
  assert.equal(switched.estate.run.onlineAt, switched.estate.run.start + 22)
  assert.equal(switched.estate.run.rooms[0].slots[1], 'relay')
  await fit(1366)
  await $('.es-field input').fill('0,001')
  await click('.es-swap')
  const sold = await state()
  assert.equal(sold.estate.wallet, 500)
  assert.equal(sold.estate.swaps[0].side, 'sell')
  assert.ok(sold.money > switched.money)
  await page.clock.runFor(5000)
  assert.equal((await state()).estate.wallet, sold.estate.wallet)
  console.log('OK: BTC production, rent, sale, power planning and relay downtime')

  const drive = (key) => click('[data-drive=' + key + ']')
  const file = (id, key) => click('[data-file="' + id + '"] [data-drive=' + key + ']')
  for (const name of ['Nexus-01', 'Lumen']) {
    await route('home', '#command')
    await $('#command').fill('open ' + name)
    await $('#command').press('Enter')
    await click('dialog [data-op=breach]')
    await page.clock.runFor(7000)
    await drive('take')
    await drive('open')
    await $('.drive-page').waitFor()
    assert.equal((await state()).drive.files.at(-1).source, name)
  }
  await fit(320)
  await file('node-1', 'move')
  assert.equal((await state()).drive.files[0].archived, true)
  await file('node-1', 'move')
  await file('node-1', 'fuse')
  await fit(320)
  await file('node-1', 'license')
  assert.equal((await state()).drive.files[0].version, 2)
  await file('node-1', 'install')
  assert.ok(await $('[data-file=node-2] [data-drive=install]').isDisabled())
  await drive('expand')
  await drive('university')
  await click('[data-study=twin] [data-drive=study]')
  const studying = await state()
  assert.equal(studying.drive.project.key, 'twin')
  await page.reload({ waitUntil: 'networkidle' })
  await $('.disk-project').waitFor()
  await page.clock.runFor(22000)
  await file('node-2', 'install')
  const prepared = await state()
  assert.deepEqual(prepared.drive.studies, ['twin'])
  assert.ok(prepared.drive.files.every((f) => f.installed))
  assert.ok(prepared.estate.wallet > sold.estate.wallet)
  await fit(1366)
  console.log(
    'OK: captured two real files, archived and restored, licensed, completed research across reload',
  )

  await route('software', '.store')
  await click('.store .btn')
  assert.equal((await state()).upgrades.decoder, 2)
  await route('city/clans', '.clan-front')
  await click('.clan-front .clan-act')
  await click('dialog [data-op=breach]')
  const current = await state()
  const task = current.tasks[0]
  const target = current.targets.find((t) => t.id === task.targetId)
  assert.equal(target.district, current.clans.fronts[0].district)
  // Skok v2 shortens the action, the staffed district grants REP and the live relay adds both bonuses.
  assert.equal(task.end - task.start, Math.ceil((3 + target.level * 3) * 0.76 * 0.97))
  assert.equal(task.rep, Math.round(32 * target.level * 1.2 * 1.05))
  await page.clock.runFor(7500)
  const claimed = await state()
  assert.equal(claimed.tasks.length, 0)
  assert.ok(claimed.clans.fronts[0].score[0] > 0)
  await click('dialog [data-op=download]')
  const data = (await state()).tasks[0]
  assert.equal(
    data.money,
    Math.round(200 * target.level * (target.specialty === 'Archiv' ? 2 : 1) * 1.2 * 1.02),
  )
  await page.keyboard.press('Escape')
  await page.clock.runFor(16000)
  await click('.clan-auto .clan-act')
  const wave = await state()
  assert.ok(wave.clans.auto)
  assert.ok(wave.clans.wave > 1)
  assert.ok(wave.clans.fronts[0].score[0] > claimed.clans.fronts[0].score[0])
  assert.equal(wave.targets.find((t) => t.id === target.id).downloads, 1)
  await route('city/estate', '.es-offer')
  await fit(320)
  await click('.es-offer:enabled')
  assert.equal(await $('.es-offer').count(), 0)
  await page.reload({ waitUntil: 'networkidle' })
  const saved = await state()
  assert.equal(saved.estate.run.choice, 0)
  assert.equal(saved.drive.files.filter((f) => f.installed).length, 2)
  assert.equal(saved.clans.team.length, 4)
  assert.equal(saved.clans.auto, true)
  console.log(
    'OK: combined program, relay and district bonuses, wave scoring, automatic orders, contract and save',
  )

  await route('city/dispatch', '.pilot-page')
  await fit(320)
  await click('[data-pilot=collect]')
  await click('[data-pilot=bank]')
  await click('[data-pilot=toggle]')
  await page.clock.runFor(2500)
  const underway = await state()
  assert.equal(underway.dispatch.started, 1)
  assert.deepEqual(underway.lastPlan, saved.lastPlan)
  assert.ok(underway.dispatch.saved > 0)
  assert.equal(underway.tasks[0].op, 'breach')
  await page.clock.runFor(8500)
  await click('[data-pilot=toggle]')
  const stopped = await state()
  assert.equal(stopped.dispatch.copied, 1)
  assert.equal(stopped.drive.files.at(-1).id, underway.tasks[0].targetId)
  assert.equal(stopped.dispatch.enabled, false)
  await fit(1366)
  assert.deepEqual(errors, [])
  console.log('OK: automatic plan, cash deposit, file pickup and disabling automation')
} finally {
  await browser.close()
}
