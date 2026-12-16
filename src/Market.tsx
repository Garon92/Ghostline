import { blueprints } from './lab'
import { DirectDesk, Escrow } from './Contracts'
import { useState, type CSSProperties, type PointerEvent } from 'react'
import {
  Activity,
  ChartNoAxesCombined,
  Clock3,
  ListOrdered,
  Radio,
  Server,
  ArrowRight,
  ReceiptText,
} from 'lucide-react'
import {
  book,
  categories,
  exchange,
  marketTrade,
  maxTrade,
  depth,
  placeOrder,
  placeBracket,
  bracketProblem,
  bracketRange,
  cancelOrder,
  portfolio,
  previewTrade,
  indication,
  type Book,
  price,
  reference,
  stock,
  type Category,
  type Side,
} from './exchange'
import { owner } from './game'
import { useGame, money, num, time, PanelTitle } from './ui'
import './market.css'

const signed = (n: number, dollars = true) =>
  (n > 0 ? '+' : n < 0 ? '−' : '') + (dollars ? money : num)(Math.abs(n))
const tone = (n: number) => (n < 0 ? 'rust' : n > 0 ? 'cash' : 'muted')
const timestamp = (t: number) => (t < 0 ? '−' + time(-t).slice(3) : time(t))
const average = (n: number) => '$' + n.toLocaleString('cs-CZ', { maximumFractionDigits: 2 })
const label = (side: Side) => (side === 'buy' ? 'Nákup' : 'Prodej')

// Each market keeps its own signal colour in the switcher, chart and quote readout.
const channels: Record<Category['id'], { ink: string; outline: string; core: string }> = {
  Archiv: {
    ink: '#4aebee',
    outline: 'M3 10V7l11-6 11 6v3m0 8v3l-11 6-11-6v-3',
    core: 'M1 13h3v2H1zm5-3h2v8H6zm4-4h2v16h-2zm4 5h2v6h-2zm4-3h2v12h-2zm4 4h2v4h-2z',
  },
  Trezor: {
    ink: '#ffd16a',
    outline: 'M2 7l5-5h14l5 5v14l-5 5H7l-5-5V7Zm5 0 4 4m6 6 4 4M7 21l4-4m6-6 4-4M2 14h4m16 0h4',
    core: 'M14 7l6 3.5v7L14 21l-6-3.5v-7Zm0 4-3 1.5v3L14 17l3-1.5v-3Z',
  },
  Těžba: {
    ink: '#ff9959',
    outline: 'M3 8l11-6 11 6v12l-11 6-11-6V8Zm0 0 11 6 11-6M14 14v12',
    core: 'M6 12.5l5 2.8v6.2l-5-2.8zm11 2.8 5-2.8v6.2l-5 2.8zM9 8l5-2.7L19 8l-5 2.7z',
  },
  Úkryt: {
    ink: '#87b3ff',
    outline:
      'M2 9V3h6m12 0h6v6M2 19v6h6m12 0h6v-6M5 15v-4l5-5h8l5 5v5m-15 4 1-3v-5l3-3h4l4 4v5l-2 5m-7 0 2-6v-5m3 1v6l-2 6',
    core: 'M1 13h5v2H1zm21 0h5v2h-5z',
  },
  Prestiž: {
    ink: '#ca9cff',
    outline: 'M2 7l12 12L26 7M3 14l11 11 11-11',
    core: 'M14 1l2.2 4.8L21 8l-4.8 2.2L14 15l-2.2-4.8L7 8l4.8-2.2Z',
  },
  Rozcestník: {
    ink: '#68efad',
    outline: 'M2 11h6v6H2zm18-9h6v6h-6zm0 18h6v6h-6zM8 14h5V5h7m-7 9v9h7',
    core: 'M9 14l4-4 4 4-4 4zm10-1h8v2h-8z',
  },
}
const channelStyle = (c: Category) => ({ '--signal': channels[c.id].ink }) as CSSProperties
function Glyph({ c }: { c: Category }) {
  const symbol = channels[c.id]
  return (
    <svg className="mx-glyph" viewBox="0 0 28 28" aria-hidden="true">
      <path d={symbol.outline} fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d={symbol.core} fill="currentColor" fillRule="evenodd" />
    </svg>
  )
}

const percent = (amount: number, base: number) => {
  const ratio = (100 * amount) / base
  return (ratio > 0 ? '+' : '') + ratio.toLocaleString('cs-CZ', { maximumFractionDigits: 1 }) + ' %'
}

function lastMove(b: Book, c: Category) {
  const before = b.history.at(-1)!.bid
  const delta = b.bid - before
  if (!delta) return 'Cena se nezměnila'
  if (!b.previous) return 'Předchozí přecenění'
  const { demand, shock, noise } = b.previous
  const influences = [
    {
      weight: b.previous.flow ?? Math.sign(demand) * Math.min(25, 2 * Math.abs(demand)),
      text:
        b.previous.flow !== undefined
          ? 'Tlak obchodů ' + signed(b.previous.flow, false) + ' %'
          : (demand > 0 ? 'Převaha nákupů' : 'Převaha prodejů') + ' o ' + Math.abs(demand) + ' ks',
    },
    { weight: shock, text: 'Zprávy ' + signed(shock, false) + ' %' },
    { weight: noise, text: 'Kolísání trhu' },
    {
      weight: (24 * (reference(c) - before)) / reference(c),
      text: 'Návrat k základu ' + money(reference(c)),
    },
  ]
  return influences.sort((a, b) => Math.sign(delta) * (b.weight - a.weight))[0].text
}

function Signals({ c }: { c: Category }) {
  const { g } = useGame()
  const b = book(g, c)
  const move = b.bid - price(g, c, -1)
  const trend = b.bid - price(g, c, -5)
  const estimate = indication(b, c)
  const news = exchange(g).news.find((item) => item.category === c.id && item.time > g.time - (g.time % 60))
  return (
    <section className="mx-signals" aria-label="Pohyb trhu">
      <div className="mx-outlook">
        <span>
          Posl. 5 min<b className={tone(trend)}>{percent(trend, b.bid - trend)}</b>
        </span>
        <span title="Rozdíl mezi nákupy a prodeji v této minutě">
          {b.demand === 0 ? 'Vyrovnáno' : b.demand > 0 ? 'Víc nákupů' : 'Víc prodejů'}
          <b className={tone(b.demand)}>{Math.abs(b.demand)} ks</b>
        </span>
        <span title="Výkup po přecenění bez dalších obchodů, zpráv a náhodného kolísání.">
          Odhad výkupu
          <b className={tone(estimate - b.bid)}>
            {money(estimate)} {estimate > b.bid ? '↑' : estimate < b.bid ? '↓' : '→'}
          </b>
        </span>
      </div>
      <div className="mx-cause" title="Nejsilnější vliv při posledním přecenění">
        <Activity size={15} />
        <span>
          Minulá minuta <b className={tone(move)}>{signed(move)}</b> · {lastMove(b, c)}
        </span>
      </div>
      <div className="mx-cause">
        <Radio size={15} />
        <span>
          {news ? (
            <>
              {news.text} <b className={tone(b.shock)}>Zprávy {signed(b.shock, false)} %</b>
            </>
          ) : (
            <>Bez nových zpráv · základ {money(reference(c))}</>
          )}
        </span>
      </div>
    </section>
  )
}

function Sample({ c }: { c: Category }) {
  const { g, go, open } = useGame()
  const b = blueprints.find((b) => b.materials.some((id) => id === c.id))!
  const count = b.materials.filter((id) => stock(g, id) > 0).length
  const progress = g.lab?.unlocked.includes(b.id)
    ? 'hotovo'
    : g.lab?.project?.id === b.id
      ? 'probíhá'
      : count + '/2'
  const source = g.targets
    .filter((t) => !t.bot && t.specialty === c.id && t.level <= g.upgrades.decoder && !owner(g, t))
    .sort(
      (a, b) =>
        Number(a.downloaded && a.accessUntil > g.time) - Number(b.downloaded && b.accessUntil > g.time) ||
        a.downloads - b.downloads ||
        a.level - b.level,
    )[0]

  return (
    <div className="mx-use">
      <strong>
        {c.id} · {c.title}
        <small>
          {g.lab?.unlocked.includes(b.id) || g.lab?.project?.id === b.id
            ? 'Výzkum už má vzorky. Další můžeš prodat nebo směnit.'
            : stock(g, c.id)
              ? 'Prodej vzorek nebo ho použij pro výzkum.'
              : 'Vzorek pro výzkum získáš stažením dat nebo nákupem.'}
        </small>
      </strong>
      {source && (
        <button className="text-button mx-source" onClick={() => open(source.id)}>
          <Server size={15} />
          Stáhnout · {source.name}
          <ArrowRight size={14} />
        </button>
      )}

      <button
        className="text-button"
        onClick={() => go('software', 'lab')}
        title={b.materials.join(' + ') + ' · ' + b.effect}
      >
        Výzkum {b.title} · {progress} <ArrowRight size={14} />
      </button>
    </div>
  )
}

function Chart({ c }: { c: Category }) {
  const { g } = useGame()
  const b = book(g, c)
  const [span, setSpan] = useState(15)
  const [cursor, setCursor] = useState<number>()
  const ticks = span === 5 ? [5, 4, 3, 2, 1, 0] : [span, (2 * span) / 3, span / 3, 0]
  const i = cursor ?? span
  const points = [...b.history.slice(-span), b]
  const point = points[i]
  const lo = Math.min(...points.map((p) => p.bid))
  const hi = Math.max(...points.map((p) => p.ask))
  const peak = Math.max(1, ...points.map((p) => p.volume))
  const x = (j: number) => 5 + (490 * j) / span
  const y = (n: number) => 8 + (119 * (hi - n)) / (hi - lo)
  const path = (key: 'bid' | 'ask') => points.map((p, j) => x(j) + ',' + y(p[key])).join(' ')
  function inspect(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    setCursor(Math.max(0, Math.min(span, Math.round(((e.clientX - r.left) * span) / r.width))))
  }
  return (
    <section className="panel mx-chart" style={channelStyle(c)}>
      <div className="mx-line mx-heading">
        <h3>
          <Glyph c={c} />
          {c.title}
        </h3>
        <div className="mx-toggle">
          {[5, 15, 30].map((n) => (
            <button
              key={n}
              aria-pressed={span === n}
              onClick={() => {
                setSpan(n)
                setCursor(undefined)
              }}
            >
              {n}m
            </button>
          ))}
        </div>
      </div>
      <div
        className="mx-line mx-inspect"
        title="Výkup plnou čarou, nabídka přerušovanou. Sloupce značí počet zobchodovaných kusů."
      >
        <span>{i === span ? 'Teď' : '−' + (span - i) + ' min'}</span>
        <span className="mx-bid">Výkup {money(point.bid)}</span>
        <span className="mx-ask">Nabídka {money(point.ask)}</span>
        <span>{point.volume} ks</span>
      </div>
      <div
        className="mx-plot"
        role="slider"
        aria-label="Historie cen po minutách"
        tabIndex={0}
        aria-valuemin={0}
        aria-valuemax={span}
        aria-valuenow={i}
        aria-valuetext={span - i + ' minut zpět, výkup ' + money(point.bid) + ', nabídka ' + money(point.ask)}
        onKeyDown={(e) => {
          if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
            e.preventDefault()
            setCursor(
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? span
                  : Math.min(span, Math.max(0, i + (e.key === 'ArrowLeft' ? -1 : 1))),
            )
          }
        }}
        onPointerDown={inspect}
        onPointerMove={inspect}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') setCursor(undefined)
        }}
        onBlur={() => setCursor(undefined)}
      >
        <svg viewBox="0 0 500 170" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="mx-wash" x2="0" y2="1">
              <stop stopColor="var(--signal)" stopOpacity=".33" />
              <stop offset="1" stopColor="var(--signal)" stopOpacity=".01" />
            </linearGradient>
            <pattern id="mx-lines" width="6" height="4" patternUnits="userSpaceOnUse">
              <path d="M0 0H6" stroke="var(--signal)" strokeOpacity=".17" />
            </pattern>
          </defs>
          <polygon points={'5,135 ' + path('bid') + ' 495,135'} fill="url(#mx-wash)" />
          <polygon points={'5,135 ' + path('bid') + ' 495,135'} fill="url(#mx-lines)" />
          <path d="M0 135H500" stroke="#28454e" />
          {points.map((p, j) => (
            <path
              key={j}
              d={'M' + x(j) + ' 169 v-' + (28 * p.volume) / peak}
              stroke={
                i === j ? 'var(--signal)' : p.bid < (points[j - 1]?.bid ?? p.bid) ? '#b66554' : '#438d8a'
              }
              strokeWidth={8}
            />
          ))}
          <polyline
            points={path('ask')}
            fill="none"
            stroke="#add1e3"
            strokeWidth="1.3"
            strokeDasharray="5 4"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            className="mx-trace"
            points={path('bid')}
            fill="none"
            stroke="var(--signal)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={'M' + x(i) + ' 0 V170 M0 ' + y(point.bid) + ' H500'}
            stroke="var(--signal)"
            strokeOpacity=".65"
            strokeDasharray="3 4"
          />
        </svg>
        <span className="mx-reticle" style={{ left: x(i) / 5 + '%', top: y(point.bid) / 1.7 + '%' }} />
        <span className="mx-quote" style={{ top: y(point.bid) / 1.7 + '%' }}>
          {money(point.bid)}
        </span>
        {y(point.bid) > 33 && <span className="mx-high">{money(hi)}</span>}
        {y(point.bid) < 102 && <span className="mx-low">{money(lo)}</span>}
      </div>
      <div className="mx-time" aria-hidden="true">
        {ticks.map((min) => (
          <span key={min}>{min === 0 ? 'Teď' : '−' + min + 'm'}</span>
        ))}
      </div>
      <Signals c={c} />
    </section>
  )
}

function Ticket({ c }: { c: Category }) {
  const { g, commit } = useGame()
  const p = portfolio(g, c)
  const b = book(g, c)
  const [side, setSide] = useState<Side>(p.free ? 'sell' : 'buy')
  const [mode, setMode] = useState<'instant' | 'limit' | 'bracket'>('instant')
  const limit = mode === 'limit'
  const bracket = mode === 'bracket'
  const [floor, setFloor] = useState('')
  const [goal, setGoal] = useState('')
  const stop = Number(floor),
    target = Number(goal)
  const { low, high } = bracketRange(c)
  const [qty, setQty] = useState('1')
  const [ask, setAsk] = useState('')
  const buying = side === 'buy'
  const unit = buying ? b.ask : b.bid
  const ladder = depth(b, c, side)
  const cost = limit ? Number(ask) : unit
  const n = Number(qty)
  const max = bracket ? p.free : maxTrade(g, c, side, limit ? cost : undefined)
  const preview = previewTrade(g, c, side, n, limit ? cost : undefined)
  const reason = bracket ? bracketProblem(g, c, n, stop, target) : preview.reason
  const currentBid = mode === 'instant' ? depth(b, c, 'sell')[0].unit : b.bid
  const spread = (mode === 'instant' ? depth(b, c, 'buy')[0].unit : b.ask) - currentBid
  function submit() {
    if (reason) return
    if (bracket) {
      commit(placeBracket(g, c, n, stop, target), 'Hlídač nastaven · ' + num(n) + ' ks')
      return
    }
    if (preview.reason !== null) return
    if (limit) commit(placeOrder(g, c, side, n, cost), 'Limitní pokyn přijat')
    else commit(marketTrade(g, c, side, n, unit, preview.amount), label(side) + ' · ' + money(preview.amount))
  }
  return (
    <section className="panel mx-ticket">
      <div className="mx-desks">
        {(['buy', 'sell'] as const).map((s) => {
          const buy = s === 'buy'
          return (
            <button
              key={s}
              className={'mx-' + s}
              aria-pressed={side === s}
              onClick={() => {
                setSide(s)
                if (buy && bracket) setMode('instant')
                setAsk(String(buy ? b.ask : b.bid))
              }}
            >
              <span>
                {label(s)}{' '}
                <small>{limit ? (buy ? b.askSize : b.bidSize) + ' ks' : bracket ? 'základ' : 'za kus'}</small>
              </span>
              <b>{money(limit || bracket ? (buy ? b.ask : b.bid) : depth(b, c, s)[0].unit)}</b>
              <small>{buy ? b.seller : b.buyer}</small>
            </button>
          )
        })}
      </div>
      <div className="mx-line mx-options">
        <small className="mx-spread" title="O kolik musí stoupnout výkup, aby se vrátila cena nákupu">
          Rozdíl {money(spread)} · {percent(spread, currentBid)}
        </small>
        <div className="mx-toggle">
          <button aria-pressed={mode === 'instant'} onClick={() => setMode('instant')}>
            Ihned
          </button>
          <button
            className="mx-limit"
            aria-pressed={limit}
            onClick={() => {
              if (!limit) setAsk(String(unit))
              setMode('limit')
            }}
          >
            Limit
          </button>
          {!buying && (
            <button
              className="mx-bracket"
              aria-pressed={bracket}
              onClick={() => {
                if (!floor) setFloor(String(Math.max(low, Math.floor(b.bid * 0.88))))
                if (!goal) setGoal(String(Math.min(high, Math.ceil(b.bid * 1.12))))
                setMode('bracket')
              }}
            >
              Hlídač
            </button>
          )}
        </div>
      </div>
      {bracket ? (
        <p className="mx-delivery">
          Jakmile základní výkup při minutovém přecenění dosáhne jedné z hranic nebo ji překročí, hlídač prodá
          celou dávku přes aktuální cenová pásma. Konečná cena se může lišit.
        </p>
      ) : limit ? (
        <p className="mx-delivery">
          Za tvoji cenu nebo lépe, jen ze základní nabídky. Zbytek počká na další aukci.
        </p>
      ) : (
        <details className="mx-depth">
          <summary>Celá dávka ihned · cenová pásma</summary>
          {ladder.map((tier, i) => (
            <div className="mx-line" key={i}>
              <span>{Number.isFinite(tier.size) ? num(tier.size) + ' ks' : 'Další kusy'}</span>
              <b>{money(tier.unit)} / ks</b>
            </div>
          ))}
        </details>
      )}
      <div className="mx-line mx-sizes">
        <label htmlFor="mx-qty">Kusy</label>
        <div>
          <input
            id="mx-qty"
            className="mx-quantity"
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))}
          />
          <button
            title="Čtvrtina dostupného množství"
            disabled={max < 4}
            onClick={() => setQty(String(Math.floor(max / 4)))}
          >
            ¼
          </button>
          <button
            title="Polovina dostupného množství"
            disabled={max < 2}
            onClick={() => setQty(String(Math.floor(max / 2)))}
          >
            ½
          </button>
          <button title={'Nejvýš ' + num(max) + ' ks'} disabled={!max} onClick={() => setQty(String(max))}>
            Max
          </button>
        </div>
      </div>
      {limit && (
        <div className="mx-line">
          <label htmlFor="mx-limit">{buying ? 'Strop' : 'Minimum'} za kus</label>
          <div>
            <input
              className="mx-price"
              id="mx-limit"
              inputMode="numeric"
              value={ask}
              maxLength={5}
              onChange={(e) => setAsk(e.target.value.replace(/\D/g, ''))}
            />
            <span>$</span>
          </div>
        </div>
      )}
      {bracket && (
        <>
          <div className="mx-line">
            <label htmlFor="mx-stop" className="rust">
              Stop při poklesu
            </label>
            <div>
              <input
                id="mx-stop"
                inputMode="numeric"
                maxLength={5}
                value={floor}
                onChange={(e) => setFloor(e.target.value.replace(/\D/g, ''))}
              />
              <span>$</span>
            </div>
          </div>
          <div className="mx-line">
            <label htmlFor="mx-goal" className="cash">
              Cíl při růstu
            </label>
            <div>
              <input
                id="mx-goal"
                inputMode="numeric"
                maxLength={5}
                value={goal}
                onChange={(e) => setGoal(e.target.value.replace(/\D/g, ''))}
              />
              <span>$</span>
            </div>
          </div>
          {!reason && (
            <div className="mx-preview" aria-live="polite">
              <div className="mx-line">
                <span className="rust">≤ {money(stop)}</span>
                <b>Výkup {money(b.bid)}</b>
                <span className="cash">≥ {money(target)}</span>
              </div>
              <div className="mx-gauge" aria-hidden="true">
                <i style={{ left: (100 * (b.bid - stop)) / (target - stop) + '%' }} />
              </div>
              <div className="mx-line">
                <span>Blokace do prodeje či zrušení</span>
                <b>{num(n)} ks</b>
              </div>
            </div>
          )}
        </>
      )}
      {!bracket && preview.reason === null && (
        <div className="mx-preview" aria-live="polite">
          {limit && (
            <div className="mx-line">
              <span>Plnění ihned</span>
              <strong>
                {preview.filled} / {n} ks
              </strong>
            </div>
          )}
          {preview.filled > 0 && (
            <>
              <div className="mx-line">
                <span>
                  {buying ? 'Zaplatíš' : 'Dostaneš'} · {num(preview.filled)} ks
                </span>
                <strong>{money(preview.amount)}</strong>
              </div>
              {preview.filled > 1 && (
                <div className="mx-line">
                  <span>Průměr obchodu</span>
                  <b>{average(preview.average)} / ks</b>
                </div>
              )}
              {preview.lots.length > 1 && (
                <div className="mx-breakdown" aria-label="Rozpis plnění">
                  {preview.lots.map((lot, i) => (
                    <div className="mx-line" key={i}>
                      <span>
                        {num(lot.n)} × {money(lot.unit)}
                      </span>
                      <b>{money(lot.n * lot.unit)}</b>
                    </div>
                  ))}
                </div>
              )}
              <div className="mx-line">
                <span
                  title={
                    buying
                      ? 'Hodnota nových vzorků při aktuálním výkupu po odečtení kupní ceny.'
                      : 'Výnos z prodeje po odečtení průměrných nákladů prodaných kusů.'
                  }
                >
                  {buying ? 'Při zpětném prodeji' : 'Čistý výsledek'}
                </span>
                <span className={tone(preview.result)}>
                  {signed(preview.result)}
                  {preview.basis > 0 && ' · ' + percent(preview.result, preview.basis)}
                </span>
              </div>
              <div className="mx-line">
                <span title="Potřebný průměr výkupu za kus pro pokrytí nákladů">Prodej bez ztráty</span>
                <span>{money(preview.breakEven!)} / ks</span>
              </div>
              <div className="mx-line">
                <span title="O kolik by okamžitě provedené kusy změnily příští výkup bez dalších vlivů">
                  Odhad výkupu po obchodu
                </span>
                <span className={tone(preview.impact)}>
                  {money(preview.estimate)} ({signed(preview.impact)})
                </span>
              </div>
            </>
          )}
          {preview.waiting > 0 && (
            <p className="mx-waiting">
              {preview.unreachable ? 'Tato cena je nedosažitelná.' : 'Čeká ' + preview.waiting + ' ks.'}{' '}
              Blokace {buying ? money(preview.reserved) : preview.waiting + ' ks'}{' '}
              {preview.unreachable ? 'do zrušení.' : 'do plnění nebo zrušení.'}
            </p>
          )}
          <div className="mx-line">
            <span>Poté v peněžence</span>
            <span>{money(preview.balance)}</span>
          </div>
        </div>
      )}
      <div className="sales">
        <button className="btn" disabled={!!reason} onClick={submit}>
          {bracket
            ? 'Nastavit hlídač'
            : limit
              ? 'Zadat pokyn · ' + label(side)
              : (buying ? 'Koupit' : 'Prodat') +
                (preview.reason === null ? ' · ' + money(preview.amount) : '')}
        </button>
        {reason && <p className="rust">{reason}</p>}
      </div>
      <div className="mx-line">
        <span>Volné / blokované</span>
        <b>
          {num(p.free)} / {num(p.locked)} ks
        </b>
      </div>
      <div className="mx-line">
        <span title="Stažený vzorek má nulovou pořizovací cenu">Průměr za kus</span>
        <b>{p.total ? money(p.average) : '—'}</b>
      </div>
      {p.total > 0 && (
        <div className="mx-line">
          <span title="Účetní výsledek všech držených kusů v této kategorii, včetně blokovaných.">
            Při výkupu celé zásoby
          </span>
          <span className={tone(p.unrealized)}>{signed(p.unrealized)}</span>
        </div>
      )}
    </section>
  )
}

function Ledger() {
  const { g, commit } = useGame()
  const s = exchange(g)
  const [tab, setTab] = useState<'mine' | 'flow' | 'news'>('flow')
  return (
    <>
      {s.orders.length > 0 && (
        <section className="panel mx-orders">
          <PanelTitle icon={ListOrdered}>Otevřené pokyny · {s.orders.length}</PanelTitle>
          {s.orders.map((o) => (
            <div key={o.id} className="mx-line">
              <span>
                #{o.id} · {o.category}
              </span>
              <span>
                {o.stop !== undefined ? 'Hlídač · prodej' : label(o.side) + ' za ' + money(o.limit)}
              </span>
              {o.stop !== undefined ? (
                <span>
                  <span className="rust">≤ {money(o.stop)}</span> /{' '}
                  <span className="cash">≥ {money(o.limit)}</span>
                </span>
              ) : (
                <span>
                  Plnění {o.amount - o.remaining}/{o.amount}
                </span>
              )}
              <span>
                Blokace {o.side === 'buy' ? money(o.limit * o.remaining) : num(o.remaining) + ' ks'}
              </span>
              <button
                className="btn small subtle mx-order-cancel"
                onClick={() => commit(cancelOrder(g, o.id), 'Pokyn zrušen')}
              >
                Zrušit
              </button>
            </div>
          ))}
        </section>
      )}
      <section className="panel mx-ledger">
        <div className="mx-toggle">
          <button aria-pressed={tab === 'flow'} onClick={() => setTab('flow')}>
            <Activity size={14} />
            Trh
          </button>
          <button aria-pressed={tab === 'news'} onClick={() => setTab('news')}>
            <Radio size={14} />
            Zprávy
          </button>
          <button aria-pressed={tab === 'mine'} onClick={() => setTab('mine')}>
            <ReceiptText size={14} />
            Mé obchody
          </button>
        </div>
        <div className={'mx-scroll mx-' + tab}>
          {tab === 'mine' && !s.trades.length && <p>Dosud žádné obchody.</p>}
          {tab === 'news'
            ? s.news.map((a) => (
                <div className="mx-line" key={a.time}>
                  <small>
                    {timestamp(a.time)} · {a.category}
                  </small>
                  <span>{a.text}</span>
                  <b className={tone(a.shock)}>{signed(a.shock, false)} %</b>
                </div>
              ))
            : (tab === 'mine' ? s.trades : s.tape).map((t, i) => (
                <div className="mx-line" key={i}>
                  <small>
                    {timestamp(t.time)} · {t.order ? '#' + t.order : t.actor}
                    {t.agreement ? ' · #' + t.agreement + (tab === 'mine' ? ' · ' + t.peer : '') : ''}
                  </small>
                  <span>{t.category}</span>
                  <span className={t.side === 'buy' ? 'steel' : 'cash'}>
                    {t.trigger === 'stop' ? 'Stop' : t.trigger === 'target' ? 'Cíl' : label(t.side)}{' '}
                    {num(t.amount)} × {average(t.price)}
                  </span>
                  <b>{money(t.total ?? t.amount * t.price)}</b>
                  {t.profit !== undefined && (
                    <span className={tone(t.profit)}>Výsledek {signed(t.profit)}</span>
                  )}
                </div>
              ))}
        </div>
      </section>
    </>
  )
}

export function Market({
  initialCategory,
  initialDealer,
}: { initialCategory?: string; initialDealer?: string } = {}) {
  const { g } = useGame()
  const s = exchange(g)
  const [c, select] = useState(
    () =>
      categories.find((x) => x.id === initialCategory) ??
      categories.find((x) => stock(g, x.id)) ??
      categories[0],
  )
  const [direct, setDirect] = useState(!!initialDealer)
  const all = categories.map((x) => portfolio(g, x))
  const escrow =
    s.orders.reduce((v, o) => v + (o.side === 'buy' ? o.limit * o.remaining : 0), 0) +
    (s.agreements?.reduce((v, a) => v + (a.kind === 'buy' ? a.cash : 0), 0) ?? 0)
  const total = (key: 'realized' | 'unrealized' | 'value' | 'total') => all.reduce((a, p) => a + p[key], 0)
  return (
    <div className="stack market">
      <section className="panel mx-top">
        <PanelTitle
          icon={ChartNoAxesCombined}
          extra={
            <span title="Do přecenění" className="mx-clock">
              <Clock3 size={15} />
              <span>Přecenění za</span>
              {Math.ceil(60 - (g.time % 60))} s
            </span>
          }
        >
          Burza dat
        </PanelTitle>
        <div className="mx-caption">
          <span>Vzorky · výkup za kus</span>
          <span className="cash">Peněženka {money(g.money)}</span>
          {escrow > 0 && <span>Blokováno {money(escrow)}</span>}
        </div>
        <div className="mx-instruments">
          {categories.map((x, j) => {
            const unit = price(g, x),
              prior = price(g, x, -1)
            const change = Math.round(100 * (unit / prior - 1))
            return (
              <button
                key={x.id}
                style={channelStyle(x)}
                data-wide={all[j].free >= 10 || undefined}
                title={x.title + ' · základní výkup za kus, změna za minutu, volné vzorky'}
                aria-pressed={x === c}
                onClick={() => select(x)}
              >
                <span className="mx-symbol">
                  <Glyph c={x} />
                  {x.id}
                </span>
                <small title={num(all[j].free) + ' volných vzorků'}>
                  {all[j].free}
                  <span> ks</span>
                </small>
                <b>{money(unit)}</b>
                <span className={tone(change)}>{signed(change, false)} %</span>
              </button>
            )
          })}
        </div>
        <Sample c={c} />
      </section>
      <div className="deal-modes">
        <button aria-pressed={!direct} onClick={() => setDirect(false)}>
          Veřejný trh<small>Ihned či s limitem</small>
        </button>
        <button className="deal-enter" aria-pressed={direct} onClick={() => setDirect(true)}>
          Přímá dohoda<small>Smlouvej nebo směň</small>
        </button>
      </div>
      {direct ? (
        <DirectDesk key={c.id} c={c} initialDealer={initialDealer} />
      ) : (
        <div className="mx-grid">
          <Chart c={c} />
          <Ticket key={c.id} c={c} />
        </div>
      )}
      <Escrow />
      <details className="panel mx-notes">
        <summary>Zásoby a zisk · {total('total')} ks</summary>{' '}
        <div className="mx-metrics">
          <span>
            Peněženka<b>{money(g.money)}</b>
          </span>
          <span>
            Blokace nákupů<b>{money(escrow)}</b>
          </span>
          <span title="Výkup ve všech cenových pásmech, včetně blokovaných kusů">
            Sbírka · {total('total')} ks<b>{money(total('value'))}</b>
          </span>
          <span title="Hodnota sbírky po odečtení pořizovací ceny">
            Zisk při výkupu<b className={tone(total('unrealized'))}>{signed(total('unrealized'))}</b>
          </span>
          <span title="Příjmy z prodeje po odečtení průměrných nákladů">
            Zisk z prodejů<b className={tone(total('realized'))}>{signed(total('realized'))}</b>
          </span>
        </div>
      </details>
      <Ledger />
      <details className="panel mx-notes">
        <summary>Jak se mění cena a co riskuji?</summary>
        <p>
          Odhad vychází z právě známých obchodů a zpráv. Každou minutu se obnoví nabídky obchodníků. Každý
          čistý nákup zvýší tlak na cenu o 2 % ze základu, každý prodej jej o tolik sníží. Tvé obchody ovlivní
          cenu nejvýše o ±3 %, všichni účastníci společně o ±25 %. Přičtou se zprávy a kolísání do ±4 %.
          Výsledný tlak nepřekročí ±38 %. Cena se zároveň vrací o 24 % rozdílu k základu.
        </p>
        <p>
          Stažením dat ze serveru získáš vzorek pro výzkum nebo prodej. Režim Ihned pokryje celou dávku. Po
          vyčerpání základní nabídky automaticky využije další cenová pásma. Rozdělení nákupu ani prodeje
          během jedné minuty výslednou cenu nezmění. Poslední pásmo má neomezený objem. Limitní pokyny se plní
          po částech pouze ze základní nabídky. Hlídač v režimu Prodej porovnává základní výkup při každém
          přecenění s hranicemi Stop a Cíl. Při zásahu jedné z nich prodá rezervovanou dávku po vypořádání
          limitních pokynů za dostupné ceny. Obě hranice tím zaniknou. U nákupních pokynů se přebytek
          blokovaných peněz vrací. Velký prodej může srazit cenu zbytku sbírky. Při okamžitém zpětném prodeji
          tratíš rozdíl cen. Graf ukazuje výkup plnou čarou, nabídku přerušovaně a objem sloupci. Záporný čas
          označuje obchody před připojením.
        </p>
      </details>
    </div>
  )
}
