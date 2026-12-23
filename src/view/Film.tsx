import { useEffect, useRef, useState } from 'react'
import { people, type Meta } from '../core/meta.ts'
import { ICE, count } from '../core/index.ts'
import { station, type Run } from '../core/run.ts'
import { nameOfGuest } from '../core/platform.ts'
import { hood } from '../gfx/hood.ts'
import { cue } from '../audio/sound.ts'
import { districtBy, lineOf } from '../world/districts.ts'
import { guestBy, guests } from '../world/guests.ts'
import { announcements, bosses, departures } from '../world/story.ts'
import { Bullet, Face, faceStyle, twice } from './bits'
import { Flaps } from './Hud'
import { Icon } from './icons'
import { WINDOWS } from './Platform'
import { cut, game, type Film } from './store.ts'

// Short scenes between the screens. The game has already moved on under them, so a click may end them any time.

/** Seconds before the next screen opens. */
const LONG: Record<Film['k'], number> = { arrive: 3.5, ride: 3.1, boss: 3, change: 4.9 }
const lately: string[] = []
/** What happens on the way to the station where the train has just arrived. Most of the time nothing does. */
export function onTheWay(run: Run, meta: Meta): Film | undefined {
  const s = run.map[run.at]
  if (!s) return
  if (s.boss) return { k: 'boss', key: s.boss, act: run.act }
  const place = districtBy(s.d).name
  const from = { k: 'ride' as const, act: run.act, place }
  if (s.col === 1) return { ...from, who: 'vypravci', text: departures[Math.min(run.act, 4) - 1] }
  // The same ride always tells the same things.
  const dice = ((run.seed >>> 3) ^ Math.imul(s.id + 1 + run.act * 31, 2654435761)) >>> 0
  const near = guests.filter((g) => run.aboard.includes(g.id) || (meta.people[g.id] && meta.seats.includes(g.id)))
  const crowd = near.length ? near : guests.filter((g) => meta.people[g.id])
  const g = crowd[(dice >>> 8) % Math.max(1, crowd.length)]
  const kind = s.k === 'elita' ? 'elita' : run.stopa >= 60 ? 'high' : 'any'
  if (g && dice % 100 < (kind === 'any' ? 38 : 60)) {
    const list = [g.ride[kind]].flat()
    const text = list[(dice >>> 16) % list.length]
    if (!lately.includes(text)) {
      lately.unshift(text)
      lately.length = Math.min(lately.length, 9)
      return { ...from, who: g.id, text }
    }
  }
  if (dice % 100 >= 74) {
    const text = announcements[(dice >>> 12) % announcements.length]
    if (lately.includes(text)) return
    lately.unshift(text)
    lately.length = Math.min(lately.length, 9)
    return { ...from, who: 'vypravci', text }
  }
}
/** Goes over to the next line, `move` is the step of the engine which does it. */
export function changing(run: Run, move: () => void): Film | undefined {
  const { act, stopa } = run
  const foe = station(run)?.boss
  move()
  if (run.act === act || !foe) return
  const luggage = `${count(run.deck.length, 'program', 'programy', 'programů')}, ${count(run.mods.length, 'modul', 'moduly', 'modulů')}, ${run.money}\u00a0$ a\u00a0${count(run.min, 'minuta', 'minuty', 'minut')}`
  return { k: 'change', act: run.act, from: act, foe, trace: [stopa, run.stopa], luggage }
}
export function FilmLayer({ film }: { film: Film }) {
  const first = film.k === 'arrive' && !!film.first
  // The first arrival of all takes its time, there are two sentences to read.
  const fast = first ? 1.9 : game.save.settings.speed === 2 ? 0.72 : 1
  useEffect(() => {
    cue(film.k === 'arrive' ? 'arrive' : film.k === 'boss' ? 'gong' : film.k === 'change' ? 'change' : 'ride')
    const t = setTimeout(cut, LONG[film.k] * fast * 1000)
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      e.stopPropagation()
      e.preventDefault()
      cut()
    }
    window.addEventListener('keydown', key, true)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', key, true)
    }
  }, [film, fast])
  const line = lineOf(film.act)
  return (
    <div className={'film ' + film.k} style={{ '--line': line.color, '--t': fast + 's' } as React.CSSProperties} onClick={(e) => !twice(e) && cut()} role="img" aria-label={titleOf(film)}>
      {film.k === 'arrive' && <Arrival />}
      {first && (
        <div className="film-first">
          <p>Je 3:00. Už devět let je 3:00.</p>
          <p>Vlak, který není na žádné mapě, dnes zastavil kvůli tobě.</p>
        </div>
      )}
      {film.k === 'ride' && <Ride film={film} art={line.art} />}
      {film.k === 'boss' && <Boss k={film.key} art={line.art} />}
      {film.k === 'change' && <Change film={film} pace={fast} />}
      <span className="film-skip">Přeskočit</span>
    </div>
  )
}
function titleOf(film: Film) {
  switch (film.k) {
    case 'arrive':
      return 'Vlak přijíždí do stanice'
    case 'ride':
      return `Příští zastávka: ${film.place}. ${film.text}`
    case 'boss':
      return 'Konečná: ' + ICE[film.key].name
    case 'change':
      return `Přestup na linku ${lineOf(film.act).code}. Stopa klesá z ${film.trace[0]} na ${film.trace[1]} %.`
  }
}
/** Everybody who was brought out sits behind the windows. */
function Arrival() {
  const { meta } = game.save
  return (
    <div className="film-zoom">
      <div className="film-pano" style={{ backgroundImage: 'url(./art/neon.webp)' }} />
      <div className="film-train">
        <div className="train">
          <img src="./art/set/vuz.webp" alt="" />
          {guests.map((g, i) => meta.people[g.id] && (
            <span key={g.id} className="seat" style={{ left: WINDOWS[i] + '%' }}>
              <Face cell={g.face} />
            </span>
          ))}
          <i className="doorway" style={{ backgroundImage: 'url(./art/set/vnitrek.webp)' }}>
            <i className="leaf l" style={{ backgroundImage: 'url(./art/set/vuz.webp)' }} />
            <i className="leaf r" style={{ backgroundImage: 'url(./art/set/vuz.webp)' }} />
          </i>
        </div>
      </div>
      <span className="edge" />
      <Figure name="film-wait" pose="stand" />
    </div>
  )
}
function Ride({ film, art }: { film: Film & { k: 'ride' }; art: string }) {
  const g = guestBy(film.who)
  return (
    <>
      <div className="film-out">
        <i className="tunnel" />
        <i className="lamps" />
        <i className="station" style={{ backgroundImage: `url(./art/${art}.webp)` }} />
      </div>
      <img className="film-in" src="./art/set/vnitrek.webp" alt="" />
      <i className="film-dark" />
      <p className="film-led">
        <small>Příští zastávka</small>
        <b>{film.place}</b>
      </p>
      <div className="film-say">
        {g ? <Face cell={g.face} /> : <span className="face" style={faceStyle('nomads', 4, 3)} />}
        <p>
          <b>{g ? nameOfGuest(game.save.meta, g) : 'Hlášení'}</b>
          {film.text}
        </p>
      </div>
    </>
  )
}
function Boss({ k, art }: { k: string; art: string }) {
  return (
    <>
      <div className="film-pano" style={{ backgroundImage: `url(./art/${art}.webp)` }} />
      <div className="film-foe">
        <Face who={k === 'vypravci' ? 'vypravci' : undefined} name={ICE[k].name} />
      </div>
      <div className="film-name">
        <small>Konečná</small>
        <b>{ICE[k].name}</b>
        <span>{bosses[k].title}</span>
      </div>
    </>
  )
}
/** Whoever rides tonight, seen from behind. */
function Figure({ name, pose }: { name: string; pose: 'stand' | 'walk' }) {
  const box = useRef<HTMLCanvasElement>(null)
  const { color } = people[game.save.run?.who ?? 'zero']
  useEffect(() => {
    const draw = () => {
      const from = hood(color, draw, pose)
      const to = box.current
      if (!from || !to) return
      to.width = from.width
      to.height = from.height
      to.getContext('2d')!.drawImage(from, 0, 0)
    }
    draw()
  }, [color, pose])
  return <canvas className={name} ref={box} aria-hidden />
}
/** On foot from one line to the next. The painted stripe on the floor leads the way and the board says what has changed. */
function Change({ film, pace }: { film: Film & { k: 'change' }; pace: number }) {
  const [from, to] = [lineOf(film.from), lineOf(film.act)]
  const [step, setStep] = useState(0)
  useEffect(() => {
    const list = [1.7, 2.7].map((s, i) => setTimeout(() => setStep(i + 1), s * pace * 1000))
    return () => list.forEach(clearTimeout)
  }, [pace])
  const now = step ? to : from
  const wide = Math.max(from.name.length, to.name.length)
  return (
    <>
      <div className="film-way" style={{ '--a': from.color, '--b': to.color } as React.CSSProperties}>
        <i className="film-hall" style={{ backgroundImage: `url(./art/${from.art}.webp)` }} />
        <i className="film-hall next" style={{ backgroundImage: `url(./art/${to.art}.webp)` }} />
        <i className="film-pier" />
        <i className="film-floor" />
      </div>
      <Figure name="film-walk" pose="walk" />
      <div className="film-board">
        <Bullet key={now.code} code={now.code} color={now.color} />
        <Flaps n={now.name.toUpperCase().padEnd(wide)} />
      </div>
      <ul className="film-take">
        <li>
          <Face who={film.foe === 'vypravci' ? 'vypravci' : undefined} name={ICE[film.foe].name} />
          <span>
            <b>{ICE[film.foe].name} zůstává za tebou</b>
            <small>Linka {from.code} je volná</small>
          </span>
        </li>
        <li>
          <span className="film-trace">
            <Flaps n={film.trace[step > 1 ? 1 : 0]} w={2} />
            <small>%</small>
          </span>
          <span>
            <b>Stopa vychladla</b>
            <small>Na nové lince tě začnou hledat znovu</small>
          </span>
        </li>
        <li>
          <span className="film-bag">
            <Icon name="Backpack" size={30} stroke={1.5} />
          </span>
          <span>
            <b>Všechno ostatní jede s&nbsp;tebou</b>
            <small>{film.luggage}</small>
          </span>
        </li>
      </ul>
    </>
  )
}
