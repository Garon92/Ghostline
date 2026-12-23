// The icon of the installed game, the station clock which never leaves three o'clock, and the picture which goes with a shared link.
// node tools/art/icon.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const at = (path) => fileURLToPath(new URL('../../' + path, import.meta.url))
const city = `data:image/webp;base64,${readFileSync(at('public/art/neon.webp')).toString('base64')}`
/** `part` is how much of the picture the clock takes. Android cuts its icons, so one version keeps more space around. */
const page = (size, part) => `<!doctype html><style>
  body { margin: 0; width: ${size}px; height: ${size}px; overflow: hidden; background: #04090c }
  .city { position: absolute; inset: -12%; background: url(${city}) 74% 40% / auto 190%; filter: blur(${size * 0.012}px) saturate(1.25) brightness(1.25) }
  .city::after { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at 50% 46%, transparent 30%, rgba(2, 6, 9, 0.82) 74%) }
  svg { position: absolute; inset: 0; margin: auto; width: ${part * 100}%; height: ${part * 100}%; overflow: visible;
    filter: drop-shadow(0 ${size * 0.02}px ${size * 0.03}px rgba(0, 0, 0, 0.7)) drop-shadow(0 0 ${size * 0.06}px rgba(120, 240, 225, 0.75)) }
</style><div class="city"></div><svg viewBox="0 0 120 120">
  <defs><radialGradient id="f" cx="0.42" cy="0.34" r="0.75"><stop offset="0" stop-color="#ffffff"/><stop offset="0.7" stop-color="#e9f4f1"/><stop offset="1" stop-color="#a9c6c3"/></radialGradient></defs>
  <circle cx="60" cy="60" r="59" fill="#0a1216"/><circle cx="60" cy="60" r="57" fill="none" stroke="#33454c" stroke-width="1.6"/>
  <circle cx="60" cy="60" r="51.5" fill="url(#f)"/>
  ${Array.from({ length: 12 }, (_, i) => `<line x1="60" y1="12.5" x2="60" y2="${i % 3 ? 21 : 26}" stroke="#0b1418" stroke-width="${i % 3 ? 4 : 6}" transform="rotate(${i * 30} 60 60)"/>`).join('')}
  <line x1="50" y1="60" x2="90" y2="60" stroke="#0b1418" stroke-width="8.4"/>
  <line x1="60" y1="71" x2="60" y2="17" stroke="#0b1418" stroke-width="6.6"/>
  <path d="M57.6 81h4.8l-1-21-.5-42h-1.8l-.5 42z" fill="#ff4334" transform="rotate(40 60 60)"/>
  <circle cx="60" cy="60" r="5.4" fill="#ff4334"/>
</svg>`

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined })
for (const [name, size, part] of [
  ['icon-512', 512, 0.86],
  ['icon-192', 192, 0.86],
  ['icon-mask', 512, 0.66],
  ['icon-touch', 180, 0.84],
]) {
  const tab = await browser.newPage({ viewport: { width: size, height: size } })
  await tab.setContent(page(size, part), { waitUntil: 'load' })
  await tab.waitForTimeout(200)
  await tab.screenshot({ path: at(`public/${name}.png`) })
  await tab.close()
}
const font = readFileSync(at('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2')).toString('base64')
const more = readFileSync(at('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-ext-500-normal.woff2')).toString('base64')
const plain = readFileSync(at('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2')).toString('base64')
const cover = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await cover.setContent(
  `<!doctype html><style>
  @font-face { font-family: S; font-weight: 700; src: url(data:font/woff2;base64,${font}) }
  @font-face { font-family: S; font-weight: 500; src: url(data:font/woff2;base64,${plain}) }
  @font-face { font-family: X; font-weight: 500; src: url(data:font/woff2;base64,${more}) }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #04090c url(${city}) 50% 62% / cover; font-family: S, X; color: #eafffb }
  body::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(2, 7, 10, 0.86), rgba(2, 7, 10, 0.35) 46%, transparent 70%) }
  h1 { position: absolute; left: 72px; top: 190px; margin: 0; font: 700 164px/1 S; letter-spacing: 0.01em; text-shadow: 0 0 34px rgba(80, 240, 220, 0.75), 0 0 90px rgba(53, 214, 195, 0.6) }
  p { position: absolute; left: 78px; top: 366px; margin: 0; font: 500 40px/1.2 S, X; color: #d6ebe9 }
  svg { position: absolute; right: 78px; top: 62px; width: 210px; height: 210px; overflow: visible; filter: drop-shadow(0 0 26px rgba(120, 240, 225, 0.55)) }
</style><h1>GHOSTLINE</h1><p>Noční linka, která není na žádné mapě</p>${page(100, 1).match(/<svg[\s\S]*<\/svg>/)[0]}`,
  { waitUntil: 'load' },
)
await cover.waitForTimeout(400)
await cover.screenshot({ path: at('public/cover.jpg'), type: 'jpeg', quality: 80 })
await browser.close()
