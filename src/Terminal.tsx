import { Glyph } from './Glyph'
import { useEffect, useRef, useState } from 'react'
import {
  CornerDownLeft,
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
import { income, slots, owner } from './game'
import { broadcast, source } from './frequencies'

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
  'open <uzel> · random · signal · status · servers · hackers · map · ps · hw · sw · top · market · bank · log · trace · mining · access · live · fav · clear'
function Field({ dismiss }: { dismiss?: () => void }) {
  const { g, open: show, go: navigate } = useGame()
  function go(p: Page) {
    dismiss?.()
    navigate(p)
  }
  function open(id: string) {
    dismiss?.()
    show(id)
  }
  const signal = source(g)
  const [chosen, setChosen] = useState(-1)
  const [query, setQuery] = useState('')
  const [result, setResult] = useState('')
  const history = useRef<string[]>([]),
    cursor = useRef(0)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (dismiss) field.current?.focus()
  }, [])
  const search = normalize(query.trim().replace(/^open\s+/i, ''))
  const matches = search
    ? g.targets.filter((t) => normalize(t.name).startsWith(search) || t.ip.startsWith(search)).slice(0, 4)
    : []
  const mining = g.targets.filter((t) => t.linkUntil > g.time)
  const cashflow = mining.reduce((n, t) => n + income(g, t), 0)
  function random() {
    const pool = g.targets.filter(
      (t) =>
        !t.bot &&
        (!owner(g, t) || owner(g, t)?.id === g.ally?.botId) &&
        t.level <= g.upgrades.decoder &&
        !g.tasks.some((job) => job.targetId === t.id),
    )
    const unseen = pool.filter((t) => !t.visits)
    const choices = unseen.length ? unseen : pool
    if (choices.length) open(choices[Math.floor(Math.random() * choices.length)].id)
  }
  function execute() {
    const raw = query.trim()
    const command = raw.toLowerCase()
    if (raw) {
      history.current = [raw, ...history.current].slice(0, 20)
    }
    cursor.current = 0
    setResult('')
    setQuery('')
    if (chosen >= 0 && matches[chosen]) {
      setChosen(-1)
      return open(matches[chosen].id)
    }
    if (command === 'clear') return
    if (command === 'random') return random()
    if (['trace', 'mining', 'access', 'live', 'fav'].includes(command)) {
      dismiss?.()
      return navigate('network', command === 'live' ? 'signal' : command)
    }
    if (command === 'signal') return open(signal.id)
    if (!command || command === 'help' || command === '?') return setResult(help)
    if (command === 'status')
      return setResult(
        'IP ' +
          g.ip +
          ' · procesy ' +
          g.tasks.length +
          '/' +
          slots(g) +
          ' · průniky ' +
          g.breaches +
          ' · stopa ' +
          g.trace +
          ' % · těžba ' +
          money(cashflow) +
          '/s',
      )
    if (Object.hasOwn(commands, command)) return go(commands[command])
    const name = normalize(command.replace(/^open\s+/, ''))
    const t = g.targets.find((t) => normalize(t.name) === name || t.ip === name)
    if (t) return open(t.id)
    const page = (Object.keys(pages) as Page[]).find((p) => pages[p].toLowerCase() === command)
    if (page) return go(page)
    const possible = g.targets.filter((t) => normalize(t.name).includes(name) || t.ip.startsWith(name))
    if (possible.length === 1) return open(possible[0].id)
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
    <div className="cli">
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
          value={query}
          placeholder="server, hacker, help"
          onChange={(e) => {
            cursor.current = 0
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
              cursor.current = 0
              setChosen(-1)
              setQuery('')
              setResult('')
              field.current?.blur()
            }
            if (!cursor.current && matches.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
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
            if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault()
              cursor.current = Math.max(
                0,
                Math.min(history.current.length, cursor.current + (e.key === 'ArrowUp' ? 1 : -1)),
              )
              setQuery(history.current[cursor.current - 1] ?? '')
            }
          }}
        />
        <button aria-label="Provést příkaz" title="Provést příkaz">
          <CornerDownLeft size={17} />
        </button>
      </form>
      {!!matches.length && (
        <div className="suggest">
          {matches.map((t, i) => (
            <button
              key={t.id}
              className={i === chosen ? 'picked' : ''}
              onClick={() => {
                setQuery('')
                setChosen(-1)
                open(t.id)
              }}
            >
              {t.bot ? <ScanFace size={15} /> : <Server size={15} />}
              <b>{t.name}</b>{' '}
              <small>
                {t.bot ? 'Hacker' : 'Server'} · {t.ip}
              </small>
            </button>
          ))}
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
      {!dismiss && (
        <div className="terminal-tools">
          <button onClick={random}>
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
      <button className="shortcut" aria-label="Otevřít příkazovou řádku" onClick={summon}>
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
