// The first evening of a new player: from an empty storage through the first dive with Koi's advice, a reload
// in the middle of it, the end of the ride, the first light in the city, the diary and the settings.
// SEED=12 begins the first evening on another line and SIZES=390x844 plays it on another display.
import assert from 'node:assert/strict'
import { think } from '../../src/core/bot.ts'
import * as P from '../../src/core/platform.ts'
import { KEY, base, check, core, decide, done, launch, load, press, read, run as R, save, spills } from './kit.mjs'
import { districts } from '../../src/world/districts.ts'
import { at, begun, crowd, holding, veteran } from './scenes.mjs'
import { pack } from '../../src/view/parcel.ts'

const { browser, window } = await launch()
const screen = (page, name) => page.waitForFunction((n) => document.querySelector('.app').dataset.screen === n, name)

// On the smallest phones Koi's words lie over the network and one tap folds them.
const sizes = (process.env.SIZES ?? '1440x860,667x375').split(',').map((s) => s.split('x').map(Number))
for (const size of sizes)
  await check(`The first evening, ${size.join('×')}`, async () => {
    const touch = size[0] < 900
    const { page, errors, context } = await window({ size, touch, query: '?gfx=0' })
    // The game throws a die for the line, this one always falls the same way.
    await page.locator('[data-go=board]').waitFor()
    await page.evaluate((n) => ([Math.random, window.chance] = [() => n, Math.random]), Number(process.env.SEED ?? 5) / 2 ** 32)
    // One press and a new player stands inside the first network. No menu, no gate, no gifts yet.
    await press(page, '[data-go=board]')
    await page.locator('[data-go=end]').waitFor()
    await page.evaluate(() => (Math.random = window.chance))
    let state = await read(page)
    assert.equal(state.run.path.length, 1)
    assert.ok(state.run.gifts.length)

    // Koi explains the first dive one step at a time and never covers what has to be pressed.
    await page.locator('.radio').waitFor()
    const heard = new Set()
    let reloaded = false
    for (let i = 0; i < 200; i++) {
      // One piece of advice may follow right after another.
      const title = page.locator('.radio b')
      const ok = page.locator('.radio button:visible', { hasText: 'Rozumím' })
      for (let n = 0; n < 4; n++) {
        if (await title.count()) heard.add(await title.innerText())
        if (!(await ok.count())) break
        await ok.click()
      }
      state = await read(page)
      const d = state.run?.dive
      if (!d || state.run.stage !== 'ponor' || d.result) break
      if (!reloaded && d.turn === 2) {
        // Closing the window in the middle of a dive costs nothing.
        reloaded = true
        await page.reload()
        await press(page, '[data-go=resume]')
        await page.locator('[data-go=end]').waitFor()
        const after = await read(page)
        assert.deepEqual({ ...after.run.dive, out: null }, { ...d, out: null })
      }
      if (d.ask.length) {
        await decide(page, '[data-choose]')
        continue
      }
      if (!d.sum.skoky) {
        // Koi wants to see a jump first.
        const [way] = core.jumps(d)
        await press(page, `[data-node="${way.to}"]`)
        continue
      }
      const move = think(d, state.run.scripts)
      if (move?.id !== undefined) {
        const { target } = core.CARDS[d.hand.find((c) => c.id === move.id).k]
        if (touch) await (target ? press : decide)(page, `[data-card="${move.id}"]`, true)
        // The same with the keyboard: a number lifts the program, Enter would confirm the only target.
        else await page.keyboard.press(String((d.hand.findIndex((c) => c.id === move.id) + 1) % 10))
        if (target) await press(page, `[data-key="${target === 'ice' ? 'i' : target === 'linka' ? 'l' : 'n'}${move.t}"]`)
      } else if (move?.tag.startsWith('jump')) await press(page, `[data-node="${move.t}"]`)
      else if (move?.tag === 'work') await page.keyboard.press('s')
      else if (!move && core.complete(d)) await page.keyboard.press('q')
      else {
        await page.keyboard.press('e')
        await page.waitForFunction(() => !document.querySelector('.hand.busy'))
      }
    }
    assert.ok(reloaded, 'the dive ended before the second turn')
    assert.ok(heard.size >= 5, `Koi said only: ${[...heard].join(', ')}`)
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).run?.stage !== 'ponor', KEY)

    // Only now the conductor comes through the train with her gifts, and behind her the map opens.
    state = await read(page)
    if (state.run.stage === 'odmena') await press(page, '[data-go=depart]')
    await page.locator('.turnstile.aboard').waitFor()
    await press(page, '[data-gift="0"]')
    state = await read(page)
    while (state.run.picks.length) {
      await decide(page, '[data-choose]')
      state = await read(page)
    }
    assert.equal(state.run.stage, 'mapa')
    await page.locator(`[data-stop="${R.ways(state.run)[0]}"]`).waitFor()

    // The ride can be left for home and ended there. Koi joins after the first one.
    await page.keyboard.press('Escape')
    await page.locator('.modal button', { hasText: 'domů' }).click()
    await screen(page, 'hub')
    await page.locator('.hub-small .link', { hasText: 'Ukončit' }).click()
    await press(page, '[data-go=quit]')
    await page.locator('[data-go=again]').waitFor()
    state = await read(page)
    assert.equal(state.meta.rides, 1)
    assert.ok(state.meta.chars.includes('koi'))
    assert.equal(state.run, undefined)
    // The ticket tells the whole ride and something is always within reach.
    assert.equal(await page.locator('.tale-stop:not(.ahead)').count(), 1)
    assert.ok(await page.locator('.reach li').count())
    if (!touch) {
      await press(page, '[data-go=share]')
      await page.locator('.toast').waitFor()
    }
    await press(page, '[data-go=again]')
    await screen(page, 'gate')
    assert.equal(await page.locator('[data-who]').count(), 4)
    assert.deepEqual(errors, [])
    await context.close()
  })
await check('Light in the city stays', async () => {
  const { page, errors, context } = await window({ query: '?gfx=0', state: save({ meta: veteran() }) })
  await press(page, '[data-go=city]')
  const before = await read(page)
  await press(page, '[data-go=light]')
  const after = await read(page)
  assert.equal(after.meta.lit.length, before.meta.lit.length + 1)
  assert.ok(after.meta.memories < before.meta.memories)
  await page.locator('.district .echo').waitFor()
  await page.reload()
  assert.deepEqual((await read(page)).meta.lit, after.meta.lit)
  assert.deepEqual(errors, [])
  await context.close()
})
await check('The daily ride is the same for everybody', async () => {
  const seeds = []
  for (let i = 0; i < 2; i++) {
    const { page, context } = await window({ query: '?gfx=0', state: save({ meta: veteran() }) })
    await press(page, '[data-go=daily]')
    await page.locator('[data-gift="0"]').waitFor()
    const { run } = await read(page)
    seeds.push(JSON.stringify([run.seed, run.who, run.hard, run.map]))
    await context.close()
  }
  assert.equal(seeds[0], seeds[1])
})
await check('Settings, sound and the keyboard', async () => {
  const { page, errors, context } = await window({ query: '?gfx=0', state: save({ run: at('server') }) })
  await press(page, '[data-go=resume]')
  await page.locator('[data-go=end]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.modal .slider').first().waitFor()
  // Sound is made by the page itself: after the first click there is a running context and M silences it.
  await page.locator('.toggle', { hasText: 'Zvuk' }).click()
  assert.equal((await read(page)).settings.sound, false)
  // Small phones have no question mark in the bar, so the help is here as well.
  await press(page, '.modal .link:has-text("Jak se hraje")')
  await page.locator('.modal .help').waitFor()
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.modal').count(), 0)
  await page.keyboard.press('m')
  assert.equal((await read(page)).settings.sound, true)
  // A lifted program is put back by Escape and the settings stay closed.
  const { run } = await read(page)
  const aimed = run.dive.hand.findIndex((c) => core.CARDS[c.k].target && !core.why(run.dive, c))
  if (aimed >= 0) {
    await page.keyboard.press(String(aimed + 1))
    await page.locator('.dive.aiming').waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('.dive.aiming, .modal').count(), 0)
  }
  assert.deepEqual(errors, [])
  await context.close()
})
await check('Every ending leads back to the platform', async () => {
  const all = { lit: districts.map((d) => d.id), endings: ['vystoupit', 'zustat', 'prodat'] }
  for (const [end, still] of [['vystoupit', false], ['zustat', true], ['prodat', true], ['minuta', true]]) {
    const meta = { ...veteran(), ...(end === 'minuta' ? all : {}) }
    const run = Object.assign(begun(), { won: true, finale: true, stage: 'konec', act: 3 })
    const { page, errors, context } = await window({ query: '?gfx=0', state: save({ meta, run, settings: { still } }) })
    await press(page, '[data-go=resume]')
    await press(page, `[data-end=${end}]`)
    // A click finishes the paragraph which is just being said.
    for (let i = 0; i < 60 && !(await page.locator('[data-go=after]').count()); i++) {
      await page.locator('.spoken').last().click()
      await page.waitForTimeout(200)
    }
    await press(page, '[data-go=after]')
    await page.locator('[data-go=again]').waitFor()
    const saved = await read(page)
    assert.ok(saved.meta.endings.includes(end), end)
    assert.equal(saved.meta.wins, meta.wins + 1)
    assert.equal(saved.run, undefined)
    assert.deepEqual(await spills(page), [])
    assert.deepEqual(errors, [], end)
    await context.close()
  }
})
await check('Films play over the change of screens and a click or a key ends them', async () => {
  const { page, errors, context } = await window({ query: '?gfx=0', moving: true, state: save({ run: begun({ gift: -1 }), settings: { still: false } }) })
  await press(page, '[data-go=resume]')
  await press(page, '[data-gift="0"]')
  // The train arrives and by itself makes room for the map.
  await page.locator('.film.arrive .train').waitFor()
  await page.locator('.film').waitFor({ state: 'detached' })
  let state = await read(page)
  while (state.run.picks.length) {
    await decide(page, '[data-choose]')
    state = await read(page)
  }
  // The first way of every line is announced. The game has moved on under the film, so nothing is lost by leaving.
  const to = R.ways(state.run)[0]
  await decide(page, `[data-stop="${to}"]`)
  await page.locator('.film.ride .film-say').waitFor()
  assert.equal((await read(page)).run.at, to)
  await page.locator('.film').click()
  assert.equal(await page.locator('.film').count(), 0)
  await page.locator('.dive, .stop-screen').first().waitFor()
  assert.deepEqual(errors, [])
  await context.close()

  const boss = at('boss')
  boss.stage = 'mapa'
  boss.at = boss.map.find((s) => s.next.includes(boss.at)).id
  boss.path = [boss.at]
  delete boss.dive
  const next = await window({ query: '?gfx=0', moving: true, state: save({ run: boss, settings: { still: false } }) })
  await press(next.page, '[data-go=resume]')
  await decide(next.page, `[data-stop="${R.ways(boss)[0]}"]`)
  await next.page.locator('.film.boss .film-name').waitFor()
  await next.page.keyboard.press('Space')
  await next.page.locator('.dive .btn.end').waitFor()
  assert.deepEqual(next.errors, [])
  await next.context.close()
})
await check('The end of a line is shown, the next one begins with a colder trace', async () => {
  const run = at('boss', { stopa: 60 })
  run.dive.ice = []
  run.dive.goal.done = run.dive.goal.need
  run.dive.result = 'splneno'
  run.path = [run.map[0].id, run.at]
  const { page, errors, context } = await window({ query: '?gfx=0', moving: true, state: save({ run, settings: { still: false } }) })
  await press(page, '[data-go=resume]')
  // Every stop of the ride lights up. Whoever has seen enough clicks.
  await page.locator('.terminus .strip li').nth(1).waitFor()
  // The buttons of the next screen come up right under the pointer, a double click must not press them.
  const { width, height } = page.viewportSize()
  await page.mouse.dblclick(width - 130, height - 50)
  await page.locator('[data-go=depart]').waitFor()
  await page.waitForTimeout(400)
  assert.equal((await read(page)).run.stage, 'odmena')
  await press(page, '[data-go=depart]')
  await page.locator('.film.change .film-take li').nth(2).waitFor()
  const after = (await read(page)).run
  assert.equal(after.act, 2)
  assert.equal(after.stopa, R.eased(run))
  assert.match(await page.locator('.film-take').innerText(), /Linka A je volná/)
  await page.waitForTimeout(400)
  await page.keyboard.press('Space')
  assert.equal(await page.locator('.film').count(), 0)
  await page.locator('[data-stop]').first().waitFor()
  assert.deepEqual(errors, [])
  await context.close()
})
await check('Running away tells its price, a late one is refused', async () => {
  const { page, errors, context } = await window({ query: '?gfx=0' })
  // On a closed line the lost bet is a part of the price, also when nobody has noticed anything yet.
  for (const [hard, poplach] of [[1, 0], [1, 4], [0, 4]]) {
    const run = at('server', { stopa: 20 })
    run.hard = run.dive.hard = hard
    run.dive.poplach = poplach
    await load(page, save({ run }))
    await press(page, '[data-go=resume]')
    const price = core.toll(run.dive)
    assert.equal(price, core.fee(run.dive) + 3 * hard)
    assert.match(await page.locator('[data-go=flee]').innerText(), new RegExp(`\\+${price}`))
    await press(page, '[data-go=flee]')
    assert.match(await page.locator('.modal').innerText(), new RegExp(`na\\s${20 + price}`))
    await press(page, '[data-go=flee-now]')
    await page.locator('[data-stop]').first().waitFor()
    assert.equal((await read(page)).run.stopa, 20 + price)
  }
  const run = at('server', { stopa: 20 })
  run.dive.poplach = 4
  const price = core.fee(run.dive)

  run.dive.stopa = 100 - price
  await load(page, save({ run }))
  await press(page, '[data-go=resume]')
  await page.locator('[data-go=end]').waitFor()
  assert.ok(await page.locator('[data-go=flee]').isDisabled())
  assert.deepEqual(errors, [])
  await context.close()
})
await check('A step can be taken back until something new turns up', async () => {
  const run = holding(Object.assign(at('server', { who: 'koi' }), { scripts: ['pancir', 'kopirka', 'adrenalin'], min: 8 }), 'klam')
  const { page, errors, context } = await window({ state: save({ run }), query: '?gfx=0' })
  await press(page, '[data-go=resume]')
  const back = page.locator('[data-go=back]')
  const kept = async (then) => {
    const now = (await read(page)).run
    for (const x of [now, then]) x.dive.out = null
    assert.deepEqual([now.dive, now.scripts, now.min], [then.dive, then.scripts, then.min])
  }
  const start = (await read(page)).run
  assert.equal(await back.count(), 0, 'there is nothing to take back yet')
  await press(page, '.spot.near')
  const moved = (await read(page)).run
  assert.notEqual(moved.dive.pos, start.dive.pos)
  await press(page, `[data-card="${run.dive.hand[0].id}"]`, true)
  await press(page, '.spot.target')
  assert.ok((await read(page)).run.dive.decoys.length)
  await press(page, '[data-go=back]')
  await kept(moved)
  await page.keyboard.press('z')
  await kept(start)
  assert.equal(await back.count(), 0)
  // Out of a question, and the script goes back to the belt.
  for (let i = 0; i < 2; i++) await press(page, '[data-slot="1"]')
  await press(page, '[data-go=unplay]')
  await kept(start)
  // Minutes come back as well.
  await press(page, '[data-go=halt]')
  assert.equal((await read(page)).run.min, start.min - 3)
  await page.keyboard.press('Control+z')
  await kept(start)
  // Three programs have come from the pile, what has been seen cannot be unseen.
  await press(page, '.spot.near')
  for (let i = 0; i < 2; i++) await press(page, '[data-slot="2"]')
  assert.equal(await back.count(), 0)
  await page.keyboard.press('z')
  assert.equal((await read(page)).run.dive.hand.length, start.dive.hand.length + 3)
  assert.deepEqual(errors, [])
  await context.close()
})
await check('Enter hits what the keys aim at, whatever was clicked before', async () => {
  const run = holding(at('server'), 'strih')
  const [one, , two] = run.dive.hand
  two.k = 'strih'
  const { page, errors, context } = await window({ query: '?gfx=0', state: save({ run }) })
  await press(page, '[data-go=resume]')
  // This leaves the focus on the other program, which used to get the Enter instead.
  await press(page, `[data-card="${two.id}"]`, true)
  await page.locator('.dive.aiming').waitFor()
  await page.keyboard.press('1')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => JSON.parse(localStorage['ghostline.v6']).run.dive.links.some((l) => l.cut))
  const hand = (await read(page)).run.dive.hand.map((c) => c.id)
  assert.ok(!hand.includes(one.id) && hand.includes(two.id))
  assert.deepEqual(errors, [])
  await context.close()
})
await check('A finger reads what the minutes and the bet are about before anything happens', async () => {
  const run = Object.assign(at('server', { want: (s) => s.bet }), { min: 5 })
  const { page, errors, context } = await window({ query: '?gfx=0', touch: true, size: [390, 844], state: save({ run }) })
  await press(page, '[data-go=resume]')
  const tip = page.locator('.tip')
  await press(page, '.bet')
  assert.match(await tip.innerText(), new RegExp(core.BETS[run.dive.bet.k].name))
  await press(page, '[data-go=halt]')
  assert.match(await tip.innerText(), /Klepni znovu/)
  assert.equal((await read(page)).run.min, 5)
  await press(page, '[data-go=halt]')
  const after = (await read(page)).run
  assert.equal(after.min, 5 - core.HALT)
  assert.ok(after.dive.halted)
  assert.deepEqual(errors, [])
  await context.close()
})
await check('Two programs go under the ram and one comes out', async () => {
  const run = at('depo')
  run.deck.push({ id: 901, k: 'emp', up: 0 }, { id: 902, k: 'tisen', up: 1 })
  const { page, errors, context } = await window({ query: '?gfx=0', moving: true, state: save({ run, settings: { still: false } }) })
  await press(page, '[data-go=resume]')
  await press(page, '[data-weld=emp]')
  await press(page, '[data-weld=tisen]')
  await press(page, '[data-go=press]')
  // What lies under the ram stays there until it has come down, although the save knows the result already.
  assert.equal(await page.locator('.bench.busy .press-in .ticket').count(), 2)
  await page.locator('.press-out.made .ticket').waitFor()
  const after = (await read(page)).run
  assert.equal(after.deck.length, run.deck.length - 1)
  assert.equal(after.stopa, run.stopa + R.NOISE)
  assert.deepEqual(errors, [])
  await context.close()
})
await check('People on the platform talk, lend their things and the next ride knows it', async () => {
  const { page, errors, context } = await window({ query: '?gfx=0', state: save({ meta: crowd() }) })
  await press(page, '[data-go=platform]')
  await screen(page, 'platform')
  // Whoever has something to say has a bubble. After it was heard the bubble is gone.
  const bubbles = await page.locator('.speech').count()
  assert.ok(bubbles >= 2)
  await press(page, '[data-guest=nina]')
  await page.locator('.platform-text .spoken').first().waitFor()
  assert.equal(await page.locator('.speech').count(), bubbles - 1)
  await press(page, '[data-lend=nina]')
  const { meta } = await read(page)
  assert.equal(meta.people.nina.heard, 1)
  assert.deepEqual(meta.seats, ['oldrich', 'nina'])
  await page.locator('.page-top .btn', { hasText: 'Zpět' }).click()
  await press(page, '[data-go=gate]')
  assert.equal(await page.locator('.escort-one:not(.free)').count(), 2)
  await press(page, '[data-go=ride]')
  await page.locator('[data-gift="0"]').waitFor()
  const { run } = await read(page)
  assert.deepEqual(run.tokens, P.keepsOf(meta))
  for (const k of run.tokens) assert.ok(run.mods.includes(k))
  assert.deepEqual(errors, [])
  await context.close()
})
await check('Minutes pay for another track and the rails go on behind the last lamp', async () => {
  const run = begun()
  const ways = R.ways(run)
  R.travel(run, ways[0])
  Object.assign(run, { stage: 'mapa', min: 3 })
  delete run.dive
  const { page, errors, context } = await window({ query: '?gfx=0', state: save({ run }) })
  await press(page, '[data-go=resume]')
  const [aside] = R.leaps(run)
  await press(page, `[data-stop="${aside}"]`)
  await press(page, '[data-go=leap]')
  await page.waitForFunction(([key, id]) => JSON.parse(localStorage.getItem(key)).run?.at === id, [KEY, aside])
  assert.equal((await read(page)).run.min, 1)

  const won = Object.assign(begun(), { won: true, finale: true, stage: 'konec', act: 3 })
  await load(page, save({ meta: veteran(), run: won }))
  await press(page, '[data-go=resume]')
  await press(page, '[data-go=onward]')
  await page.locator('.stop-screen').waitFor()
  const after = (await read(page)).run
  assert.equal(after.act, 4)
  assert.ok(after.won && !after.finale)
  assert.deepEqual(errors, [])
  await context.close()
})
await check('Two windows do not overwrite each other', async () => {
  const { page, context, errors } = await window({ query: '?gfx=0', state: save({ meta: veteran() }) })
  const other = await context.newPage()
  await other.goto(base + '?gfx=0', { waitUntil: 'domcontentloaded' })
  await press(other, '[data-go=city]')
  await press(other, '[data-go=light]')
  const written = await read(other)
  await page.getByText('Hra běží v jiném okně').waitFor()
  await page.locator('button', { hasText: 'Hrát tady' }).click()
  assert.deepEqual((await read(page)).meta.lit, written.meta.lit)
  await page.bringToFront()
  await press(page, '[data-go=book]')
  await screen(page, 'book')
  assert.deepEqual(errors, [])
  await context.close()
})
await check('The whole progress moves to another device in one link and the way back stays open', async () => {
  const mine = save({ meta: crowd() })
  const { page, errors, context } = await window({ query: '?gfx=0', state: mine })
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  const carry = async (p) => {
    await p.locator('.hub-small .link', { hasText: 'Nastavení' }).click()
    await press(p, '[data-go=carry]')
    await p.locator('.modal .paste').waitFor()
  }
  await carry(page)
  await press(page, '[data-go=copy-save]')
  await page.locator('.toast').waitFor()
  // Not every browser lets a test read the clipboard, the link is always made the same way.
  const link = (await page.evaluate(() => navigator.clipboard.readText().catch(() => ''))) || `${base}#${await pack(mine)}`
  assert.match(link, /#GL6\./)

  // The other device already has a ride of its own.
  const other = await window({ query: '?gfx=0', state: save({ meta: { rides: 1, chars: ['zero', 'koi'] } }) })
  await carry(other.page)
  await other.page.locator('.modal .paste textarea').fill('nesmysl')
  await other.page.locator('.modal .wrong').waitFor()
  await other.page.locator('.modal .paste textarea').fill(link)
  await press(other.page, '[data-go=take-save]')
  await other.page.waitForFunction(([key, n]) => JSON.parse(localStorage.getItem(key)).meta.rides === n, [KEY, mine.meta.rides])
  const taken = (await read(other.page)).meta
  assert.deepEqual(taken.lit, mine.meta.lit)
  assert.deepEqual(taken.people, mine.meta.people)
  // What was there before can be put back.
  await other.page.locator('.modal').waitFor({ state: 'detached' })
  await carry(other.page)
  await press(other.page, '[data-go=former-save]')
  await other.page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).meta.rides === 1, KEY)
  // Whoever opens the link finds the progress ready to be taken.
  await other.page.evaluate((hash) => void (location.hash = hash), link.split('#')[1])
  await press(other.page, '[data-go=take-save]')
  await other.page.waitForFunction(([key, n]) => JSON.parse(localStorage.getItem(key)).meta.rides === n, [KEY, mine.meta.rides])
  assert.equal(new URL(other.page.url()).hash, '')
  assert.deepEqual([...errors, ...other.errors], [])
  await other.context.close()
  await context.close()
})
await check('A broken or old save does not stop the game', async () => {
  const { page, errors, context } = await window({ query: '?gfx=0' })
  for (const text of ['{', 'null', '{"v":5,"cash":12}', JSON.stringify({ v: 6, meta: { rides: 'x' }, run: { stage: '?' } })]) {
    await load(page, text)
    await press(page, '[data-go=board]')
    await page.locator('[data-go=end]').waitFor()
    assert.deepEqual(await spills(page), [])
    assert.deepEqual(errors, [], text)
  }
  await context.close()
})
await browser.close()
await check('The 3D scenes start and draw something', async () => {
  // Software rendering is slow, a small window is enough to see that every shader works.
  const { browser, window } = await launch(true)
  const states = { hub: save({ meta: veteran() }), mapa: save({ run: begun() }), ponor: save({ run: at('server') }), konecna: save({ run: at('boss', { act: 3 }) }) }
  const { page, errors, context } = await window({ size: [640, 400], state: states.hub })
  for (const [name, state] of Object.entries(states)) {
    await load(page, state)
    if (state.run) await press(page, '[data-go=resume]')
    await page.locator('canvas').first().waitFor()
    await page.waitForTimeout(1500)
    // A picture with a single colour compresses to almost nothing.
    const picture = await page.locator('canvas').first().screenshot({ type: 'png' })
    assert.ok(picture.length > 20000, `${name}: ${picture.length} bytes`)
    assert.equal(await page.evaluate(() => Boolean(document.querySelector('canvas').getContext('webgl2'))), true, name)
    assert.deepEqual(errors, [], name)
  }
  await context.close()
  await browser.close()
})
await check('The game goes on without the graphics card', async () => {
  const { browser, window } = await launch(true)
  const { page, errors, context } = await window({ size: [640, 400], state: save({ meta: veteran() }) })
  const jump = async () => {
    const from = (await read(page)).run.dive.pos
    await press(page, '.spot.near')
    await page.waitForFunction(([key, n]) => JSON.parse(localStorage.getItem(key)).run.dive.pos !== n, [KEY, from])
  }

  // Every scene gives back what it has taken, so a long evening costs no more memory than a short one.
  await page.addInitScript(() => {
    const p = WebGL2RenderingContext.prototype
    const { createBuffer, deleteBuffer } = p
    window.buffers = 0
    p.createBuffer = function () {
      window.buffers++
      return createBuffer.call(this)
    }
    p.deleteBuffer = function (b) {
      if (b) window.buffers--
      return deleteBuffer.call(this, b)
    }
  })
  await page.reload()
  const taken = []
  for (let i = 0; i < 4; i++) {
    await page.locator('.lit [data-go=city]').waitFor()
    await page.waitForTimeout(500)
    taken.push(await page.evaluate(() => window.buffers))
    await press(page, '[data-go=city]')
    await page.locator('.dot-pin button').first().waitFor()
    await page.waitForTimeout(500)
    await page.locator('.page-top .btn', { hasText: 'Zpět' }).click()
  }
  assert.equal(taken[3], taken[1], `buffers on the graphics card grow: ${taken}`)

  // A picture which was taken away and does not come back is replaced by a drawing after a few seconds.
  await load(page, save({ run: at('server') }))
  await press(page, '[data-go=resume]')
  await page.locator('.lit .spot.near').first().waitFor()
  await page.evaluate(() => document.querySelector('#gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.locator('.flat .spot.near').first().waitFor()
  await jump()
  assert.deepEqual(errors, [])

  // The same when the code of the scene is not on the server any more. The browser itself complains about that.
  await page.route(/\/(assets|gfx)\/net[-.]/, (r) => r.fulfill({ status: 404, body: '' }))
  await load(page, save({ run: at('server') }))
  await press(page, '[data-go=resume]')
  await page.locator('.spot.near').first().waitFor()
  await jump()
  assert.ok(errors.length)
  await context.close()
  await browser.close()
})
done()
