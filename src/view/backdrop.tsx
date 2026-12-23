import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Engine, Place, Quality } from '../gfx/engine.ts'
import type { CityView, Plan } from '../gfx/flat.ts'
import { game, useGame } from './store.ts'

// One canvas lives behind every screen. Screens bring their own scene to it.
let engine: Engine | null = null
let answer: (e: Engine | null) => void
let ready = new Promise<Engine | null>((r) => (answer = r))
const flat = new URLSearchParams(location.search).get('gfx') === '0'
const root = document.documentElement

/** How many times the graphics card has left for good. The screen on display then draws itself again. */
let losses = 0
const watchers = new Set<() => void>()
const watch = (f: () => void) => {
  watchers.add(f)
  return () => void watchers.delete(f)
}
/** Without WebGL the game stays fully playable, only drawn in two dimensions. */
function giveUp() {
  root.classList.add('flat')
  root.classList.remove('lit')
  answer(null)
  if (!engine) return
  engine.dispose()
  engine = null
  ready = Promise.resolve(null)
  losses++
  watchers.forEach((f) => f())
}
const drawings = () => import('../gfx/flat.ts')
/** The code of all places comes before anybody needs it, so a weak signal or a new version on the server cannot stop a ride half way. */
const ahead = () => void Promise.allSettled([drawings(), import('../gfx/net.ts'), import('../gfx/city.ts'), import('../gfx/glass.ts')])

async function boot(canvas: HTMLCanvasElement, quality: Quality) {
  if (flat) return giveUp()
  try {
    const { Engine } = await import('../gfx/engine.ts')
    engine = new Engine(canvas, quality)
    engine.still = game.save.settings.still
    engine.onGone = giveUp
    answer(engine)
    setTimeout(ahead, 1200)
  } catch {
    giveUp()
  }
}
export function Backdrop() {
  const g = useGame()
  const ref = useRef<HTMLCanvasElement>(null)
  const { gfx, still } = g.save.settings
  useEffect(() => {
    if (!engine && ref.current) void boot(ref.current, gfx)
    // The engine is made once for the whole visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    engine?.setQuality(gfx)
    if (engine) engine.still = still
  }, [gfx, still])
  return <canvas id="gl" ref={ref} aria-hidden />
}

interface View<T> {
  show?(place: T, engine: Engine): void
  hide?(): void
  /** There is no scene, so the screen draws itself in two dimensions. */
  draw?(): Promise<unknown>
}
/** Shows a scene while the component lives. The builder may load its code first. */
export function usePlace<T extends Place>(build: () => Promise<T>, deps: unknown[], view: View<T> = {}) {
  const lost = useSyncExternalStore(watch, () => losses)
  const [, fail] = useState<never>()
  useEffect(() => {
    let mine: T | undefined
    let gone = false
    const start = async () => {
      const e = await ready
      if (gone) return
      if (e)
        try {
          const p = await build()
          if (gone) return p.dispose()
          mine = p
          e.show(p)
          view.show?.(p, e)
          return root.classList.add('lit')
        } catch (err) {
          console.error(err)
          // The last picture of another place must not stay behind this one.
          root.classList.remove('lit')
        }
      if (!gone) await view.draw?.()
    }
    start().catch((err) => {
      // Not even the drawing has arrived. The net under the whole game offers to load it again.
      if (!gone)
        fail(() => {
          throw err
        })
    })
    return () => {
      gone = true
      if (mine) engine?.clear(mine)
      view.hide?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, lost])
}
/** The city from above: a scene when there is WebGL, a drawing of the same plan on the returned canvas when there is none. */
export function useCity(plan: Plan, deps: unknown[]) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [city, setCity] = useState<CityView | null>(null)
  usePlace(
    async () => {
      const { CityScene } = await import('../gfx/city.ts')
      return new CityScene(plan)
    },
    deps,
    {
      show: (p) => setCity(p),
      hide: () => setCity(null),
      async draw() {
        const { FlatPlan } = await drawings()
        if (canvas.current) setCity(new FlatPlan(canvas.current, plan))
      },
    },
  )
  useEffect(() => () => city?.close?.(), [city])
  return [city, canvas] as const
}
