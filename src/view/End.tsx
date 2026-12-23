import { useEffect, useMemo, useState } from 'react'
import { CARDS, MODS, count, goalText } from '../core/index.ts'
import { finish, milestones, people, stamps as allStamps, type Meta } from '../core/meta.ts'
import { ahead, nameOfGuest, waiting } from '../core/platform.ts'
import { inLine, onward, type Past, type Run } from '../core/run.ts'
import { cue } from '../audio/sound.ts'
import { districtBy, lineOf } from '../world/districts.ts'
import { guestBy } from '../world/guests.ts'
import { hackers } from '../world/hackers.ts'
import { bosses, endings, wins, type Ending } from '../world/story.ts'
import { Bullet, Counting, Face, faceStyle, tipFor, twice } from './bits'
import { cityReady } from './City'
import { changing } from './Film'
import { Icon } from './icons'
import { kinds } from './RideMap'
import { Spoken, useGlass } from './Stops'
import { postcard } from './postcard.ts'
import { bump, game, go, play, say, useGame } from './store.ts'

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
  const lightable = cityReady()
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
        <div className="stub-body">
          <div className="stub-quote">
            {(h || bossKey) && <Face who={bossKey === 'vypravci' ? 'vypravci' : undefined} name={run.killer} size={56} />}
            <q>{quote}</q>
          </div>
          <Tale run={run} />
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
            <button className="link" data-go="share" onClick={() => void send(postcard(run, o.score, location.origin + location.pathname))}>
              <Icon name="Send" size={16} />
              Poslat lístek
            </button>
          </div>
          <dl className="stub-rows">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="stub-next">
            {o.guests.length + o.chars.length + o.stamps.length + Number(o.hard) > 0 && <h2>Nové</h2>}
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
            <Reach meta={meta} fresh={o.chars} />
          </div>
        </div>
        <footer>
          <button
            className={'btn ' + (lightable || o.guests.length ? '' : 'primary')}
            data-go="again"
            onClick={() => {
              cue('press')
              go('gate')
            }}
          >
            <Icon name="TrainFront" />
            Nastoupit znovu
          </button>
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
/** The ticket for somebody else: a phone offers its own apps, a computer puts it into the clipboard. */
async function send(text: string) {
  cue('press')
  if (matchMedia('(hover: none)').matches && navigator.share) return void navigator.share({ text }).catch(() => {})
  try {
    await navigator.clipboard.writeText(text)
    say('Lístek je ve schránce. Pošli ho někomu, kdo jede stejnou trať.', false)
  } catch {
    say('Schránka je zavřená.')
  }
}
const STOPS = 24
/** The ride stop by stop: how high the trace was when the train left. */
function Tale({ run }: { run: Run }) {
  const tale = (run.tale ?? []).map((x, i, all) => ({ ...x, stopa: i === all.length - 1 && !run.won ? run.stopa : x.stopa, more: 0 }))
  if (!tale.length) return null
  // The trace falls with every change of the line, so a jump is measured against the same line only.
  tale.forEach((x, i) => (x.more = x.stopa - (tale[i - 1]?.act === x.act ? tale[i - 1].stopa : 0)))
  const worst = tale.reduce((a, b) => (b.more > a.more ? b : a))
  const shown = tale.slice(-STOPS)
  const rest = Math.max(0, STOPS - tale.length)
  const place = (x: Past) => (x.k === 'boss' ? `Konečná linky ${lineOf(x.act).code}` : districtBy(x.d).name)
  const what = (x: Past) => (x.k === 'server' || x.k === 'elita' ? goalText[x.goal ?? 'jadro'].name : x.k === 'boss' ? 'Konečná' : kinds[x.k].name)
  return (
    <div className="tale">
      <div className="tale-line" role="img" aria-label={`${count(tale.length, 'zastávka', 'zastávky', 'zastávek')}, nejvyšší stopa ${Math.max(...tale.map((x) => x.stopa))} %`}>
        {shown.map((x, i) => {
          const end = !run.won && i === shown.length - 1
          const mark = end ? 'X' : x.k === 'boss' ? 'Crown' : x.k === 'elita' ? 'Skull' : ''
          return (
            <span
              key={i}
              className={'tale-stop' + (end ? ' end' : '') + (x === worst && x.more > 14 ? ' worst' : '')}
              style={{ '--c': lineOf(x.act).color, '--h': x.stopa } as React.CSSProperties}
              tabIndex={0}
              {...tipFor(
                () => (
                  <div className="tip-mod">
                    <b>{place(x)}</b>
                    <small>{what(x)}{x.who && x.k === 'elita' ? `, ${x.who}` : ''}</small>
                    <p>
                      Stopa {x.stopa}&nbsp;%{x.more ? `, tady ${x.more > 0 ? '+' : '−'}${Math.abs(x.more)}\u00a0%` : ''}
                    </p>
                  </div>
                ),
                'top',
              )}
            >
              <i />
              <em>{mark && <Icon name={mark} size={11} stroke={2.6} />}</em>
            </span>
          )
        })}
        {Array.from({ length: rest }, (_, i) => (
          <span key={'r' + i} className="tale-stop ahead" aria-hidden>
            <em />
          </span>
        ))}
      </div>
      <p>
        {worst.more > 14 ? (
          <>
            Nejvíc stopy přibylo tady: <b>{place(worst)}</b>, +{worst.more}&nbsp;%{worst.k === 'server' || worst.k === 'elita' ? ` (${what(worst).toLowerCase()})` : ''}.
          </>
        ) : (
          'Výška sloupce říká, s\u00a0jakou stopou vlak odjel.'
        )}
      </p>
    </div>
  )
}
/** What one more ride can bring. */
function Reach({ meta, fresh }: { meta: Meta; fresh: string[] }) {
  const list = ahead(meta).filter((x) => x.k !== 'postava' || !fresh.includes(x.id))
  if (!list.length) return null
  return (
    <>
      <h2>Na dosah</h2>
      <ul className="reach">
      {list.map((x) => {
        const bar = 'need' in x && x.need > 1 ? Math.round((x.have / x.need) * 100) : 0
        if (x.k === 'svetlo') {
          const d = districtBy(x.id)
          const left = x.need - x.have
          const who = x.for && guestBy(x.for)
          return (
            <li key={x.k} className={left ? '' : 'ready'} style={{ '--c': '#ffcf6b', '--n': bar + '%' } as React.CSSProperties}>
              <Icon name="Lightbulb" size={20} />
              <span>
                <b>{d.name}</b> {left ? `Do světla chybí ${count(left, 'vzpomínka', 'vzpomínky', 'vzpomínek')}.` : 'Můžeš tu rozsvítit.'} Vrátí {[MODS[d.mod].name, ...d.cards.map((k) => CARDS[k].name)].join(', ').replace(/, ([^,]*)$/, ' a\u00a0$1')}.{who ? ` Přeje si to ${nameOfGuest(meta, who)}.` : ''}
              </span>
              {bar > 0 && <i />}
            </li>
          )
        }
        if (x.k === 'postava')
          return (
            <li key={x.k} style={{ '--c': people[x.id].color } as React.CSSProperties}>
              <span className="news-face dark" style={faceStyle('nomads', 4, people[x.id].face)} />
              <span>
                <b>{people[x.id].name}</b> {people[x.id].unlock}
              </span>
            </li>
          )
        if (x.k === 'prani') {
          const g = guestBy(x.id)!
          return (
            <li key={x.k} style={{ '--c': '#ff9ad8', '--n': bar + '%' } as React.CSSProperties}>
              <span className="news-face" style={faceStyle('nomads', 4, g.face)} />
              <span>
                <b>{nameOfGuest(meta, g)}</b> {g.wish.text} <em>{x.have}/{x.need}</em>
              </span>
              <i />
            </li>
          )
        }
        return (
          <li key={x.k} style={{ '--c': '#7fd96b', '--n': bar + '%' } as React.CSSProperties}>
            <Icon name="Gift" size={20} />
            <span>
              <b>{x.at}. světlo</b> {milestones.find((y) => y.at === x.at)!.text} <em>{x.have}/{x.need}</em>
            </span>
            <i />
          </li>
        )
      })}
      </ul>
    </>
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
