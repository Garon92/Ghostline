import { useEffect, useEffectEvent, useId, useMemo, useRef, useState } from 'react'
import { Lightbulb, Zap } from 'lucide-react'
import { rush, type Task } from './game'
import { useGame } from './ui'
import { circuit, keys, lamps, signal, hint, allOn } from './switchboard.ts'
import './switchboard.css'

export function Switchboard({ job }: { job: Task }) {
  const { g, commit, toast } = useGame()
  const board = useMemo(() => circuit(job), [job])
  const [pressed, setPressed] = useState(0)
  const [preview, setPreview] = useState(-1)
  const [help, setHelp] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const row = signal(board, pressed)
  const suggestion = help ? hint(board, pressed) : -1
  const highlight = suggestion >= 0 ? suggestion : preview
  const dark = lamps.filter((n) => !(row & (1 << n))).map((n) => n + 1)
  function flip(i: number) {
    const next = pressed ^ (1 << i)
    setHelp(false)
    if (signal(board, next) !== allOn) {
      setPressed(next)
      return
    }
    const last = g.logs[0]?.id ?? 0
    const error = rush(g, job.id)
    if (!commit(error)) return
    const problem = g.logs.find((l) => l.id > last && (l.tone === 'warning' || l.tone === 'danger'))
    const saved = Math.ceil(job.end - g.time)
    toast(
      'Signál sladěn · ušetřeno ' + saved + ' s' + (problem ? ' · ' + problem.text : ''),
      problem?.tone ?? 'success',
    )
  }
  const hotkey = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.isComposing
    )
      return
    const dialog = ref.current?.closest('dialog[open]')
    if (!dialog || dialog !== Array.from(document.querySelectorAll('dialog[open]')).at(-1)) return
    if (
      event.target instanceof HTMLElement &&
      event.target.closest('input,select,textarea,[contenteditable]')
    )
      return
    const i = keys.indexOf(event.key.toUpperCase())
    if (i >= 0) {
      event.preventDefault()
      flip(i)
    }
  })
  useEffect(() => {
    const handle = (e: KeyboardEvent) => hotkey(e)
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])
  return (
    <div ref={ref} className="switchboard" role="group" aria-labelledby={id} data-job={job.id}>
      <div className="sw-top">
        <b id={id}>
          <Zap size={15} /> Dokončit hned
        </b>
        <button className="sw-hint" type="button" aria-pressed={help} onClick={() => setHelp(!help)}>
          <Lightbulb size={14} />
          {help ? 'Zkus ' + keys[suggestion] : 'Nápověda'}
        </button>
      </div>
      <div className="sw-help">Rozsviť všech 5 světel. Každý přepínač obrátí označenou dvojici.</div>
      {g.trace + job.trace >= 100 && (
        <div className="rust">Pozor, dokončení teď způsobí 100 % stopy a pokutu.</div>
      )}
      <div className="sw-lamps" role="status" aria-atomic="true">
        <span className="sw-announce">
          Zhasnuto {dark.join(', ')}.{help ? ' Zkus ' + keys[suggestion] + '.' : ''}
        </span>
        {lamps.map((i) => (
          <span
            key={i}
            aria-hidden="true"
            data-lit={!!(row & (1 << i))}
            className={board.pairs[highlight]?.includes(i) ? 'sw-mark' : ''}
          >
            <i />
            {i + 1}
          </span>
        ))}
      </div>
      <svg className="sw-wires" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true">
        {board.pairs.map((pair, i) => (
          <g key={i} className={highlight === i ? 'sw-pulse' : ''}>
            {pair.map((n) => {
              const x = 30 + n * 60
              const y = 50 + 100 * i
              const turn = 4 + i * 5
              return <path key={n} d={'M' + x + ' 0V' + turn + 'H' + y + 'V20'} />
            })}
          </g>
        ))}
      </svg>
      <div className="sw-keys">
        {board.pairs.map(([a, b], i) => (
          <button
            type="button"
            key={i}
            aria-label={'Přepínač ' + keys[i] + ' · světla ' + (a + 1) + ' a ' + (b + 1)}
            aria-pressed={!!(pressed & (1 << i))}
            aria-keyshortcuts={keys[i]}
            className={suggestion === i ? 'sw-guide' : ''}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') setPreview(i)
            }}
            onFocus={() => setPreview(i)}
            onBlur={() => setPreview(-1)}
            onPointerLeave={() => setPreview(-1)}
            onClick={() => flip(i)}
          >
            <kbd>{keys[i]}</kbd>
            <span>
              {a + 1}
              <i />
              {b + 1}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
