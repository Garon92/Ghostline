import './terminal.css'
import { Glyph } from './Glyph'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  CornerDownLeft,
  History,
  Trash2,
  Server,
  ScanFace,
  Radio,
  ArrowRight,
  Shuffle,
  Command,
  Terminal as Prompt,
  ChevronRight,
} from 'lucide-react'
import { Modal, normalize, useGame, money, pages, time, type Page } from './ui'
import { income, slots, owner, type Game } from './game'
import { broadcast, source } from './frequencies'

// Both prompts share one in-memory history per game. Never serialize user input.
const histories = new WeakMap<Game, string[]>()
function promptHistory(g: Game) {
  let items = histories.get(g)
  if (!items) {
    items = []
    histories.set(g, items)
  }
  return items
}

const commands: Record<string, Page> = {
  map: 'network',
  top: 'ranking',
  hackers: 'hackers',
  servers: 'network',
  home: 'home',
  helpdesk: 'guide',
  bank: 'bank',
  ps: 'processes',
  log: 'log',
  market: 'market',
  hw: 'hardware',
  sw: 'software',
}
const help =
  'open <uzel> · random · signal · status · servers · hackers · map · ps · hw · sw · top · market · bank · log · trace · mining · access · live · fav · city · dawn · backbone · auction · auto · grid · disk · clan · btc · db · hall · výkon · mix · clear (smaže historii)'
function Field({ dismiss }: { dismiss?: () => void }) {
  const { g, open: show, go: navigate } = useGame()
  function go(p: Page, section?: string) {
    dismiss?.()
    navigate(p, section)
  }
  function open(id: string) {
    dismiss?.()
    show(id)
  }
  const signal = source(g)
  const [chosen, setChosen] = useState(-1)
  const [query, setQuery] = useState('')
  const [result, setResult] = useState('')
  const history = promptHistory(g)
  const [cursor, setCursor] = useState(0)
  const [focused, setFocused] = useState(false)
  const listId = dismiss ? 'quick-results' : 'command-results'
  const field = useRef<HTMLInputElement>(null)
  const suggestions = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (dismiss) field.current?.focus()
  }, [])
  const search = normalize(query.trim().replace(/^open\s+/i, ''))
  const matches =
    search && focused && !cursor
      ? g.targets.filter((t) => normalize(t.name).startsWith(search) || t.ip.startsWith(search)).slice(0, 4)
      : []
  useLayoutEffect(() => {
    const list = suggestions.current
    if (!list || dismiss) return
    const view = window.visualViewport
    function position() {
      const fieldBounds = field.current!.getBoundingClientRect()
      const top = view?.offsetTop ?? 0
      const above = fieldBounds.top - top - 64
      const below = top + (view?.height ?? window.innerHeight) - fieldBounds.bottom - 44
      const up = below < list!.scrollHeight && above > below
      list!.dataset.side = up ? 'above' : 'below'
      list!.style.maxHeight = Math.max(88, Math.min(260, up ? above : below)) + 'px'
    }
    position()
    window.addEventListener('scroll', position)
    window.addEventListener('resize', position)
    view?.addEventListener('resize', position)
    view?.addEventListener('scroll', position)
    return () => {
      window.removeEventListener('scroll', position)
      window.removeEventListener('resize', position)
      view?.removeEventListener('resize', position)
      view?.removeEventListener('scroll', position)
    }
  }, [matches.length, !!dismiss])
  useLayoutEffect(() => {
    const list = suggestions.current
    const active = list?.children[chosen] as HTMLElement | undefined
    if (!list || !active) return
    if (active.offsetTop < list.scrollTop) list.scrollTop = active.offsetTop
    else if (active.offsetTop + active.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = active.offsetTop + active.offsetHeight - list.clientHeight
  }, [chosen])
  const mining = g.targets.filter((t) => t.linkUntil > g.time)
  const cashflow = mining.reduce((n, t) => n + income(g, t), 0)
  function random(fromCommand = false) {
    const pool = g.targets.filter(
      (t) =>
        !t.bot &&
        (!owner(g, t) || owner(g, t)?.id === g.ally?.botId) &&
        t.level <= g.upgrades.decoder &&
        !g.tasks.some((job) => job.targetId === t.id),
    )
    const unseen = pool.filter((t) => !t.visits)
    const choices = unseen.length ? unseen : pool
    if (!choices.length) return setResult('Žádný volný server. Počkej na dokončení procesů.')
    if (fromCommand) remember('random')
    open(choices[Math.floor(Math.random() * choices.length)].id)
  }
  function remember(canonical: string) {
    if (history[0] !== canonical) history.unshift(canonical)
    if (history.length > 20) history.pop()
  }
  function recall(step: number) {
    const next = Math.max(0, Math.min(history.length, cursor + step))
    setCursor(next)
    setQuery(history[next - 1] ?? '')
    setChosen(-1)
    setResult('')
    field.current?.focus()
  }
  function clearHistory() {
    history.length = 0
    setCursor(0)
    setChosen(-1)
    setQuery('')
    setResult('Historie příkazů vymazána.')
    field.current?.focus()
  }
  function openMatch(target: Game['targets'][number]) {
    remember('open ' + target.name)
    setQuery('')
    setChosen(-1)
    open(target.id)
  }
  function execute() {
    const raw = query.trim()
    const command = raw.toLowerCase()
    setCursor(0)
    setChosen(-1)
    setResult('')
    setQuery('')
    if (chosen >= 0 && matches[chosen]) return openMatch(matches[chosen])
    if (command === 'clear') return clearHistory()
    if (command === 'random') return random(true)
    const shortcuts: Record<string, string> = {
      city: 'street',
      backbone: 'backbone',
      dawn: 'dawn',
      auction: 'auction',
      auto: 'dispatch',
      grid: 'grid',
      disk: 'drive',
      clan: 'clans',
      klan: 'clans',
      btc: 'estate',
      db: 'db',
      hall: 'hall',
    }
    if (Object.hasOwn(shortcuts, command)) {
      remember(command)
      return go('city', shortcuts[command])
    }
    if (command === 'mix') {
      remember('mix')
      return go('settings', 'audio')
    }
    if (normalize(command) === 'vykon') {
      remember('výkon')
      return go('hardware')
    }
    if (['trace', 'mining', 'access', 'live', 'fav'].includes(command)) {
      remember(command)
      return go('network', command === 'live' ? 'signal' : command)
    }
    if (command === 'signal') {
      remember('signal')
      return open(signal.id)
    }
    if (!command || command === 'help' || command === '?') {
      if (command) remember('help')
      return setResult(help)
    }
    if (command === 'status') {
      remember('status')
      return setResult(
        'IP ' +
          g.ip +
          ' · procesy ' +
          g.tasks.length +
          '/' +
          slots(g) +
          ' · průniky ' +
          g.breaches +
          ' · celková stopa ' +
          g.trace +
          ' % · těžba ' +
          money(cashflow) +
          '/s',
      )
    }
    if (Object.hasOwn(commands, command)) {
      remember(command)
      return go(commands[command])
    }
    const name = normalize(command.replace(/^open\s+/, ''))
    const t = g.targets.find((t) => normalize(t.name) === name || t.ip === name)
    if (t) return openMatch(t)
    const page = (Object.keys(pages) as Page[]).find((p) => pages[p].toLowerCase() === command)
    if (page) {
      remember(pages[page].toLowerCase())
      return go(page)
    }
    const possible = g.targets.filter((t) => normalize(t.name).includes(name) || t.ip.startsWith(name))
    if (possible.length === 1) return openMatch(possible[0])
    setResult(
      possible.length
        ? 'Upřesni uzel · ' +
            possible
              .slice(0, 5)
              .map((t) => t.name)
              .join(' / ')
        : 'Neznámý uzel nebo příkaz. Pro nápovědu napiš help.',
    )
  }
  return (
    <div
      className="cli"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setFocused(false)
          setChosen(-1)
        }
      }}
    >
      <form
        className="cmd"
        onSubmit={(e) => {
          e.preventDefault()
          execute()
        }}
      >
        <label htmlFor={dismiss ? 'quick-command' : 'command'}>
          <b className="handle">{g.name.toLowerCase()}</b>
          <span>@gl</span>:~$
        </label>
        <input
          ref={field}
          id={dismiss ? 'quick-command' : 'command'}
          aria-label="Herní terminál"
          aria-autocomplete="list"
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls={matches.length ? listId : undefined}
          aria-activedescendant={matches[chosen] ? listId + '-' + chosen : undefined}
          onFocus={() => setFocused(true)}
          value={query}
          placeholder="server, hacker, help"
          onChange={(e) => {
            setCursor(0)
            setQuery(e.target.value)
            setChosen(-1)
            setResult('')
          }}
          spellCheck={false}
          autoCorrect="off"
          autoComplete="off"
          autoCapitalize="none"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setCursor(0)
              setChosen(-1)
              setQuery('')
              setResult('')
              field.current?.blur()
            }
            if (!cursor && matches.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              e.preventDefault()
              setChosen(
                (n) =>
                  ((n < 0 && e.key === 'ArrowUp' ? 0 : n) +
                    (e.key === 'ArrowDown' ? 1 : -1) +
                    matches.length) %
                  matches.length,
              )
              return
            }
            if (e.key === 'Tab' && !e.shiftKey && matches.length) {
              const next = matches[chosen] ?? matches[0]
              if (query === 'open ' + next.name) return
              e.preventDefault()
              setQuery('open ' + next.name)
              setChosen(-1)
              return
            }
            if ((!query || cursor) && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault()
              recall(e.key === 'ArrowUp' ? 1 : -1)
            }
          }}
        />
        <button aria-label="Provést příkaz" title="Provést příkaz">
          <CornerDownLeft size={17} />
        </button>
      </form>
      {!!matches.length && (
        <div className="suggest" ref={suggestions} id={listId} role="listbox" aria-label="Návrhy uzlů">
          {matches.map((t, i) => (
            <button
              key={t.id}
              className={i === chosen ? 'picked' : ''}
              role="option"
              id={listId + '-' + i}
              aria-selected={i === chosen}
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => openMatch(t)}
            >
              {t.bot ? <ScanFace size={15} /> : <Server size={15} />}
              <b>{t.name}</b>{' '}
              <small>
                {t.bot ? 'Hacker' : 'Server'} · {t.ip}
              </small>
            </button>
          ))}
          <div className="prompt-keys">
            <span>
              <kbd>↑↓</kbd> Výběr
            </span>
            <span>
              <kbd>Tab</kbd> Doplnit
            </span>
            <span>
              <kbd>↵</kbd> Otevřít
            </span>
          </div>
        </div>
      )}
      {result && (
        <div role="status" className="result">
          {result}
          <button aria-label="Zavřít výstup" onClick={() => setResult('')}>
            ×
          </button>
        </div>
      )}
      {focused && !matches.length ? (
        <div className="prompt-keys" onMouseDown={(e) => e.preventDefault()}>
          {history.length ? (
            <button
              onClick={() => recall(cursor === history.length ? -cursor : 1)}
              title="Procházet historii příkazů"
            >
              <History size={13} />
              <kbd>↑↓</kbd> Historie {cursor > 0 ? cursor + '/' : ''}
              {history.length}
            </button>
          ) : (
            <span>
              <kbd>?</kbd> Nápověda
            </span>
          )}
          <span>
            <kbd>↵</kbd> Spustit
          </span>
          <span className="prompt-esc">
            <kbd>Esc</kbd> Zpět
          </span>
          {history.length > 0 && (
            <button
              aria-label="Vymazat historii příkazů"
              title="Vymazat historii příkazů"
              onClick={clearHistory}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      ) : (
        !dismiss && (
          <div className="terminal-tools">
            <button onClick={() => random()}>
              <Shuffle size={13} /> Náhodný server
            </button>
            {!g.breaches && (
              <button className="instant" onClick={() => open('node-1')}>
                Nexus-01 ↗
              </button>
            )}
            <button
              onClick={() => {
                setQuery('')
                setResult(result ? '' : help)
              }}
            >
              {result ? 'Skrýt výstup' : 'help'}
            </button>
          </div>
        )
      )}
    </div>
  )
}

export function Terminal() {
  const { g, go, open } = useGame()
  const signal = source(g)
  const radio = broadcast(g)
  const guard = owner(g, signal)
  const alarm = g.threat || g.trace >= 75 || g.duel
  const ally = g.bots.find((b) => b.id === g.ally?.botId)
  const safe = ally || g.shieldUntil > g.time
  const cam = alarm ? 'Poplach' : safe ? 'Útočiště' : 'Dolní město'
  return (
    <section className="scene">
      <div className="visual" aria-hidden>
        <div className="neon" />
        <div className="shelter" />
        <div className="alarm" />
        <div className="rain" />
      </div>
      <div className="camera">
        <i />
        CAM {alarm ? '09' : safe ? '12' : '07'} <span>/</span> {cam} <span>/</span>{' '}
        {time((10800 + g.time) % 86400)}
      </div>
      <div className="station">
        <div className="shell">
          <div className="shell-head">
            <Prompt size={17} />
            <h2>
              <b className="handle">{g.name.toLowerCase()}</b>
              <span>@ghostline</span>
            </h2>
            <button onClick={() => go('log')}>
              Log <ChevronRight size={14} />
            </button>
          </div>
          <div className="shell-body">
            {g.logs
              .slice(0, 3)
              .reverse()
              .map((l) => (
                <div key={l.id} className={l.tone} title={l.text}>
                  <time>{time(l.time)}</time>
                  <span>{l.text}</span>
                </div>
              ))}
          </div>
          <Field />
        </div>
        <div className="entrypoints">
          <button onClick={() => go('network')}>
            <Glyph name="network" size={27} />
            <span>
              <b>
                Servery <em>{g.targets.length - g.bots.length}</em>
              </b>
              <small>Data · trezory · těžba</small>
            </span>
            <ChevronRight size={16} />
          </button>
          <button onClick={() => go('hackers')}>
            <Glyph name="hackers" size={27} />
            <span>
              <b>
                Hackeři <em>{g.bots.length}</em>
              </b>
              <small>Dohody · souboje</small>
            </span>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <button className="intercept" onClick={() => open(signal.id)}>
        <span>
          <Radio size={16} /> {radio.tuned ? 'Naladěno' : 'Signál'} · {Math.ceil(radio.until - g.time)} s{' '}
          <b>{signal.name}</b>
          <ArrowRight size={14} />
        </span>
        <strong>{signal.description}</strong>
        <em className="signal-effect">
          {radio.name} · {radio.effect}
        </em>
        <small>
          {signal.district} · {guard ? 'Hlídá ' + guard.name : 'Volný server'} · Úr. {signal.level}
        </small>
      </button>
    </section>
  )
}

export function QuickBar({ page }: { page: Page }) {
  const { go } = useGame()
  const [show, setShow] = useState(false)
  function summon() {
    const field = document.getElementById('command')
    if (field) {
      field.focus()
      field.scrollIntoView({ block: 'nearest' })
    } else setShow(true)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return
      if (
        (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)) ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')
      ) {
        e.preventDefault()
        summon()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => setShow(false), [page])
  return (
    <>
      <button
        className="shortcut"
        title="Příkazy · / nebo Ctrl+K"
        aria-keyshortcuts="/ Control+k Meta+k"
        aria-label="Otevřít příkazovou řádku"
        onClick={summon}
      >
        <Command size={15} />
        <span>Příkazy</span>
        <kbd>/</kbd>
      </button>
      {show && (
        <Modal title="Příkazová řádka" className="quick-modal" onClose={() => setShow(false)}>
          <h2>Ghostline / příkazy</h2>
          <Field dismiss={() => setShow(false)} />
          <div className="quick-jump">
            {(
              ['home', 'network', 'hackers', 'bank', 'market', 'processes', 'software', 'guide'] as Page[]
            ).map((p) => {
              const label = pages[p]
              return (
                <button
                  key={p}
                  onClick={() => {
                    setShow(false)
                    go(p)
                  }}
                >
                  <Glyph name={p} size={19} />
                  {label}
                </button>
              )
            })}
          </div>
        </Modal>
      )}
    </>
  )
}
