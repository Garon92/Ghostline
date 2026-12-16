import { crews } from './depth'
import { salvageLead } from './salvage'
import { tune } from './pulse'
import { Select } from './Select'
import { useId, useState, type CSSProperties } from 'react'
import { Gavel, Trophy, Clock3, Boxes, RadioTower, History, Check, Plus, ChevronRight } from 'lucide-react'
import {
  artifacts,
  swaps,
  barter,
  series,
  groups,
  grades,
  joinAuction,
  bid,
  minimum,
  watch,
  stopWatch,
  standings,
  benefit,
  equip,
  sellCopy,
  pieces,
  resale,
  type Lot,
} from './auctions'
import { useGame, left, money, PanelTitle, Avatar, time } from './ui'
import './saleroom.css'

const code = (i: number) => String(i + 1).padStart(2, '0')
const accent = (set: number) => ({ '--sr': series[set].color }) as CSSProperties
const percent = (n: number) => (n > 0 ? '+' : '') + n + ' %'

function Relic({ item }: { item: number }) {
  const key = useId()
  const art = artifacts[item]
  const c = series[art.set].color
  const metal = 'url(#' + key + 'm)'
  const light = 'url(#' + key + 'l)'
  const dark = '#09141d'
  return (
    <svg className="sr-art" viewBox="0 0 280 124" aria-hidden="true">
      <defs>
        <radialGradient id={key + 'l'}>
          <stop stopColor={c} stopOpacity=".4" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={key + 'm'} x2=".35" y2="1">
          <stop stopColor="#f6f7ec" />
          <stop offset=".18" stopColor={c} />
          <stop offset=".3" stopColor="#334553" />
          <stop offset=".46" stopColor="#142330" />
          <stop offset=".86" stopColor={c} />
          <stop offset="1" stopColor="#182434" />
        </linearGradient>
      </defs>
      <ellipse cx="140" cy="68" rx="138" ry="78" fill={light} />
      <g fill="none" stroke={c} strokeOpacity=".33" strokeWidth=".8">
        <path d="M56 34V14H76M204 14H224V34M224 90v20H204M76 110H56V90M32 62H248M140 5v114" />
        <circle cx="140" cy="62" r="52" strokeDasharray="1 4" />
      </g>
      <ellipse cx="140" cy="111" rx="52" ry="4" fill="#030911" opacity=".8" />
      <g transform={'translate(140 59) rotate(' + (-12 + (item % 4) * 3) + ')'} fill={metal} stroke={c}>
        {art.set === 0 ? (
          <g>
            <rect x="-58" y="-35" width="116" height="75" rx="4" fill={dark} />
            <rect x="-58" y="-39" width="116" height="75" rx="4" />
            <rect x="-53" y="-33" width="106" height="55" rx="3" fill={dark} />
            <path d="M-50 -29H50V-14H-50z" fill={c} />
            <path d="M-46 -25h58m-58 5h72" stroke={dark} strokeWidth="2" />
            <rect x="-38" y="-10" width="76" height="24" rx="12" />
            {[-24, 24].map((x) => (
              <g key={x}>
                <circle cx={x} cy="2" r="9" fill={dark} />
                <circle cx={x} cy="2" r="6" strokeWidth="3" strokeDasharray="3 3" fill="none" />
              </g>
            ))}
            <path d="M-43 36l5 -12h76l5 12z" fill={dark} />
            <path d="M-10 -4H10V8H-10z" fill={dark} />
          </g>
        ) : art.set === 1 ? (
          <g transform="rotate(-16)">
            <path
              d="M-57 -18L-46 -29H-18L-7 -16V-8H59V10H50V22H41V12H33V24H24V9H-7V16L-18 29H-46L-57 18Z"
              strokeWidth="2"
            />
            <path d="M-45 -13H-27V13H-45z" fill={dark} />
            <path d="M-16 -2H55M-17 4H40" stroke={dark} strokeWidth="2" />
            <path d="M-21 -23v46" strokeWidth="4" strokeDasharray="2 2" />
          </g>
        ) : art.set === 2 ? (
          <g>
            <path d="M-42 -34L0 -47L42 -34L36 16L0 49L-36 16Z" strokeWidth="2" />
            <path d="M-34 -28L0 -38L34 -28L29 13L0 39L-29 13Z" fill={dark} />
            <path d="M0 -28L8 -10L28 -7L12 6L17 24L0 14L-17 24L-12 6L-28 -7L-8 -10Z" />
            <circle r="8" fill={dark} />
          </g>
        ) : art.set === 3 ? (
          <g>
            <path d="M-46 -36H46V36H-46Z" />
            {[-43, 43].map((x) => (
              <rect key={x} x={x - 7} y="-43" width="14" height="86" rx="4" />
            ))}
            {Array.from({ length: 15 }, (_, j) => (
              <rect
                key={j}
                x={-36 + j * 4.8}
                y="-33"
                width="4.3"
                height="66"
                rx="2"
                stroke="#311922"
                strokeWidth=".7"
              />
            ))}
            <path d="M-10 -34h20v68h-20z" fill={dark} />
            <path d="M-4 -28H4V28H-4Z" strokeDasharray="1 3" fill="none" />
          </g>
        ) : (
          <g>
            <circle cy="3" r="46" fill={dark} />
            <circle r="46" strokeWidth="2" />
            <circle r="41" fill={dark} strokeWidth="3" strokeDasharray="1 3" />
            {art.set === 4 ? (
              <>
                <circle r="35" />
                <circle r="27" fill={dark} />
                <circle r="24" fill={light} />
                <circle r="15" fill={dark} />
                <path d="M-15 -12q8 -11 23 -6" stroke="#e2ecff" strokeWidth="3" fill="none" />
                <circle cx="-8" cy="-6" r="4" fill="#fff" />
              </>
            ) : (
              <>
                <circle r="34" />
                <path d="M-23 13L-8 -14L4 13L17 -14H27L8 22H0L-10 2L-15 13Z" fill={dark} />
              </>
            )}
          </g>
        )}
      </g>
      <g fill={c} fontSize="10" fontFamily="monospace">
        <text x="8" y="18">
          Z.{code(item)}
        </text>
        <text x="271" y="111" textAnchor="end">
          {'0' + (art.grade + 1)}
        </text>
        {Array.from({ length: 13 }, (_, i) => (
          <rect
            key={i}
            x={8 + i * 2.7}
            width={1 + ((i * 7 + item) % 2)}
            y="100"
            height={(i + item) % 3 === 0 ? 8 : 12}
          />
        ))}
      </g>
    </svg>
  )
}

function Plate({ item }: { item: number }) {
  const x = artifacts[item]
  return (
    <div className="sr-plate" style={accent(x.set)}>
      <Relic item={item} />
      <div className="sr-inset">
        <div className="sr-row sr-caption">
          <span>{series[x.set].name}</span>
          <span>{grades[x.grade]}</span>
        </div>
        <h3 title={x.lore}>{x.name}</h3>
        <div>
          {x.district} · {x.points} b.
        </div>
      </div>
    </div>
  )
}

function Live({ lot }: { lot: Lot }) {
  const { g, commit } = useGame()
  const [value, setValue] = useState('')
  const x = artifacts[lot.item]
  const min = minimum(lot)
  const amount = Number(value || min)
  const bidder = g.bots.find((b) => b.id === lot.leader)
  const mine = lot.proxy > 0
  const send = () => {
    const err = bid(g, lot.id, amount)
    if (commit(err, lot.proxy ? 'Strop uložen. Vedeš.' : 'Soupeř měl vyšší strop. Peníze ti zůstávají.'))
      setValue('')
  }
  return (
    <article className={'sr-lot panel' + (mine ? ' sr-leading' : '')} style={accent(x.set)}>
      <Plate item={lot.item} />
      <div className="sr-inset sr-live">
        <div className="sr-row">
          <strong>{money(lot.price)}</strong>
          <b className={lot.end - g.time < 10 ? 'sr-last' : ''}>
            <Clock3 size={15} />
            {left(lot.end, g.time)}
          </b>
        </div>
        <div className="sr-track">
          <i style={{ width: Math.max(0, (100 * (lot.end - g.time)) / (lot.end - lot.start)) + '%' }} />
        </div>
        <div className="sr-row">
          <span className="sr-name">
            {bidder || mine ? <Avatar id={bidder?.id} /> : null}
            {mine ? 'Vedeš' : bidder?.name || 'Bez nabídky'}
          </span>
          <span title={'Nabídky · ' + lot.bids}>{g.auction!.owned[x.id] ? 'Duplikát' : 'Chybí'}</span>
        </div>
        <div className="sr-row">
          <span>{mine ? 'Blokováno' : 'Min. strop'}</span>
          <b>{money(lot.proxy || min)}</b>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <div className="sr-row sr-input">
            <label>
              $
              <input
                className="sr-limit"
                inputMode="numeric"
                pattern="[0-9]*"
                aria-label={'Strop · ' + x.name}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={String(min)}
              />
            </label>
            <button type="button" onClick={() => setValue(String(Math.max(min, amount) + x.step))}>
              <Plus size={14} />
              {x.step}
            </button>
          </div>
          <button
            className="btn sr-bid"
            disabled={!Number.isSafeInteger(amount) || amount < min || amount > g.money + lot.proxy}
          >
            {amount < min
              ? 'Minimum ' + money(min)
              : amount > g.money + lot.proxy
                ? 'Chybí ' + money(amount - lot.proxy - g.money)
                : mine
                  ? 'Zvýšit na ' + money(amount)
                  : 'Nabídnout do ' + money(amount)}
          </button>
        </form>
      </div>
    </article>
  )
}

function Agent() {
  const { g, commit } = useGame()
  const [scope, setScope] = useState('-1')
  const [cap, setCap] = useState('1000')
  const [total, setTotal] = useState('3000')
  const order = g.auction!.watch
  return (
    <section className="panel">
      <PanelTitle icon={RadioTower}>Nákupní automat</PanelTitle>
      <div className="sr-inset">
        {order ? (
          <div className="sr-row">
            <div>
              <b className="cash">{series[order.set]?.name || 'Všechny série'}</b>
              <div>
                Do {money(order.limit)} za kus · zbývá {money(order.remaining)}
              </div>
            </div>
            <button
              className="btn subtle small sr-stop"
              onClick={() => commit(stopWatch(g), 'Automat zastaven.')}
            >
              Zastavit
            </button>
          </div>
        ) : (
          <form
            className="sr-agent"
            onSubmit={(e) => {
              e.preventDefault()
              commit(watch(g, Number(scope), Number(cap), Number(total)), 'Automat sleduje příští dražby.')
            }}
          >
            <label>
              Série
              <select value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value="-1">Všechny série</option>
                {series.map((s, i) => (
                  <option value={i} key={i}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Strop za kus ($)
              <input
                inputMode="numeric"
                pattern="[0-9]+"
                required
                value={cap}
                onChange={(e) => setCap(e.target.value)}
              />
            </label>
            <label>
              Celkem ($)
              <input
                inputMode="numeric"
                pattern="[0-9]+"
                required
                value={total}
                onChange={(e) => setTotal(e.target.value)}
              />
            </label>
            <button className="btn small subtle sr-start">Spustit</button>
          </form>
        )}
        <p>
          Automat sleduje nové dražby a kupuje jen chybějící kusy. Nepřekročí strop, zbývající rozpočet ani
          volnou hotovost. Zastavení neruší podané nabídky.
        </p>
      </div>
    </section>
  )
}

function Collection({ recovered }: { recovered?: number }) {
  const { g, commit, open, go } = useGame()
  const a = g.auction!
  const [current, select] = useState<number | undefined>(recovered)
  const item =
    current ??
    (a.equipped >= 0
      ? a.equipped
      : Math.max(
          0,
          a.owned.findIndex((n) => n > 0),
        ))
  const x = artifacts[item]
  const n = a.owned[item]
  const joint = crews(g)[0]
  const expedition = joint && salvageLead(g, joint.site)
  const lost = g.deep?.recovered?.includes(item)
  const active = artifacts[a.equipped]
  const nearby = g.targets.find(
    (t) =>
      !t.bot &&
      t.district === x.district &&
      t.level <= g.upgrades.decoder &&
      !g.bots.some((b) => b.holding === t.id),
  )
  return (
    <section className="panel">
      <PanelTitle
        icon={Boxes}
        extra={
          <span>
            {a.owned.filter(Boolean).length} / {artifacts.length}
          </span>
        }
      >
        Moje sbírka
      </PanelTitle>
      <div className="sr-inset">
        <p>
          Bonus série získáš za dva různé kusy a posílíš ho kompletní sadou. Vystavený kus přidá 8 % reputace
          na serverech a 20 % k odměnám za průnik, data a trezor v jeho čtvrti.
        </p>
        <div className="sr-mus">
          <div className="sr-rack">
            {series.map((s, i) => {
              const b = benefit(a, i)
              return (
                <div className="sr-set" key={i} style={accent(i)}>
                  <div>
                    <b>
                      {s.name} · {pieces(a, i)}/{groups[i].length}
                    </b>
                    <div>
                      {s.effect} {b ? <strong>{percent(b)}</strong> : percent(s.partial)}
                      {b !== s.full ? ' → ' + percent(s.full) : ' ✓'}
                    </div>
                  </div>
                  <div className="sr-slots">
                    {groups[i].map((y) => (
                      <button
                        key={y.id}
                        className={a.owned[y.id] ? 'sr-found' : ''}
                        title={y.name}
                        aria-label={y.name + ' · ' + a.owned[y.id] + ' ks'}
                        aria-pressed={item === y.id}
                        onClick={() => select(y.id)}
                      >
                        {a.equipped === y.id ? <Check size={17} /> : code(y.id)}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="sr-display" style={accent(x.set)}>
            <Plate item={item} />
            <div className="sr-inset">
              <p>{x.lore}</p>
              <span>{n ? n + ' ks ve sbírce' : 'Chybí · od ' + money(x.opening)}</span>
              {n > 0 && (
                <button
                  className="btn small sr-equip"
                  disabled={a.equipped === item}
                  onClick={() => commit(equip(g, item), 'Vystaveno · ' + x.name)}
                >
                  {a.equipped === item ? 'Vystaveno' : 'Vystavit'}
                </button>
              )}
              {n > 1 && (
                <button
                  className="btn small subtle sr-sell"
                  onClick={() => commit(sellCopy(g, item), 'Duplikát prodán.')}
                >
                  Prodat kopii · {money(resale(item))}
                </button>
              )}
              {n > 0 && nearby && a.equipped === item && (
                <button className="text-button" onClick={() => open(nearby.id)}>
                  Server ve čtvrti · {nearby.name}
                </button>
              )}
              {!n &&
                !lost &&
                (expedition?.item === item ? (
                  <button
                    className="text-button"
                    data-collect-expedition
                    onClick={() => go('city', 'grid', expedition.site)}
                  >
                    Vyrazit s {expedition.partner} · {expedition.depth}. patro <ChevronRight size={14} />
                  </button>
                ) : (
                  <button
                    className="text-button"
                    onClick={() => {
                      if (commit(tune(g, item))) go('home')
                    }}
                  >
                    Přeladit na {x.district} · Získej společný spoj pro výpravu <ChevronRight size={14} />
                  </button>
                ))}
              <button className="text-button" onClick={() => go('city', 'dawn', x.district)}>
                Obnova · {x.district}
                <ChevronRight size={14} />
              </button>
              {active && active.id !== item && (
                <button className="text-button" onClick={() => select(active.id)}>
                  Vystaveno · {active.name}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Results() {
  const { g } = useGame()
  const rows = standings(g)
  const [more, setMore] = useState(false)
  const { archive } = g.auction!
  return (
    <div className="sr-bottom">
      <section className="panel">
        <PanelTitle icon={Trophy}>Sběratelé</PanelTitle>
        <div className="sr-inset">
          <p>10–50 b. za originál podle vzácnosti, 50 b. za sadu.</p>
          <div className="sr-list">
            {rows.map(
              (r, i) =>
                (more || i < 5 || r.id === 'player') && (
                  <div className={'sr-row' + (r.id === 'player' ? ' cash' : '')} key={r.id}>
                    <span className="sr-name">
                      {i + 1}. <Avatar id={r.id} />
                      {r.name}
                    </span>
                    <span>
                      {r.count} ks · {r.points} b.
                    </span>
                  </div>
                ),
            )}
          </div>
          <button className="text-button" onClick={() => setMore(!more)}>
            {more ? 'Sbalit' : 'Celý žebříček'} <ChevronRight size={14} />
          </button>
        </div>
      </section>
      <section className="panel">
        <PanelTitle icon={History}>Příklepy</PanelTitle>
        <div className="sr-inset sr-list">
          {archive.length ? (
            archive.map((r) => (
              <div className="sr-row" key={r.id}>
                <div>
                  {artifacts[r.item].name}
                  <div className={r.winner === 'player' ? 'cash' : 'muted'}>
                    {time(r.at)} ·{' '}
                    {r.winner === 'player'
                      ? 'Ty'
                      : g.bots.find((b) => b.id === r.winner)?.name || 'Bez zájmu'}
                  </div>
                </div>
                <b>{r.winner ? money(r.price) : '—'}</b>
              </div>
            ))
          ) : (
            <p>Čeká se na první prodej.</p>
          )}
        </div>
      </section>
    </div>
  )
}

function Collectors() {
  const { g, commit, open } = useGame(),
    a = g.auction!
  const [pick, set] = useState(-1)
  const [more, show] = useState(false)
  const items = artifacts.filter((x) => a.owned[x.id] > (a.equipped === x.id ? 1 : 0))
  const give = items.find((x) => x.id === pick) ?? items[0]
  if (!a.owned.some(Boolean)) return null
  const offers = give ? swaps(g, give.id) : []
  return (
    <section className="panel sr-inset sr-collect">
      <h3>Mezi sběrateli</h3>
      <p>
        Vyměň vlastní kus za chybějící. Opustí tvoji sadu a přejde do cizí sbírky. U vzácnějšího kusu pomůže
        nahrávka nebo uzavřený příběh ze čtvrti, kterou nabízíš. Parťák s místním spojem nebo přítel dá
        nejlepší cenu. Vystavený kus ti zůstane.
      </p>
      {give ? (
        <>
          <Select
            label="Nabídnout sběratelům"
            value={String(give.id)}
            items={items.map((x) => ({
              value: String(x.id),
              label: x.name,
              detail: series[x.set].name + ' · ' + a.owned[x.id] + '×',
            }))}
            onChange={(v) => {
              set(Number(v))
              show(false)
            }}
          />
          {offers.slice(0, more ? offers.length : 3).map((o) => (
            <div key={o.item + '-' + o.id}>
              <button onClick={() => open(o.id)}>
                <Avatar id={o.id} />
                {o.name}
              </button>
              <span>
                <b>{artifacts[o.item].name}</b>
                <small>
                  {o.why} · {series[artifacts[o.item].set].name}
                </small>
              </span>
              <button
                className="btn small"
                disabled={g.money < o.price}
                onClick={() => commit(barter(g, o.id, o.offer, o.item, o.price), 'Směna dokončena.')}
                data-barter={o.id}
              >
                Vyměnit {o.price ? ' · doplatit ' + money(o.price) : '1 za 1'}
              </button>
            </div>
          ))}
          {!offers.length && <p>Zatím žádná shoda. Další kusy přibývají sběratelům po skončení dražeb.</p>}
          {offers.length > 3 && (
            <button className="text-button" onClick={() => show(!more)}>
              {more ? 'Sbalit' : 'Všechny nabídky · ' + offers.length}
            </button>
          )}
        </>
      ) : (
        <p>Poslední vystavený kus nelze nabídnout. Vyber jiný do vitríny nebo získej další kopii.</p>
      )}
    </section>
  )
}

export function Saleroom({ collection = false }: { collection?: boolean } = {}) {
  const { g, commit } = useGame()
  const a = g.auction
  if (!a)
    return (
      <section className="saleroom panel">
        <PanelTitle icon={Gavel}>Aukční síň</PanelTitle>
        <div className="sr-inset sr-intro">
          <h3>29 čtvrtí. Z každé zůstal jeden předmět.</h3>
          <p>
            Přihazuj proti stovce hackerů. Sestav šest sérií, získej trvalé bonusy na serverech a vystav
            nejcennější úlovek. Tohle jsou první tři dražby.
          </p>
          <div className="sr-trio">
            {[3, 7, 8].map((i) => (
              <div key={i}>
                <Plate item={i} />
                <div className="sr-row">
                  Vyvolávací cena <strong>{money(artifacts[i].opening)}</strong>
                </div>
              </div>
            ))}
          </div>
          <button className="btn sr-join" onClick={() => commit(joinAuction(g))}>
            <Gavel size={15} /> Vstoupit zdarma
          </button>
          <p>Vstup spustí časomíru. Účast v každé dražbě je dobrovolná.</p>
        </div>
      </section>
    )
  return (
    <div className="saleroom stack">
      {collection && <Collection recovered={g.deep?.result?.artifact} />}
      <section className="panel">
        <PanelTitle icon={Gavel}>Živé dražby</PanelTitle>
        <div className="sr-inset">
          <div className="sr-row">
            <b className="cash">Volné {money(g.money)}</b>
            <span>Blokováno {money(a.lots.reduce((n, x) => n + x.proxy, 0))}</span>
          </div>
          <p>
            Sál zablokuje celý strop, ale přihazuje jen tolik, abys vedl. Při shodě vyhrává dřívější nabídka.
            Když tě někdo přeplatí, dostaneš vše zpět. Při výhře se vrátí rozdíl. Nabídku nelze odvolat.
          </p>
        </div>
      </section>
      <div className="sr-trio">
        {a.lots.map((l) => (
          <Live key={l.id} lot={l} />
        ))}
      </div>
      <Agent />
      {!collection && <Collection />}
      <Collectors />
      <Results />
    </div>
  )
}
