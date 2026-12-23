import { count } from '../core/index.ts'
import { begin, dailyRide, people } from '../core/meta.ts'
import { waiting } from '../core/platform.ts'
import { COLS, plunge } from '../core/run.ts'
import { cue } from '../audio/sound.ts'
import { PAINTING, panes } from '../gfx/windows.ts'
import { districts, lineOf } from '../world/districts.ts'
import { cityReady } from './City'
import { faceStyle } from './bits'
import { Icon } from './icons'
import { useGlass } from './Stops'
import { bump, game, go, open, play, useGame } from './store.ts'

/** Nobody new wants to read menus first: the train comes, the doors open and somebody is already talking. */
function board() {
  const run = begin(game.save.meta, 'zero', 0, Math.floor(Math.random() * 2 ** 32))
  plunge(run)
  game.save.run = run
  bump()
  go('ride')
  play({ k: 'arrive', act: 1, first: true })
}
export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function Hub() {
  const { save } = useGame()
  const { meta, run } = save
  const morning = meta.endings.includes('minuta')
  // Every lit district is one window in the painted city.
  const lamps = districts.map((d) => meta.lit.includes(d.id))
  useGlass({ art: 'neon', x: 0.62, y: 0.5, zoom: 1.02, mist: 0.3, light: 1.02, tint: '#8fe6dc', rain: morning ? 0.25 : 0.6, lamps }, [morning, String(lamps)])
  const day = today()
  const daily = dailyRide(day)
  const done = meta.daily[day]
  const press = (f: () => void) => () => {
    cue('press')
    f()
  }
  const saved = Object.keys(meta.people).length
  const news = waiting(meta)
  const col = run ? (run.at < 0 ? 0 : run.map[run.at].col) : 0
  return (
    <section className="hub">
      <div className="pano" style={{ backgroundImage: 'url(./art/neon.webp)' }} aria-hidden>
        <div className="panes">{panes.map(([x, y, w, h], i) => lamps[i] && <i key={i} style={{ left: (x / PAINTING[0]) * 100 + '%', top: (y / PAINTING[1]) * 100 + '%', width: (w / PAINTING[0]) * 100 + '%', height: (h / PAINTING[1]) * 100 + '%' }} />)}</div>
      </div>
      <div className="hub-in">
        <div className="hub-head">
          <h1 className="logo" aria-label="Ghostline">
            {[...'GHOSTLINE'].map((c, i) => (
              <span key={i} className={i === 3 ? 'loose' : i === 6 ? 'weak' : ''}>
                {c}
              </span>
            ))}
          </h1>
          <p className="hub-sub">Noční linka, která není na žádné mapě</p>
        </div>
        <nav className="hub-menu" aria-label="Hlavní nabídka">
          {run ? (
            <button className="btn primary big" data-go="resume" onClick={press(() => go('ride'))}>
              <span className="btn-face" style={faceStyle('nomads', 4, people[run.who].face)} />
              <span>
                Pokračovat v&nbsp;jízdě
                <small>
                  {people[run.who].name}, linka {lineOf(run.act).code}, {col ? `zastávka ${col} z ${COLS + 1}` : 'u turniketu'}, stopa {run.stopa} %
                </small>
              </span>
              <Icon name="ArrowRight" />
            </button>
          ) : (
            <button className="btn primary big" data-go={meta.rides ? 'gate' : 'board'} onClick={press(() => (meta.rides ? go('gate') : board()))}>
              <Icon name="TrainFront" size={24} />
              <span>
                Nastoupit
                <small>{meta.rides ? `${meta.rides}. jízda skončila. Další stojí na nástupišti.` : 'Vlak stojí na nástupišti'}</small>
              </span>
              <Icon name="ArrowRight" />
            </button>
          )}
          {meta.rides > 0 && (
            <button className="btn" data-go="platform" onClick={press(() => go('platform'))}>
              <Icon name="Users" />
              <span>
                Nástupiště
                <small>{saved ? `Na ráno tu čeká ${count(saved, 'člověk', 'lidé', 'lidí')}` : 'Vlak stojí, okna jsou tmavá'}</small>
              </span>
              {news > 0 && <span className="badge">{count(news, 'novinka', 'novinky', 'novinek')}</span>}
            </button>
          )}
          <button className="btn" data-go="city" onClick={press(() => go('city'))}>
            <Icon name="Building2" />
            <span>
              Mapa města
              <small>{meta.lit.length ? `Svítí ${count(meta.lit.length, 'čtvrť', 'čtvrti', 'čtvrtí')} z 29` : 'Všude je tma'}</small>
            </span>
            {cityReady() && <span className="badge">{count(meta.memories, 'vzpomínka', 'vzpomínky', 'vzpomínek')}</span>}
          </button>
          <button className="btn" data-go="book" onClick={press(() => go('book'))}>
            <Icon name="BookOpen" />
            <span>
              Deník
              <small>Programy, moduly, hackeři a&nbsp;dopisy</small>
            </span>
          </button>
          {meta.rides > 0 && (
            <button
              className="btn"
              data-go="daily"
              disabled={!!run}
              onClick={press(() => {
                save.run = begin(meta, daily.who, daily.hard, daily.seed, day)
                bump()
                go('ride')
              })}
            >
              <Icon name="CalendarDays" />
              <span>
                Denní jízda
                <small>
                  {people[daily.who].name}
                  {daily.hard ? `, výluka ${daily.hard}` : ''}. {done ? `Dnes nejlíp ${done}` : 'Pro všechny stejná trať'}
                </small>
              </span>
            </button>
          )}
          <div className="hub-small">
            <button className="link" onClick={press(() => open('settings'))}>
              Nastavení
            </button>
            <button className="link" onClick={press(() => open('help'))}>
              Jak se hraje
            </button>
            {run && (
              <button className="link dim" onClick={press(() => open('quit'))}>
                Ukončit jízdu
              </button>
            )}
          </div>
        </nav>
      </div>
      <Clock morning={morning} />
    </section>
  )
}
/** The station clock. Its second hand goes round, the minute hand never moves. */
function Clock({ morning }: { morning: boolean }) {
  return (
    <div className={'clock ' + (morning ? 'morning' : '')} aria-label={morning ? 'Tři hodiny a\u00a0jedna minuta' : 'Tři hodiny ráno'}>
      <svg viewBox="0 0 120 120" aria-hidden>
        <circle cx="60" cy="60" r="57" className="clock-case" />
        <circle cx="60" cy="60" r="52" className="clock-face" />
        {Array.from({ length: 60 }, (_, i) => (
          <line key={i} x1="60" y1={i % 5 ? 11.5 : 11} x2="60" y2={i % 5 ? 14 : 20} transform={`rotate(${i * 6} 60 60)`} className={i % 5 ? 'tick' : 'tick big'} />
        ))}
        <line x1="60" y1="66" x2="60" y2="32" transform={`rotate(${morning ? 90.5 : 90} 60 60)`} className="hand-h" />
        <line x1="60" y1="70" x2="60" y2="16" transform={`rotate(${morning ? 6 : 0} 60 60)`} className="hand-m" />
        <g className="hand-s">
          <path d="M58.4 77h3.2l-.6-17-.4-46h-1.2l-.4 46z" />
        </g>
        <circle cx="60" cy="60" r="3.4" className="pin-c" />
      </svg>
      <span>{morning ? '3:01' : '3:00'}</span>
    </div>
  )
}
export const fresh = () => !game.save.meta.rides && !game.save.run
