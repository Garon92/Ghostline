// Plays the game with the mouse. A bot in Node reads the saved game, decides, and the page has to do exactly
// what the engine predicted. STOPS=99 rides to the end, the default covers the first few stops. LINE=2 or 3 begins on
// a later line and LAST=1 right before its end station, the bot gets there on its own without the page. It plays on
// the flat pictures, which need no graphics card, GFX=1 turns the scenes on. SIZE=390x844 plays it on a phone.
import assert from 'node:assert/strict'
import { ride, think, taste } from '../../src/core/bot.ts'
import { KEY, check, core, decide, done, launch, press, read, run as R, save, shoot, meta as M } from './kit.mjs'

const limit = Number(process.env.STOPS ?? 5)
const budget = Number(process.env.BUDGET ?? 50000)
const seeds = (process.env.SEEDS ?? '7').split(',')
const who = process.env.WHO ?? 'zero'
const size = (process.env.SIZE ?? '1440x860').split('x').map(Number)
const { browser, window } = await launch(Boolean(process.env.GFX))
const began = Date.now()
let backs = 0
const plain = (d) => JSON.parse(JSON.stringify({ ...d, out: null }))
/** Names of the places where two states differ, for a readable failure. */
function differences(a, b, path = '') {
  if (a === b) return []
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return [`${path}: ${JSON.stringify(a)} on the page, ${JSON.stringify(b)} in the engine`]
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differences(a[k], b[k], path + '.' + k))
}

/** The state the page takes over. */
function start(seed) {
  const line = Number(process.env.LINE ?? 1)
  const last = Boolean(process.env.LAST)
  for (let n = 0; ; n++) {
    const run = M.begin(M.freshMeta(), who, Number(process.env.HARD ?? 0), Number(seed) * 1000 + n)
    if (line === 1 && !last) return run
    ride(run, run.seed, (r) => r.act === line && r.stage === 'mapa' && (!last || R.ways(r).some((id) => r.map[id].k === 'boss')))
    if (run.stage === 'mapa') return run
  }
}

async function choose(page, dive) {
  // The program asks for another one: take the first which the engine accepts.
  const a = dive.ask[0]
  const c = dive[a.from][0]
  await press(page, `[data-choose="${c.id}"]`)
  if (a.n > 1) await press(page, '[data-go=confirm]')
}
/** One dive from the first turn to the result. Returns how many clicks were compared with the engine. */
async function play(page, first) {
  let compared = 0
  let state = first
  let taken = ''
  for (let guard = 0; guard < 260; guard++) {
    if (Date.now() - began > budget) return compared
    const { run } = state
    const d = run?.dive
    if (!d || run.stage !== 'ponor') return compared
    if (d.result) {
      await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).run?.stage !== 'ponor', 'ghostline.v6')
      return compared
    }
    if (d.ask.length) {
      await choose(page, d)
      state = await read(page)
      continue
    }
    const move = think(d, run.scripts)
    const copy = core.clone(d)
    // In an empty network the page offers to pick up everything within reach instead of a single piece.
    const { to } = core.haul(d)
    const gather = move?.tag === 'work' && (to.length > 1 || (to.length > 0 && to[0] !== d.pos))
    if (gather) {
      core.collect(copy)
      await press(page, '[data-go=collect]')
    } else if (move) {
      move.do(copy)
      if (move.id !== undefined) {
        const { target } = core.CARDS[d.hand.find((c) => c.id === move.id).k]
        const lifted = `[data-card="${move.id}"]`
        if (!target) await decide(page, lifted, true)
        else await press(page, lifted, true)
        if (target) await press(page, `[data-key="${target === 'ice' ? 'i' : target === 'linka' ? 'l' : 'n'}${move.t}"]`)
      } else if (move.tag.startsWith('jump')) await press(page, `[data-node="${move.t}"]`)
      else if (move.tag === 'work') await press(page, '[data-go=work]')
      else {
        const k = move.tag.slice(7)
        const { target } = core.SCRIPTS[k]
        // The first click says what it does, the second one runs it.
        const slot = `[data-slot="${run.scripts.indexOf(k)}"]`
        await press(page, slot)
        if (!target) await press(page, slot)
        if (target) await press(page, `[data-key="${target === 'ice' ? 'i' : target === 'linka' ? 'l' : 'n'}${move.t}"]`)
      }
    } else if (core.complete(d) && !d.boss) {
      core.leave(copy)
      await press(page, '[data-go=leave]')
    } else {
      const promise = core.forecast(d)
      core.endTurn(copy)
      const shown = await page.locator('[data-go=end] small').textContent()
      if (promise.caught) assert.match(shown, /Najdou/)
      else assert.ok(shown.includes(String(Math.abs(promise.n))) || (!promise.n && /Bez stopy/.test(shown)), `the button promises "${shown}", the engine ${promise.n}`)
      await press(page, '[data-go=end]')
      await page.waitForFunction(() => !document.querySelector('.dive.enemy'))
      if (!copy.result) assert.equal(copy.stopa - d.stopa, promise.n, 'the forecast was not kept')
    }
    // A busy machine may need a moment before the page answers and saves.
    let wrong = []
    for (const end = Date.now() + 6000; ; ) {
      state = await read(page)
      wrong = state.run?.dive ? differences(plain(state.run.dive), plain(copy)) : []
      if (!wrong.length || Date.now() > end) break
    }
    if (state.run?.dive) {
      if (wrong.length) {
        await shoot(page, 'disagreement')
        const said = await page.locator('.toast').allInnerTexts()
        throw new Error(`the page and the engine disagree after ${move?.tag ?? 'the end of a turn'} ${said}\n  ${wrong.slice(0, 6).join('\n  ')}`)
      }
      compared++
      // Every now and then a move is taken back, in the middle of its animation, and then made once more.
      const mark = `${d.turn}:${d.takty}:${d.hand.length}:${d.pos}`
      if (move && compared % 4 === 1 && mark !== taken && !copy.result && core.known(d, copy)) {
        taken = mark
        await page.keyboard.press('z')
        let left = []
        for (const end = Date.now() + 6000; ; ) {
          state = await read(page)
          left = differences(plain(state.run.dive), plain(d))
          if (!left.length && state.run.scripts.join() !== run.scripts.join()) left = ['scripts ' + state.run.scripts]
          if (!left.length || Date.now() > end) break
        }
        if (left.length) throw new Error(`taking back ${move.tag} leaves something behind\n  ${left.slice(0, 6).join('\n  ')}`)
        backs++
        continue
      }
      // The digits sit on falling leaves, each on its own. What they settle on has to be the truth.
      const { stopa, result } = state.run.dive
      if (!result)
        await page
          .waitForFunction((n) => document.querySelector('.dive .gauge')?.getAttribute('aria-valuenow') === n && [...document.querySelectorAll('.dive .gauge .flaps b')].map((b) => b.textContent).join('').trim() === n, String(stopa), { timeout: 5000 })
          .catch(async () => {
            await shoot(page, 'gauge')
            const text = await page.locator('.dive .gauge').innerText()
            throw new Error(`after ${move?.tag ?? 'the end of a turn'} the gauge shows ${JSON.stringify(text)}, the engine has ${stopa}`)
          })
    }
  }
  throw new Error('the dive never ends')
}
async function picks(page, state) {
  while (state.run?.picks.length) {
    const p = state.run.picks[0]
    const pool = p.act === 'karta' ? p.cards : p.act === 'vylepsit' ? state.run.deck.filter((c) => !c.up && core.CARDS[c.k].type !== 'smeti') : state.run.deck
    await decide(page, `[data-choose="${pool[0].id}"]`)
    state = await read(page)
  }
  return state
}

for (const seed of seeds)
  await check(`A ride with ${who}, seed ${seed}`, async () => {
    const { page, errors, context } = await window({ size, touch: size[0] < 900, state: save({ run: start(seed) }), query: process.env.GFX ? '' : '?gfx=0' })
    const visited = []
    await press(page, '[data-go=resume]')
    let state = await read(page)
    for (let guard = 0; guard < 300 && state.run && visited.length < limit && Date.now() - began < budget; guard++) {
      state = await picks(page, state)
      const { run } = state
      if (!run) break
      switch (run.stage) {
        case 'dar':
          // Her words can be skipped by a click, the gifts are there at once.
          await press(page, '[data-gift="1"]')
          break
        case 'mapa': {
          const to = R.ways(run).sort((a, b) => Number(run.map[b].k === 'server') - Number(run.map[a].k === 'server') || a - b)[visited.length % 2 ? 0 : R.ways(run).length - 1]
          visited.push(run.map[to].k)
          await decide(page, `[data-stop="${to}"]`)
          await page.waitForFunction(([key, id]) => JSON.parse(localStorage.getItem(key)).run?.at === id, ['ghostline.v6', to])
          break
        }
        case 'ponor':
          console.log(`  line ${run.act}, ${run.dive.boss || run.map[run.at].k}: ${await play(page, state)} moves agreed, ${backs} taken back so far`)
          break
        case 'odmena': {
          if (run.reward.scripts.length && run.scripts.length < R.slots(run)) await press(page, '.stop-screen [data-script]')
          else if (run.reward.one && run.reward.mods.length) await press(page, '.stop-screen [data-mod]')
          else if (run.reward.cards) {
            const c = run.reward.cards.slice().sort((a, b) => taste(run, b) - taste(run, a))[0]
            await decide(page, `.stop-screen [data-pick="${c.k}"]`)
          } else await press(page, '[data-go=depart]')
          break
        }
        case 'trh': {
          const i = run.shop.cards.findIndex((c) => !c.sold && c.price <= run.money)
          if (i >= 0) await decide(page, `[data-buy="card${i}"]`)
          else await press(page, '[data-go=depart]')
          break
        }
        case 'utociste':
          await press(page, run.rested?.length ? '[data-go=depart]' : run.stopa > 30 ? '[data-rest=spat]' : '[data-rest=vylepsit]')
          break
        case 'nalez':
          await press(page, run.finds?.length ? `.stop-screen [data-mod="${run.finds[0]}"]` : '[data-go=depart]')
          break
        case 'depo': {
          const { deck, press: lis } = run
          const pair = lis.made ? undefined : deck.flatMap((a, i) => deck.slice(i + 1).map((b) => [a, b])).find(([a, b]) => R.matches(run, a.id).includes(b.id))
          if (!pair) await press(page, '[data-go=depart]')
          else {
            // Copies of one program share one ticket, the first of them stands for all.
            for (const c of pair) await press(page, `[data-weld="${c.k}"]:not([aria-disabled=true])`)
            await press(page, '[data-go=press]')
            await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).run?.press?.made, KEY)
          }
          break
        }
        case 'vysilani': {
          const answers = page.locator('[data-answer]:not(:disabled)')
          if (await answers.count()) await press(page, '[data-answer]:not(:disabled)')
          else {
            // The caller is still speaking.
            await page.locator('.stop-screen').click({ position: { x: 5, y: 300 } })
            if (await page.locator('[data-go=depart]').count()) await press(page, '[data-go=depart]')
          }
          break
        }
        case 'konec':
          if (run.finale) {
            await press(page, '[data-end]')
            for (let i = 0; i < 40 && !(await page.locator('[data-go=after]').count()); i++) await page.waitForTimeout(250)
            await press(page, '[data-go=after]')
          }
          break
      }
      state = await read(page)
    }
    if (!state.run) {
      await page.locator('[data-go=again]').waitFor()
      assert.equal(state.meta.rides, 1)
      console.log(`  the ride ended, ${state.meta.log[0].won ? 'arrived' : 'found by ' + state.meta.log[0].killer}, score ${state.meta.log[0].score}`)
    }
    console.log(`  stops: ${visited.join(', ')}`)
    // A long fight can take all the time there is, that is not the same as standing still.
    assert.ok(visited.length >= Math.min(limit, 3) || !state.run || Date.now() - began >= budget, 'the ride got stuck')
    assert.deepEqual(errors, [])
    await context.close()
  })
await browser.close()
done()
