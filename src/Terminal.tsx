import { useEffect, useRef, useState } from 'react'
import { CornerDownLeft, Server, Bot, Pickaxe, ArrowRight, Shuffle } from 'lucide-react'
import { useGame, money, pages, type Page } from './ui'
import { income, slots } from './game'

const commands: Record<string, Page> = {
  map: 'network',
  top: 'ranking',
  bank: 'bank',
  ps: 'processes',
  log: 'log',
  market: 'market',
  hw: 'hardware',
  sw: 'software',
}
const help = 'open <uzel> · random · status · map · ps · hw · sw · top · market · bank · log · clear'
export function Terminal() {
  const { g, open, go } = useGame()
  const [query, setQuery] = useState('')
  const [result, setResult] = useState('')
  const history = useRef<string[]>([]),
    cursor = useRef(0)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !document.querySelector('dialog[open]') &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault()
        field.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const mining = g.targets.filter((t) => t.linkUntil > g.time)
  const cashflow = mining.reduce((n, t) => n + income(g, t), 0)
  function random() {
    const pool = g.targets.filter(
      (t) => t.level <= g.upgrades.decoder && !g.tasks.some((job) => job.targetId === t.id),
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
    if (command === 'clear') return
    if (command === 'random') return random()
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
    const name = command.replace(/^open\s+/, '')
    const t = g.targets.find((t) => t.name.toLowerCase() === name || t.ip === name)
    if (t) return open(t.id)
    const page = (Object.keys(pages) as Page[]).find((p) => pages[p][0].toLowerCase() === command)
    if (page) return go(page)
    const matches = g.targets.filter((t) => t.name.toLowerCase().includes(name) || t.ip.startsWith(name))
    if (matches.length === 1) return open(matches[0].id)
    setResult(
      matches.length
        ? 'Upřesni uzel · ' +
            matches
              .slice(0, 5)
              .map((t) => t.name)
              .join(' / ')
        : 'Neznámý uzel nebo příkaz. Pro nápovědu napiš help.',
    )
  }
  return (
    <section className="hero">
      <div className="hero-copy">
        <h2>
          Ghostline <span>OS</span>
          <i aria-hidden />
        </h2>
        <div className="live-counts">
          <span>
            <Server size={15} />
            {g.targets.length - g.bots.length} serverů
          </span>
          <span>
            <Bot size={17} />
            {g.bots.length} botů
          </span>
          <span className="cash">
            <Pickaxe size={15} />
            {money(cashflow)}/s
          </span>
        </div>
        <form
          className="cmd"
          onSubmit={(e) => {
            e.preventDefault()
            execute()
          }}
        >
          <label htmlFor="command">
            {g.name.toLowerCase()}
            <span>@gl</span>:~$
          </label>
          <input
            ref={field}
            id="command"
            aria-label="Herní terminál"
            value={query}
            placeholder="název, IP nebo help"
            onChange={(e) => setQuery(e.target.value)}
            spellCheck={false}
            autoCorrect="off"
            autoComplete="off"
            autoCapitalize="none"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setQuery('')
                setResult('')
                field.current?.blur()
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
        {result && (
          <div role="status" className="result">
            {result}
            <button aria-label="Zavřít výstup" onClick={() => setResult('')}>
              ×
            </button>
          </div>
        )}
        <div className="start-buttons">
          <button className="btn" onClick={() => go('network')}>
            Prozkoumat síť
            <ArrowRight size={16} />
          </button>
          <button className="btn subtle" onClick={random}>
            <Shuffle size={16} />
            Náhodný cíl
          </button>
        </div>
      </div>
      <div className="corner" aria-hidden="true" />
    </section>
  )
}
