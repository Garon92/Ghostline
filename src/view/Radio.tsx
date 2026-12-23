import { useEffect, useState } from 'react'
import { complete, forecast, locked, minutes, redLine, source, trapped, type Dive } from '../core/index.ts'
import type { Run } from '../core/run.ts'
import { lessons } from '../world/story.ts'
import { Face } from './bits'
import { Icon } from './icons'
import { announce, bump, game, set } from './store.ts'

// Koi talks the first dive through. A step disappears by itself once it is done. What the dive is about goes
// first, so somebody who runs to the core without a single program hears about the core as well.
const order = ['skok', 'zamer', 'odpoj', 'stahni', 'jadro', 'program', 'tah']
const fits: Record<string, (d: Dive) => boolean> = {
  skok: (d) => !d.sum.skoky,
  zamer: (d) => d.sum.skoky > 0 && d.turn === 1,
  program: (d) => d.sum.skoky > 0 && !d.sum.programy,
  tah: (d) => d.turn === 1 && (d.sum.programy > 0 || !d.takty),
  jadro: (d) => d.turn > 1 && d.goal.k === 'jadro' && !d.goal.done && source(d)?.k !== 'jadro',
  stahni: (d) => d.goal.k === 'jadro' && !d.goal.done && source(d)?.k === 'jadro',
  odpoj: (d) => complete(d),
}
/** Rules which show up later. Each of them is explained once, when it matters for the first time. */
const later: [string, (d: Dive) => boolean][] = [
  ['clovek', (d) => d.goal.k === 'pasazer' && !d.goal.done],
  ['klice', (d) => locked(d)],
  ['posel', (d) => d.goal.k === 'posel' && !complete(d)],
  ['posila', (d) => d.next.length > 0],
  ['minuty', (d) => complete(d) && minutes(d) > 0],
  ['cara', (d) => d.turn > 2 && redLine(d) - d.poplach === 1 && !complete(d)],
  ['utek', (d) => !d.boss && !complete(d) && !trapped(d) && d.stopa + forecast(d).n > 74],
  ['hodiny', (d) => !d.boss && d.turn === 1],
  ['sazka', (d) => !!d.bet && d.turn < 4],
  ['zpet', (d) => d.sum.skoky + d.sum.programy > 1],
]
const key = (k: string) => 'lekce:' + k
/** Some steps can be only read, the others wait for the deed. */
const read = ['zamer', 'jadro', 'odpoj']

export function Radio({ d, run, busy }: { d: Dive; run: Run; busy: boolean }) {
  const { meta } = game.save
  const [shown, setShown] = useState('')
  const [folded, setFolded] = useState('')
  const done = (k: string) => meta.told.includes(key(k))
  const learning = !meta.rides && run.stats.dives === 0 && !d.boss
  const basic = learning ? order.find((k) => !done(k) && fits[k](d)) : undefined
  // One new thing in a dive is enough, more of them would only be in the way.
  const [first, setFirst] = useState('')
  const extra = basic || (learning && d.turn < 3) ? undefined : later.find(([k, f]) => !done(k) && (!first || first === k) && f(d))?.[0]
  const now = basic ?? extra
  useEffect(() => {
    if (extra && !first) {
      setFirst(extra)
      setFolded(extra)
    }
  }, [extra, first])
  // A step whose moment has passed counts as learned. One which only gave way to another comes back.
  useEffect(() => {
    if (!learning) return
    let changed = false
    for (const k of order) {
      const over = k === shown && now !== k && !fits[k](d)
      if (over && !done(k)) {
        meta.told.push(key(k))
        changed = true
      }
    }
    if (now && now !== shown) setShown(now)
    if (changed) bump()
  })
  useEffect(() => {
    document.documentElement.dataset.lesson = now ?? ''
    return () => void delete document.documentElement.dataset.lesson
  }, [now])
  if (!now || busy) return null
  const l = lessons[now]
  // The labels in the network have to know where it lies.
  const fold = (k: string) => {
    setFolded(k)
    bump()
  }
  if (folded === now)
    return (
      <button className="radio folded" onClick={() => fold('')} style={{ '--m': d.mods.length } as React.CSSProperties}>
        <Icon name="AudioLines" size={14} />
        {l.title}
      </button>
    )
  return (
    <aside className="radio" key={now} aria-live="polite">
      <Face who="koi" size={54} />
      <div>
        <small>
          <Icon name="AudioLines" size={12} /> Koi · kanál 7
        </small>
        <b>{l.title}</b>
        <p className="long">{l.text}</p>
        <p className="short">{l.short}</p>
        <div className="row">
          {now === extra || read.includes(now) ? (
            <button
              className="link"
              onClick={() => {
                meta.told.push(key(now))
                announce()
              }}
            >
              Rozumím
            </button>
          ) : (
            <button className="link fold" onClick={() => fold(now)}>
              Rozumím
            </button>
          )}
          <button className="link dim" onClick={() => set({ hints: false })}>
            Bez rad
          </button>
        </div>
      </div>
    </aside>
  )
}
