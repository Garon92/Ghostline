import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BETS, ICE, RULES, count, goalText } from '../core/index.ts'
import { COLS, COST, SWEEP, describe, leaps, site, travel, ways, type Run, type Station } from '../core/run.ts'
import { cue } from '../audio/sound.ts'
import type { CityView } from '../gfx/flat.ts'
import { districtBy, lineOf } from '../world/districts.ts'
import { guestBy } from '../world/guests.ts'
import { hackers } from '../world/hackers.ts'
import { bosses, styleAdvice } from '../world/story.ts'
import { useCity } from './backdrop'
import { Face } from './bits'
import { LawMeter, RideBar } from './Hud'
import { Icon } from './icons'
import { onTheWay } from './Film'
import { bump, game, play } from './store.ts'

export const kinds: Record<Station['k'], { name: string; icon: string; color: string; text: string }> = {
  server: { name: 'Server', icon: 'Server', color: '#d6e6ea', text: 'Ponor do sítě. Přinese peníze a\u00a0nový program.' },
  elita: { name: 'Hacker', icon: 'Skull', color: '#ff5a4f', text: 'Síť hlídá hacker. Když padne, vezmeš si modul, vylepšíš program a\u00a0stopa klesne.' },
  vysilani: { name: 'Vysílání', icon: 'RadioTower', color: '#8cc8ff', text: 'Někdo z\u00a0města volá. Odpovíš a\u00a0něco se změní.' },
  trh: { name: 'Noční trh', icon: 'ShoppingBag', color: '#ffcf6b', text: 'Programy, moduly a\u00a0skripty. A\u00a0taky někdo, kdo ti jeden program smaže.' },
  utociste: { name: 'Útočiště', icon: 'BedDouble', color: '#7fd96b', text: 'Vyspíš se a\u00a0stopa klesne, nebo si vylepšíš program.' },
  nalez: { name: 'Ztráty a\u00a0nálezy', icon: 'PackageOpen', color: '#ff9ad8', text: 'Dva zapomenuté moduly. Jeden si odneseš.' },
  depo: { name: 'Depo', icon: 'Combine', color: '#c79bff', text: 'Lis, ve kterém ze dvou programů bude jeden.' },
  boss: { name: 'Konečná', icon: 'Crown', color: '#ff5a4f', text: 'Poslední ponor na lince.' },
}
/** The thing which waits at the stop, as a picture. */
const looks: Record<string, string> = { trh: 'set/trh', utociste: 'set/utociste', nalez: 'set/nalez', vysilani: 'set/vysilani', depo: 'set/depo', jadro: 'net/jadro', vymaz: 'net/zaznam', prenos: 'net/rele', pasazer: 'net/spac', klice: 'net/sejf', posel: 'net/posel' }
/** What a won bet pays, readable from the map. */
const prize = (code: string) =>
  [
    [/^kc/, 'CircleDollarSign'],
    [/^mem/, 'Sparkles'],
    [/^min/, 'Clock3'],
    [/^s-/, 'Radar'],
    [/^up/, 'Wrench'],
    [/^del/, 'Eraser'],
    [/^m\d|^m:/, 'Cpu'],
    [/^x/, 'ScrollText'],
  ].find(([r]) => (r as RegExp).test(code))?.[1] as string | undefined
/** In an upright window the lanes go apart and the stops closer together, so that the plan fills the space which is really there. */
const spreadNow = () => {
  const phone = innerWidth <= 760
  const wide = innerWidth - (phone ? 40 : 116)
  const high = Math.max(220, innerHeight - (phone ? 400 : 344))
  return Math.sqrt(Math.min(2.4, Math.max(1, wide / high / 0.56)))
}
/** Position in the city. A little disorder keeps the plan from looking like a table. */
function spot(s: { col: number; lane: number; id: number }, seed: number, portrait: boolean, spread: number) {
  const n = (k: number) => (((Math.sin((s.id + 1) * 127.1 + k * 311.7 + (seed % 977)) * 43758.5453) % 1) + 1) % 1
  const free = s.col > 0 && s.col <= COLS ? 0.7 : 0
  const along = (s.col - 4.5) * (portrait ? 2.25 : 3.05) + (n(1) - 0.5) * free
  const side = (s.lane - 1.5) * (portrait ? 2.75 * spread : 3.3) + (n(2) - 0.5) * free
  return portrait ? { x: side, z: -along / spread } : { x: along, z: side }
}
const portraitNow = () => innerWidth / innerHeight < 0.95

export function RideMap({ run }: { run: Run }) {
  const line = lineOf(run.act)
  const [portrait, setPortrait] = useState(portraitNow)
  const [seen, setSeen] = useState<number | null>(null)
  const [moving, setMoving] = useState(false)
  const start = run.map.length
  const open = ways(run)
  // For two minutes the train can also change to a track which does not lead from here.
  const aside = leaps(run)
  const here = run.at < 0 ? start : run.at
  useEffect(() => {
    const f = () => setPortrait(portraitNow())
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])

  // Only once for each way of holding the phone: the bars of a browser come and go and the city must not be built again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const spread = useMemo(spreadNow, [portrait])
  const plan = useMemo(() => {
    const stops = [...run.map, { id: start, col: 0, lane: 1.5, k: 'server' as const, next: run.map.filter((s) => s.col === 1).map((s) => s.id), d: '', site: 0 }]
    return {
      stops: stops.map((s) => ({
        ...spot(s, run.seed, portrait, spread),
        color: s.id === start ? line.color : kinds[s.k].color,
        lit: s.d && run.lit.includes(s.d) ? 1 : 0.13,
        big: s.k === 'boss',
      })),
      rails: stops.flatMap((s) => s.next.map((n) => ({ a: s.id, b: n, color: line.color }))),
    }
  }, [run.map, run.seed, run.lit, start, portrait, spread, line.color])
  /** Stations which can still be reached from here. */
  const ahead = useMemo(() => {
    const out = new Set<number>()
    const go = (id: number) => {
      if (out.has(id)) return
      out.add(id)
      run.map[id].next.forEach(go)
    }
    ways(run).forEach(go)
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, run.at, run.act, run.stage])

  const [city, paper] = useCity(
    { ...plan, seed: run.seed + run.act * 7, color: line.color, still: game.save.settings.still, portrait, wide: portrait ? 6.4 * spread : 13, deep: portrait ? 10 / spread : 6.4 },
    [portrait, run.act],
  )
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!city) return
    const fit = () => {
      const belt = box.current!.querySelector('.belt')!.getBoundingClientRect()
      const card = box.current!.querySelector('.stop-card')!.getBoundingClientRect()
      const low = innerHeight <= 480
      const short = portrait && innerHeight <= 700
      // Phones name only the chosen station, elsewhere the names need a place at the edges.
      const side = portrait && innerWidth <= 760 ? 20 : portrait ? 58 : 50
      city.setInset({ top: belt.bottom + (short ? 32 : portrait ? 62 : low ? 18 : 30), bottom: innerHeight - card.top + (low ? 26 : short ? 32 : 56), left: side, right: side })
      if (portrait) city.frame(0, 1.1 / spread, 4.8 * spread, 9.5 / spread, true)
      else city.frame(-1.3, 0, 12.8, 5.3, true)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [city, portrait, spread])
  useEffect(() => {
    if (!city) return
    // The first stop of every line is reached from the turnstile, a stop reached on foot has no track behind it.
    const before = run.path.length > 1 ? run.path.at(-2)! : start
    city.park(here, run.at < 0 || !plan.rails.some((r) => r.a === before && r.b === here) ? null : before)
    plan.rails.forEach((r, i) => {
      const step = run.path.indexOf(r.b)
      const went = step >= 0 && (step === 0 ? r.a === start : run.path[step - 1] === r.a)
      city.rail(i, went ? 'done' : r.a === here && open.includes(r.b) ? 'open' : ahead.has(r.a) || r.a === here ? 'plain' : 'faint')
    })
    plan.stops.forEach((_, i) => city.light(i, open.includes(i) ? (seen === i ? 1.7 : 0.95) : i === here ? 0.7 : aside.includes(i) && seen === i ? 0.9 : 0))
  })

  // A city drawn anew, on a turned phone for example, forgets the train which was on its way.
  useEffect(() => setMoving(false), [city])
  const go = (id: number) => {
    if (moving || !(open.includes(id) || aside.includes(id))) return
    cue('depart')
    const arrive = () => {
      const problem = travel(run, id)
      if (problem) return setMoving(false)
      play(onTheWay(run, game.save.meta))
      bump()
    }
    if (!city) return arrive()
    setMoving(true)
    city.drive(here, id, game.save.settings.speed === 2 ? 700 : 1250, arrive)
  }
  const s = seen !== null && seen < run.map.length ? run.map[seen] : undefined
  return (
    <div className={'ride-map ' + (portrait ? 'portrait' : '')} ref={box} style={{ '--line': line.color } as React.CSSProperties}>
      <canvas className="flat-net" ref={paper} aria-hidden />
      <RideBar run={run} />
      <nav className="stops" aria-label={`Mapa linky ${line.code}`}>
        {city &&
          [...run.map, null].map((x, i) => (
            <StopPin
              key={run.act + ':' + i}
              s={x}
              i={i}
              city={city}
              state={i === here ? 'here' : open.includes(i) ? 'open' : run.path.includes(i) ? 'past' : aside.includes(i) ? 'aside' : ahead.has(i) ? 'ahead' : 'lost'}
              on={seen === i}
              foe={!!x?.hacker && x.hacker === run.nemesis}
              lit={!!x && run.lit.includes(x.d)}
              onSee={() => setSeen(i)}
              onGo={(touch) => {
                if (touch && seen !== i) return setSeen(i)
                go(i)
              }}
            />
          ))}
      </nav>
      <div className={'stop-card ' + (s ? 'k-' + s.k : 'none')} aria-live="polite">
        {s ? <StopCard s={s} run={run} open={open.includes(s.id)} aside={aside.includes(s.id)} onGo={() => go(s.id)} /> : <Legend run={run} />}
      </div>
    </div>
  )
}
function StopPin({
  s,
  i,
  city,
  state,
  on,
  foe,
  lit,
  onSee,
  onGo,
}: {
  s: Station | null
  i: number
  city: CityView
  state: string
  on: boolean
  foe: boolean
  lit: boolean
  onSee: () => void
  onGo: (touch: boolean) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const touch = useRef(false)
  useLayoutEffect(() => city.pin(ref.current!, i, 0.02), [city, i])
  const k = s ? kinds[s.k] : undefined
  if (!s)
    return (
      <div className={'pin stop-pin gate ' + state} ref={ref}>
        <span className="stop">
          <Icon name="DoorOpen" size={18} />
        </span>
      </div>
    )
  const name = s.k === 'boss' ? ICE[s.boss!].name : districtBy(s.d).name
  const free = state === 'open' || state === 'aside'
  return (
    <div className={`pin stop-pin ${state} k-${s.k} ${on ? 'on' : ''}`} ref={ref}>
      <button
        className="stop"
        style={{ '--c': k!.color } as React.CSSProperties}
        data-stop={s.id}
        data-kind={s.k}
        aria-label={`${k!.name}: ${name}${s.goal === 'pasazer' ? ', někdo tu spí' : ''}${state === 'open' ? ', dá se tam jet' : state === 'aside' ? `, přestup za ${COST.prestup} minuty` : state === 'here' ? ', tady jsi' : ''}`}
        tabIndex={free ? 0 : -1}
        onPointerDown={(e) => (touch.current = e.pointerType !== 'mouse')}
        onPointerEnter={(e) => e.pointerType === 'mouse' && onSee()}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && onSee()}
        onClick={() => (free ? onGo(touch.current || state === 'aside') : onSee())}
      >
        <Icon name={k!.icon} size={s.k === 'boss' ? 30 : 20} />
        {lit && <i className="lamp" />}
        {foe && <i className="foe-mark">!</i>}
        {state !== 'past' && state !== 'here' && s.goal === 'pasazer' ? (
          <i className="badge guest">
            <Icon name="UserRound" size={12} stroke={2.6} />
          </i>
        ) : (
          state !== 'past' &&
          state !== 'here' &&
          s.bet && (
            <i className="badge">
              <Icon name={prize(s.bet.pay) ?? 'WalletCards'} size={12} stroke={2.4} />
            </i>
          )
        )}
      </button>
      {(state === 'open' || s.k === 'boss' || on) && <span className="stop-name">{name}</span>}
    </div>
  )
}
function StopCard({ s, run, open, aside, onGo }: { s: Station; run: Run; open: boolean; aside: boolean; onGo: () => void }) {
  const k = kinds[s.k]
  const d = districtBy(s.d)
  const h = s.hacker ? hackers.find((x) => x.name === s.hacker) : undefined
  const dive = s.k === 'server' || s.k === 'elita'
  const rule = dive ? RULES[d.rule] : undefined
  const [address, lore] = site(s)
  const lit = run.lit.includes(s.d)
  const guest = s.guest ? guestBy(s.guest) : undefined
  const look = looks[dive ? (s.goal ?? 'jadro') : s.k]
  return (
    <>
      <div className={'stop-who ' + (h || s.boss ? '' : 'thing')} style={{ '--c': k.color } as React.CSSProperties}>
        {h ? (
          <Face name={h.name} size={104} />
        ) : s.boss ? (
          <Face who={s.boss === 'vypravci' ? 'vypravci' : undefined} name={ICE[s.boss].name} size={104} />
        ) : guest ? (
          <span className="sleeper">
            <Face cell={guest.face} size={104} />
          </span>
        ) : (
          <img src={`./art/${look}.webp`} alt="" />
        )}
      </div>
      <div className="stop-what">
        <small style={{ color: k.color }}>{h ? `${k.name} · ${h.style}` : k.name}</small>
        <h3>{s.boss ? ICE[s.boss].name : h ? h.name : d.name}</h3>
        {h && <p className="dim place">{d.name}</p>}
        <p className="dim">{s.boss ? bosses[s.boss].title + '. ' + ICE[s.boss].desc : h ? `${d.name}. ${h.bio}` : dive ? `${address}. ${lore}` : k.text}</p>
      </div>
      {(dive || h) && (
        <ul className="stop-info">
          <li>
            <Icon name="Target" size={15} />
            <span>
              <b>{goalText[s.goal ?? 'jadro'].name}.</b> {s.goal === 'pasazer' ? 'Kdo vyjde ven, čeká po jízdě na nástupišti.' : ''}
            </span>
          </li>
          {s.bet && (
            <li className="sazka">
              <Icon name="Dices" size={15} />
              <span>
                <b>Sázka {BETS[s.bet.k].name}.</b> {BETS[s.bet.k].text(s.bet.n)} <em>{describe(s.bet.pay, run.stopa)}</em>
              </span>
            </li>
          )}
          {rule && (
            <li className={rule.tone}>
              <Icon name="Info" size={15} />
              <span>
                <b>{rule.name}.</b> {rule.text}
              </span>
            </li>
          )}
          {h && (
            <>
              <li className="rada">
                <Icon name="MessageSquareQuote" size={15} />
                <span>{styleAdvice[h.style]}</span>
              </li>
              <li className="kapsa">
                <Icon name="Trophy" size={15} />
                <span>
                  <b>Když ho porazíš.</b> Vezmeš si modul, vylepšíš program a&nbsp;stopa klesne o&nbsp;{SWEEP}&nbsp;%.
                </span>
              </li>
            </>
          )}
          {lit && (
            <li className="dobre">
              <Icon name="Lightbulb" size={15} />
              <span>Svítí se tu. Začínáš s&nbsp;5 krytí.</span>
            </li>
          )}
          {h && h.name === run.nemesis && (
            <li className="zle">
              <Icon name="Skull" size={15} />
              <span>Minule tě dostal. Čeká na tebe s&nbsp;o pětinu větší integritou.</span>
            </li>
          )}
        </ul>
      )}
      {(open || aside) && (
        <button className={'btn stop-go ' + (open ? 'primary' : '')} onClick={onGo} data-go={open ? 'travel' : 'leap'}>
          {open ? 'Jet sem' : 'Přestoupit'}
          {aside ? <span className="cost">{COST.prestup} min</span> : <Icon name="ArrowRight" />}
        </button>
      )}
    </>
  )
}
function Legend({ run }: { run: Run }) {
  return (
    <div className="legend">
      <p>
        {run.at < 0 ? 'Vyber první zastávku.' : 'Kam dál?'} <span className="dim">Trať vede jen dopředu, na konci linky čeká {ICE[run.map[run.map.length - 1].boss!].name}.</span>
      </p>
      {run.at >= 0 && (
        <p className="legend-min">
          <Icon name="Clock3" size={16} />
          {run.min >= COST.prestup ? (
            <span>
              Máš {count(run.min, 'minutu', 'minuty', 'minut')}. Za {COST.prestup} přestoupíš i&nbsp;na čárkovanou zastávku mimo svou trať.
            </span>
          ) : (
            <span className="dim">Až ušetříš {COST.prestup} minuty, přestoupíš i&nbsp;mimo svou trať.</span>
          )}
        </p>
      )}
      <ul>
        {(['server', 'elita', 'vysilani', 'trh', 'utociste', 'depo', 'nalez'] as const).map((k) => (
          <li key={k} style={{ color: kinds[k].color }}>
            <Icon name={kinds[k].icon} size={16} />
            {kinds[k].name}
          </li>
        ))}
      </ul>
      <LawMeter run={run} />
    </div>
  )
}
