import type { ReactNode } from 'react'
import { SCRIPTS, count } from '../core/index.ts'
import { COLS, drop, laws, lawLevel, slots, type Run } from '../core/run.ts'
import { people } from '../core/meta.ts'
import { cue } from '../audio/sound.ts'
import { factions, lineOf } from '../world/districts.ts'
import { Bullet, Counting, ModBadge, ScriptTip, hideTip, tipFor } from './bits'
import { Icon } from './icons'
import { bump, open } from './store.ts'

/** Digits on falling leaves, the way stations show their times. */
export function Flaps({ n, w = 1, className = '' }: { n: number | string; w?: number; className?: string }) {
  const s = String(n).padStart(w, ' ')
  return (
    <span className={'flaps ' + className} aria-label={String(n)}>
      {[...s].map((c, i) => (
        <i key={s.length - i} aria-hidden>
          <b key={c}>{c === ' ' ? '\u00a0' : c}</b>
        </i>
      ))}
    </span>
  )
}
export function Gauge({ stopa, plus = 0, then, caught = false }: { stopa: number; plus?: number; then?: number; caught?: boolean }) {
  const next = Math.min(100, Math.max(0, stopa + plus))
  const other = then === undefined ? undefined : Math.min(100, Math.max(0, stopa + then))
  const mood = stopa >= 75 ? 'hot' : stopa >= 45 ? 'warm' : 'cool'
  const end = other ?? next
  return (
    <div
      className={'gauge ' + mood + (caught ? ' caught' : '')}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={stopa}
      aria-label="Stopa"
      tabIndex={0}
      {...tipFor(
        () => (
          <div className="tip-mod">
            <b>Stopa {stopa} %</b>
            {plus !== 0 && <p>Když teď pustíš tah, bude to {next} %.</p>}
            <p>Jak blízko ti je město. Táhne se z&nbsp;ponoru do ponoru a&nbsp;sama od sebe klesne jen na přestupu. Na 100 % tě najdou a&nbsp;jízda končí.</p>
            <p>Dolů ji dostaneš i&nbsp;v&nbsp;útočišti, některými programy a&nbsp;když porazíš hackera.</p>
          </div>
        ),
        'bottom',
      )}
    >
      <span className="gauge-name">Stopa</span>
      <div className="gauge-bar">
        <i className="gauge-now" style={{ width: stopa + '%' }} />
        {plus > 0 && <i className="gauge-plus" style={{ left: stopa + '%', width: next - stopa + '%' }} />}
        {plus < 0 && <i className="gauge-less" style={{ left: next + '%', width: stopa - next + '%' }} />}
        {other !== undefined && other !== next && <i className="gauge-other" style={{ left: other + '%' }} />}
      </div>
      <span className="gauge-n">
        <Flaps n={stopa} />
        {end !== stopa && <em className={other !== undefined && other < next ? 'good' : end > stopa ? 'bad' : 'good'}>→&nbsp;{end}</em>}
        <small>%</small>
      </span>
    </div>
  )
}
const rim = (i: number, r: number) => [32 + Math.sin((i / 6) * Math.PI) * r, 32 - Math.cos((i / 6) * Math.PI) * r]
/** The alarm as a station clock. A turn is one step, helpers come at the quarters and the red part means that the network searches. */
export function Dial({ n, red, help = true }: { n: number; red: number; help?: boolean }) {
  const [ax, ay] = rim(red, 22.5)
  return (
    <svg className={'dial' + (n >= red ? ' over' : '')} viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="31" className="dial-rim" />
      <circle cx="32" cy="32" r="27.6" className="dial-face" />
      <path d={`M${ax} ${ay}A22.5 22.5 0 0 1 32 9.5`} className="dial-red" />
      {Array.from({ length: 12 }, (_, i) => {
        const k = i || 12
        const quarter = k % 3 === 0
        const [x, y] = rim(k, 26)
        const [u, v] = rim(k, quarter ? 18.5 : 21.5)
        return <path key={k} d={`M${x} ${y}L${u} ${v}`} className={'dial-tick' + (quarter ? ' quarter' : '') + (quarter && help && k > n ? ' help' : '')} />
      })}
      <g className="dial-hand" style={{ transform: `rotate(${Math.min(n, 12) * 30}deg)` }}>
        <path d="M32 40L32 12" />
      </g>
      <circle cx="32" cy="32" r="3.4" className="dial-hub" />
    </svg>
  )
}

/** Everything the player carries through the night, above the map and above every stop. */
export function RideBar({ run, plus }: { run: Run; plus?: number }) {
  const line = lineOf(run.act)
  const col = run.at < 0 ? 0 : run.map[run.at].col
  return (
    <>
      <header className="dive-top ride-top">
        <div className="sign">
          <Bullet code={line.code} />
          <div>
            <b>{line.name}</b>
            <small>{col ? (col > COLS ? 'Konečná' : `Zastávka ${col} z ${COLS + 1}`) : 'U turniketu'}</small>
          </div>
          <span className="stop-no" aria-hidden>
            {col}/{COLS + 1}
          </span>
        </div>
        <Gauge stopa={run.stopa} plus={plus} />
        <div className="dive-side">
          <span className="coin" tabIndex={0} aria-label={`${run.money} $`} {...tipFor(() => <Note title="Peníze" text="Utratíš je na nočním trhu. Do další jízdy si je nevezmeš." />, 'bottom')}>
            <Icon name="CircleDollarSign" size={17} />
            <Counting n={run.money} />
          </span>
          <span className="coin time" tabIndex={0} aria-label={count(run.min, 'minuta', 'minuty', 'minut')} {...tipFor(() => <Note title="Minuty" text="Ušetříš je, když se odpojíš dřív, než síť začne hledat. Zaplatíš jimi přestup mimo trať, výměnu zboží nebo druhý zásah v&nbsp;depu." />, 'bottom')}>
            <Icon name="Clock3" size={16} />
            <Counting n={run.min} />
          </span>
          <span className="coin mem" tabIndex={0} aria-label={count(run.memories, 'vzpomínka', 'vzpomínky', 'vzpomínek')} {...tipFor(() => <Note title="Vzpomínky" text="Zůstanou ti, i&nbsp;když jízda skončí. Rozsvítíš za ně čtvrti ve městě." />, 'bottom')}>
            <Icon name="Sparkles" size={16} />
            <Counting n={run.memories} />
          </span>
          <button className="coin deck" onClick={() => open('deck')} aria-label={`Balíček, ${run.deck.length} programů`}>
            <Icon name="WalletCards" size={17} />
            {run.deck.length}
          </button>
          <button className="icon-btn" aria-label="Nastavení" onClick={() => open('settings')}>
            <Icon name="Settings" />
          </button>
        </div>
      </header>
      <div className="belt">
        <Rack n={run.mods.length}>
          {run.mods.map((k) => (
            <ModBadge key={k} k={k} count={run.mem[k]} />
          ))}
        </Rack>
        <Pocket run={run} />
      </div>
    </>
  )
}
/** Modules in one line. When there are many they slide over each other, a click opens the whole list. */
export function Rack({ n, children }: { n: number; children: ReactNode }) {
  const look = () => {
    hideTip()
    cue('press')
    open('mods')
  }
  return (
    <div className="rack" style={{ '--n': Math.max(2, n) } as React.CSSProperties} onClick={look}>
      {children}
    </div>
  )
}
export const Note = ({ title, text }: { title: string; text: string }) => (
  <div className="tip-mod">
    <b>{title}</b>
    <p>{text}</p>
  </div>
)
/** Scripts, the companion and the side the night has taken. */
function Pocket({ run }: { run: Run }) {
  const free = Math.max(0, slots(run) - run.scripts.length)
  return (
    <div className="pocket">
      {run.scripts.map((k, i) => (
        <button
          key={i + k}
          className="script"
          aria-label={`Skript ${SCRIPTS[k].name}, zahodit dvojklikem`}
          onDoubleClick={() => {
            cue('drop')
            drop(run, i)
            bump()
          }}
          {...tipFor(
            () => (
              <div>
                <ScriptTip k={k} />
                <p className="dim tip-foot">Pouštíš ho uvnitř sítě. Dvojklikem ho zahodíš.</p>
              </div>
            ),
            'left',
          )}
        >
          <Icon name={SCRIPTS[k].icon} size={20} />
        </button>
      ))}
      {Array.from({ length: free }, (_, i) => (
        <span key={i} className="script empty" aria-hidden />
      ))}
      {run.ally && (
        <span className="ally" tabIndex={0} {...tipFor(() => <Note title={run.ally!} text="Jede s&nbsp;tebou až do konce jízdy a&nbsp;v každém ponoru pomáhá po svém." />, 'left')}>
          <Icon name="Users" size={14} />
          <b>{run.ally}</b>
        </span>
      )}
    </div>
  )
}
/** The same promises in a few words, for the answers themselves. */
const perks = [
  ['po ponoru o\u00a01 program víc na výběr', 'o\u00a01 vzpomínku víc od hackerů a\u00a0bossů'],
  ['spánek v\u00a0útočišti smaže o\u00a06\u00a0% stopy víc', '5 krytí na začátku každého ponoru'],
  ['na trhu sleva 15\u00a0%', '+10\u00a0$ za každý splněný ponor'],
]
export const LawPips = ({ run, side, plus = 0 }: { run: Run; side: number; plus?: number }) => (
  <>
    {Array.from({ length: 4 }, (_, n) => (
      <i key={n} className={(n < run.law[side as 0] ? 'on ' : n < run.law[side as 0] + plus ? 'next ' : '') + (n % 2 ? 'mark' : '')} />
    ))}
  </>
)
/** What this side of the night gives for an answer, said before the answer. */
export function LawHint({ run, side }: { run: Run; side: number }) {
  const have = run.law[side as 0]
  if (have >= 4) return null
  const left = have % 2 ? 1 : 2
  return (
    <span className={'answer-law' + (left === 1 ? ' now' : '')}>
      <LawPips run={run} side={side} plus={1} />
      <em>
        {left === 1 ? 'Tímhle získáš' : 'Za dvě takové'}: {perks[side][have < 2 ? 0 : 1]}
      </em>
    </span>
  )
}
export function LawMeter({ run }: { run: Run }) {
  if (!run.law.some(Boolean)) return null
  return (
    <div className="law">
      {factions.map((f, i) => {
        const side = i as 0 | 1 | 2
        const lv = lawLevel(run, side)
        return (
          <span
            key={f.id}
            className={'law-side lv' + lv}
            style={{ '--c': f.color } as React.CSSProperties}
            tabIndex={0}
            {...tipFor(
              () => (
                <div className="tip-mod">
                  <b style={{ color: f.color }}>{f.name}</b>
                  <p className={lv > 0 ? '' : 'dim'}>2 rozhodnutí: {laws[side][0]}</p>
                  <p className={lv > 1 ? '' : 'dim'}>4 rozhodnutí: {laws[side][1]}</p>
                </div>
              ),
              'top',
            )}
          >
            <Icon name={f.icon} size={14} />
            <LawPips run={run} side={side} />
          </span>
        )
      })}
    </div>
  )
}
export const whoColor = (run: Run) => people[run.who].color
