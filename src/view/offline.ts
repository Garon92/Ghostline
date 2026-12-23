// After the first visit the whole game stays on the device, see tools/offline. It then starts without a signal
// and can be installed like any other app.

interface Offer extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}
let offer: Offer | undefined
const listeners = new Set<() => void>()
const tell = () => {
  for (const f of listeners) f()
}
/** Runs as an app of its own, not as a page in a browser. */
export const installed = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true
/** What the player can do to get the game out of the browser: press a button, follow a hint, or nothing. */
export function installable(): 'ask' | 'ios' | 'mac' | '' {
  if (installed()) return ''
  if (offer) return 'ask'
  const { userAgent, maxTouchPoints } = navigator
  if (/iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'ios'
  return /Macintosh.*Version\/1[7-9]|Macintosh.*Version\/[2-9]\d/.test(userAgent) && !/Chrome|Firefox/.test(userAgent) ? 'mac' : ''
}
export const onOffer = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export async function install() {
  const asked = offer
  offer = undefined
  await asked?.prompt().catch(() => {})
  tell()
}
async function keep() {
  try {
    const reg = await navigator.serviceWorker.register('./sw.js')
    // A tab which is never closed would keep the old copy for ever. This page runs the new version already, so it can take over.
    const ready = () => reg?.waiting?.postMessage(import.meta.url)
    reg?.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', ready))
    ready()
    // A browser may tidy up what nobody has used for a while. An app of its own is asked to be left alone.
    if (installed()) await navigator.storage?.persist?.()
  } catch {
    // The game goes on, it only needs a signal the next time.
  }
}
export function takeAlong() {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    offer = e as Offer
    tell()
  })
  addEventListener('appinstalled', () => {
    offer = undefined
    tell()
  })
  const { connection } = navigator as { connection?: { saveData?: boolean } }
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || connection?.saveData) return
  // The first screen and its pictures go first.
  setTimeout(keep, 5000)
}
