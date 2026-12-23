import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MODS, count } from '../core/index.ts'
import { canLight, light, milestones, stampAll, stamps as allStamps } from '../core/meta.ts'
import { cue } from '../audio/sound.ts'
import type { CityView } from '../gfx/flat.ts'
import { districtBy, districts, lines } from '../world/districts.ts'
import { echoes } from '../world/echoes.ts'
import { useCity } from './backdrop'
import { Bullet, CardChip, Counting, ModTip, tipFor } from './bits'
import { Icon } from './icons'
import { bump, game, go, say, useGame } from './store.ts'

// Three lines wind through the whole city and end where the signal does.
const order = [
  ['posta', 'smycka', 'jasan', 'pasaz', 'hotel', 'nemocnice', 'kino', 'doky', 'kotel', 'linka'],
  ['skleniky', 'letiste', 'eon', 'sutura', 'archiv', 'klinika', 'veze', 'pole', 'hreben', 'katedrala'],
  ['prehrada', 'hute', 'poplach', 'sachta', 'stiny', 'namesti', 'potopa', 'mury', 'konec'],
]
const wave = (i: number, k: number) => Math.sin(i * 1.9 + k * 2.1) * 0.62 + Math.sin(i * 0.7 + k) * 0.4
function plan(portrait: boolean) {
  const stops: { id: string; x: number; z: number; color: string }[] = []
  const rails: { a: number; b: number; color: string }[] = []
  order.forEach((ids, l) => {
    const n = ids.length
    ids.forEach((id, i) => {
      const k = (i / (n - 1) - 0.5) * (l % 2 ? -1 : 1)
      const along = k * (portrait ? 15.5 : 22)
      const side = (l === 0 ? 1 : l === 1 ? 0 : -1) * (portrait ? 3.2 : 4.5) + wave(i, l)
      stops.push({ id, color: lines[l].color, ...(portrait ? { x: side, z: -along } : { x: along, z: side }) })
      if (i) rails.push({ a: stops.length - 2, b: stops.length - 1, color: lines[l].color })
      else if (l) rails.push({ a: stops.length - 2, b: stops.length - 1, color: '#6d838c' })
    })
  })
  return { stops, rails }
}
const portraitNow = () => innerWidth / innerHeight < 0.95

export function City() {
  const g = useGame()
  const { meta, settings } = g.save
  const [portrait, setPortrait] = useState(portraitNow)
  const [at, setAt] = useState(() => {
    const ready = districts.filter((d) => !canLight(meta, d.id))
    return (ready[0] ?? districts.find((d) => meta.seen.includes(d.id)) ?? districtBy('smycka')).id
  })
  const [now, setNow] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const p = plan(portrait)
  useEffect(() => {
    const f = () => setPortrait(portraitNow())
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  const [city, paper] = useCity(
    {
      stops: p.stops.map((s) => ({ ...s, lit: meta.lit.includes(s.id) ? 1 : 0 })),
      rails: p.rails,
      seed: 2590,
      color: '#5fc9d8',
      still: settings.still,
      portrait,
      wide: portrait ? 5.5 : 12.5,
      deep: portrait ? 9.5 : 6.6,
    },
    [portrait],
  )
  useLayoutEffect(() => {
    if (!city) return
    const fit = () => {
      const top = box.current!.querySelector('.page-top')!.getBoundingClientRect().bottom
      const card = box.current!.querySelector('.district')!.getBoundingClientRect()
      const side = !portrait && (innerWidth > 1160 || innerHeight <= 480)
      city.setInset({ top: top + 30, bottom: side ? 66 : innerHeight - card.top + 50, left: 26, right: side ? innerWidth - card.left + 24 : 26 })
      if (portrait) city.frame(0, 0, 4.7, 8.6, true)
      else city.frame(0, 0, 11.6, 5.6, true)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [city, portrait])
  useEffect(() => {
    if (!city) return
    p.stops.forEach((s, i) => {
      const lit = meta.lit.includes(s.id)
      city.light(i, s.id === at ? 1.7 : !canLight(meta, s.id) ? 0.75 : lit ? 0.35 : 0, lit ? '#ffd68a' : meta.seen.includes(s.id) ? s.color : '#4c5d65')
      city.shine(i, lit ? 1 : 0)
    })
    p.rails.forEach((r, i) => city.rail(i, meta.lit.includes(p.stops[r.a].id) && meta.lit.includes(p.stops[r.b].id) ? 'done' : 'plain'))
  })
  const d = districtBy(at)
  const lit = meta.lit.includes(at)
  const seen = meta.seen.includes(at)
  const problem = canLight(meta, at)
  const next = milestones.find((m) => m.at > meta.lit.length)
  const turnOn = () => {
    const err = light(meta, at)
    if (err) return say(err)
    cue('light')
    setNow(at)
    for (const id of stampAll(meta)) say('Razítko: ' + allStamps.find((s) => s.id === id)!.name, false)
    const reached = milestones.find((m) => m.at === meta.lit.length)
    if (reached) setTimeout(() => say(reached.text, false), 1200)
    bump()
  }
  return (
    <section className={'city-screen ' + (portrait ? 'portrait' : '')} ref={box} style={{ '--line': lines[d.act - 1].color } as React.CSSProperties}>
      <canvas className="flat-net" ref={paper} aria-hidden />
      <header className="page-top">
        <button className="btn" onClick={() => go('hub')}>
          <Icon name="ArrowLeft" /> Zpět
        </button>
        <h1>Mapa města</h1>
        <div className="city-sum">
          <span className="coin mem">
            <Icon name="Sparkles" size={16} />
            <Counting n={meta.memories} />
          </span>
          <span className="coin">
            <Icon name="Lightbulb" size={16} />
            {meta.lit.length}/29
          </span>
        </div>
      </header>
      <nav className="stops" aria-label="Čtvrti">
        {city && p.stops.map((s, i) => (
          <Dot key={s.id} id={s.id} i={i} color={s.color} city={city} on={s.id === at} lit={meta.lit.includes(s.id)} seen={meta.seen.includes(s.id)} ready={!canLight(meta, s.id)} onPick={() => {
            cue('press')
            setAt(s.id)
            setNow('')
          }} />
        ))}
      </nav>
      <aside className={'district ' + (lit ? 'lit' : '')}>
        <header>
          <Bullet code={lines[d.act - 1].code} size={20} />
          <h2>{seen || lit ? d.name : 'Neznámá čtvrť'}</h2>
        </header>
        {seen || lit ? <p className="dim">{d.note}</p> : <p className="dim">Projeď touhle čtvrtí při jízdě na lince {lines[d.act - 1].code}. Pak ji půjde rozsvítit.</p>}
        {lit ? (
          <q className={'echo ' + (now === at ? 'fresh' : '')} key={at}>
            {echoes[at]}
          </q>
        ) : null}
        {(seen || lit) && (
          <div className="district-gain">
            <small>{lit ? 'Vrátilo se' : 'Se světlem se vrátí'}</small>
            <span className="chip-card modul" tabIndex={0} {...tipFor(() => <ModTip k={d.mod} />, 'left')}>
              <Icon name={MODS[d.mod].icon} size={15} />
              {MODS[d.mod].name}
            </span>
            {d.cards.map((k) => (
              <CardChip key={k} c={{ k, up: 0 }} />
            ))}
            <span className="chip-card">
              <Icon name="Shield" size={15} />
              5 krytí na začátku ponorů v&nbsp;téhle čtvrti
            </span>
          </div>
        )}
        {!lit && seen && (
          <button className="btn primary" disabled={!!problem} onClick={turnOn} data-go="light">
            <Icon name="Lightbulb" />
            <span>
              Rozsvítit
              <small>{count(d.cost, 'vzpomínka', 'vzpomínky', 'vzpomínek')}</small>
            </span>
          </button>
        )}
        {!lit && seen && problem && <p className="dim small">Máš {count(meta.memories, 'vzpomínku', 'vzpomínky', 'vzpomínek')}. Další přivezeš z&nbsp;příští jízdy.</p>}
        {next && (
          <p className="milestone">
            <Icon name="Gift" size={15} />
            <span>
              <b>{next.at}. světlo:</b> {next.text}
            </span>
          </p>
        )}
      </aside>
    </section>
  )
}
function Dot({ id, i, color, city, on, lit, seen, ready, onPick }: { id: string; i: number; color: string; city: CityView; on: boolean; lit: boolean; seen: boolean; ready: boolean; onPick: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => city.pin(ref.current!, i, 0), [city, i])
  return (
    <div className={`pin dot-pin ${on ? 'on' : ''} ${lit ? 'lit' : ''} ${seen ? '' : 'dark'} ${ready ? 'ready' : ''}`} ref={ref} style={{ '--c': color } as React.CSSProperties}>
      <button className="dot" onClick={onPick} data-district={id} aria-label={seen || lit ? districtBy(id).name + (lit ? ', svítí' : '') : 'Neznámá čtvrť'} />
      {(on || lit || ready) && <span className="stop-name">{seen || lit ? districtBy(id).name : '?'}</span>}
    </div>
  )
}
export const cityReady = () => {
  const m = game.save.meta
  return districts.some((d) => !canLight(m, d.id))
}
