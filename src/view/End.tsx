import { useEffect, useMemo, useState } from 'react'
import { count } from '../core/index.ts'
import { finish, people, stamps as allStamps, type Meta } from '../core/meta.ts'
import { waiting } from '../core/platform.ts'
import { inLine, onward, type Run } from '../core/run.ts'
import { cue } from '../audio/sound.ts'
import { lineOf } from '../world/districts.ts'
import { guestBy } from '../world/guests.ts'
import { hackers } from '../world/hackers.ts'
import { bosses, endings, wins, type Ending } from '../world/story.ts'
import { Bullet, Counting, Face, faceStyle, twice } from './bits'
import { changing } from './Film'
import { Icon } from './icons'
import { Spoken, useGlass } from './Stops'
import { bump, game, go, play, useGame } from './store.ts'

const secret = (m: Meta) => m.lit.length >= 29 && ['vystoupit', 'zustat', 'prodat'].every((e) => m.endings.includes(e))

/** The last carriage. The timetable lies on the desk and somebody has to decide. */
export function Finale({ run }: { run: Run }) {
  const { meta, settings } = game.save
  const [end, setEnd] = useState<Ending>()
  const [n, setN] = useState(1)
  const minute = end?.id === 'minuta'
  useGlass({ art: minute || end?.id === 'vystoupit' ? 'shelter' : 'alarm', x: 0.66, y: 0.5, zoom: end ? 1.05 : 1.3, mist: end ? 0.28 : 0.45, light: end ? 0.95 : 0.6, tint: minute ? '#ffe9b8' : '#ff8a7a', rain: minute ? 0.05 : 0.5 }, [end?.id])
  const open = endings.filter((e) => e.id !== 'minuta' || secret(meta))
  const done = end && n > end.text.length
  const close = () => {
    cue(minute ? 'minute' : 'gate')
    if (!meta.endings.includes(end!.id)) meta.endings.push(end!.id)
    run.finale = false
    bump()
  }
  return (
    <section className="finale" style={{ '--line': minute ? '#ffcf6b' : '#ff5a4f' } as React.CSSProperties}>
      <div className="pano" style={{ backgroundImage: 'url(./art/alarm.webp)' }} aria-hidden />
      {!end ? (
        <div className="finale-ask">
          <h1>Na stole leží jízdní řád</h1>
          <p>Výpravčí mlčí poprvé po devíti letech. Vlak stojí za poslední lampou a&nbsp;dveře jsou otevřené na obou stranách.</p>
          <div className="choices">
            {open.map((e) => (
              <button
                key={e.id}
                className={'choice-card ' + (e.id === 'minuta' ? 'golden' : '')}
                data-end={e.id}
                onClick={(click) => {
                  if (twice(click)) return
                  cue('answer')
                  setEnd(e)
                  setN(1)
                }}
              >
                <b>{e.choice}</b>
                <span>{e.hint}</span>
                {meta.endings.includes(e.id) && <small>Tenhle konec už znáš.</small>}
              </button>
            ))}
            {!secret(meta) && (
              <div className="choice-card shut" aria-hidden>
                <b>Místo u&nbsp;okna</b>
                <span>Je prázdné. Venku je ještě moc tmy na to, aby si na něj někdo sedl.</span>
              </div>
            )}
          </div>
          <div className="go-on">
            <button
              className="btn big"
              data-go="onward"
              onClick={(e) => {
                if (twice(e)) return
                play(changing(run, () => onward(run)))
                bump()
              }}
            >
              <Icon name="TrainFront" size={24} />
              Jet dál
            </button>
            <p>Koleje za poslední lampou nikdo nezakreslil. Výhra už zůstane tvoje, teď jde jen o&nbsp;to, kolik zastávek ještě vydržíš. Konec si vybereš jindy.</p>
          </div>
        </div>
      ) : (
        <div className="finale-text">
          <h1>{end.name}</h1>
          {end.text.slice(0, n).map((t, i) => (
            <Spoken key={i} text={t} still={settings.still || i < n - 1} onDone={i === n - 1 ? () => setTimeout(() => setN((x) => (x === i + 1 ? x + 1 : x)), 900) : undefined} />
          ))}
          {done && (
            <>
              <p className="last-line">{end.last}</p>
              <button className="btn primary big" data-go="after" onClick={close}>
                {minute ? 'Vystoupit do rána' : 'Nastoupit'}
                <Icon name="ArrowRight" />
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}

/** The ride is over. Its ticket says how it went and what stays. */
export function Summary() {
  const g = useGame()
  const { meta } = g.save
  // The closing happens once, the finished ride is then kept only for this screen.
  const [run] = useState(() => {
    const r = g.save.run ?? g.ended!
    if (g.save.run) {
      g.outcome = finish(meta, r, Date.now())
      g.ended = r
      g.save.run = undefined
      setTimeout(bump)
    }
    return r
  })
  const o = g.outcome!
  const p = people[run.who]
  const line = lineOf(run.act)
  const s = run.stats
  const h = run.killer ? hackers.find((x) => x.name === run.killer) : undefined
  const bossKey = run.killer ? Object.keys(bosses).find((k) => ({ panther: 'Panther', regent: 'Regent', nyx: 'Nyx', rook: 'Rook', vypravci: 'Výpravčí' })[k] === run.killer) : undefined
  const quote = useMemo(() => {
    if (run.won) return 'Děkuji, že cestujete s\u00a0námi. Odjezd ve tři hodiny.'
    if (bossKey) return bosses[bossKey].win[run.seed % 2]
    if (h) return wins[h.style][run.seed % 2]
    return 'Nastupte. Je 3:00.'
  }, [run, bossKey, h])
  useGlass({ art: line.art, x: 0.62, y: 0.5, zoom: 1.1, mist: 0.6, light: run.won ? 0.8 : 0.42, tint: line.color })
  useEffect(() => {
    cue(run.won ? 'win' : 'lost')
  }, [run.won])
  const rows: [string, string | number][] = [
    ['Zastávek', s.stations],
    ['Ponorů', s.dives],
    ['Zničené ICE', s.kills],
    ['Poražení hackeři', s.elites.length],
    ['Vyděláno', `${s.earned} $`],
    ['Spuštěné programy', s.programs],
  ]
  const news = waiting(meta)
  const lightable = meta.memories > 0 && meta.seen.some((d) => !meta.lit.includes(d))
  return (
    <section className="summary" style={{ '--line': line.color, '--who': p.color } as React.CSSProperties}>
      <div className="pano" style={{ backgroundImage: `url(./art/${line.art}.webp)` }} aria-hidden />
      <div className="stub">
        <header>
          <Bullet code={line.code} size={24} />
          <div>
            <h1>{run.won ? 'Konec signálu' : 'Našli tě'}</h1>
            <p>
              {run.won ? (run.act > 3 ? `Za poslední lampou ještě ${count(s.stations - 24, 'zastávka', 'zastávky', 'zastávek')}. ${run.killer ? `Dál tě nepustil: ${run.killer}.` : ''}` : 'Dojeto až za poslední lampu.') : run.killer ? `Linka ${line.code}, ${inLine(run.act, s.stations)}. zastávka${run.act > 1 ? `, celkem ${s.stations}` : ''}. Tvoji stopu dohledal: ${run.killer}.` : `Linka ${line.code}, ${inLine(run.act, s.stations)}. zastávka${run.act > 1 ? `, celkem ${s.stations}` : ''}.`}
            </p>
          </div>
          <span className="stub-face" style={faceStyle('nomads', 4, p.face)} />
        </header>
        <div className="stub-quote">
          {(h || bossKey) && <Face who={bossKey === 'vypravci' ? 'vypravci' : undefined} name={run.killer} size={56} />}
          <q>{quote}</q>
        </div>
        <dl className="stub-rows">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="stub-total">
          <div>
            <small>{o.record ? 'Nový rekord' : 'Skóre'}</small>
            <b>
              <Grow n={o.score} />
            </b>
          </div>
          <div className="mem">
            <small>Vzpomínky</small>
            <b>
              +<Grow n={o.memories} />
            </b>
          </div>
        </div>
        <ul className="news">
          {o.guests.map((id) => {
            const g = guestBy(id)!
            return (
              <li key={id} style={{ '--c': '#ffcf6b' } as React.CSSProperties}>
                <span className="news-face" style={faceStyle('nomads', 4, g.face)} />
                <span>
                  <b>{g.name}</b> si sedá k&nbsp;oknu. Na nástupišti ti půjčí svou věc.
                </span>
              </li>
            )
          })}
          {o.chars.map((c) => (
            <li key={c} style={{ '--c': people[c].color } as React.CSSProperties}>
              <span className="news-face" style={faceStyle('nomads', 4, people[c].face)} />
              <span>
                <b>{people[c].name}</b> čeká u&nbsp;turniketu. {people[c].trait}
              </span>
            </li>
          ))}
          {o.hard && run.hard < 10 && (
            <li>
              <Icon name="TrafficCone" size={22} />
              <span>
                Otevřela se <b>Výluka {run.hard + 1}</b>.
              </span>
            </li>
          )}
          {o.stamps.map((id) => {
            const st = allStamps.find((x) => x.id === id)!
            return (
              <li key={id}>
                <Icon name="Stamp" size={22} />
                <span>
                  Razítko <b>{st.name}</b>. {st.text}
                </span>
              </li>
            )
          })}
        </ul>
        <footer>
          {(news > 0 || o.guests.length > 0) && (
            <button
              className={'btn ' + (o.guests.length ? 'primary' : '')}
              data-go="platform"
              onClick={() => {
                cue('press')
                go('platform')
              }}
            >
              <Icon name="Users" />
              Na nástupiště
            </button>
          )}
          <button
            className={'btn ' + (lightable && !o.guests.length ? 'primary' : '')}
            data-go="city"
            onClick={() => {
              cue('press')
              go('city')
            }}
          >
            <Icon name="Lightbulb" />
            {lightable ? 'Rozsvítit čtvrť' : 'Mapa města'}
          </button>
          <button
            className={'btn ' + (lightable || o.guests.length ? '' : 'primary')}
            data-go="again"
            onClick={() => {
              cue('press')
              go('gate')
            }}
          >
            Nastoupit znovu
            <Icon name="ArrowRight" />
          </button>
          <button className="link dim" onClick={() => go('hub')}>
            Domů
          </button>
        </footer>
        <p className="stub-code" aria-hidden>
          Jízdenka č. {String(run.seed).padStart(10, '0')}
          {run.hard ? ` · výluka ${run.hard}` : ''}
          {run.daily ? ` · denní jízda ${run.daily}` : ''}
        </p>
      </div>
    </section>
  )
}
function Grow({ n }: { n: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setV(n), 350)
    return () => clearTimeout(t)
  }, [n])
  return <Counting n={v} />
}
