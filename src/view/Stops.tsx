import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BETS, CARDS, MODS, SCRIPTS, companion, count, spare, type Card } from '../core/index.ts'
import {
  COST,
  able,
  buy,
  comfort,
  depart,
  describe,
  eased,
  erase,
  find,
  hire,
  rate,
  reply,
  reroll,
  resolve,
  rest,
  restock,
  site,
  station,
  takeCard,
  takeMod,
  takeMoney,
  takeScript,
  takeUp,
  upgradable,
  type Got,
  type Run,
} from '../core/run.ts'
import { cue, type Cue } from '../audio/sound.ts'
import type { View } from '../gfx/glass.ts'
import { districtBy, factions, lineOf } from '../world/districts.ts'
import { guestBy, strangers } from '../world/guests.ts'
import { hackers } from '../world/hackers.ts'
import { letterBy } from '../world/letters.ts'
import { bosses, lastWords } from '../world/story.ts'
import { usePlace } from './backdrop'
import { Again, CardTip, Face, ScriptTip, Ticket, Times, gainTip, piles, scriptText, sortDeck, termTip, tipFor, twice, useLift } from './bits'
import { changing } from './Film'
import { LawHint, LawMeter, Note, RideBar } from './Hud'
import { Icon } from './icons'
import { kinds } from './RideMap'
import { bump, game, play, say } from './store.ts'

/** The street behind the window of every stop. */
export function useGlass(view: View, deps: unknown[] = []) {
  usePlace(async () => {
    const { Glass } = await import('../gfx/glass.ts')
    const glass = new Glass(view, game.save.settings.still)
    // The storm is far away, the sound needs its time.
    glass.onFlash = () => cue('thunder', 0.5 + Math.random() * 1.6)
    return glass
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
export const act = (problem: string | null | undefined | void, sound: Cue = 'press') => {
  if (problem) {
    cue('error')
    say(problem)
    return false
  }
  cue(sound)
  bump()
  return true
}

/** What stands on the platform. The wet floor holds the same picture upside down. */
export function Scene({ name, busy }: { name: string; busy?: boolean }) {
  const src = `./art/set/${name}.webp`
  return (
    <div className={`scene ${name}` + (busy ? ' busy' : '')} aria-hidden>
      <img src={src} alt="" draggable={false} />
      <img src={src} alt="" className="wet" draggable={false} />
    </div>
  )
}
const VIEWS: Record<string, View> = {
  odmena: { art: '', x: 0.5, y: 0.6, zoom: 1.12, mist: 0.2, light: 0.62 },
  trh: { art: 'neon', x: 0.8, y: 0.62, zoom: 1.3, mist: 0.24, light: 0.66, tint: '#ffb070' },
  utociste: { art: 'shelter', x: 0.9, y: 0.55, zoom: 1.3, mist: 0.14, light: 0.95, tint: '#ffe2a0' },
  nalez: { art: 'neon', x: 0.6, y: 0.5, zoom: 1.35, mist: 0.28, light: 0.6, tint: '#ff9ad8' },
  vysilani: { art: 'shelter', x: 0.36, y: 0.6, zoom: 1.2, mist: 0.2, light: 0.62, tint: '#8cc8ff' },
  depo: { art: 'alarm', x: 0.4, y: 0.6, zoom: 1.3, mist: 0.3, light: 0.5, tint: '#ffc37a' },
}
export function Frame({
  run,
  title,
  sub,
  children,
  side,
  foot,
  plus,
  kind,
  busy,
  rich,
}: {
  run: Run
  title: ReactNode
  sub?: ReactNode
  children: ReactNode
  /** Goes under the thing on the platform. */
  side?: ReactNode
  foot?: ReactNode
  plus?: number
  kind: string
  busy?: boolean
  /** So much lies on the platform that its picture has to make room. */
  rich?: boolean
}) {
  const line = lineOf(run.act)
  const s = station(run)
  const view = VIEWS[kind]
  const art = view.art || line.art
  useGlass({ tint: line.color, open: 1, ...view, art }, [kind, art])
  return (
    <section className={'stop-screen ' + kind + (rich ? ' rich' : '')} style={{ '--line': line.color } as React.CSSProperties}>
      <div className="pano" style={{ backgroundImage: `url(./art/${art}.webp)`, backgroundPosition: `${view.x! * 100}% ${view.y! * 100}%`, backgroundSize: `auto ${view.zoom! * 100}%` }} aria-hidden />
      <RideBar run={run} plus={plus} />
      <div className="stop-main">
        <div className="stop-body">
          <header className="stop-title">
            <h1>{title}</h1>
            <p>{sub ?? (s && !s.boss ? districtBy(s.d).name : '')}</p>
          </header>
          {children}
        </div>
        <div className="stop-side">
          <Scene name={kind} busy={busy} />
          {side}
        </div>
        {foot && <footer className="stop-foot">{foot}</footer>}
      </div>
    </section>
  )
}
export const Go = ({ run, label = 'Zpátky na trať', quiet }: { run: Run; label?: string; quiet?: boolean }) => (
  <button
    className={'btn ' + (quiet ? '' : 'primary')}
    data-go="depart"
    disabled={run.picks.length > 0}
    onClick={(e) => {
      if (twice(e)) return
      cue('doors')
      play(changing(run, () => depart(run)))
      bump()
    }}
  >
    {label}
    <Icon name="ArrowRight" />
  </button>
)

// ---------------------------------------------------------------- things to take

/** What the player has just received. */
export function Gains({ got }: { got: Got[] }) {
  if (!got.length) return null
  return (
    <ul className="gains">
      {got.map((g, i) => {
        const card = g.k === 'karta' || g.k === 'smazano' || g.k === 'vylepseno'
        const name = card ? CARDS[g.id].name + (g.up ? '+' : '') : g.k === 'modul' ? MODS[g.id].name : SCRIPTS[g.id].name
        const icon = card ? CARDS[g.id].icon : g.k === 'modul' ? MODS[g.id].icon : SCRIPTS[g.id].icon
        const what = { karta: 'Do balíčku', modul: 'Modul', skript: 'Skript', smazano: 'Smazáno', vylepseno: 'Vylepšeno' }[g.k]
        return (
          <li key={i} className={'gain-chip ' + g.k} tabIndex={0} {...tipFor(() => (card ? <Ticket k={g.id} up={g.up ?? 0} /> : g.k === 'modul' ? <div className="tip-mod"><b>{name}</b><p>{MODS[g.id].text}</p></div> : <ScriptTip k={g.id} />), 'top')}>
            <Icon name={icon} size={17} />
            <span>
              <small>{what}</small>
              {name}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
function ModuleCard({ k, onTake, label, price, off }: { k: string; onTake?: () => void; label: string; price?: number; off?: boolean }) {
  const m = MODS[k]
  return (
    <button className={`module m-${m.rare} ${off ? 'off' : ''}`} onClick={(e) => twice(e) || onTake?.()} data-mod={k} {...tipFor(() => termTip(m.text), 'top')}>
      <span className="module-icon">
        <Icon name={m.icon} size={30} stroke={1.5} />
      </span>
      <span className="module-body">
        <b>{m.name}</b>
        <span>{m.text}</span>
        {m.lore && <q>{m.lore}</q>}
      </span>
      <span className={'price ' + (price === undefined ? 'take' : off ? 'far' : '')}>{price === undefined ? label : `${price} $`}</span>
    </button>
  )
}
function ScriptCard({ k, onTake, label, price, off }: { k: string; onTake: () => void; label: string; price?: number; off?: boolean }) {
  const s = SCRIPTS[k]
  return (
    <button className={'module skript ' + (off ? 'off' : '')} onClick={(e) => twice(e) || onTake()} data-script={k} {...tipFor(() => termTip(s.text), 'top')}>
      <span className="module-icon">
        <Icon name={s.icon} size={26} stroke={1.5} />
      </span>
      <span className="module-body">
        <b>{s.name}</b>
        <span>{scriptText(k).replaceAll('*', '')}</span>
      </span>
      <span className={'price ' + (price === undefined ? 'take' : off ? 'far' : '')}>{price === undefined ? label : `${price} $`}</span>
    </button>
  )
}
export function CardRow({ cards, onPick, disabled, price }: { cards: Card[]; onPick: (c: Card) => void; disabled?: (c: Card) => boolean; price?: (c: Card, i: number) => ReactNode }) {
  const { lifted, press } = useLift(onPick)
  return (
    <div className="tickets offer">
      {cards.map((c, i) => (
        <button key={c.id} className={'pickable ' + (lifted === c.id ? 'on' : '')} disabled={disabled?.(c)} data-pick={c.k} onClick={(e) => press(c, e)} {...tipFor(() => <CardTip k={c.k} up={c.up} />, 'bottom')}>
          <Ticket k={c.k} up={c.up} />
          {price?.(c, i)}
          {lifted === c.id && <Again />}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- reward

/** Names what waits under the edge of the window and brings it up. */
function Below({ still }: { still: boolean }) {
  const [parts, setParts] = useState<string[]>([])
  useEffect(() => {
    const under = new Map<HTMLElement, boolean>()
    const eye = new IntersectionObserver(
      (list) => {
        for (const x of list) under.set(x.target as HTMLElement, x.intersectionRatio < 0.5 && x.boundingClientRect.top > innerHeight / 2)
        setParts([...under].filter(([el, is]) => is && el.isConnected).map(([el]) => el.dataset.part!))
      },
      { rootMargin: '0px 0px -96px 0px', threshold: [0, 0.5, 1] },
    )
    // Things disappear as they are taken, so the list is always made from those which are left.
    const look = () => {
      for (const el of under.keys()) if (!el.isConnected) under.delete(el)
      for (const el of document.querySelectorAll<HTMLElement>('.stop-screen [data-part]')) if (!under.has(el)) under.set(el, false), eye.observe(el)
      setParts([...under].filter(([, is]) => is).map(([el]) => el.dataset.part!))
    }
    look()
    const watch = new MutationObserver(look)
    watch.observe(document.querySelector('.stop-main')!, { childList: true, subtree: true })
    return () => {
      eye.disconnect()
      watch.disconnect()
    }
  }, [])
  if (!parts.length) return null
  return (
    <button
      className="below"
      data-go="below"
      onClick={() => {
        cue('press')
        document.querySelector(`.stop-screen [data-part="${parts[0]}"]`)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' })
      }}
    >
      <Icon name="ArrowRight" size={16} />
      <span>Dole ještě {parts.join(', ').replace(/, ([^,]*)$/, ' a\u00a0$1')}</span>
    </button>
  )
}
export function Reward({ run }: { run: Run }) {
  const w = run.reward!
  // Beyond the last station there is no stop, only what the terminal has left.
  const s = station(run)
  const line = lineOf(run.act)
  const [first] = useState(() => ({ money: w.money, memories: w.memories }))
  const [took, setTook] = useState<Card>()
  useEffect(() => {
    if (!w.money && !w.memories) return
    const t = setTimeout(() => {
      takeMoney(run)
      cue('money')
      bump()
    }, 700)
    return () => clearTimeout(t)
  }, [run, w])
  const h = w.hacker ? hackers.find((x) => x.name === w.hacker) : undefined
  const boss = s?.boss
  const bossLine = boss ? bosses[boss].fall : undefined
  const guest = w.guest ? guestBy(w.guest) : undefined
  const last = w.boss && run.act >= 3
  const spoils = w.mods.length > 0 || !!w.up
  const open = !!w.cards || spoils
  // The spoils of an end station are worth a word before they are left behind.
  const leave = w.boss ? `${open ? 'Nechat odměnu být a\u00a0přestoupit' : 'Přestoupit'} na linku ${lineOf(run.act + 1).code}` : w.cards ? `Nechat ${spoils ? 'zbytek' : 'programy'} být, +1\u00a0min` : spoils ? 'Nechat zbytek být' : 'Zpátky na trať'
  const [rich] = useState(spoils)
  return (
    <Frame
      run={run}
      kind="odmena"
      title={!s ? 'Za konečnou' : w.boss ? 'Konečná je tvoje' : h ? `${h.name} se vzdává` : 'Odpojeno'}
      sub={!s ? 'Na mapě tu nic není. Koleje pokračují.' : last ? line.name : w.boss ? `Na přestupu ti stopa klesne na ${eased(run)}\u00a0%` : `${districtBy(s.d).name}, ${site(s)[0]}`}
      foot={
        last ? (
          <Go run={run} label="Vstoupit do posledního vozu" />
        ) : (
          <>
            <Below still={game.save.settings.still} />
            <Go run={run} label={leave} quiet={open} />
          </>
        )
      }
      rich={rich}
      side={
        (spoils || w.scripts.length > 0) && (
          <div className="spoils">
            {w.mods.length > 0 && (
              <div className="block" data-part="modul">
                <h2>{w.one ? 'Vyber si jeden modul' : 'Modul'}</h2>
                <div className="modules">
                  {w.mods.map((k) => (
                    <ModuleCard
                      key={k}
                      k={k}
                      label="Vzít"
                      onTake={() => {
                        takeMod(run, k)
                        act(null, 'module')
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
            {w.up && (
              <div className="block" data-part="dílna">
                <h2>Dílna</h2>
                <div className="modules">
                  <button className="module service" data-take="up" onClick={(e) => twice(e) || (takeUp(run), act(null, 'press'))}>
                    <span className="module-icon">
                      <Icon name="Wrench" size={24} stroke={1.5} />
                    </span>
                    <span className="module-body">
                      <b>Vylepšit program</b>
                      <span>Vyber jeden a&nbsp;natrvalo ho zesil.</span>
                    </span>
                    <span className="price take">Vybrat</span>
                  </button>
                </div>
              </div>
            )}
            {w.scripts.length > 0 && (
              <div className="block" data-part="skript">
                <h2>Skript</h2>
                <div className="modules">
                  {w.scripts.map((k) => (
                    <ScriptCard key={k} k={k} label="Vzít" onTake={() => act(takeScript(run, k), 'script')} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      }
    >
      {w.guest !== undefined && (
        <div className="boarding">
          {guest ? <Face cell={guest.face} size={92} /> : <img src="./art/net/cestujici.webp" alt="" />}
          <div>
            <b>{guest ? `${guest.name} nastupuje` : 'Nastupuje cestující beze jména'}</b>
            <q>{guest ? guest.found : strangers[(run.seed + run.at) % strangers.length]}</q>
            <small>{guest ? `${guest.role}. Po jízdě najdeš tohohle člověka na nástupišti.` : 'Na nástupišti už čeká dost lidí, takže místo jména přibudou vzpomínky.'}</small>
          </div>
        </div>
      )}
      <div className="sums">
        {(h || bossLine) && (
          <div className="fallen">
            <Face who={boss === 'vypravci' ? 'vypravci' : undefined} name={h?.name ?? (boss ? { panther: 'Panther', regent: 'Regent', nyx: 'Nyx', rook: 'Rook' }[boss] : '')} size={76} />
            <q>{h ? lastWords(run, h.style) : bossLine![run.seed % bossLine!.length]}</q>
          </div>
        )}
        {first.money > 0 && (
          <span className="sum gold">
            <Icon name="CircleDollarSign" size={22} />+{first.money} $
          </span>
        )}
        {first.memories > 0 && (
          <span className="sum mem">
            <Icon name="Sparkles" size={20} />+{count(first.memories, 'vzpomínka', 'vzpomínky', 'vzpomínek')}
          </span>
        )}
        {!!w.swept && (
          <span className="sum good" tabIndex={0} {...tipFor(() => <Note title="Zametená stopa" text="Kdo prohraje souboj, přestane městu pomáhat a&nbsp;uklidí po tobě." />, 'bottom')}>
            <Icon name="Footprints" size={20} />−{w.swept}&nbsp;% stopy
          </span>
        )}
        {!!w.sold && (
          <span className="sum gold" tabIndex={0} {...tipFor(() => <Note title="Čistá stopa" text="Nebylo co zametat. Čistou identitu ale vždycky někdo koupí." />, 'bottom')}>
            <Icon name="Footprints" size={20} />+{w.sold}&nbsp;$ za čistou stopu
          </span>
        )}
        {!!w.minutes && (
          <span className="sum min" tabIndex={0} {...tipFor(() => <Note title="Ušetřené minuty" text="Čím dřív se odpojíš, tím víc minut ti zbude. Zaplatíš jimi přestup mimo trať, jiné zboží nebo druhý zásah v&nbsp;depu." />, 'bottom')}>
            <Icon name="Clock3" size={20} />+{w.minutes} min
          </span>
        )}
      </div>
      {w.bet && (
        <p className={'bet-end ' + (w.bet.won ? 'won' : 'lost')}>
          <Icon name={w.bet.won ? 'Check' : 'X'} size={18} />
          <span>
            {w.bet.won ? 'Vyhraná sázka' : 'Sázka'} <b>{BETS[w.bet.k].name}</b> {w.bet.won ? (w.bet.full ? 'Kapsy na skripty máš plné, místo toho +12\u00a0$.' : describe(w.bet.pay)) : run.hard >= 1 ? 'nevyšla, +3\u00a0% stopy' : 'nevyšla. Nic tě to nestojí.'}
          </span>
        </p>
      )}
      <Gains got={run.got} />
      {w.cards ? (
        <div className="block" data-part="program">
          <div className="block-head">
            <h2>Vezmi si jeden program</h2>
            <button className="mini" data-go="reroll" disabled={run.min < COST.vymena} onClick={(e) => twice(e) || act(reroll(run), 'print')} {...tipFor(() => <Note title="Vytisknout jiné" text="Automat vydá nové programy místo těchhle. Stojí to 1&nbsp;minutu." />, 'top')}>
              <Icon name="RefreshCw" size={15} /> Jiné <span className="cost">1 min</span>
            </button>
          </div>
          <CardRow
            key={w.rolls}
            cards={w.cards}
            onPick={(c) => {
              setTook(c)
              takeCard(run, c.id)
              act(null, 'card')
            }}
          />
        </div>
      ) : (
        took && (
          <p className="took">
            <Icon name="Check" size={18} /> {CARDS[took.k].name}
            {took.up ? '+' : ''} je v&nbsp;balíčku.
          </p>
        )
      )}
    </Frame>
  )
}

// ---------------------------------------------------------------- market

export function Market({ run }: { run: Run }) {
  const s = run.shop!
  const tag = (price: number, sold?: boolean, sale?: boolean) => (
    <span className={'price ' + (sold ? 'sold' : price > run.money ? 'far' : '') + (sale && !sold ? ' sale' : '')}>{sold ? 'Prodáno' : `${sale ? 'Sleva ' : ''}${price} $`}</span>
  )
  const x = rate(run)
  const { lifted, press } = useLift((c) =>
    act(
      buy(
        run,
        'card',
        s.cards.findIndex((y) => y.c.id === c.id),
      ),
      'buy',
    ),
  )
  return (
    <Frame
      run={run}
      kind="trh"
      title="Noční trh"
      sub={x < 1 ? `Dnes o ${Math.round((1 - x) * 100)} % levněji` : 'Co se tu koupí, to se nevrací'}
      foot={<Go run={run} quiet />}
      side={
        <div className="modules tall services">
          <button className={'module service ' + (run.min < COST.zbozi ? 'off' : '')} data-buy="restock" onClick={(e) => twice(e) || act(restock(run), 'drop')}>
            <span className="module-icon">
              <Icon name="RefreshCw" size={24} stroke={1.5} />
            </span>
            <span className="module-body">
              <b>Vybalit jiné zboží</b>
              <span>Všechno na pultu se vymění.</span>
            </span>
            <span className="price min">1 min</span>
          </button>
          <button className={'module service ' + (s.removed || s.remove > run.money ? 'off' : '')} data-buy="remove" onClick={() => act(erase(run), 'buy')}>
            <span className="module-icon">
              <Icon name="Eraser" size={24} stroke={1.5} />
            </span>
            <span className="module-body">
              <b>Smazat program</b>
              <span>Menší balíček se rychleji otočí. Příště to bude dražší.</span>
            </span>
            <span className="price">{s.removed ? 'Hotovo' : `${s.remove} $`}</span>
          </button>
          {s.ally && (
            <button className={'module service ' + (s.ally.price > run.money ? 'off' : '')} data-buy="ally" onClick={() => act(hire(run), 'buy')}>
              <Face name={s.ally.name} size={46} />
              <span className="module-body">
                <b>{s.ally.name}</b>
                <span>{allyText(s.ally.name)}</span>
              </span>
              <span className="price">{s.ally.price} $</span>
            </button>
          )}
        </div>
      }
    >
      <div className="block">
        <h2>Programy</h2>
        <div className="tickets offer" key={s.turns}>
          {s.cards.map((c, i) => (
            <button key={c.c.id} className={'pickable ' + (c.sold ? 'gone' : lifted === c.c.id ? 'on' : '')} disabled={c.sold} data-buy={'card' + i} onClick={(e) => press(c.c, e)} {...tipFor(() => <CardTip k={c.c.k} up={c.c.up} />, 'bottom')}>
              <Ticket k={c.c.k} up={c.c.up} />
              {tag(c.price, c.sold, c.sale)}
              {lifted === c.c.id && <Again />}
            </button>
          ))}
        </div>
      </div>
      <div className="market-cols">
        <div className="block">
          <h2>Moduly</h2>
          <div className="modules tall">
            {s.mods.map((m, i) => (
              <ModuleCard key={m.k} k={m.k} label={m.sold ? 'Prodáno' : ''} price={m.sold ? undefined : m.price} off={m.sold || m.price > run.money} onTake={() => act(buy(run, 'mod', i), 'buy')} />
            ))}
          </div>
        </div>
        <div className="block">
          <h2>Skripty</h2>
          <div className="modules tall">
            {s.scripts.map((m, i) => (
              <ScriptCard key={m.k} k={m.k} label={m.sold ? 'Prodáno' : ''} price={m.sold ? undefined : m.price} off={m.sold || m.price > run.money} onTake={() => act(buy(run, 'script', i), 'buy')} />
            ))}
          </div>
        </div>
      </div>
    </Frame>
  )
}
const allyText = (name: string) => {
  const h = hackers.find((x) => x.name === name)!
  return `${h.style}. ${MODS[companion[h.style]].text}`
}

// ---------------------------------------------------------------- shelter

export function Shelter({ run }: { run: Run }) {
  const done = run.rested ?? []
  // The second thing costs time, unless the ferryman waits.
  const free = !done.length || run.mods.includes('prevoznik')
  const late = !free && run.min < COST.oboji
  const [aim, setAim] = useState(false)
  const slept = done.includes('spat')
  const better = done.includes('vylepsit')
  const ups = upgradable(run).length
  const rested = comfort(run)
  const fee = !free && <span className="cost">{COST.oboji} min</span>
  return (
    <Frame
      run={run}
      kind="utociste"
      plus={aim && !slept ? -rested : 0}
      title="Útočiště"
      sub="Svítí se tu a&nbsp;nikdo se neptá na jméno"
      foot={<Go run={run} quiet={!done.length} label={done.length ? 'Zpátky na trať' : 'Jet dál bez zastávky'} />}
    >
      <div className="beds">
        <button className={'bed ' + (slept ? 'done' : '')} disabled={slept || late || !rested} data-rest="spat" onPointerEnter={() => setAim(true)} onPointerLeave={() => setAim(false)} onClick={() => act(rest(run, 'spat'), 'rest')}>
          <Icon name={slept ? 'Check' : 'BedDouble'} size={38} stroke={1.3} />
          <span>
            <b>Vyspat se {!slept && fee}</b>
            {!rested ? (
              <span>S baterií v&nbsp;kapse tu neusneš.</span>
            ) : run.stopa || slept ? (
              <span>
                Stopa klesne o <b className="good">{rested} %</b>
              </span>
            ) : (
              <span>
                Není co zaspat, klid navíc prodáš za <b className="good">{spare(0, rested)}&nbsp;$</b>
              </span>
            )}
            <small>{slept ? 'Hotovo' : !rested ? '' : run.stopa > rested ? `Zůstane ti ${run.stopa - rested} %.` : run.stopa ? `Stopa klesne na nulu${run.stopa < rested ? ` a\u00a0za klid navíc dostaneš ${spare(run.stopa, rested)}\u00a0$` : ''}.` : 'Stopu máš čistou.'}</small>
          </span>
        </button>
        <button className={'bed ' + (better ? 'done' : '')} disabled={better || late || !ups} data-rest="vylepsit" onClick={() => act(rest(run, 'vylepsit'))}>
          <Icon name={better ? 'Check' : 'Wrench'} size={38} stroke={1.3} />
          <span>
            <b>Vylepšit program {!better && fee}</b>
            <span>Vyber jeden program a&nbsp;natrvalo ho zesil</span>
            <small>{better ? 'Hotovo' : ups ? `Vylepšit jde ${count(ups, 'program', 'programy', 'programů')}.` : 'Všechno už je vylepšené.'}</small>
          </span>
        </button>
        <p className="beds-note">{done.length === 1 && !free ? (late ? 'Na obojí už nezbývá čas.' : 'Když máš minuty navíc, stihneš obojí.') : !done.length && free && !run.mods.includes('prevoznik') ? `Stihneš jedno z\u00a0toho, obojí za ${COST.oboji}\u00a0minuty.` : ''}</p>
      </div>
      <Gains got={run.got} />
    </Frame>
  )
}

// ---------------------------------------------------------------- finds

export function Finds({ run }: { run: Run }) {
  const finds = run.finds ?? []
  return (
    <Frame run={run} kind="nalez" title="Ztráty a&nbsp;nálezy" sub="Něco z&nbsp;toho tu leží devět let" foot={finds.length ? undefined : <Go run={run} />}>
      {finds.length > 0 ? (
        <div className="block">
          <h2>Vezmi si jeden modul</h2>
          <div className="modules big">
            {finds.map((k) => (
              <ModuleCard
                key={k}
                k={k}
                label="Vzít"
                onTake={() => {
                  find(run, k)
                  act(null, 'module')
                }}
              />
            ))}
          </div>
          <button
            className="link"
            onClick={() => {
              find(run, null)
              act(null, 'money')
            }}
          >
            Nic si nevzít a&nbsp;odevzdat to za 35 $
          </button>
        </div>
      ) : (
        <Gains got={run.got} />
      )}
    </Frame>
  )
}

// ---------------------------------------------------------------- calls

/** Text which arrives as if somebody was just saying it. A click shows all of it. */
export function Spoken({ text, onDone, still }: { text: string; onDone?: () => void; still?: boolean }) {
  const [n, setN] = useState(still ? text.length : 0)
  const at = useRef(0)
  const end = useRef(onDone)
  end.current = onDone
  useEffect(() => {
    at.current = still ? text.length : 0
    setN(at.current)
    if (still) {
      // Whatever the callback returns must not reach React, it would take it for a cleanup.
      end.current?.()
      return
    }
    const t = setInterval(() => {
      at.current += 2
      setN(at.current)
      if (at.current % 6 === 0) cue('voice')
      if (at.current >= text.length) {
        clearInterval(t)
        end.current?.()
      }
    }, 28)
    return () => clearInterval(t)
  }, [text, still])
  return (
    <p className="spoken" onClick={() => (at.current = text.length)}>
      {text.slice(0, n)}
      <span className="unsaid" aria-hidden>
        {text.slice(n)}
      </span>
    </p>
  )
}
export function Call({ run }: { run: Run }) {
  const b = run.letter!
  const l = letterBy(b.id)
  const text = b.step === 0 ? l.voice : b.step === 1 ? l.follow[b.a!] : l.endings[b.b!]
  const options = b.step === 0 ? l.lines : l.choices
  const codes = b.step === 0 ? l.a : l.b
  const still = game.save.settings.still
  const bars = useMemo(() => Array.from({ length: 46 }, (_, i) => 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6 + run.seed))), [run.seed])
  return (
    <Frame run={run} kind="vysilani" title={l.name} sub={`Vysílání · ${districtBy(b.id).name}`} foot={b.step === 2 ? <Go run={run} /> : undefined}>
      <div className="call">
        <div className={'wave ' + (still ? 'still' : '')} aria-hidden>
          {bars.map((h, i) => (
            <i key={i} style={{ height: h * 100 + '%', animationDelay: `${(i * 73) % 900}ms` }} />
          ))}
        </div>
        <Spoken key={b.step} text={text} still={still} />
        <Gains got={run.got} />
        {b.step < 2 && (
          <div className="answers">
            {options.map((o, i) => {
              const f = factions[i]
              const ok = able(run, codes[i])
              return (
                <button key={i} className={'answer ' + (ok ? '' : 'off')} style={{ '--c': f.color } as React.CSSProperties} disabled={run.picks.length > 0} data-answer={i} onClick={(e) => twice(e) || act(reply(run, i), 'answer')} {...tipFor(() => gainTip(codes[i]), 'top')}>
                  <span className="answer-side">
                    <Icon name={f.icon} size={18} />
                    {f.name}
                  </span>
                  <span className="answer-text">
                    <b>{o}</b>
                    <LawHint run={run} side={i} />
                  </span>
                  <span className="answer-gain">{describe(codes[i], run.stopa)}</span>
                </button>
              )
            })}
          </div>
        )}
        {b.step === 2 && <LawMeter run={run} />}
      </div>
    </Frame>
  )
}

// ---------------------------------------------------------------- choices from the deck

const bare = matchMedia('(hover: none)').matches
const asks = {
  vylepsit: ['Který program vylepšíš?', bare ? 'Klepni na program a\u00a0uvidíš, čím se stane.' : 'Najeď na program a\u00a0uvidíš, čím se stane.'],
  smazat: ['Který program smažeš?', 'Z\u00a0balíčku zmizí natrvalo.'],
  kopie: ['Který program zkopíruješ?', 'Do balíčku přibude ještě jeden stejný.'],
  karta: ['Vezmi si jeden program', 'Ostatní tu zůstanou.'],
}
/** Pending choice of a program. Whatever the stage, it comes first. */
export function Picks({ run }: { run: Run }) {
  const p = run.picks[0]
  const pool = piles(p.act === 'karta' ? p.cards! : sortDeck(p.act === 'vylepsit' ? upgradable(run) : run.deck))
  const [title, hint] = asks[p.act]
  const choose = (id: number | null) => act(resolve(run, id), p.act === 'vylepsit' ? 'upgrade' : p.act === 'smazat' ? 'erase' : 'card')
  const { lifted, press } = useLift((c) => choose(c.id))
  // Nothing to choose from, the promise is void.
  useEffect(() => {
    if (pool.length) return
    run.picks.shift()
    bump()
  }, [pool.length, run, p])
  return (
    <div className="veil soft picks">
      <div className="choice" role="dialog" aria-modal="true" aria-label={title}>
        <div className="choice-head">
          <h2>
            {title} {p.n > 1 && <span className="dim">Ještě {p.n}.</span>}
          </h2>
          <p className="dim">{hint}</p>
        </div>
        <div className="tickets">
          {pool.map(({ c, n }) => (
            <button
              key={c.id}
              className={'pickable ' + (p.act === 'vylepsit' ? 'flips ' : '') + (n > 1 ? 'pile-of ' : '') + (lifted === c.id ? 'on' : '')}
              data-pick={c.k}
              data-choose={c.id}
              onClick={(e) => press(c, e)}
              {...(p.act === 'vylepsit' ? {} : tipFor(() => <CardTip k={c.k} up={c.up} />, 'right'))}
            >
              <Ticket k={c.k} up={c.up} />
              {p.act === 'vylepsit' && (
                <span className="flip-side">
                  <Ticket k={c.k} up={1} />
                </span>
              )}
              <Times n={n} />
              {lifted === c.id && <Again />}
            </button>
          ))}
        </div>
        {(p.act === 'karta' || p.act === 'smazat') && (
          <button className="btn" onClick={(e) => twice(e) || choose(null)} data-go="skip">
            {p.act === 'karta' ? 'Nevzít žádný' : 'Nic nemazat'}
          </button>
        )}
      </div>
    </div>
  )
}
export const stopName = (run: Run) => {
  const s = station(run)
  return s ? kinds[s.k].name : 'Turniket'
}
