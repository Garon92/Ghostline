import { useId, useState } from 'react'
import {
  ArrowRight,
  Bitcoin,
  CircuitBoard,
  Clock3,
  Gauge,
  HardDrive,
  Power,
  RadioTower,
  Server,
  Warehouse,
  Zap,
} from 'lucide-react'
import {
  autoRenew,
  spot,
  affordable,
  acquire,
  assign,
  boards,
  bonuses,
  BTC,
  btc,
  contract,
  decide,
  dispatch,
  dispatchQuote,
  expand,
  incidents,
  locations,
  production,
  reroute,
  services,
  shiftLength,
  shortfall,
  sites,
  starter,
  swap,
  swapQuote,
  type Cost,
  type LocationId,
  type Room,
  type Service,
} from './estate'
import { left, money, PanelTitle, time, useGame } from './ui'
import { Distribution } from './Workshop.tsx'
import './estate.css'

const price = (cost: Cost) =>
  [cost.cash ? money(cost.cash) : '', cost.btc ? btc(cost.btc) : ''].filter(Boolean).join(' + ') ||
  'Bez poplatku'
const signed = (n: number) => (n < 0 ? '−' : n > 0 ? '+' : '') + money(Math.abs(n))
const per = (n: number) => {
  const v = Math.round((n - 1) * 100)
  return (v > 0 ? '+' : '') + v + ' %'
}
const icons = { mine: Bitcoin, rent: HardDrive, relay: RadioTower, off: Power }
const roles: Service[] = ['mine', 'rent', 'relay', 'off']

function Skyline({ id }: { id: LocationId }) {
  const key = useId()
  const color = id === 'ice' ? '#65dffc' : id === 'tower' ? '#ac96ff' : '#ffb15e'
  return (
    <svg className="es-city" viewBox="0 0 320 118" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={key} cx="50%" cy="74%" r="67%">
          <stop stopColor={color} stopOpacity=".62" />
          <stop offset="1" stopColor="#041018" />
        </radialGradient>
        <pattern id={key + 'grid'} width="6" height="4" patternUnits="userSpaceOnUse">
          <path d="M1 1h2" stroke={color} />
        </pattern>
      </defs>
      <rect width="320" height="118" fill={'url(#' + key + ')'} />
      {Array.from({ length: 34 }, (_, i) => {
        const h = 14 + ((i * 431) % 37) + (i % 5 === 0 ? 16 : 0)
        return (
          <g key={i} transform={'translate(' + i * 10 + ' ' + (95 - h) + ')'} opacity=".54">
            <path d={'M0 0h9v' + h + 'H0zM2 0v-6h1v6z'} fill="#112431" />
            <rect
              x="1"
              y="6"
              width="7"
              height={h - 7}
              fill={'url(#' + key + 'grid)'}
              opacity={i % 4 ? 0.09 : 0.3}
            />
          </g>
        )
      })}
      <path d="M0 46Q79 97 158 54T320 23M0 52Q63 95 158 57T320 27" fill="none" stroke="#12212a" />
      <g fill="#07121a" stroke={color} strokeWidth=".8">
        {id === 'ice' ? (
          <>
            {[76, 119, 162, 205].map((x, i) => (
              <g key={x} transform={'translate(' + x + ' ' + (i % 2) * 13 + ')'}>
                <path d="M0 96L4 36L12 30H35V96Z" />
                <path
                  d="M8 36V28H20V36M26 30V19M30 30V15M10 40V76M14 40V76M18 40V76M22 40V76"
                  opacity=".6"
                  fill="none"
                />
                <rect x="25" y="42" height="30" width="6" fill={color} opacity=".7" />
              </g>
            ))}
            <path d="M42 98V79H265V98Z" />
            <rect x="106" y="82" height="7" width="108" fill={'url(#' + key + 'grid)'} />
          </>
        ) : id === 'tower' ? (
          <>
            <path d="M124 98L158 21H162L196 98H178L160 45L142 98ZM160 22V4M155 26H165M151 36H169M142 54H178M134 71H186" />
            <path d="M119 43L160 51L201 43L193 54L160 61L127 54ZM138 25L160 31L182 25L178 31L160 36L142 31Z" />
            <path d="M92 93L158 27L235 93M83 94L158 35L246 94" fill="none" strokeWidth=".5" />
            <circle cx="160" cy="8" r="1.8" fill="#ff7357" stroke="none" />
          </>
        ) : (
          <>
            <path d="M64 83V30H72V83M248 80V22H256V80M54 33L111 15H149L64 45M266 24L200 10H168L256 36M87 30V51M219 18V50" />
            {[42, 134, 226].map((x) => (
              <g key={x} transform={'translate(' + x + ' 0)'}>
                <path d="M-21 98V61L24 45L73 61V98Z" />
                <path d="M-15 93V65H65V93M-10 77H60M-10 81H60M-10 85H60" opacity=".7" />
                <rect x="-10" y="68" height="5" width="70" fill={'url(#' + key + 'grid)'} />
              </g>
            ))}
          </>
        )}
      </g>
      <path d="M0 98L40 95H76L83 91H205L211 94H271L280 92H320V118H0Z" fill="#050d13" />
      <path
        d="M5 110H315M65 98L51 118M105 98L98 118M218 98L225 118M258 98L272 118"
        stroke={color}
        opacity=".27"
      />
      {[29, 78, 111, 200, 248, 283].map((x) => (
        <path key={x} d={'M' + x + ' 96h4m-1 6h2'} stroke={color} strokeWidth="2" />
      ))}
    </svg>
  )
}

function Sites({ select }: { select: (id: LocationId) => void }) {
  const { g, commit } = useGame()
  const owned = g.estate?.rooms ?? []
  const cost = sites[owned.length]
  if (!cost) return null
  return (
    <div className="es-sites">
      {locations
        .filter((x) => !owned.some((r) => r.id === x.id))
        .map((x) => {
          const plan = production([starter(x.id)])
          const reason = shortfall(g, cost)
          return (
            <section className="panel es-site" key={x.id}>
              <Skyline id={x.id} />
              <div>
                <h3>{x.title}</h3>
                <strong className="steel">{x.perk}</strong>
                <p>
                  {x.id === 'depot'
                    ? 'Chci pravidelný příjem v dolarech.'
                    : x.id === 'ice'
                      ? 'Chci těžit BTC i vydělávat na nájmu.'
                      : 'Chci rychlejší operace s menší stopou.'}
                </p>
                <div className="es-row es-first">
                  <span>Za 4 minuty</span>
                  <b className="cash">
                    {[
                      plan.rent && money(plan.rent * shiftLength),
                      plan.coins && btc(plan.coins * shiftLength),
                      plan.relay && '2× relé',
                    ]
                      .filter(Boolean)
                      .join(' + ')}
                  </b>
                </div>
                <span>Provoz · {money(plan.power * 96)} za směnu</span>
                <button
                  data-site={x.id}
                  className="btn small es-buy"
                  disabled={!!reason}
                  onClick={() => {
                    if (commit(acquire(g, x.id), x.title + ' · převzato')) select(x.id)
                  }}
                >
                  Koupit budovu · {price(cost)}
                </button>
                {reason ? (
                  <small>{reason}</small>
                ) : (
                  !owned.length &&
                  g.money < cost.cash + plan.power * 96 && (
                    <small>
                      Po nákupu ti na první směnu bude chybět {money(cost.cash + plan.power * 96 - g.money)}.
                    </small>
                  )
                )}
              </div>
            </section>
          )
        })}
    </div>
  )
}

function Rates({ p }: { p: ReturnType<typeof production> }) {
  return (
    <div className="es-rates">
      <span>
        <Bitcoin />
        Těžba/min<b>{btc(p.coins * 60)}</b>
      </span>
      <span>
        <HardDrive />
        Nájem/min<b>{money(p.rent * 60)}</b>
      </span>
      <span>
        <RadioTower />
        Relé<b>{p.relay} / 4</b>
      </span>
    </div>
  )
}

function Overview() {
  const { g } = useGame()
  const e = g.estate!,
    r = e.run
  const bill = r ?? e.lastShift
  const on = r && g.time >= r.onlineAt
  const p = r && production(r.rooms, contract(r))
  return (
    <section className="panel es-summary">
      <PanelTitle
        icon={Warehouse}
        extra={
          <span className="es-clock">
            <Clock3 size={15} />
            {r ? left(r.end, g.time) : 'Mimo provoz'}
          </span>
        }
      >
        Ústředny · {e.rooms.length}/3
      </PanelTitle>
      <div className="es-progress">
        <i style={{ width: r ? 100 * (1 - (r.end - g.time) / shiftLength) + '%' : '0%' }} />
      </div>
      <div className="es-body es-row">
        <div>
          <h3 className={on ? 'cash' : 'muted'}>
            {r
              ? on
                ? 'V provozu · ' + p!.power + ' / ' + p!.capacity
                : 'Přepojení · ' + left(r.onlineAt, g.time)
              : bill
                ? 'Poslední směna'
                : 'Připraveno ke spuštění'}
          </h3>
          {bill ? (
            <small>
              Po nákladech {signed(bill.earned - bill.fees)} · {btc(bill.mined - bill.spentBTC)}
            </small>
          ) : (
            <small>Servery čekají. Můžeš spustit výchozí plán nebo před startem změnit služby.</small>
          )}
        </div>
        {on && p ? <Rates p={p} /> : <span className="steel">Peněženka {money(g.money)}</span>}
      </div>
    </section>
  )
}

function Contracts() {
  const { g, commit } = useGame()
  const run = g.estate?.run
  if (!run) return null
  const deal = contract(run)
  if (deal)
    return (
      <div className="panel es-body es-row">
        <b className="steel">{deal.name}</b>
        <span>{deal.description} · do konce směny</span>
      </div>
    )
  if (g.time < run.start + 60)
    return (
      <div className="panel es-body es-row">
        <span>Nabídky přijdou za {left(run.start + 60, g.time)}.</span>
        <small>Přijetí je dobrovolné.</small>
      </div>
    )
  const incident = incidents[run.incident]
  return (
    <section className="panel es-body es-crisis">
      <h3>{incident.name}</h3>
      <p>{incident.text} Smlouva platí do konce směny. Můžeš také pokračovat bez ní.</p>
      <div className="es-sites">
        {incident.offers.map((offer, i) => {
          const reason = shortfall(g, offer)
          const p = production(run.rooms, offer)
          return (
            <button
              className="es-offer"
              key={i}
              disabled={!!reason}
              onClick={() => commit(decide(g, run.start, i), offer.name + ' · přijato')}
            >
              <strong>
                {offer.name} · {price(offer)}
              </strong>
              <span>{offer.description}</span>
              <small>
                {reason ??
                  'Za minutu ' + money(p.rent * 60) + ' · ' + btc(p.coins * 60) + ' · relé ' + p.relay}
              </small>
            </button>
          )
        })}
      </div>
    </section>
  )
}
function Plan({ room, select }: { room: Room; select: (id: LocationId) => void }) {
  const { g, commit } = useGame()
  const e = g.estate!,
    run = e.run
  const info = locations.find((x) => x.id === room.id)!
  const upgrade = boards[room.slots.length - 2]
  const reason = upgrade && shortfall(g, upgrade)
  const { cost, error, plan, seconds } = dispatchQuote(g)
  const effect = bonuses(plan.relay, contract(run))
  const net = plan.rent * seconds + swapQuote(e, 'sell', plan.coins * seconds).cash - cost
  const live = run?.rooms.find((r) => r.id === room.id)
  return (
    <section className="panel">
      <PanelTitle
        icon={CircuitBoard}
        extra={
          <span className="es-clock">
            <Zap size={16} />{' '}
            <span className={plan.power > plan.capacity ? 'rust' : ''}>
              {plan.power} / {plan.capacity}
            </span>
          </span>
        }
      >
        Služba každého serveru
      </PanelTitle>
      <div className="es-body es-planner">
        <div className="es-rail" aria-label="Příkon všech ústředen">
          {Array.from({ length: Math.max(plan.power, plan.capacity) }, (_, i) => (
            <i key={i} className={i >= plan.capacity ? 'over' : i < plan.power ? 'on' : ''} />
          ))}
        </div>
        <div className="es-tabs">
          {e.rooms.map((r) => (
            <button key={r.id} aria-pressed={room.id === r.id} onClick={() => select(r.id)}>
              {locations.find((x) => x.id === r.id)!.title}
            </button>
          ))}
        </div>
        <div className="es-row">
          <span className="steel">{info.perk}</span>
          <small>Servery {room.slots.length}/4</small>
        </div>
        {room.slots.map((slot, i) => (
          <div className="es-slot" key={i}>
            <span>
              <Server size={15} /> 0{i + 1}
            </span>
            {roles.map((id) => {
              const Icon = icons[id]
              return (
                <button
                  key={id}
                  aria-label={'Server ' + (i + 1) + ' · ' + services[id].name}
                  data-service={id}
                  className={live?.slots[i] === id ? 'es-live' : ''}
                  aria-pressed={slot === id}
                  onClick={() => commit(assign(g, room.id, i, id))}
                >
                  <Icon size={16} />
                  <span>
                    {id === 'mine' ? 'BTC' : id === 'rent' ? 'Nájem' : id === 'relay' ? 'Relé' : 'Vyp.'}
                  </span>
                </button>
              )
            })}
          </div>
        ))}
        <small>
          Nájem vydělává dolary, BTC můžeš prodat ve směnárně. Relé zrychluje operace a snižuje stopu.{' '}
          {run ? 'Tečka označuje služby této směny.' : ''}
        </small>
        <Rates p={plan} />
        <div className="es-effects">
          <span>
            Stopa <b>{per(effect.heat)}</b>
          </span>
          <span>
            Doba <b>{per(effect.duration)}</b>
          </span>
          <span>
            REP <b title="Za průnik">{per(effect.rep)}</b>
          </span>
          <span>
            Stažení <b>{per(effect.money)}</b>
          </span>
        </div>
        {run && (
          <small>
            Přepojení zastaví všechny služby na {reroute} s. Stojí $120 a doplatek za vyšší příkon. Čas směny
            se neprodlouží.
          </small>
        )}
        {!error && (
          <div className="es-row">
            <span title="Nájem a hodnota vytěžených BTC při současném výkupu po odečtení ceny spuštění. Bez dalších smluv.">
              {run ? 'Po přepojení' : 'Zisk za směnu'} · včetně prodeje BTC
            </span>
            <b className={net < 0 ? 'rust' : 'cash'}>{signed(Math.trunc(net))}</b>
          </div>
        )}
        <label className="es-renew">
          <input
            type="checkbox"
            checked={e.renew}
            onChange={(event) => commit(autoRenew(g, event.target.checked))}
          />
          Automaticky obnovit · {money(run ? production(run.rooms).power * 96 : plan.power * 96)} / 4 min
        </label>
        {e.renew && (
          <small>Obnovuje se běžící sestava bez smlouvy. Při nedostatku peněz se obnova vypne.</small>
        )}
        <button
          className="btn es-dispatch"
          disabled={!!error}
          onClick={() => commit(dispatch(g, cost), run ? 'Přepojuji servery' : 'Směna začala')}
        >
          {run ? 'Přepojit' : 'Spustit na 4 min'} · {money(cost)}
        </button>
        {error && <small className={plan.power > plan.capacity ? 'rust' : ''}>{error}</small>}
        {upgrade && (
          <div className="es-row es-expand">
            <span>+1 server · +1 příkon{reason && <small>{reason}</small>}</span>
            <button
              className="btn small subtle"
              disabled={!!reason}
              onClick={() => commit(expand(g, room.id), 'Server připojen do plánu')}
            >
              {price(upgrade)} <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

function Wallet() {
  const { g, commit } = useGame()
  const e = g.estate!
  const [side, setSide] = useState<'buy' | 'sell'>('sell')
  const [text, setText] = useState('0,010')
  const buy = side === 'buy'
  const typed = /^\d+(?:[.,]\d{0,6})?$/.test(text) ? Math.round(Number(text.replace(',', '.')) * BTC) : 0
  const units = Number.isSafeInteger(typed) ? typed : 0
  const { average, next, cash } = swapQuote(e, side, units)
  const max = buy ? affordable(e, g.money) : e.wallet
  const valid = Number.isSafeInteger(units) && units > 0 && units <= max && cash >= 1
  const history = e.history
  const lo = Math.min(...history) - 500,
    hi = Math.max(...history) + 500
  const points = history
    .map((v, i) => (300 * i) / Math.max(1, history.length - 1) + ',' + (58 - (54 * (v - lo)) / (hi - lo)))
    .join(' ')
  return (
    <section className="panel es-wallet">
      <PanelTitle
        icon={Bitcoin}
        extra={
          <span className="es-clock">
            <Clock3 size={14} />
            {left(e.nextPrice, g.time)}
          </span>
        }
      >
        Směnárna
      </PanelTitle>
      <div className="es-body">
        <div>
          <small>Moje BTC</small>
          <h3>{btc(e.wallet)}</h3>
        </div>
        <div className="es-row">
          <span>Dolary</span>
          <strong>{money(g.money)}</strong>
        </div>
        <div className="es-row">
          <span>Střed · 1 BTC</span>
          <strong className="amber">{money(spot(e))}</strong>
        </div>
        <div className="es-chart">
          {history.length > 1 ? (
            <svg
              viewBox="0 0 300 62"
              preserveAspectRatio="none"
              role="img"
              aria-label="Vývoj kurzu BTC po 30 sekundách"
            >
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                points={points}
              />
            </svg>
          ) : (
            <small>Čekám na další kurz…</small>
          )}
        </div>
        <div className="es-tabs">
          {(['sell', 'buy'] as const).map((x) => (
            <button key={x} aria-pressed={x === side} onClick={() => setSide(x)}>
              {x === 'sell' ? 'Prodat' : 'Koupit'} <b>{money(swapQuote(e, x, BTC).rate)}</b>
            </button>
          ))}
        </div>
        <div className="es-row">
          <label htmlFor="es-btc">BTC</label>
          <div className="es-field">
            <input
              id="es-btc"
              inputMode="decimal"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <button disabled={!max} onClick={() => setText(String(max / BTC).replace('.', ','))}>
              Max
            </button>
          </div>
        </div>
        {valid && (
          <>
            <div className="es-row">
              <small>Průměr za 1 BTC</small>
              <strong>{money(average)}</strong>
            </div>
            <div className="es-row">
              <small>Střed po směně</small>
              <span>{money(next)}</span>
            </div>
          </>
        )}
        <button
          className="btn es-swap"
          disabled={!valid}
          onClick={() => commit(swap(g, side, units, cash), 'BTC · směněno')}
        >
          {buy ? 'Zaplatíš' : 'Dostaneš'} · {money(cash)}
        </button>
        {!valid && (
          <small>
            {!units
              ? 'Zadej BTC s nejvýše 6 desetinnými místy.'
              : cash < 1
                ? 'Minimální prodej za $1.'
                : 'Dostupné množství · ' + btc(max)}
          </small>
        )}
        <small>
          Nákup posouvá cenu výš, prodej níž. Platíš průměr přes celý objem se započteným rozdílem ±2 %. Kurz
          se mění každých 30 s i podle burzy dat.
        </small>
        {e.swaps.length > 0 && (
          <details>
            <summary>Poslední směny BTC</summary>
            {e.swaps.map((s, i) => (
              <div key={i} className="es-row">
                <small>
                  {time(s.time)} · {s.side === 'buy' ? '+' : '−'}
                  {btc(s.units)}
                </small>
                <b>{money(s.cash)}</b>
              </div>
            ))}
          </details>
        )}
      </div>
    </section>
  )
}

export function Estate() {
  const { g } = useGame()
  const [id, select] = useState<LocationId>()
  const e = g.estate
  const room = e?.rooms.find((r) => r.id === id) ?? e?.rooms[0]
  return (
    <div className="estate stack">
      {room ? (
        <>
          <Overview />
          <Contracts />
          <div className="es-grid">
            <Plan room={room} select={select} />
            <Wallet />
          </div>
        </>
      ) : (
        <section className="panel">
          <PanelTitle icon={Gauge} extra={<span className="cash">{money(g.money)}</span>}>
            Ústředny
          </PanelTitle>
          <div className="es-body">
            <h3>Vyber budovu podle toho, co chceš získat</h3>
            <p>
              Koupí získáš dva servery. Pak spusť čtyřminutovou směnu. Za provoz platíš zvlášť, služby můžeš
              před startem změnit zdarma.
            </p>
          </div>
        </section>
      )}
      {room && <Distribution />}
      <Sites select={select} />
      <details className="panel es-body es-help">
        <summary>Jak plánovat provoz</summary>
        <p>
          Všechny budovy sdílejí proud. Nájem přidává $4 za sekundu na server, na nádraží $5. Těžba přidává
          0,00012 BTC/s, v ledárně 0,00015. Odhad vychází z aktuálního výkupu celého vytěženého objemu. Dolary
          za BTC získáš až směnou. Každý 1 BTC čistých nákupů či prodejů hýbe cenou o 5 % základu, nejvýš o 35
          %. Po 30 s odezní 30 % tohoto objemu. Nákup se zaokrouhluje nahoru, prodej dolů.
        </p>
        <p>
          Každé relé zkrátí nové operace o 3 %, sníží jejich stopu o 6 %, přidá 5 % REP za průnik a 2 % k
          odměně za data. Účinek se sčítá nejvýše čtyřikrát. Štít a mazání stop se nemění.
        </p>
        <p>
          Jednotka příkonu stojí $96 na směnu. Za minutu dorazí dvě nabídky, zvolit můžeš jednu. Bez
          automatické obnovy se provoz na konci směny zastaví. Rozšíření a změny plánu se projeví po přepojení
          nebo při příštím spuštění.
        </p>
      </details>
    </div>
  )
}
