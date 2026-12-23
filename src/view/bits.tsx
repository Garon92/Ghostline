import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { CARDS, MODS, SCRIPTS, halves, isFused } from '../core/index.ts'
import { bits, cardBits, cardTerms, count, glossary, mentioned, rareName, terms, typeName, type Bit } from '../core/text.ts'
import type { Card, Dive } from '../core/types.ts'
import { cue } from '../audio/sound.ts'
import { hash } from '../core/rng.ts'
import { hackers } from '../world/hackers.ts'
import { Icon } from './icons'
import { game } from './store.ts'

// ---------------------------------------------------------------- tips

interface TipState {
  el: Element
  body: ReactNode
  side: 'top' | 'right' | 'left' | 'bottom'
}
let tip: TipState | null = null
const tipSubs = new Set<() => void>()
const tell = () => tipSubs.forEach((f) => f())
export function showTip(el: Element, body: ReactNode, side: TipState['side'] = 'top') {
  tip = { el, body, side }
  tell()
}
export function hideTip(el?: Element) {
  if (!tip || (el && tip.el !== el)) return
  tip = null
  tell()
}
let timer: ReturnType<typeof setTimeout>
/** Where the mouse has just clicked. What comes up under it on the next screen did not ask to be explained, it waits for the first move. */
let rest: { x: number; y: number } | undefined
let later: (() => void) | undefined
window.addEventListener(
  'pointerdown',
  (e) => {
    rest = { x: e.clientX, y: e.clientY }
    later = undefined
  },
  true,
)
window.addEventListener(
  'pointermove',
  (e) => {
    if (!rest || Math.hypot(e.clientX - rest.x, e.clientY - rest.y) < 6) return
    rest = undefined
    later?.()
    later = undefined
  },
  true,
)
/** A long press has just explained something, the click which follows is not a choice. */
let explained = false
/** When the finger came down and how long it has to stay for a long press. */
let pressed = 0
const HOLD = 380
/** Explains anything on hover, on keyboard focus and after a long press. What the mouse only passes over may `wait`. */
export function tipFor(body: () => ReactNode, side: TipState['side'] = 'top', wait = 0) {
  return {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const el = e.currentTarget
      const tell = () => {
        const text = body()
        if (text) showTip(el, text, side)
      }
      const start = () => {
        clearTimeout(timer)
        if (wait) timer = setTimeout(tell, wait)
        else tell()
      }
      if (rest) later = start
      else start()
    },
    onPointerLeave: (e: React.PointerEvent) => {
      later = undefined
      clearTimeout(timer)
      // A finger leaves with every tap. Only what it was holding down goes away with it.
      if (e.pointerType === 'mouse' || explained) hideTip(e.currentTarget)
    },
    onPointerDown: (e: React.PointerEvent) => {
      const el = e.currentTarget
      explained = false
      pressed = e.timeStamp
      clearTimeout(timer)
      if (e.pointerType !== 'mouse')
        timer = setTimeout(() => {
          const text = body()
          if (!text) return
          explained = true
          showTip(el, text, side)
        }, HOLD)
      else hideTip(el)
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (!explained) return
      explained = false
      e.preventDefault()
      e.stopPropagation()
    },
    onContextMenu: (e: React.MouseEvent) => {
      if (explained) e.preventDefault()
    },
    onPointerUp: (e: React.PointerEvent) => {
      clearTimeout(timer)
      const el = e.currentTarget as HTMLElement
      // On a busy phone the clock may run out before the page hears that the finger is already gone. That was a tap.
      if (explained && e.timeStamp - pressed < HOLD) {
        explained = false
        hideTip(el)
      }
      // A sign which does nothing else explains itself after a plain tap as well.
      if (e.pointerType === 'mouse' || explained || el.tabIndex !== 0 || el.matches('button, a, input')) return
      const text = tip?.el !== el && body()
      if (text) showTip(el, text, side)
      else hideTip(el)
    },
    onPointerCancel: () => clearTimeout(timer),
    onFocus: (e: React.FocusEvent) => {
      const text = e.currentTarget.matches(':focus-visible') && body()
      if (text) showTip(e.currentTarget, text, side)
    },
    onBlur: (e: React.FocusEvent) => hideTip(e.currentTarget),
  }
}
export function TipLayer() {
  useSyncExternalStore(
    (f) => {
      tipSubs.add(f)
      return () => void tipSubs.delete(f)
    },
    () => tip,
  )
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const b = box.current
    if (!tip || !b) return
    const r = tip.el.getBoundingClientRect()
    if (!tip.el.isConnected) return hideTip()
    const w = b.offsetWidth
    const h = b.offsetHeight
    const gap = 12
    let { side } = tip
    if (side === 'top' && r.top - h - gap < 6) side = 'bottom'
    else if (side === 'bottom' && r.bottom + h + gap > innerHeight - 6) side = 'top'
    if (side === 'right' && r.right + w + gap > innerWidth - 6) side = 'left'
    else if (side === 'left' && r.left - w - gap < 6) side = 'right'
    let x = side === 'left' ? r.left - w - gap : side === 'right' ? r.right + gap : r.left + r.width / 2 - w / 2
    let y = side === 'top' ? r.top - h - gap : side === 'bottom' ? r.bottom + gap : r.top + r.height / 2 - h / 2
    x = Math.max(8, Math.min(innerWidth - w - 8, x))
    y = Math.max(8, Math.min(innerHeight - h - 8, y))
    b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`
    b.style.opacity = '1'
  })
  useEffect(() => {
    const away = () => hideTip()
    const down = (e: PointerEvent) => {
      if (tip && !(e.target instanceof Node && tip.el.contains(e.target))) hideTip()
    }
    window.addEventListener('scroll', away, true)
    window.addEventListener('resize', away)
    window.addEventListener('pointerdown', down, true)
    return () => {
      window.removeEventListener('scroll', away, true)
      window.removeEventListener('resize', away)
      window.removeEventListener('pointerdown', down, true)
    }
  }, [])
  if (!tip) return null
  return (
    <div className="tip" role="tooltip" ref={box} style={{ opacity: 0 }}>
      {tip.body}
    </div>
  )
}

// ---------------------------------------------------------------- texts

export function Bits({ list }: { list: Bit[] }) {
  return (
    <>
      {list.map((b, i) =>
        b.t === 'text' ? (
          b.v
        ) : b.t === 'num' ? (
          <b key={i} className={'num ' + (b.mood ?? '')}>
            {b.v}
          </b>
        ) : (
          <b key={i} className={'term t-' + b.k}>
            {b.v}
          </b>
        ),
      )}
    </>
  )
}
export const Rich = ({ text }: { text: string }) => <Bits list={bits(text)} />
export function Terms({ keys }: { keys: string[] }) {
  if (!keys.length) return null
  return (
    <dl className="terms">
      {keys.map((k) => (
        <div key={k}>
          <dt className={'t-' + k}>{glossary[k].name}</dt>
          <dd>{glossary[k].text}</dd>
        </div>
      ))}
    </dl>
  )
}

// ---------------------------------------------------------------- program tickets

const rosettes = new Map<string, string>()
/** Every program has its own security print, drawn from its name. */
function rosette(k: string): string {
  const known = rosettes.get(k)
  if (known) return known
  const h = hash('ticket:' + k)
  const petals = 5 + (h % 9)
  const inner = 0.28 + ((h >>> 5) % 30) / 100
  const twist = 2 + ((h >>> 11) % 4)
  let path = ''
  for (const ring of [0, 1, 2]) {
    const phase = (ring / 3) * Math.PI * 2
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2
      const r = 46 * (1 - inner + inner * Math.cos(a * petals + phase) * Math.cos(a * twist + ring))
      const x = 60 + r * Math.cos(a) * 1.18
      const y = 50 + r * Math.sin(a)
      path += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)
    }
    path += 'Z'
  }
  rosettes.set(k, path)
  return path
}
const reach = (k: string, up: number) => {
  const def = CARDS[k]
  if (!def.target && !def.r) return ''
  const r = def.r?.[up ? 1 : 0] ?? 1
  if (def.target === 'linka') return ''
  return r >= 9 ? 'celá síť' : r > 1 ? `dosah ${r}` : def.target === 'ice' ? 'vedle' : ''
}
const shots = new Map<string, HTMLImageElement>()
/** Pictures of programs which may soon lie in the hand are fetched ahead, so that none of them blinks in late. */
export function preload(list: { k: string }[]) {
  for (const c of list)
    for (const { k } of halves(c.k)) {
      if (shots.has(k)) continue
      const img = new Image()
      img.src = `./art/p/${k}.webp`
      shots.set(k, img)
    }
}
const Shot = ({ k, side = '' }: { k: string; side?: string }) => (
  <img className={side} src={`./art/p/${k}.webp`} alt="" width={432} height={288} decoding="async" draggable={false} />
)
/** The picture of a program. A welded one shows both halves with the hot seam between them. */
export function Picture({ k }: { k: string }) {
  const two = isFused(k) ? halves(k) : null
  return (
    <span className="ticket-art" aria-hidden>
      {two ? (
        <>
          <Shot k={two[0].k} side="half a" />
          <Shot k={two[1].k} side="half b" />
          <i className="seam" />
        </>
      ) : (
        <Shot k={k} />
      )}
    </span>
  )
}
const again: [RegExp, string][] = [
  [/^Dvakrát zásah/, '2×'],
  [/^Třikrát zásah/, '3×'],
]
export const Ticket = memo(function Ticket({
  k,
  up,
  cost,
  d,
  target,
  v,
  mark,
}: {
  k: string
  up: number
  cost?: number
  d?: Dive
  target?: number
  /** Changes with every move so that numbers in the text stay current. */
  v?: number
  mark?: string
}) {
  void v
  const def = CARDS[k]
  const now = cost ?? def.cost[up ? 1 : 0]
  const printed = def.cost[up ? 1 : 0]
  const far = reach(k, up)
  const list = cardBits({ k, up }, d, target)
  // The number everybody looks for stands on the left edge, which stays in sight even in a full hand.
  const main = (as: 'z' | 'k') => list.find((b) => b.t === 'num' && b.as === as) as (Bit & { t: 'num' }) | undefined
  const strike = main('z')
  const guard = main('k')
  const long = list.reduce((n, b) => n + b.v.length, 0)
  const two = isFused(k) ? CARDS[halves(k)[1].k].type : ''
  return (
    <div className={`ticket ${def.type} r${def.rare} ${up ? 'up' : ''} ${two ? 'fused to-' + two : ''}`}>
      <div className="ticket-in">
        <Picture k={k} />
        <span className="ticket-side">
          {def.dead ? null : (
            <span className={'ticket-cost ' + (now < printed ? 'less' : now > printed ? 'more' : '')}>
              {now < 0 ? 'X' : now}
            </span>
          )}
          {strike && (
            <span className={'ticket-val z ' + (strike.mood ?? '')}>
              <Icon name="Zap" size={12} stroke={2.4} />
              {again.find(([x]) => x.test(def.text))?.[1]}
              {strike.v}
            </span>
          )}
          {guard && (
            <span className={'ticket-val k ' + (guard.mood ?? '')}>
              <Icon name="Shield" size={12} stroke={2.4} />
              {guard.v}
            </span>
          )}
        </span>
        <span className="ticket-name">
          {def.name}
          {up ? '+' : ''}
        </span>
        <svg className="ticket-print" viewBox="0 0 120 100" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <path d={rosette(k)} />
        </svg>
        <div className={'ticket-text ' + (long < 34 ? 'big' : long < 70 ? 'mid' : long > 128 ? 'tiny' : long > 98 ? 'small' : '')}>
          <p>
            <Bits list={list} />
          </p>
        </div>
        <div className="ticket-kind">
          <span>{far}</span>
          <span>{mark ?? typeName[def.type]}</span>
        </div>
      </div>
    </div>
  )
})
export function CardTip({ k, up }: { k: string; up: number }) {
  const def = CARDS[k]
  return (
    <div className="tip-card">
      <b>
        {def.name}
        {up ? '+' : ''}
      </b>
      <small>
        {typeName[def.type]} · {rareName[def.rare]}
      </small>
      {!up && !def.dead && (
        <p className="tip-up">
          <Icon name="Wrench" size={13} />
          <span>
            Po vylepšení: {def.cost[1] !== def.cost[0] && <b>{def.cost[1] < 0 ? 'X' : count(def.cost[1], 'takt', 'takty', 'taktů')}. </b>}
            <Bits list={cardBits({ k, up: 1 })} />
          </span>
        </p>
      )}
      <Terms keys={cardTerms(k)} />
    </div>
  )
}
/** What the lifted program or script does. On a phone it stands in for the big ticket, which would cover the network. */
export function AimNote({ card, script, d, target, ask, onClick }: { card?: Card; script?: string; d: Dive; target?: number; ask: string; onClick: () => void }) {
  const def = card ? CARDS[card.k] : SCRIPTS[script!]
  // The tap which lifts a program ends right here, under the finger. Only a tap which also began here counts.
  const mine = useRef(false)
  return (
    <button
      className={'aim-note ' + (card ? CARDS[card.k].type : 'skript')}
      data-go="aim"
      onPointerDown={() => void (mine.current = true)}
      onClick={(e) => {
        if (mine.current || !e.detail) onClick()
        mine.current = false
      }}
    >
      <b>
        {def.name}
        {card?.up ? '+' : ''}
        <small>{card ? reach(card.k, card.up) : 'skript'}</small>
      </b>
      <span>{card ? <Bits list={cardBits(card, d, target)} /> : <Rich text={scriptText(script!)} />}</span>
      <em>{ask}</em>
    </button>
  )
}
/** Small line with a program name which unfolds the whole ticket. */
export function CardChip({ c, note }: { c: { k: string; up: number }; note?: string }) {
  const def = CARDS[c.k]
  return (
    <span className={'chip-card ' + def.type} tabIndex={0} {...tipFor(() => <Ticket k={c.k} up={c.up} />, 'right')}>
      <Icon name={def.icon} size={15} />
      {def.name}
      {c.up ? '+' : ''}
      {note && <em>{note}</em>}
    </span>
  )
}
export const sortDeck = (deck: Card[]) => {
  const order = { utok: 0, trik: 1, proces: 2, smeti: 3 }
  return deck
    .slice()
    .sort(
      (a, b) =>
        order[CARDS[a.k].type] - order[CARDS[b.k].type] ||
        CARDS[a.k].name.localeCompare(CARDS[b.k].name, 'cs') ||
        b.up - a.up,
    )
}

/** Same programs lie on one pile. */
export function piles(list: Card[]) {
  const out: { c: Card; n: number }[] = []
  for (const c of list) {
    const same = out.find((x) => x.c.k === c.k && x.c.up === c.up)
    if (same) same.n++
    else out.push({ c, n: 1 })
  }
  return out
}
export const Times = ({ n }: { n: number }) => (n > 1 ? <i className="times">×{n}</i> : null)

const latest = { t: -1e9, x: 0, y: 0, again: false }
window.addEventListener(
  'click',
  (e) => {
    const now = performance.now()
    latest.again = e.detail > 1 || (e.detail === 1 && now - latest.t < 350 && Math.hypot(e.clientX - latest.x, e.clientY - latest.y) < 24)
    if (!latest.again) Object.assign(latest, { t: now, x: e.clientX, y: e.clientY })
  },
  true,
)
/** A double click is one decision. Its second half would answer the next question, which has just come up under the pointer. */
export const twice = (e: React.MouseEvent) => e.detail > 0 && latest.again
let finger = false
/** The last touch came from a finger, which cannot hover. */
export const byFinger = () => finger
window.addEventListener('pointerdown', (e) => (finger = e.pointerType !== 'mouse'), true)
window.addEventListener('keydown', () => (finger = false), true)
/** There is no hover under a finger: the first tap lifts a ticket to read it, the second one takes it. */
export function useLift(take: (c: Card) => void) {
  const [lifted, setLifted] = useState(-1)
  const press = (c: Card, e: React.MouseEvent) => {
    if (!finger && twice(e)) return
    if (finger && lifted !== c.id) {
      cue('lift')
      setLifted(c.id)
      return
    }
    setLifted(-1)
    take(c)
  }
  return { lifted, press }
}
export const Again = () => <span className="again">Klepni znovu</span>

// ---------------------------------------------------------------- modules, scripts, people

const rarity = { start: 'Výbava', 1: 'Běžný modul', 2: 'Neobvyklý modul', 3: 'Vzácný modul', boss: 'Modul z\u00a0konečné', dar: 'Dar', vec: 'Věc od cestujícího' }
export function ModTip({ k, count }: { k: string; count?: number }) {
  const m = MODS[k]
  return (
    <div className="tip-mod">
      <b>{m.name}</b>
      <small>{rarity[m.rare]}</small>
      <p>{m.text}</p>
      {m.count && count !== undefined && (
        <p className="tip-count">
          Počítadlo: {count} z {m.count}
        </p>
      )}
      <Terms keys={mentioned(m.text)} />
      {m.lore && <q>{m.lore}</q>}
    </div>
  )
}
/** Only the terms behind a text which is already readable on the screen. */
export const termTip = (text: string) => {
  const keys = mentioned(text.replaceAll('*', ''))
  return keys.length ? (
    <div className="tip-mod">
      <Terms keys={keys} />
    </div>
  ) : null
}
export function ModBadge({ k, count, flash }: { k: string; count?: number; flash?: number }) {
  const m = MODS[k]
  return (
    <span
      key={flash}
      className={`mod m-${m.rare} ${flash ? 'flash' : ''}`}
      tabIndex={0}
      aria-label={`${m.name}: ${m.text}`}
      {...tipFor(() => <ModTip k={k} count={count} />, 'bottom')}
    >
      <Icon name={m.icon} size={18} />
      {!!count && <i>{count}</i>}
    </span>
  )
}
/** Numbers which grow with the lines are written the way they work right now. */
export const scriptText = (k: string) => {
  const { text, now } = SCRIPTS[k]
  const act = game.save.run?.act
  return now && act ? now(Math.min(3, act)) : text
}
/** Whatever a gift or an answer brings, the thing itself says what it does. */
export function gainTip(code: string) {
  const things = code.split(/[ ,;]+/).flatMap((c) => {
    const [, kind, k] = c.match(/^([mj]):(.+)$/) ?? []
    if (kind === 'm' && MODS[k]) return [<ModTip key={c} k={k} />]
    if (kind === 'j' && CARDS[k]) return [<Ticket key={c} k={k} up={0} />]
    return []
  })
  return things.length ? <div className="tip-things">{things}</div> : null
}
export function ScriptTip({ k }: { k: string }) {
  const s = SCRIPTS[k]
  return (
    <div className="tip-mod">
      <b>{s.name}</b>
      <small>Skript na jedno použití</small>
      <p>
        <Rich text={scriptText(k)} />
      </p>
      <Terms keys={terms(s.text)} />
    </div>
  )
}

/** Position of a portrait in the picture sheets. */
export const faceStyle = (sheet: string, n: number, i: number): React.CSSProperties => ({
  backgroundImage: `url(./art/${sheet}.webp)`,
  backgroundSize: `${n * 100}% ${n * 100}%`,
  backgroundPosition: `${((i % n) / (n - 1)) * 100}% ${(Math.floor(i / n) / (n - 1)) * 100}%`,
})
export const cast: Record<string, number> = { revizorka: 1, vypravci: 3, zero: 0, koi: 6, panther: 5, echo: 9 }
/** Which painted face belongs to somebody: the sheet, faces in a row and the number of the face. */
export function portrait(who?: string, name?: string): { sheet: string; n: number; i: number } | undefined {
  if (who !== undefined && who in cast) return { sheet: 'nomads', n: 4, i: cast[who] }
  const i = hackers.findIndex((h) => h.name.toLowerCase() === (name ?? who ?? '').toLowerCase())
  return i < 0 ? undefined : { sheet: `identity-${Math.floor(i / 25) + 1}`, n: 5, i: i % 25 }
}
export function Face({ who, name, size, cell }: { who?: string; name?: string; size?: number; cell?: number }) {
  const p = cell === undefined ? portrait(who, name) : { sheet: 'nomads', n: 4, i: cell }
  const style = p && faceStyle(p.sheet, p.n, p.i)
  return <span className="face" style={{ ...style, ...(size ? { width: size, height: size } : {}) }} aria-hidden />
}

// ---------------------------------------------------------------- small signs

export const Bullet = ({ code, color, size }: { code: string; color?: string; size?: number }) => (
  <span className="bullet" style={{ ...(color ? { background: color } : {}), ...(size ? { fontSize: size } : {}) }}>
    {code}
  </span>
)
/** A number which counts to its new value. */
export function Counting({ n, className }: { n: number; className?: string }) {
  const [shown, setShown] = useState(n)
  const from = useRef(n)
  useEffect(() => {
    const a = from.current
    if (a === n) return
    const t0 = performance.now()
    let frame = requestAnimationFrame(function tick(t) {
      const k = Math.min(1, (t - t0) / 420)
      const v = Math.round(a + (n - a) * (1 - (1 - k) ** 3))
      from.current = v
      setShown(v)
      if (k < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [n])
  return <span className={className}>{shown}</span>
}
export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    box.current?.focus()
    return () => before?.focus?.()
  }, [])
  return (
    <div className="veil" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className={'modal ' + (wide ? 'wide' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
        ref={box}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
          }
          if (e.key !== 'Tab') return
          const list = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input:not([hidden]),textarea,[tabindex="0"]')]
          if (!list.length) return
          const at = list.indexOf(document.activeElement as HTMLElement)
          if (e.shiftKey ? at <= 0 : at === list.length - 1) {
            e.preventDefault()
            list[e.shiftKey ? list.length - 1 : 0].focus()
          }
        }}
      >
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Zavřít" onClick={onClose}>
            <Icon name="X" />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}
