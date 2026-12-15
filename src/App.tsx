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
  Trophy,
  Wifi,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { advance, ranking, shield, start, type Tone } from './game'
import { fresh, restore, write } from './storage'
import { Avatar, Context, Modal, left, money, num, pages, time, useGame, type Page, type UI } from './ui'
import { Dashboard, Log, Ranking, Missions, Processes, DuelReminder } from './Dashboard'
import { Network, TargetDetails } from './Network'
import { Bank, Guide, SettingsPage, Store } from './System'
import { chime } from './sound'

const nav: [string, Page[]][] = [
  ['Hra', ['home', 'network', 'missions', 'processes', 'ranking']],
  ['Systém', ['hardware', 'software', 'bank', 'log']],
  ['', ['guide', 'settings']],
]
function Sidebar({ page, mobile, close }: { page: Page; mobile: boolean; close: () => void }) {
  const { g, go, toast } = useGame()
  const counts: Partial<Record<Page, number>> = { missions: g.missions.length, processes: g.tasks.length }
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
          <button className="brand" onClick={() => go('home')}>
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
                const [label, Icon] = pages[p]
                return (
                  <button
                    key={p}
                    className={'nav-btn ' + (page === p ? 'selected' : '')}
                    aria-current={page === p ? 'page' : undefined}
                    onClick={() => go(p)}
                  >
                    <Icon size={19} />
                    {label}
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
function Header({ page, menu }: { page: Page; menu: () => void }) {
  const { g, go, paused, setPaused, sound, toggleSound } = useGame()
  return (
    <header className="top">
      <button className="mobile icon-btn" aria-label="Otevřít menu" onClick={menu}>
        <Menu size={23} />
      </button>
      <h1>{pages[page][0]}</h1>
      <div className="stats">
        <button onClick={() => go('bank')} className="cash" title="Peníze v peněžence">
          <Wallet size={19} />
          {money(g.money)}
        </button>
        <button onClick={() => go('ranking')} className="purple" title="Reputace">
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
          className="icon-btn sound"
          onClick={toggleSound}
          title={sound ? 'Vypnout zvuk' : 'Zapnout zvuk'}
          aria-label={sound ? 'Vypnout zvuk' : 'Zapnout zvuk'}
        >
          {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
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
  const { g, act, go } = useGame()
  const t = g.threat
  if (!t) return null
  const a = shield(g)
  const safe = g.upgrades.firewall >= t.power || g.shieldUntil > t.at
  return (
    <div className={'threat ' + (safe ? 'safe' : '')}>
      <ShieldAlert size={22} />
      <div>
        <b>
          {g.bots.find((b) => b.id === t.botId)?.name} útočí za {left(t.at, g.time)}
        </b>
        <div>
          Úroveň útoku {t.power} ·{' '}
          {safe ? 'Obrana útok zastaví.' : a.disabled || 'Aktivuj štít nebo ulož peníze do banky.'}
        </div>
      </div>
      {!safe && (
        <>
          <button className="btn small" disabled={!!a.disabled} onClick={() => act(a)}>
            Štít · {a.duration} s
          </button>
          <button className="btn subtle small" onClick={() => go('bank')}>
            Banka
          </button>
        </>
      )}
    </div>
  )
}
function Content({ page }: { page: Page }) {
  switch (page) {
    case 'home':
      return <Dashboard />
    case 'network':
      return <Network />
    case 'missions':
      return <Missions />
    case 'processes':
      return <Processes />
    case 'ranking':
      return <Ranking />
    case 'hardware':
    case 'software':
      return <Store kind={page} />
    case 'bank':
      return <Bank />
    case 'log':
      return <Log />
    case 'settings':
      return <SettingsPage />
    case 'guide':
      return <Guide />
  }
}
function currentPage(): Page {
  const hash = window.location.hash.slice(1)
  return Object.hasOwn(pages, hash) ? (hash as Page) : 'home'
}
const initial = restore()
export function App() {
  const [page, setPage] = useState(currentPage)
  const [menu, setMenu] = useState(false)
  const [target, setTarget] = useState('')
  const [notice, setNotice] = useState<{ tone: Tone; text: string } | null>(null)
  const [won, setWon] = useState(false)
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
  function save() {
    if (!saveError && !write(snapshot.current)) setSaveError(true)
  }
  function commit(err: string | null, success?: string) {
    if (err) {
      toast(err, 'danger')
      return false
    }
    if (success) toast(success, 'success')
    if (snapshot.current.sound) chime()
    save()
    redraw()
    return true
  }
  function go(p: Page) {
    setMenu(false)
    setTarget('')
    if (p !== page) window.location.hash = p
    setPage(p)
    window.scrollTo(0, 0)
  }
  const api: UI = {
    g,
    avatar,
    sound,
    paused,
    go,
    open: setTarget,
    toast,
    commit,
    act: (a) => commit(start(g, a.op, a.targetId)),
    toggleSound: () => {
      snapshot.current.sound = !sound
      commit(null)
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
      snapshot.current = { ...fresh(), sound }
      setWon(false)
      setSaveError(!write(snapshot.current))
      go('home')
      redraw()
      toast('Nová hra začala.', 'success')
    },
  }

  useEffect(() => {
    function navigate() {
      setMenu(false)
      setTarget('')
      setPage(currentPage())
      window.scrollTo(0, 0)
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
    let prev = performance.now(),
      lastSaved = prev
    function tick() {
      const now = performance.now()
      const delta = Math.min(1, (now - prev) / 1000)
      prev = now
      const { game: state, sound, paused } = snapshot.current
      if (document.hidden || paused || won) return
      const finished = state.completed,
        tasks = state.tasks.length,
        threat = state.threat,
        wonAt = state.wonAt
      const missions = state.missions.slice(),
        duel = state.duel,
        lastLog = state.logs[0]?.id
      advance(state, delta)
      if (wonAt === null && state.wonAt) {
        setWon(true)
        setTarget('')
      }
      const danger = state.logs.find((l) => l.id > lastLog && l.tone === 'danger')
      if (danger) {
        toast(danger.text, 'danger')
        if (sound) chime('alert')
      } else if (duel && !state.duel) {
        const result = state.logs.find((l) => l.id > lastLog && l.text.includes('Souboj'))
        if (result) toast(result.text, result.tone)
        if (sound) chime(result?.tone === 'success' ? 'done' : 'alert')
      } else if (finished !== state.completed) {
        const done = missions.filter((m) => !state.missions.some((remaining) => remaining.id === m.id))
        toast(
          done
            .map((m) => 'Mise „' + m.title + '“ splněna! +' + money(m.money) + ' · +' + num(m.rep) + ' REP')
            .join(' / '),
          'success',
        )
        if (sound) chime('done')
      } else if ((threat && !state.threat) || tasks !== state.tasks.length) {
        const log = state.logs[0]
        if (log) toast(log.text, log.tone)
        if (sound) chime(log?.tone === 'danger' ? 'alert' : 'done')
      }
      if (!threat && state.threat && sound) chime('alert')
      if (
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
  }, [saveError, won])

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
      <main>
        <Header page={page} menu={() => setMenu(true)} />
        <div className="content">
          {saveError && (
            <p className="error">
              Hru nelze uložit. Zkontroluj úložiště prohlížeče nebo začni novou hru v nastavení.
            </p>
          )}
          <Warning />
          {g.duel && <DuelReminder />}
          <Content page={page} />
        </div>
      </main>
      {target ? (
        <TargetDetails id={target} close={() => setTarget('')}>
          {message}
        </TargetDetails>
      ) : (
        message
      )}
      {paused && (
        <Modal title="Pauza" onClose={() => api.setPaused(false)} className="center-modal">
          <Pause size={38} className="purple" />
          <h2>Hra pozastavena</h2>
          <p>Čas i všichni soupeři čekají na tebe.</p>
          <button className="btn" onClick={() => api.setPaused(false)}>
            <Play size={16} />
            Pokračovat
          </button>
        </Modal>
      )}
      {won && (
        <Modal title="Vítězství" onClose={() => setWon(false)} className="center-modal">
          <Trophy size={48} className="gold" />
          <h2>Síť patří tobě!</h2>
          <p>
            První místo s {num(g.rep)} REP za {time(g.wonAt!)}. Splněné mise celkem — {g.completed}.
          </p>
          <button className="btn" onClick={() => setWon(false)}>
            Pokračovat ve hře
          </button>
        </Modal>
      )}
    </Context.Provider>
  )
}
