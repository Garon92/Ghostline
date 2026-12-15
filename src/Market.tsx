import {
  ArrowRight,
  AudioLines,
  Box,
  ChartNoAxesCombined,
  Clock3,
  Fingerprint,
  Map,
  ReceiptText,
  ScanFace,
  Server,
  Wallet,
} from 'lucide-react'
import { categories, marketMinute, price, sell, stock, type Category } from './exchange'
import { useGame, left, money, num, PanelTitle } from './ui'

const icons = [AudioLines, ReceiptText, Box, ScanFace, Fingerprint, Map]
function Quote({ category, index }: { category: Category; index: number }) {
  const { g, open, commit } = useGame()
  const owned = stock(g, category.id)
  const current = price(g, category)
  const diff = current - price(g, category, -1)
  const Icon = icons[index]
  const sources = g.targets.filter((t) => t.specialty === category.id)
  const candidate = sources
    .filter((t) => t.level <= g.upgrades.decoder)
    .sort(
      (a, b) =>
        Number(a.downloaded && a.accessUntil > g.time) - Number(b.downloaded && b.accessUntil > g.time) ||
        a.downloads - b.downloads ||
        a.level - b.level,
    )[0]
  const source = candidate ?? sources[0]
  const points = Array.from({ length: 16 }, (_, i) => [
    i * 10,
    48 - (price(g, category, i - 15) / category.base - 0.3) * 32,
  ])
  const color = diff >= 0 ? 'cash' : 'pink'
  function trade(amount: number) {
    commit(sell(g, category, amount, current), 'Prodáno · +' + money(amount * current))
  }
  return (
    <section className="panel quote">
      <div className="quote-name">
        <span className="tile">
          <Icon size={22} />
        </span>
        <div>
          <h3>{category.title}</h3>
          <small>
            {category.id} · {owned} ks
          </small>
        </div>
      </div>
      <div className="quote-data">
        <div>
          <b className="mono">{money(current)}</b>
          <small className={color}>
            {diff > 0 ? '+' : diff < 0 ? '−' : ''}
            {money(Math.abs(diff))} / min
          </small>
        </div>
        <svg
          className={color}
          role="img"
          aria-label="Vývoj ceny za 15 minut"
          viewBox="0 0 154 52"
          preserveAspectRatio="none"
        >
          <path d="M0 26 H150" stroke="currentColor" opacity=".25" strokeDasharray="3 5" />
          <polyline
            fill="none"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="2"
            points={points.map((p) => p.join(',')).join(' ')}
          />
          <circle cx="150" cy={points[15][1]} r="3" fill="currentColor" />
        </svg>
      </div>
      {owned > 0 ? (
        <div className="sales">
          <button className="btn small" onClick={() => trade(owned)}>
            Prodat · {money(current * owned)}
          </button>
          {owned > 1 && (
            <button className="btn small subtle" onClick={() => trade(1)}>
              Prodat 1 ks
            </button>
          )}
        </div>
      ) : (
        <button className="btn subtle small" onClick={() => open(source.id)}>
          <Server size={15} />
          {source.name} · Úr. {source.level}
          <ArrowRight size={14} />
        </button>
      )}
    </section>
  )
}
export function Market() {
  const { g } = useGame()
  const total = categories.reduce((n, c) => n + stock(g, c.id) * price(g, c), 0)
  return (
    <div className="stack market">
      <section className="panel inset market-heading">
        <PanelTitle
          icon={ChartNoAxesCombined}
          extra={
            <span className="mono purple">
              <Clock3 size={15} />
              {left((marketMinute(g) + 1) * 60, g.time)}
            </span>
          }
        >
          Burza dat
        </PanelTitle>
        <p>
          Za každé stažení dat dostaneš kromě dolarů i jeden vzorek. Ceny se mění každou minutu. Můžeš prodat
          hned, nebo počkat na vyšší nabídku.
        </p>
        <div className="split">
          <span className="muted">Vzorky ve sbírce · {num(stock(g))} ks</span>
          <strong className="cash mono">
            <Wallet size={16} /> {money(total)}
          </strong>
        </div>
      </section>
      <div className="quotes">
        {categories.map((category, index) => (
          <Quote key={category.id} category={category} index={index} />
        ))}
      </div>
    </div>
  )
}
