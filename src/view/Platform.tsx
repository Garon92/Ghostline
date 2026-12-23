import { useEffect, useRef, useState } from 'react'
import { MODS, count } from '../core/index.ts'
import { gossip, granted, keepOf, listen, nameOfGuest, newsOf, seatSteps, seats, sit, waiting, wishNow, type News } from '../core/platform.ts'
import type { Meta } from '../core/meta.ts'
import { cue } from '../audio/sound.ts'
import { lineOf } from '../world/districts.ts'
import { guestBy, guests, type Guest } from '../world/guests.ts'
import { Face, tipFor } from './bits'
import { Note } from './Hud'
import { Icon } from './icons'
import { Spoken, useGlass } from './Stops'
import { bump, go, useGame } from './store.ts'

// Nástupiště: the train waits here between rides. Behind its lit windows sit those who were brought out.

/** Left edges of the ten windows, in percent of the picture of the carriage. */
export const WINDOWS = [1.98, 9.78, 27.32, 35.12, 42.91, 50.76, 58.55, 66.35, 83.89, 91.69]
const wants: Record<News, string> = { intro: 'Chce se představit', done: 'Přání se splnilo', end: 'Hodiny se pohnuly', talk: 'Chce mluvit', hint: 'Něco zaslechl v\u00a0depu', '': '' }

interface Talk {
  id: string
  lines: string[]
  news: News
}
export function Platform() {
  const { save } = useGame()
  const { meta, settings } = save
  const here = guests.filter((g) => meta.people[g.id])
  const [talk, setTalk] = useState<Talk>()
  const [chat, setChat] = useState(() => gossip(meta))
  const [n, setN] = useState(0)
  const [said, setSaid] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useGlass({ art: 'shelter', x: 0.42, y: 0.5, zoom: 1.15, mist: 0.24, light: 0.6, tint: '#ffe0a8', open: 1, rain: meta.endings.includes('minuta') ? 0.2 : 0.6 })
  const visit = (id: string) => {
    if (!meta.people[id]) return
    cue('press')
    const news = newsOf(meta, id)
    const lines = listen(meta, id)
    setChat(undefined)
    setTalk({ id, lines, news })
    setN(0)
    setSaid(false)
    bump()
    if (news === 'done') setTimeout(() => cue('memory'), 500)
  }
  const lines = chat ? chat.lines.map((l) => l[1]) : (talk?.lines ?? [])
  const more = n < lines.length - 1
  const next = () => {
    if (!said || !more) return
    setSaid(false)
    setN(n + 1)
  }
  /** The two have finished, nobody will hear it again. */
  useEffect(() => {
    if (!chat || more || !said) return
    const key = 'nastupiste:' + chat.id
    if (meta.told.includes(key)) return
    meta.told.push(key)
    bump()
  }, [chat, more, said, meta])
  // On a phone only a part of the carriage fits, so it starts at somebody who has something to say.
  useEffect(() => {
    const first = box.current?.querySelector('.seat.on') ?? box.current?.querySelector('.seat:has(.speech)')
    first?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' })
  }, [])
  const g = talk && guestBy(talk.id)
  const speaker = chat ? guestBy(chat.lines[n][0])! : g
  return (
    <section className="platform" style={{ '--line': '#35d6c3' } as React.CSSProperties}>
      <div className="pano" style={{ backgroundImage: 'url(./art/shelter.webp)', backgroundPosition: '42% 50%' }} aria-hidden />
      <header className="page-top">
        <button className="btn" onClick={() => go('hub')}>
          <Icon name="ArrowLeft" /> Zpět
        </button>
        <h1>Nástupiště</h1>
        <Seats meta={meta} />
      </header>
      <div className="train-box" ref={box}>
        <div className="train">
          <img src="./art/set/vuz.webp" alt="" draggable={false} />
          <span className="edge" aria-hidden>
            <img src="./art/set/vuz.webp" alt="" draggable={false} />
          </span>
          {guests.map((x, i) => {
            const p = meta.people[x.id]
            const news = newsOf(meta, x.id)
            const talks = speaker?.id === x.id
            return p ? (
              <button
                key={x.id}
                className={'seat ' + (talks ? 'on ' : '') + (meta.seats.includes(x.id) ? 'rides' : '')}
                style={{ left: WINDOWS[i] + '%' }}
                data-guest={x.id}
                aria-label={`${nameOfGuest(meta, x)}${news ? ', ' + wants[news].toLowerCase() : ''}`}
                onClick={(e) => {
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: settings.still ? 'auto' : 'smooth' })
                  visit(x.id)
                }}
                {...tipFor(() => <Note title={nameOfGuest(meta, x)} text={news ? wants[news] + '.' : x.role + '.'} />, 'bottom')}
              >
                <Face cell={x.face} />
                {news && (
                  <i className="speech">
                    <Icon name={news === 'done' ? 'Heart' : 'MessageSquareQuote'} size={15} />
                  </i>
                )}
              </button>
            ) : (
              <span key={x.id} className="seat dark" style={{ left: WINDOWS[i] + '%' }} tabIndex={0} aria-label="Prázdné okno" {...tipFor(() => <Note title="Prázdné okno" text={`Někdo ještě spí v\u00a0síti na lince ${lineOf(x.act).code}, ${lineOf(x.act).name}.`} />, 'bottom')} />
            )
          })}
        </div>
      </div>
      <div className={'platform-talk ' + (speaker ? '' : 'quiet')} aria-live="polite">
        {!here.length ? (
          <div className="platform-empty">
            <h2>Ve voze je tma</h2>
            <p>
              Při Výpadku se z&nbsp;deseti lidí stal záznam a&nbsp;od té doby spí v&nbsp;cizích sítích. Na mapě linky je poznáš podle zlaté postavy. Kdo s&nbsp;tebou vyjde ven, dosedne si sem, bude mít co říct a&nbsp;půjčí ti na jízdu svou věc.
            </p>
          </div>
        ) : speaker ? (
          <>
            <span className="platform-face">
              <Face cell={speaker.face} />
            </span>
            <div className="platform-text" onClick={next}>
              <h2>
                {nameOfGuest(meta, speaker)} <small>{chat ? 'Zaslechneš u\u00a0dveří' : speaker.role}</small>
              </h2>
              {(chat ? lines.slice(n, n + 1) : lines.slice(0, n + 1)).map((l, i, all) => (
                <Spoken key={(chat ? n : i) + l} text={l} still={settings.still || i < all.length - 1} onDone={i === all.length - 1 ? () => setSaid(true) : undefined} />
              ))}
              <div className="platform-more">
                {said && more && (
                  <button className="btn" data-go="more" onClick={next}>
                    Dál <Icon name="ArrowRight" />
                  </button>
                )}
                {said && !more && talk?.news === 'done' && (
                  <span className="sum mem">
                    <Icon name="Sparkles" size={18} />
                    +3 vzpomínky
                  </span>
                )}
                {said && !more && talk?.news === 'hint' && <span className="dim">Zapsáno v&nbsp;deníku mezi recepty.</span>}
              </div>
            </div>
            {g && !chat && <Wish meta={meta} g={g} />}
          </>
        ) : (
          <div className="platform-empty">
            <h2>{waiting(meta) ? 'Někdo ti chce něco říct' : 'Všichni čekají na ráno'}</h2>
            <p>Klepni na rozsvícené okno. Každý přijde na řadu jednou za jízdu, nikdo tu neřekne všechno najednou.</p>
          </div>
        )}
      </div>
    </section>
  )
}
/** What the person wishes for and what they lend. */
function Wish({ meta, g }: { meta: Meta; g: Guest }) {
  const p = meta.people[g.id]
  const k = keepOf(meta, g)
  const m = MODS[k]
  const rides = meta.seats.includes(g.id)
  const now = wishNow(meta, g)
  return (
    <div className="platform-deal">
      <div className={'wish ' + (p.wish ? 'granted' : '')}>
        <small>{p.wish ? 'Splněné přání' : 'Přání'}</small>
        <p>{g.wish.text}</p>
        {!p.wish && g.wish.need > 1 && (
          <span className="wish-bar">
            <i style={{ width: (now / g.wish.need) * 100 + '%' }} />
            <b>
              {now} z&nbsp;{g.wish.need}
            </b>
          </span>
        )}
        {!p.wish && granted(meta, g) && <b className="good">Už je to tak. Pověz to.</b>}
      </div>
      <button
        className={'lend m-vec ' + (rides ? 'on' : '')}
        data-lend={g.id}
        aria-pressed={rides}
        onClick={() => {
          cue(rides ? 'drop' : 'module')
          sit(meta, g.id)
          bump()
        }}
      >
        <span className="module-icon">
          <Icon name={m.icon} size={26} stroke={1.5} />
        </span>
        <span>
          <b>{m.name}</b>
          <span>{m.text}</span>
          <em>{rides ? 'Jede s\u00a0tebou' : 'Vzít na příští jízdu'}</em>
        </span>
      </button>
    </div>
  )
}
/** Free places beside the player: more people on the platform, more things for the ride. */
export function Seats({ meta }: { meta: Meta }) {
  const free = seats(meta)
  const n = Object.keys(meta.people).length
  const step = seatSteps.find((x) => x > n)
  if (!free) return null
  return (
    <div className="seats" tabIndex={0} {...tipFor(() => <Note title="Věci na jízdu" text={`Na každou jízdu si půjčíš ${count(free, 'věc', 'věci', 'věcí')}.${step ? ` Další místo přibude, až tu bude ${count(step, 'člověk', 'lidé', 'lidí')}.` : ''}`} />, 'bottom')}>
      <small>Na jízdu</small>
      {Array.from({ length: free }, (_, i) => {
        const id = meta.seats[i]
        const g = id ? guestBy(id) : undefined
        return g && meta.people[id] ? (
          <span key={i} className="mod m-vec">
            <Icon name={MODS[keepOf(meta, g)].icon} size={18} />
          </span>
        ) : (
          <span key={i} className="mod empty" />
        )
      })}
    </div>
  )
}
