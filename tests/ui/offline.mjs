// The built game without a signal. It brings its own server, so the signal can be lost at any moment, and a second version
// of the game, so an update can come whole, by halves or not at all.
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { seal } from '../../tools/offline/seal.ts'
import { check, done, launch, press, read } from './kit.mjs'

const dist = fileURLToPath(new URL('../../dist', import.meta.url))
const kinds = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
let root = dist
let signal = 'good'
let known = new Set()
const server = createServer((req, res) => {
  if (signal === 'none') return void req.socket.destroy()
  const path = new URL(req.url, 'http://x').pathname.replace(/^\/Ghostline\//, '') || 'index.html'
  if (signal === 'silent') return
  if (signal === 'half' && path.startsWith('assets/') && !known.has(path)) return void res.writeHead(503).end()
  const file = join(root, path)
  if (!existsSync(file)) return void res.writeHead(404).end()
  // The same as the published page: everything may be reused for ten minutes.
  res.writeHead(200, { 'content-type': kinds[extname(path)] ?? 'text/plain', 'cache-control': 'max-age=600' }).end(readFileSync(file))
})
await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
const at = `http://127.0.0.1:${server.address().port}/Ghostline/`
const { browser, window } = await launch()

/** Waits until every file of the version which the server has now lies on the device, and nothing else does. */
async function stored(page) {
  const look = async () => {
    const reg = await navigator.serviceWorker.getRegistration()
    if (!reg?.active || reg.waiting || reg.installing) return 'no worker yet'
    const list = JSON.parse(/new Map\((\[\[.*?\]\])\)/.exec(await (await fetch('./sw.js', { cache: 'no-store' })).text())[1])
    const have = (await (await caches.open('ghostline')).keys()).map((r) => r.url)
    const missing = list.filter(([path, print]) => !have.some((url) => url.endsWith(`/${path}?${print}`)))
    return missing.length || list.length !== have.length ? `${missing.length} files missing, ${have.length} of ${list.length} there` : ''
  }
  let problem
  for (let i = 0; i < 80 && (problem = await page.evaluate(look)); i++) await page.waitForTimeout(500)
  assert.equal(problem, '')
}

await check('The game starts and plays without a signal, a new version comes whole or not at all', async () => {
  assert.ok(existsSync(join(dist, 'sw.js')), 'run npm run build first')
  const { page, errors, context } = await window({ query: '?gfx=0', at, settle: true })
  await stored(page)

  signal = 'none'
  await page.reload()
  await press(page, '[data-go=board]')
  await page.locator('[data-go=end]').waitFor()
  const state = await read(page)
  // Every picture on the screen came from the device.
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth))
  const asked = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.responseStatus >= 400).map((e) => e.name))
  assert.deepEqual(asked, [])
  // Without a signal the browser itself still asks for the worker and for the card of the installed game.
  assert.deepEqual(errors.filter((e) => !/sw\.js|manifest\.webmanifest|network connection was lost/.test(e)), [])

  const dir = mkdtempSync(join(tmpdir(), 'ghostline-'))
  try {
    // The next version: another title and another name of the main script.
    cpSync(dist, dir, { recursive: true })
    const main = /assets\/(index-[\w-]+)\.js/.exec(readFileSync(join(dist, 'index.html'), 'utf8'))[1]
    known = new Set(readdirSync(join(dist, 'assets')).map((f) => 'assets/' + f))
    cpSync(join(dir, 'assets', main + '.js'), join(dir, 'assets', 'index-next.js'))
    rmSync(join(dir, 'assets', main + '.js'))
    for (const f of ['index.html', ...readdirSync(join(dir, 'assets')).filter((f) => f.endsWith('.js')).map((f) => 'assets/' + f)]) {
      const text = readFileSync(join(dir, f), 'utf8')
      writeFileSync(join(dir, f), text.replaceAll(main + '.js', 'index-next.js').replace('<title>Ghostline', '<title>Ghostline 2'))
    }
    seal(dir)
    root = dir

    signal = 'half'
    await page.reload()
    await page.locator('[data-go=resume]').waitFor()
    assert.equal(await page.title(), 'Ghostline')

    signal = 'silent'
    await page.reload()
    await page.locator('[data-go=resume]').waitFor()
    assert.equal(await page.title(), 'Ghostline')

    signal = 'good'
    server.closeAllConnections()
    await page.reload()
    await page.locator('[data-go=resume]').waitFor()
    assert.equal(await page.title(), 'Ghostline 2', 'a new version starts at once')
    await stored(page)

    signal = 'none'
    await page.reload()
    await press(page, '[data-go=resume]')
    await page.locator('[data-go=end]').waitFor()
    assert.equal(await page.title(), 'Ghostline 2')
    assert.equal((await read(page)).run.seed, state.run.seed)
  } finally {
    rmSync(dir, { recursive: true })
  }
  await context.close()
})
await browser.close()
server.closeAllConnections()
server.close()
done()
