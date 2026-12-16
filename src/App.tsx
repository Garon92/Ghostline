import { Wayfinding } from './Routes'
import { coverFor } from './pulse'
import { Whispers } from './Memory'
import { mailReady } from './street'
import { City } from './City'
import { Recordings } from './Receiver'
import { Glyph } from './Glyph'
import { useEffect, useRef, useState, useReducer } from 'react'
import {
  Check,
  ChevronDown,
  CircleAlert,
  Copy,
  Menu,
  Pause,
  Play,
  ShieldAlert,
  Star,
  Wallet,
  X,
  Clock3,
  Wifi,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { advance, defense, ranking, shield, start, type Tone } from './game'
import { fresh, restore, write } from './storage'
import { Avatar, Context, Modal, left, money, num, pages, time, useGame, type Page, type UI } from './ui'
import { Dashboard, Log, Ranking, Processes, DuelReminder } from './Dashboard'
import { Network, TargetDetails } from './Network'
import { Bank } from './Bank'
import { Hackers } from './Hackers'
import { QuickBar } from './Terminal'
import { Guide, SettingsPage, Store } from './System'
import { Market } from './Market'
import { activate, blocked, moveFunds, services } from './banking'
import { LiveStatus } from './LiveStatus'
import { stock } from './exchange'
import { audioPreference, connectControls, levels, play, syncAudio } from './sound'
import { moodOf } from './soundEvents'
import { stations } from './score'

const nav: [string, Page[]][] = [
  ['Síť', ['home', 'network', 'hackers', 'market', 'bank', 'city']],
  ['Systém', ['processes', 'software', 'hardware', 'ranking', 'log']],
  ['', ['guide', 'settings']],
]
function Sidebar({ page, mobile, close }: { page: Page; mobile: boolean; close: () => void }) {
  const { g, go, toast } = useGame()
  const counts: Partial<Record<Page, number>> = {
    city: mailReady(g) ? 1 : 0,
    market: stock(g),
    processes: g.tasks.length,
  }
  async function copyIp() {
    try {
      await navigator.clipboard.writeText(g.ip)
      toast('Herní IP zkopírována.', 'success')
    } catch {
      toast('Tvoje herní IP je ' + g.ip)
    }
  }
  return (
    <>
      {mobile && <button className="backdrop" onClick={close} aria-label="Zavřít navigaci" />}
      <aside className={mobile ? 'sidebar show' : 'sidebar'} aria-label="Hlavní navigace">
        <div className="logo-row">
          <button className="brand" aria-label="Ghostline" onClick={() => go('home')}>
            <img src="./ghost.svg" alt="" />
            GHOST<span>LINE</span>
          </button>
          <button className="icon-btn mobile" onClick={close} aria-label="Zavřít menu">
            <X size={20} />
          </button>
        </div>
        <nav>
          {nav.map(([title, items]) => (
            <div key={title} className={'nav-group ' + (!title ? 'nav-bottom' : '')}>
              {title && <p className="eyebrow">{title}</p>}
              {items.map((p) => {
                const label = pages[p]
                return (
                  <button
                    key={p}
                    className={'nav-btn ' + (page === p ? 'selected' : '')}
                    aria-label={label}
                    aria-current={page === p ? 'page' : undefined}
                    onClick={() => go(p)}
                  >
                    <Glyph name={p} />
                    <span>{label}</span>
                    {!!counts[p] && <span className="count">{counts[p]}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="ip-box">
          <div>
            <Wifi size={16} /> <span>Připojeno</span>
            <i className="dot" />
          </div>
          <button onClick={copyIp} aria-label="Zkopírovat herní IP">
            {g.ip}
            <Copy size={14} />
          </button>
        </div>
      </aside>
    </>
  )
}
function MetroTitle() {
  const [away, show] = useState(false)
  useEffect(() => {
    const map = document.querySelector('.metro-routes')
    if (!map) return
    const observer = new IntersectionObserver(([entry]) => show(entry.boundingClientRect.bottom < 65), {
      rootMargin: '-63px 0px 0px 0px',
    })
    observer.observe(map)
    return () => observer.disconnect()
  }, [])
  if (!away) return <>{pages.city}</>
  return (
    <button
      className="top-metro"
      onClick={() => {
        window.scrollTo(0, 0)
        document.querySelector<HTMLElement>('.metro-line [aria-current=page]')?.focus({ preventScroll: true })
      }}
    >
      <ChevronDown size={14} />
      Plán metra
    </button>
  )
}
function Header({ page, menu }: { page: Page; menu: () => void }) {
  const { g, go, paused, setPaused, sound, toggleSound } = useGame()
  return (
    <header className="top">
      <button className="mobile icon-btn" aria-label="Otevřít menu" onClick={menu}>
        <Menu size={23} />
      </button>
      <button className="mast" onClick={() => go('home')}>
        GHOST<span>LINE</span>
      </button>
      <h1>{page === 'city' ? <MetroTitle /> : pages[page]}</h1>
      <QuickBar page={page} />
      <div className="stats">
        <button onClick={() => go('bank')} className="cash" title="Peníze v peněžence">
          <Wallet size={19} />
          {money(g.money)}
        </button>
        <button onClick={() => go('ranking')} className="steel" title="Reputace">
          <Star size={19} />
          {num(g.rep)} REP
        </button>
      </div>
      <div className="controls">
        <button
          className="clock"
          title={paused ? 'Pokračovat' : 'Pozastavit hru'}
          aria-label={paused ? 'Pokračovat' : 'Pozastavit hru'}
          onClick={() => setPaused(!paused)}
        >
          <Clock3 size={16} />
          <span>{time(g.time)}</span>
          {paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
        </button>
        <button
          className="audio-toggle"
          aria-pressed={sound}
          onClick={() => toggleSound()}
          title={sound ? stations[moodOf(g)] + ' · Vypnout zvuk (M)' : 'Zapnout hudbu a zvuky (M)'}
          aria-label={sound ? 'Vypnout zvuk' : 'Zapnout zvuk'}
        >
          {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          <span>{sound ? 'LIVE' : 'Zvuk'}</span>
        </button>
      </div>
      <button
        className="profile"
        onClick={() => go('settings')}
        title="Upravit profil"
        aria-label="Upravit profil"
      >
        <Avatar />
        <span className="profile-text">
          <strong>{g.name}</strong>
          <small>#{ranking(g).find((r) => r.id === 'player')!.rank} v síti</small>
        </span>
        <ChevronDown size={16} />
      </button>
    </header>
  )
}
function Warning() {
  const { g, act, go, commit } = useGame()
  const t = g.threat
  if (!t) return null
  const a = shield(g)
  const pending = g.tasks.find((task) => task.op === 'shield' && task.end <= t.at)
  const safe =
    pending ||
    (g.ally && g.ally.until <= t.at ? g.upgrades.firewall : defense(g)) >= t.power ||
    g.shieldUntil > t.at
  const backup = coverFor(g, t.botId)
  const late = g.time + a.duration > t.at
  const ready = !blocked(g, 'bastion')
  return (
    <div role="alert" className={'threat ' + (safe ? 'safe' : '')}>
      <ShieldAlert size={22} />
      <div>
        <b>
          {g.bots.find((b) => b.id === t.botId)?.name} útočí za {left(t.at, g.time)}
        </b>
        <div>
          Síla {t.power} ·{' '}
          {pending
            ? 'Štít se aktivuje včas.'
            : safe
              ? 'Obrana útok zastaví.'
              : backup
                ? backup.name + ' za tebe může zasáhnout. Pokud mu zbude krytí, utratí jedno.'
                : late
                  ? 'Běžný štít už to nestihne.'
                  : a.disabled || 'Peníze v peněžence jsou v ohrožení.'}
        </div>
      </div>
      {!safe && (
        <>
          {!late && !a.disabled && (
            <button className="btn small" onClick={() => act(a)}>
              Štít · {a.duration} s
            </button>
          )}
          {(late || a.disabled) && (
            <button
              className="btn small"
              onClick={() =>
                ready ? commit(activate(g, 'bastion'), 'Okamžitý štít aktivní.') : go('bank', 'bastion')
              }
            >
              {ready ? 'Okamžitý štít · ' + money(services.bastion.cost) : 'Bastion ↗'}
            </button>
          )}
          {g.money > 0 && (
            <button
              className="btn subtle small"
              title="Převést celou peněženku do Centrálu"
              onClick={() => commit(moveFunds(g, 'money', 'bank', g.money), 'Peníze jsou v Centrálu.')}
            >
              Uložit {money(g.money)}
            </button>
          )}
        </>
      )}
    </div>
  )
}
function Content({ page, section, item }: Route) {
  switch (page) {
    case 'home':
      return <Dashboard />
    case 'city':
      return <City section={section} item={item} />
    case 'network':
      return <Network initialFilter={section} />
    case 'hackers':
      return <Hackers />
    case 'market':
      return <Market initialCategory={section} initialDealer={item} />
    case 'processes':
      return <Processes />
    case 'ranking':
      return <Ranking />
    case 'hardware':
    case 'software':
      return <Store kind={page} />
    case 'bank':
      return <Bank initialBank={section} initialTarget={item} />
    case 'log':
      return (
        <div className="stack">
          <Recordings />
          <Log />
        </div>
      )
    case 'settings':
      return <SettingsPage />
    case 'guide':
      return <Guide />
  }
}
type Route = { page: Page; section?: string; item?: string }
function currentRoute(): Route {
  const [p, section, item] = location.hash.slice(1).split('/')
  if (!Object.hasOwn(pages, p)) return { page: 'home' }
  try {
    return {
      page: p as Page,
      section: section && decodeURIComponent(section),
      item: item && decodeURIComponent(item),
    }
  } catch {
    return { page: p as Page }
  }
}
const initial = restore()
export function App() {
  const [route, setRoute] = useState(currentRoute)
  const { page } = route
  const [menu, setMenu] = useState(false)
  const [target, setTarget] = useState('')
  const [notice, setNotice] = useState<{ tone: Tone; text: string } | null>(null)
  const [conflict, setConflict] = useState(false)
  const [saveError, setSaveError] = useState(!initial)
  const snapshot = useRef(initial ?? fresh())
  const [, redraw] = useReducer((v) => v + 1, 0)
  const timer = useRef(0)
  const { game: g, avatar, sound, paused } = snapshot.current
  function toast(text: string, tone: Tone = 'info') {
    window.clearTimeout(timer.current)
    setNotice({ tone, text })
    timer.current = window.setTimeout(() => setNotice(null), 4100)
  }
  function save(replacement?: typeof snapshot.current) {
    if (conflict || (saveError && !replacement)) return
    const result = write(replacement ?? snapshot.current, snapshot.current)
    if (result === 'stale') {
      setConflict(true)
      return
    }
    if (replacement) snapshot.current = replacement
    setSaveError(!result)
  }
  function commit(err: string | null, success?: string) {
    if (err) {
      play('error')
      toast(err, 'danger')
      return false
    }
    if (success) toast(success, 'success')
    save()
    redraw()
    return true
  }
  function go(p: Page, section?: string, item?: string) {
    if (page === 'home' && p !== 'home' && g.memories) g.memories.dismissed = g.memories.seq
    setMenu(false)
    setTarget('')
    const hash = [p, section, item]
      .filter((v): v is string => !!v)
      .map(encodeURIComponent)
      .join('/')
    // Internal navigation is committed here. Assigning location.hash would
    // also dispatch a delayed hashchange and close a newly opened target.
    if (location.hash !== '#' + hash) history.pushState(null, '', '#' + hash)
    setRoute({ page: p, section, item })
    window.scrollTo(0, 0)
  }
  const mix = levels(snapshot.current.mix)
  function unavailable() {
    snapshot.current.sound = false
    toast('Zvuk v tomto prohlížeči nejde spustit.', 'warning')
    redraw()
  }
  function toggleSound(boot = true) {
    const data = snapshot.current
    const on = !data.sound
    if (!audioPreference(on, levels(data.mix), boot)) {
      unavailable()
      return
    }
    data.sound = on
    commit(null)
    if (on && boot && !location.hash.startsWith('#settings'))
      toast('Zvuk zapnutý · M pro ztišení · příkaz mix pro nastavení')
  }
  useEffect(() => syncAudio(g, page, target, sound, paused || conflict, mix))
  const toggleRef = useRef(toggleSound)
  toggleRef.current = toggleSound
  useEffect(() => connectControls(() => toggleRef.current(), unavailable), [])
  const api: UI = {
    g,
    favorites: snapshot.current.favorites,
    favorite: (id) => {
      const save = snapshot.current
      save.favorites = save.favorites.includes(id)
        ? save.favorites.filter((item) => item !== id)
        : [...save.favorites, id]
      commit(null)
    },
    avatar,
    sound,
    paused,
    go,
    open: setTarget,
    toast,
    commit,
    act: (a) => commit(start(g, a.op, a.targetId)),
    toggleSound,
    mix,
    setMix: (values) => {
      snapshot.current.mix = levels(values)
      redraw()
    },
    setAvatar: (n) => {
      snapshot.current.avatar = n
      commit(null)
    },
    setPaused: (value) => {
      snapshot.current.paused = value
      commit(null)
    },
    reset: () => {
      save({ ...fresh(), sound, mix })
      go('home')
      redraw()
      toast('Nová hra začala.', 'success')
    },
  }

  useEffect(() => {
    function navigate() {
      setMenu(false)
      setTarget('')
      const route = currentRoute()
      setRoute(route)
      if (!route.section) window.scrollTo(0, 0)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  useEffect(() => {
    if (conflict) return
    let prev = performance.now(),
      lastSaved = prev
    function tick() {
      const now = performance.now()
      const delta = Math.min(1, (now - prev) / 1000)
      prev = now
      const { game: state, paused } = snapshot.current
      if (document.hidden || paused) return
      const completing = state.tasks.some((task) => task.end <= state.time + delta + 1e-6),
        tasks = state.tasks.length,
        threat = state.threat,
        duel = state.duel,
        lastLog = state.logs[0]?.id ?? -1
      advance(state, delta)
      const danger = state.logs.find((l) => l.id > lastLog && l.tone === 'danger')
      if (danger) {
        toast(danger.text, 'danger')
      } else if (duel && !state.duel) {
        const result = state.logs.find((l) => l.id > lastLog && l.text.includes('Souboj'))
        if (result) toast(result.text, result.tone)
      } else if ((threat && !state.threat) || completing || tasks !== state.tasks.length) {
        const log = state.logs[0]
        if (log) toast(log.text, log.tone)
      }

      if (
        completing ||
        tasks !== state.tasks.length ||
        threat !== state.threat ||
        duel !== state.duel ||
        now - lastSaved > 1800
      ) {
        save()
        lastSaved = now
      }
      redraw()
    }
    const interval = window.setInterval(tick, 200)
    function visible() {
      prev = performance.now()
      if (document.hidden) save()
      else if (!saveError) {
        const saved = restore()
        if (saved) {
          snapshot.current = saved
          redraw()
        }
      }
    }
    function unload() {
      if (!document.hidden) save()
    }
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('pagehide', unload)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('pagehide', unload)
    }
  }, [saveError, conflict])

  if (conflict)
    return (
      <Modal title="Novější uložená hra" onClose={() => location.reload()} className="center-modal">
        <Pause size={38} className="steel" />
        <h2>Hra pokračuje v jiném okně</h2>
        <p>
          Tady se hra zastavila, abys nepřišel o novější postup. Pokud chceš hrát tady, zavři druhé okno a
          načti poslední pozici.
        </p>
        <button className="btn" onClick={() => location.reload()}>
          Načíst poslední pozici
        </button>
      </Modal>
    )
  const message = notice && (
    <div role="status" className={'toast ' + notice.tone}>
      {notice.tone === 'danger' || notice.tone === 'warning' ? (
        <CircleAlert size={19} />
      ) : (
        <Check size={19} />
      )}
      {notice.text}
      <button className="icon-btn" onClick={() => setNotice(null)} aria-label="Skrýt zprávu">
        <X size={16} />
      </button>
    </div>
  )
  return (
    <Context.Provider value={api}>
      <Sidebar page={page} mobile={menu} close={() => setMenu(false)} />
      <main data-page={page} data-mood={moodOf(g)}>
        <Header page={page} menu={() => setMenu(true)} />
        <div className="content">
          {saveError && (
            <p className="error">
              Hru nelze uložit. Zkontroluj úložiště prohlížeče nebo začni novou hru v nastavení.
            </p>
          )}
          {!target && <Warning />}
          {g.duel && <DuelReminder />}
          <Wayfinding page={page} />
          <Content key={page === 'city' ? 'city' : [page, route.section, route.item].join('/')} {...route} />
        </div>

        <footer className="sysbar">
          <LiveStatus />
          <button className="sys-log" onClick={() => go('log')}>
            {g.logs[0]?.text}
          </button>
          <button className="sys-ip" onClick={() => go('settings')}>
            {g.ip}
          </button>
        </footer>
      </main>
      {page !== 'home' && !target && !paused && !menu && !notice && <Whispers />}
      {target ? (
        <TargetDetails key={target} id={target} close={() => setTarget('')}>
          <Warning />
          {message}
        </TargetDetails>
      ) : (
        message
      )}
      {paused && (
        <Modal title="Pauza" onClose={() => api.setPaused(false)} className="center-modal">
          <Pause size={38} className="steel" />
          <h2>Hra pozastavena</h2>
          <p>Simulace je pozastavená. Odpočty stojí.</p>
          <button className="btn" onClick={() => api.setPaused(false)}>
            <Play size={16} />
            Pokračovat
          </button>
        </Modal>
      )}
    </Context.Provider>
  )
}
