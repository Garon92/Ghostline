import { useEffect, useState } from 'react'
import { CARDS, MODS, count } from '../core/index.ts'
import { begin, closures, maxHard, people, WHO } from '../core/meta.ts'
import { keepOf, nameOfGuest, seats, waiting } from '../core/platform.ts'
import { describe, gift, type Run } from '../core/run.ts'
import { starters } from '../core/cards.ts'
import type { Who } from '../core/types.ts'
import { cue } from '../audio/sound.ts'
import { guestBy } from '../world/guests.ts'
import { hackers } from '../world/hackers.ts'
import { greet } from '../world/story.ts'
import { CardChip, Face, ModTip, faceStyle, gainTip, hideTip, tipFor, twice } from './bits'
import { Icon } from './icons'
import { Spoken, useGlass } from './Stops'
import { bump, game, go, play, useGame } from './store.ts'

const styleOf = (name: string) => hackers.find((h) => h.name === name)?.style

/** Who rides tonight and how rough the track is. */
export function Gate() {
  const { save } = useGame()
  const { meta } = save
  const [who, setWho] = useState<Who>(() => (meta.last && meta.chars.includes(meta.last.who) ? meta.last.who : 'zero'))
  const top = maxHard(meta, who)
  const [hard, setHard] = useState(() => Math.max(0, Math.min(top, meta.hard[who])))
  const p = people[who]
  const open = meta.chars.includes(who)
  useGlass({ art: 'neon', x: 0.6, y: 0.4, zoom: 1.3, mist: 0.6, light: 0.62, tint: p.color })
  const deck = [...new Set(starters[who])]
  const mod = Object.keys(MODS).find((k) => MODS[k].rare === 'start' && MODS[k].who === who)!
  return (
    <section className="gate-screen" style={{ '--line': p.color, '--who': p.color } as React.CSSProperties}>
      <div className="pano" style={{ backgroundImage: 'url(./art/neon.webp)' }} aria-hidden />
      <header className="page-top">
        <button className="btn" onClick={() => go('hub')}>
          <Icon name="ArrowLeft" /> Zpět
        </button>
        <h1>Kdo dnes jede?</h1>
      </header>
      <div className="people" role="radiogroup" aria-label="Postava">
        {WHO.map((w) => {
          const x = people[w]
          const has = meta.chars.includes(w)
          return (
            <button
              key={w}
              role="radio"
              aria-checked={w === who}
              data-who={w}
              className={'person ' + (w === who ? 'on ' : '') + (has ? '' : 'locked')}
              style={{ '--c': x.color } as React.CSSProperties}
              onClick={() => {
                cue('press')
                setWho(w)
                setHard(Math.max(0, Math.min(maxHard(meta, w), meta.hard[w])))
              }}
            >
              <span className="person-face" style={faceStyle('nomads', 4, x.face)} />
              <span className="person-name">
                <b>{has ? x.name : '?'}</b>
                <small>{has ? x.role : 'Zatím nejede'}</small>
              </span>
              {meta.hard[w] >= 0 && (
                <span className="person-best" title="Nejvyšší dojetá výluka">
                  <Icon name="Star" size={13} /> {meta.hard[w]}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="person-info">
        {open ? (
          <>
            <div>
              <h2>
                {p.name} <small>{p.role}</small>
              </h2>
              <p>{p.text}</p>
              <p className="trait" tabIndex={0} {...tipFor(() => <ModTip k={mod} />, 'top')}>
                <Icon name={MODS[mod].icon} size={18} />
                <b>{MODS[mod].name}:</b> {p.trait}
              </p>
              <div className="start-deck">
                {deck.map((k) => {
                  const n = starters[who].filter((x) => x === k).length
                  return <CardChip key={k} c={{ k, up: 0 }} note={n > 1 ? `×${n}` : undefined} />
                })}
              </div>
            </div>
            <div className="closure">
              {top > 0 ? (
                <>
                  <div className="closure-pick">
                    <button className="icon-btn" aria-label="Lehčí výluka" disabled={hard === 0} onClick={() => setHard(hard - 1)}>
                      <Icon name="Minus" />
                    </button>
                    <span>
                      <small>Výluka</small>
                      <b>{hard}</b>
                    </span>
                    <button className="icon-btn" aria-label="Těžší výluka" disabled={hard >= top} onClick={() => setHard(hard + 1)}>
                      <Icon name="Plus" />
                    </button>
                  </div>
                  <ul>{hard ? closures.slice(0, hard).map((c, i) => <li key={i}>{c}</li>) : <li>Trať bez omezení.</li>}</ul>
                </>
              ) : (
                <p className="dim">Až s&nbsp;touhle postavou dojedeš do cíle, otevře se první výluka: těžší trať a&nbsp;víc vzpomínek.</p>
              )}
              {seats(meta) > 0 && (
                <button className="escort" data-go="platform" onClick={() => go('platform')}>
                  {Array.from({ length: seats(meta) }, (_, i) => {
                    const g = guestBy(meta.seats[i] ?? '')
                    return g && meta.people[g.id] ? (
                      <span key={i} className="escort-one">
                        <Face cell={g.face} size={44} />
                        <span>
                          <b>{MODS[keepOf(meta, g)].name}</b>
                          <small>Půjčuje {nameOfGuest(meta, g)}</small>
                        </span>
                      </span>
                    ) : (
                      <span key={i} className="escort-one free">
                        <i />
                        <span>
                          <b>Volné místo</b>
                          <small>Půjč si něco na nástupišti</small>
                        </span>
                      </span>
                    )
                  })}
                  {waiting(meta) > 0 && <em className="badge">Někdo chce mluvit</em>}
                </button>
              )}
              <button
                className="btn primary big"
                data-go="ride"
                onClick={() => {
                  cue('gate')
                  save.run = begin(meta, who, hard, Math.floor(Math.random() * 2 ** 32))
                  bump()
                  go('ride')
                }}
              >
                Projít turniketem
                <Icon name="ArrowRight" />
              </button>
            </div>
          </>
        ) : (
          <div>
            <h2>Někdo stojí ve stínu</h2>
            <p>
              <Icon name="Lock" size={16} /> {p.unlock}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}

/** The conductor checks everybody, remembers everybody and gives something from the lost property. */
export function Turnstile({ run }: { run: Run }) {
  const { meta, settings } = game.save
  const [lines] = useState(() => {
    // The talk is written down with the ride, a reload repeats the same words.
    run.hello ??= run.daily ? ['Denní spoj. Dneska jede celé město stejnou trasou.', 'Ukaž, co umíš, a\u00a0vezmi si něco na cestu.'] : greet(meta, run.who, styleOf)
    return run.hello
  })
  const [n, setN] = useState(settings.still ? lines.length : 1)
  const [said, setSaid] = useState(false)
  useEffect(() => {
    if (!said || n >= lines.length) return
    const t = setTimeout(() => {
      setSaid(false)
      setN(n + 1)
    }, 650)
    return () => clearTimeout(t)
  }, [said, n, lines.length])
  const p = people[run.who]
  useGlass({ art: 'neon', x: 0.68, y: 0.52, zoom: 1.7, mist: 0.66, light: 0.6, tint: p.color })
  const newcomer = !meta.rides
  // On the very first ride the train is already moving and she comes through the carriage.
  const aboard = run.at >= 0
  return (
    <section className={'turnstile' + (aboard ? ' aboard' : '')} style={{ '--line': '#35d6c3', '--who': p.color, '--t': '2s' } as React.CSSProperties}>
      {aboard ? (
        <div className="carriage" aria-hidden>
          <div className="film-out">
            <i className="tunnel" />
            <i className="lamps" />
          </div>
          <img className="film-in" src="./art/set/vnitrek.webp" alt="" />
          <i className="film-dark" />
        </div>
      ) : (
        <div className="pano" style={{ backgroundImage: 'url(./art/neon.webp)' }} aria-hidden />
      )}
      <div className="talk">
        <span className="talk-face" style={faceStyle('nomads', 4, 1)} />
        <div className="talk-text">
          <h2>Revizorka</h2>
          <div className="talk-lines" onClick={() => setN(lines.length)}>
            {lines.slice(0, n).map((l, i) => (
              <Spoken key={i} text={l} still={settings.still || i < n - 1} onDone={i === n - 1 ? () => setSaid(true) : undefined} />
            ))}
          </div>
        </div>
      </div>
      {!aboard && <img className="gate-thing" src="./art/set/turniket.webp" alt="" draggable={false} />}
      <div className="gifts">
        <h3>Ze ztrát a&nbsp;nálezů si vyber jednu věc</h3>
        <div className="gift-row">
          {run.gifts!.map((g, i) => (
            <button
              key={i}
              className="gift"
              data-gift={i}
              {...tipFor(() => gainTip(g), 'bottom')}
              onClick={(e) => {
                if (twice(e)) return
                hideTip()
                cue('gift')
                gift(run, i)
                if (!aboard) play({ k: 'arrive', act: 1 })
                bump()
              }}
            >
              <Icon name={giftIcon(g)} size={30} stroke={1.4} />
              <span>{describe(g)}</span>
            </button>
          ))}
        </div>
        {newcomer && (
          <p className="dim">
            Jízda má tři linky a&nbsp;na konci každé někdo čeká. Stopa říká, jak blízko ti město je. Na 100&nbsp;% tě najde a&nbsp;jízda skončí, vzpomínky ti ale zůstanou.
          </p>
        )}
        {run.locked.length > 0 && !newcomer && (
          <p className="dim">Ve tmě pořád čeká {count(run.locked.filter((k) => CARDS[k] || MODS[k]).length, 'věc', 'věci', 'věcí')}. Vrátí se s&nbsp;rozsvícenými čtvrtěmi.</p>
        )}
      </div>
    </section>
  )
}
const giftIcon = (code: string) =>
  code.startsWith('swap')
    ? 'Shuffle'
    : /^m\d/.test(code)
      ? 'PackageOpen'
      : code.startsWith('x')
        ? 'Zap'
        : code.startsWith('kc')
          ? 'Coins'
          : code.startsWith('up')
            ? 'Wrench'
            : code.startsWith('del')
              ? 'Eraser'
              : code.startsWith('dup')
                ? 'Copy'
                : 'WalletCards'
