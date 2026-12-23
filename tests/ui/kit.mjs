// Shared tools of the browser tests. They only use what a player has: the page, the mouse and the saved game.
import * as engines from 'playwright'
import * as run from '../../src/core/run.ts'
import * as meta from '../../src/core/meta.ts'
import * as core from '../../src/core/index.ts'

export { run, meta, core }
export const base = process.env.BASE_URL ?? 'http://127.0.0.1:4173/'
export const KEY = 'ghostline.v6'
const patience = Number(process.env.UI_TIMEOUT ?? 12000)
export const settings = { sound: true, mix: { master: 76, music: 72, city: 54, fx: 84, ui: 58 }, speed: 2, gfx: 'usporna', still: true, hints: false }
export const save = (patch = {}) => ({ v: 6, meta: { ...meta.freshMeta(), ...patch.meta }, run: patch.run, settings: { ...settings, ...patch.settings } })

const engine = process.env.BROWSER ?? 'chromium'

/** Scenes need WebGL, without them the page paints many times faster on a machine with no graphics card.
    BROWSER=webkit or firefox tries another engine, BROWSER_PATH says where it is when Playwright does not know. */
export async function launch(scenes = false) {
  const args = process.env.BROWSER_ARGS?.split(' ') ?? (scenes ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu'])
  const browser = await engines[engine].launch(engine === 'chromium' ? { channel: process.env.BROWSER_CHANNEL || undefined, args } : { executablePath: process.env.BROWSER_PATH || undefined })
  return {
    browser,
    /** A clean window with its own storage. Anything the page complains about ends up in `errors`. Only the test of offline
        play lets the game settle on the device, everywhere else every request has to reach the server. */
    async window({ size = [1440, 860], state, query = '', touch = false, moving = false, at = base, settle = false } = {}) {
      const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: touch, ...(engine !== 'firefox' && { isMobile: touch }), reducedMotion: moving ? 'no-preference' : 'reduce', serviceWorkers: settle ? 'allow' : 'block' })
      context.setDefaultTimeout(patience)
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push('page: ' + e.message))
      page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
      page.on('requestfailed', (r) => !/ABORTED|cancel/i.test(r.failure()?.errorText ?? '') && errors.push('request: ' + r.url()))
      // A page on its way out cancels the code it was still loading, and some browsers call that an error.
      page.on('framenavigated', () => errors.splice(0, errors.length, ...errors.filter((e) => !/import/i.test(e))))
      if (state) await page.addInitScript(([key, text]) => void (localStorage.getItem(key) ?? localStorage.setItem(key, text)), [KEY, JSON.stringify(state)])
      await page.goto(at + query, { waitUntil: 'domcontentloaded' })
      await page.locator('.app').waitFor()
      return { context, page, errors }
    },
  }
}
/** The game as it was last written to the storage. The write waits for a quarter of a second of peace. */
export async function read(page) {
  await page.waitForTimeout(300)
  return JSON.parse(await page.evaluate((key) => localStorage.getItem(key), KEY))
}
/** Puts another saved game (or any text) into an open window. */
export async function load(page, state) {
  const text = typeof state === 'string' ? state : JSON.stringify(state)
  // The game writes its own state when the page goes away, so this has to come after it. The engine of Safari sometimes
  // loses the very first thing written that late.
  for (let i = 0; i < 4; i++) {
    await page.evaluate(([key, value]) => window.addEventListener('pagehide', () => localStorage.setItem(key, value)), [KEY, text])
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.app').waitFor()
    if (await page.evaluate((key) => localStorage.getItem(key) !== null, KEY)) return
  }
}
/** Clicks or taps like a person: only where the thing is really visible and nothing covers it. Cards in a hand may show just
    their edge. Says whether it was a finger. */
export async function press(page, selector, edge = false) {
  const target = page.locator(selector)
  // The picture of a thing and its button share a key and the flat drawing does not have all the pictures.
  await page.locator(`${selector} >> visible=true`).first().waitFor()
  // A figure and its label mean the same thing. Whichever of them is free gets the click.
  const look = () =>
    target.evaluateAll((all, edge) => {
      let first
      for (const el of all) {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        const r = el.getBoundingClientRect()
        const at = (across, down) => {
          const x = r.left + r.width * across
          const y = r.top + r.height * down
          let problem = ''
          if (el.disabled) problem = 'disabled'
          else if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) problem = `outside of the window at ${Math.round(x)}, ${Math.round(y)}`
          else {
            const top = document.elementFromPoint(x, y)
            // A label of the next node may reach over this one, a tap still belongs to the nearest one.
            const next = el.matches('.spot') && top?.closest('.spot-tags')
            if (!next && (!top || !(el.contains(top) || top.contains(el)))) problem = `covered by ${top?.outerHTML.slice(0, 120)}`
          }
          return { x, y, problem, finger: matchMedia('(hover: none)').matches }
        }
        const tries = edge ? [at(0.5, 0.5), at(0.5, 0.2), at(0.2, 0.3), at(0.1, 0.3), at(0.9, 0.3)] : [at(0.5, 0.5)]
        const good = tries.find((t) => !t.problem)
        if (good) return good
        first ??= tries[0]
      }
      return first
    }, edge)
  // Things may still be flying in, so a problem gets a little time to go away and the thing itself a moment to settle down.
  let at = await look()
  for (let i = 0; i < 12; i++) {
    const before = at
    if (at.problem) await page.waitForTimeout(150)
    else await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    at = await look()
    if (!at.problem && Math.hypot(at.x - before.x, at.y - before.y) < 2) break
  }
  if (at.problem) {
    await shoot(page, 'problem')
    throw new Error(`${selector} is ${at.problem}`)
  }
  if (!at.finger) await page.mouse.click(at.x, at.y)
  else {
    // The finger goes up only after the page has noticed it, so on a busy computer it may stay down too long and the game
    // rightly takes that for a long press, which only explains things. Then the tap is repeated.
    await page.evaluate(() => {
      let down = 0
      window.held = 0
      addEventListener('pointerdown', (e) => (down = e.timeStamp), { capture: true, once: true })
      addEventListener('pointerup', (e) => (window.held = e.timeStamp - down), { capture: true, once: true })
    })
    await page.touchscreen.tap(at.x, at.y)
    if ((await page.evaluate(() => window.held)) >= 380) await page.touchscreen.tap(at.x, at.y)
  }
  return at.finger
}
/** The first tap of a finger explains and the second one does it, a mouse has explained already on the way.
    A lifted program explains itself in a strip, so the second tap goes there. */
export async function decide(page, selector, edge) {
  if (!(await press(page, selector, edge))) return
  const strip = '[data-go=aim]'
  await press(page, (await page.locator(strip).isVisible()) ? strip : selector, edge)
}
/** Pictures for a person to look at, only when SHOTS names a folder. */
export async function shoot(page, name) {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.jpg`, type: 'jpeg', quality: 82 }).catch(() => {})
}
/** Everything which sticks out of the window or of its own box. */
export const spills = (page) =>
  page.evaluate(() => {
    const out = []
    const seen = (el) => {
      const s = getComputedStyle(el)
      return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('the page scrolls sideways')
    if (scrollY || document.querySelector('.app').scrollTop) out.push('the whole screen has moved')
    for (const el of document.querySelectorAll('.app button, .app h1, .app h2, .app h3, .app p, .app small, .app b')) {
      if (!seen(el) || el.closest('[aria-hidden=true], .pin, .hand, .tabs, .train-box, .wipe')) continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      if (r.left < -1.5 || r.right > innerWidth + 1.5) out.push(`sticks out sideways: ${el.className || el.tagName} "${el.textContent.slice(0, 40)}"`)
      const box = el.closest('button')
      if (box && box !== el) {
        const b = box.getBoundingClientRect()
        if (r.right > b.right + 2 || r.bottom > b.bottom + 2 || r.left < b.left - 2 || r.top < b.top - 2) out.push(`leaves its button: "${el.textContent.slice(0, 40)}"`)
      }
    }
    return [...new Set(out)]
  })
let failed = 0
/** CHECK=films runs only the checks with that word in their names, so parts of a suite can run side by side. */
const wanted = process.env.CHECK && new RegExp(process.env.CHECK, 'i')
/** One named check. A failure is reported and the rest goes on. */
export async function check(name, body) {
  if (wanted && !wanted.test(name)) return
  const t = Date.now()
  try {
    await body()
    console.log(`✔ ${name} (${Date.now() - t} ms)`)
  } catch (e) {
    failed++
    console.log(`✖ ${name}\n  ${e.stack?.split('\n').slice(0, 16).join('\n  ')}`)
  }
}
export function done() {
  if (failed) {
    console.log(`${failed} failed`)
    process.exitCode = 1
  }
}
