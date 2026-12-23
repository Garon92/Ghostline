// Keeps the whole game on the device, so it starts and plays without a signal too.
// The build writes the list of files with their fingerprints in the place of FILES, see seal.ts.
const files = new Map(FILES)
const CACHE = 'ghostline'
const PATIENCE = 3500
const home = new URL('./', self.location).href
/** Every file is kept under its name and its fingerprint, so two versions can live side by side for a while. */
const key = (path) => `${home}${path}?${files.get(path)}`
const print = async (body) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('')

/** Downloads only what has changed since the last version. What came before the signal was lost stays for the next try. */
async function fill() {
  const cache = await caches.open(CACHE)
  const have = new Set((await cache.keys()).map((r) => r.url))
  const rest = [...files.keys()].filter((path) => !have.has(key(path)))
  const queue = async () => {
    for (let path; (path = rest.shift()); ) {
      const r = await fetch(home + path, { cache: 'no-cache' })
      const body = await r.arrayBuffer()
      // Shortly after a release the server may still send an older file of the same name.
      if (!r.ok || (await print(body)) !== files.get(path)) throw new Error(`${path} is not there yet`)
      await cache.put(key(path), new Response(body, { headers: { 'content-type': r.headers.get('content-type') ?? '' } }))
    }
  }
  await Promise.all([queue(), queue(), queue(), queue()])
}
async function tidy() {
  const cache = await caches.open(CACHE)
  const mine = new Set([...files.keys()].map(key))
  await Promise.all((await cache.keys()).filter((r) => !mine.has(r.url)).map((r) => cache.delete(r)))
  await self.clients.claim()
}
const kept = async (path) => (files.has(path) ? (await caches.open(CACHE)).match(key(path)) : undefined)

/** The page from the server, but only when everything it needs for its start has come as well. */
async function newest() {
  const page = await fetch(home, { cache: 'no-cache' })
  if (!page.ok || page.redirected) throw new Error('Nobody is there')
  const parts = (await page.clone().text()).match(/assets\/[^"'?#]+/g) ?? []
  const all = await Promise.all(parts.filter((path) => !files.has(path)).map((path) => fetch(home + path)))
  if (all.some((r) => !r.ok)) throw new Error('Only a half of it is there')
  return page
}
/** The newest version where there is a signal. After a moment of silence the one which is kept here starts instead. */
async function start() {
  const old = await kept('index.html')
  const fresh = newest()
  if (!old) return fresh.catch(() => fetch(home))
  return Promise.race([fresh, new Promise((done) => setTimeout(done, PATIENCE, old))]).catch(() => old)
}

self.addEventListener('install', (e) => e.waitUntil(fill()))
self.addEventListener('activate', (e) => e.waitUntil(tidy()))
self.addEventListener('fetch', (e) => {
  const { method, mode, url } = e.request
  if (method !== 'GET' || !url.startsWith(home)) return
  const path = url.slice(home.length).split(/[?#]/)[0]
  if (mode === 'navigate') {
    if (!path || path === 'index.html') e.respondWith(start())
  } else if (files.has(path)) e.respondWith(kept(path).then((r) => r ?? fetch(e.request)))
})
// A page which already runs this very version has no reason to wait until everybody leaves.
self.addEventListener('message', (e) => {
  if (files.has(String(e.data).slice(home.length))) self.skipWaiting()
})
