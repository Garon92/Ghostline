import { memo, useId, useState, type CSSProperties } from 'react'
import {
  Cable,
  Factory,
  LifeBuoy,
  TrainFront,
  RadioTower,
  Plus,
  ChevronRight,
  RotateCw,
  Undo2,
  X,
  Lock,
  LayoutGrid,
  Bolt,
  Zap,
  Check,
  ArrowRight,
} from 'lucide-react'
import {
  activate,
  blueprint,
  capacity,
  districts,
  knownDistricts,
  network,
  place,
  ports,
  powerOn,
  rebuild,
  roles,
  rotate,
  services,
  type Layout,
} from './backbone.ts'
import { PanelTitle, useGame, time } from './ui'
import { owner } from './game'
import { Workshop } from './Workshop.tsx'
import { sources, recipes } from './logistics'
import { tune } from './pulse'
import './backbone.css'

const glyphs = [TrainFront, Factory, LifeBuoy, RadioTower]
const directions = ['sever', 'východ', 'jih', 'západ']
const zone = (id: number) => String(id + 1).padStart(2, '0')
const accent = (role: number) => ({ '--bb': roles[role].color }) as CSSProperties
const delta = (n: number) => (n > 0 ? '+' : '') + n

// Each powered cell illuminates its own group of buildings. A new district changes that silhouette.
const Horizon = memo(function Horizon({ tiles, preview = false }: { tiles: Layout; preview?: boolean }) {
  const key = useId()
  const grid = network(tiles)
  return (
    <svg className="bb-sky" viewBox="0 0 720 112" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <linearGradient id={key} x2="0" y2="1">
          <stop stopColor="#06121e" />
          <stop offset=".64" stopColor={grid.loops ? '#346b77' : '#223e54'} />
          <stop offset="1" stopColor="#c68476" />
        </linearGradient>
        <radialGradient id={key + 'sun'}>
          <stop stopColor="#8ec4d9" stopOpacity=".52" />
          <stop offset="1" stopColor="#5f9ac6" stopOpacity="0" />
        </radialGradient>
        <pattern id={key + 'w'} width="5" height="6" patternUnits="userSpaceOnUse">
          <path d="M1 1h2" stroke="white" strokeWidth="2" />
        </pattern>
      </defs>
      <rect width="720" height="112" fill={'url(#' + key + ')'} />
      <ellipse cx="498" cy="49" rx="162" ry="92" fill={'url(#' + key + 'sun)'} />
      <circle cx="498" cy="47" r="31" fill="#d9eef7" opacity=".69" />
      {Array.from({ length: 80 }, (_, i) => (
        <path
          key={i}
          d={'M' + i * 9 + ' 103v-' + (15 + ((i * 29) % 41)) + 'h10V103'}
          fill="#152938"
          opacity=".57"
        />
      ))}
      {tiles.map((t, i) => {
        const seed = t?.id ?? i + 10
        const lit = !preview && grid.lit[i] && t
        const c = lit ? roles[districts[lit.id].role].color : '#375461'
        return (
          <g key={i} transform={'translate(' + 80 * i + ' 0)'}>
            {Array.from({ length: 4 }, (_, j) => {
              const h = 21 + ((seed * 13 + j * 23) % 62)
              return (
                <g key={j} transform={'translate(' + j * 20 + ' ' + (99 - h) + ')'}>
                  <path d={'M0 0H19V' + h + 'H0zM4 0v-3h10v3z'} fill="#08161e" stroke="#1b3645" />
                  <path d="M6 -3V-11" stroke="#091c28" />
                  <circle cx="6" cy="-12" r="1.25" fill={lit ? '#ff8b67' : '#304a54'} />
                  <path d={'M17 1v' + h + 'M14 2v' + h} stroke={c} opacity=".7" />
                  <path
                    d={'M3 5v' + (h - 10) + 'M7 5v' + (h - 7) + 'M10 7v' + (h - 13)}
                    stroke={c}
                    strokeDasharray={j % 2 ? '3 3' : '1 2 4 5'}
                    strokeWidth="2"
                    opacity={lit ? 0.83 : 0.25}
                  />
                  <rect
                    x="1"
                    y={h / 2}
                    width="12"
                    height={h / 4}
                    fill={'url(#' + key + 'w)'}
                    opacity={lit ? 0.39 : 0.04}
                  />
                </g>
              )
            })}
            <path d="M4 108H76" stroke={c} strokeWidth="2" />
          </g>
        )
      })}
      <path d="M0 90Q210 104 360 82T720 90" fill="none" stroke="#071018" strokeWidth="4" />
      <path
        d="M0 90Q210 104 360 82T720 90"
        className={grid.loops ? 'bb-train' : ''}
        fill="none"
        stroke={grid.loops ? '#fdd29a' : '#47677b'}
        strokeDasharray="12 3 6 79"
      />
      <rect y="99" width="720" height="6" fill="#071018" />
    </svg>
  )
})

function Conduit({ mask, live = 0 }: { mask: number; live?: number }) {
  return (
    <svg viewBox="0 0 100 100" className="bb-pipes" aria-hidden="true">
      {directions.map((d, i) =>
        mask & (1 << i) ? (
          <g key={d} transform={'rotate(' + 90 * i + ' 50 50)'} className={live & (1 << i) ? 'bb-flow' : ''}>
            <path d="M50 50V0" stroke="#03090e" strokeWidth="14" />
            <path d="M50 50V0" className="bb-line" strokeWidth="8" />
            <path d="M50 46V0" className="bb-beam" strokeWidth="2.5" />
            <path d="M42 5H58" className="bb-collar" strokeWidth="3" />
          </g>
        ) : null,
      )}
    </svg>
  )
}

function Board({ tiles, at, choose }: { tiles: Layout; at: number; choose: (i: number) => void }) {
  const n = network(tiles)
  return (
    <div className="bb-board">
      {tiles.map((tile, i) => {
        const area = tile && districts[tile.id]
        const Icon = area ? glyphs[area.role] : Plus
        const exits = directions.filter((_, k) => ports(tile) & (1 << k)).join(', ')
        const label =
          (i === 4 ? 'Jádro' : 'Pole ' + (i + 1)) +
          ' · ' +
          (area
            ? area.name +
              ' · ' +
              roles[area.role].name +
              ' · ' +
              (n.lit[i] ? 'připojeno' : 'odpojeno') +
              ' · ' +
              exits
            : 'prázdné')
        return (
          <button
            key={i}
            className="bb-tile"
            data-cell={i}
            data-lit={n.lit[i]}
            data-empty={!tile}
            aria-pressed={i === at}
            aria-label={label}
            title={label}
            style={area ? accent(area.role) : undefined}
            onClick={() => choose(i)}
          >
            {tile && <Conduit mask={ports(tile)} live={n.lit[i] ? n.lines[i] : 0} />}
            <span className="bb-sign">
              <Icon />
            </span>
            {area && <small>{zone(area.id)}</small>}
            {i === 4 && <Bolt className="bb-core" size={14} />}
            {area && <b>{area.name}</b>}
          </button>
        )
      })}
    </div>
  )
}

function Utilities({ tiles }: { tiles: Layout }) {
  const { g, commit } = useGame()
  const a = g.backbone!
  const n = network(tiles)
  const i = a.service
  const active = services[i]
  const ready = n.pairs[i] > 0 && n.rate > 0
  const pending = Math.max(0, capacity - a.charge[i])
  return (
    <section className="panel bb-utilities">
      <PanelTitle icon={Zap}>Městské služby</PanelTitle>
      <div className="bb-inset">
        <div className="bb-row">
          <b>{active.name}</b>
          <span className={ready ? 'cash' : 'amber'}>
            {!n.pairs[i]
              ? 'Chybí spojení'
              : !n.rate
                ? 'Chybí okruh'
                : pending
                  ? Math.ceil(pending / n.rate) + ' s'
                  : 'Čeká na využití'}
          </span>
        </div>
        <div className="bb-meter">
          <i style={{ width: (100 * a.charge[i]) / capacity + '%' }} />
        </div>
        <div className="bb-row muted">
          <span>
            {a.charge[i]} / {capacity}
          </span>
          <span>{ready ? '+' + n.rate : 0} za s</span>
        </div>
        <p>
          {ready ? (
            <>
              Po nabití získáš <b className="cash">{active.effect}</b>. Služba poběží dál. Přepnutím o nabití
              nepřijdeš.
            </>
          ) : !n.loops ? (
            'Uzavři vedení do kruhu. Nabití pak poroste samo.'
          ) : (
            'Propoj na desce sousední pole typu ' +
            roles[active.pair[0]].name +
            ' a ' +
            roles[active.pair[1]].name +
            '.'
          )}
        </p>
        <div className="bb-jobs">
          {services.map((s, j) => {
            const available = !!n.pairs[j]
            const [x, y] = s.pair
            const A = glyphs[x],
              B = glyphs[y]
            return (
              <button
                data-utility={j}
                className="bb-job"
                aria-pressed={i === j}
                disabled={!available}
                key={s.name}
                onClick={() => commit(activate(g, j))}
              >
                <span className="bb-duo">
                  <A color={roles[x].color} />
                  <B color={roles[y].color} />
                </span>
                <span>
                  <b>{s.name}</b>
                  <small>
                    {roles[x].name} + {roles[y].name} · {s.effect}
                  </small>
                </span>
                {i === j ? <Check size={17} /> : available ? <ChevronRight size={17} /> : <Lock size={14} />}
              </button>
            )
          })}
        </div>
        {a.last && (
          <div className="bb-row cash">
            <span>
              {time(a.last.at)} · {services[a.last.service].name}
            </span>
            {a.last.text}
          </div>
        )}
      </div>
    </section>
  )
}

function Benefits({ tiles }: { tiles: Layout }) {
  const n = network(tiles)
  return (
    <div className="bb-effects">
      {roles.map((role, i) => {
        const Icon = glyphs[i]
        return (
          <div key={role.name} style={accent(i)}>
            <Icon size={16} />{' '}
            <span>
              {role.name} · {role.label}
            </span>
            <b>{delta(n.effects[i])} %</b>
          </div>
        )
      })}
    </div>
  )
}

function DistrictTray({ at, change }: { at: number; change: (tiles: Layout) => void }) {
  const { g, open, go, commit } = useGame()
  const [preview, setPreview] = useState<number>()
  const [filter, setFilter] = useState(-1)
  const known = knownDistricts(g)
  const tiles = g.backbone!.tiles
  const installed = tiles[at]
  const id = preview ?? installed?.id ?? known.find((n) => !tiles.some((t) => t?.id === n)) ?? 4
  const area = districts[id]
  const ready = known.includes(id)
  const source = tiles.findIndex((tile) => tile?.id === id)
  const proposal = place(tiles, at, id)
  const before = network(tiles)
  const after = network(proposal)
  const sites = g.targets.filter((t) => !t.bot && t.district === area.name && t.level <= g.upgrades.decoder)
  const server = sites.find((t) => !owner(g, t) || owner(g, t)?.id === g.ally?.botId) || sites[0]
  const order = districts
    .filter((d) => filter === -1 || d.role === filter)
    .sort((a, b) => Number(known.includes(b.id)) - Number(known.includes(a.id)))
  return (
    <section className="panel bb-tray">
      <PanelTitle
        icon={LayoutGrid}
        extra={
          <span>
            {known.length} / {districts.length}
          </span>
        }
      >
        Čtvrti
      </PanelTitle>
      <div className="bb-inset">
        <p>
          Čtvrť odemkne získaný spoj na mapě, první průnik, vydražený předmět, nahraná ozvěna nebo území tvého
          klanu. Vyber čtvrť pro pole {at + 1} a zkontroluj změny.
        </p>
        <div className="bb-inspector" style={accent(area.role)}>
          <div>
            <b>
              {zone(id)} · {area.name}
            </b>
            <div>
              {roles[area.role].name} ·{' '}
              {source >= 0 ? 'pole ' + (source + 1) : ready ? 'k dispozici' : 'zamčeno'}
            </div>
          </div>
          {ready && source !== at && (
            <div className="bb-diff">
              Zapojeno {delta(after.count - before.count)} · okruhy {delta(after.loops - before.loops)}
              <div>Výkon {delta(after.rate - before.rate)} za s</div>
            </div>
          )}
          {ready && source !== at && (
            <button className="btn small bb-place" onClick={() => change(proposal)}>
              {source >= 0 && installed ? 'Vyměnit' : source >= 0 ? 'Přesunout' : 'Vložit'} na {at + 1}
              <ArrowRight size={15} />
            </button>
          )}
          {!ready && (
            <button
              className="text-button"
              onClick={() => {
                if (commit(tune(g, id))) go('home')
              }}
            >
              Získat spoj na mapě <ArrowRight size={14} />
            </button>
          )}
          {server && (
            <button className="text-button bb-visit" onClick={() => open(server.id)}>
              {ready ? 'Server' : 'Navštívit'} · {server.name}
              <ChevronRight size={14} />
            </button>
          )}
        </div>
        <div className="bb-tabs">
          {[-1, 0, 1, 2, 3].map((i) => (
            <button
              key={i}
              aria-pressed={filter === i}
              onClick={() => {
                setFilter(i)
                setPreview(i === -1 ? undefined : districts.find((d) => d.role === i)?.id)
              }}
            >
              {roles[i]?.name ?? 'Vše'}
            </button>
          ))}
        </div>
        <div className="bb-catalog">
          {order.map((d) => {
            const Icon = glyphs[d.role]
            const on = tiles.findIndex((t) => t?.id === d.id)
            return (
              <button
                className="bb-card"
                data-area={d.id}
                data-locked={!known.includes(d.id)}
                aria-pressed={id === d.id}
                key={d.id}
                style={accent(d.role)}
                onClick={() => setPreview(d.id)}
              >
                <span className="bb-sample">
                  <Conduit mask={on >= 0 ? ports(tiles[on]) : d.ports} />
                  <Icon size={17} />
                </span>
                <span>
                  {d.name}
                  <small>
                    {zone(d.id)} · {roles[d.role].name}
                    {on >= 0 ? ' · pole ' + (on + 1) : ''}
                  </small>
                </span>
                {!known.includes(d.id) && <Lock size={13} />}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

const initial = blueprint()
export function Backbone() {
  const { g, commit } = useGame()
  const [at, select] = useState(0)
  const [history, remember] = useState<Layout[]>([])
  const links = sources(g)
  const a = g.backbone
  if (!a)
    return (
      <section className="backbone panel">
        <PanelTitle icon={Cable}>Páteř města</PanelTitle>
        <Horizon tiles={initial} preview />
        <div className="bb-inset bb-start">
          <h3>Rozsviť město a vydělávej na jeho provozu</h3>
          <p>
            Zapnutím vylepšíš operace na všech serverech. Pak otoč věž vlevo nahoře. Uzavřeš okruh a Noční trh
            ti každých 125 sekund vyplatí $600.
          </p>
          {links.length > 0 && (
            <b className="cash">
              Spoj {links[0].target.name} můžeš po zapnutí použít i v dílně. Vyrobíš si tak tahy navíc na
              mapě.
            </b>
          )}
          <button className="btn bb-power" onClick={() => commit(powerOn(g))}>
            <Zap size={17} /> Zapnout zdarma
          </button>
        </div>
      </section>
    )
  const tiles = a.tiles
  const n = network(tiles)
  const current = tiles[at]
  const moved = rotate(tiles, at)
  const next = network(moved)
  const changed = current && ports(current) !== ports(moved[at])
  const suggested = tiles.findIndex((tile, i) => tile && network(rotate(tiles, i)).loops > n.loops)
  const kit = a.workshop?.bins.find((b) => b.quantity > 0)
  const hint = !n.count
    ? 'Vlož čtvrť do středu. Jádro zásobuje celou síť.'
    : !n.loops && tiles[0]?.id === 3 && !tiles[0].turn && network(rotate(tiles, 0)).loops
      ? 'Otoč věž v levém horním rohu a uzavři první okruh.'
      : 'Proud vede ze středu. Vyber pole a dalším klepnutím ho otoč.'
  function change(layout: Layout) {
    if (commit(rebuild(g, layout))) remember((old) => [tiles, ...old.slice(0, 11)])
  }
  return (
    <div className="backbone stack">
      <section className="panel">
        <Horizon tiles={tiles} />
        <div className="bb-status" aria-live="polite">
          <span>
            Zapojeno <b>{n.count} / 9</b>
          </span>
          <span>
            Okruhy <b>{n.loops}</b>
          </span>
          <span>
            Výkon <b>{n.rate} / s</b>
          </span>
          <button
            className="btn small subtle"
            onClick={() => document.getElementById('workshop')?.scrollIntoView({ block: 'start' })}
          >
            <Factory size={15} />{' '}
            {kit
              ? recipes[kit.kind].name + ' × ' + kit.quantity
              : links.length
                ? 'Vyrobit tah navíc'
                : 'Jak získat tah navíc'}{' '}
            ↓
          </button>
        </div>
      </section>
      <div className="bb-dual">
        <section className="panel bb-plan">
          <PanelTitle icon={Cable}>Páteř města</PanelTitle>
          <div className="bb-inset">
            {suggested >= 0 ? (
              <div className="bb-action">
                <div>
                  <b>{n.loops ? 'Další okruh urychlí služby' : 'Uzavři okruh'}</b>
                  <p>
                    {districts[tiles[suggested]!.id].name} · pole {suggested + 1}{' '}
                    {network(rotate(tiles, suggested)).pairs[a.service]
                      ? '→ ' + services[a.service].effect
                      : ''}
                  </p>
                </div>
                <button
                  className="btn small"
                  data-loop={suggested}
                  onClick={() => {
                    select(suggested)
                    change(rotate(tiles, suggested))
                  }}
                >
                  Otočit pole {suggested + 1}
                </button>
              </div>
            ) : (
              <p className="bb-hint">{hint}</p>
            )}
            <Board
              tiles={tiles}
              at={at}
              choose={(i) => {
                if (i === at && changed) change(moved)
                else select(i)
              }}
            />
            <div className="bb-row">
              <b>
                {at + 1} · {current ? districts[current.id].name : 'Volné pole'}
              </b>
              <span className={n.lit[at] ? 'cash' : 'muted'}>
                {at === 4 ? 'Jádro' : current ? (n.lit[at] ? 'Připojeno' : 'Bez proudu') : ''}
              </span>
            </div>
            <div className="bb-controls">
              <button className="btn small bb-turn" disabled={!changed} onClick={() => change(moved)}>
                <RotateCw size={15} /> Otočit
              </button>
              <button
                className="btn small subtle bb-remove"
                disabled={!current}
                onClick={() => change(place(tiles, at, null))}
              >
                <X size={15} /> Vyjmout
              </button>
              <button
                className="btn small subtle bb-undo"
                disabled={!history.length}
                onClick={() => {
                  if (commit(rebuild(g, history[0]))) remember(history.slice(1))
                }}
              >
                <Undo2 size={15} /> Zpět
              </button>
            </div>
            <div className="muted">
              {changed
                ? 'Po otočení · ' +
                  next.count +
                  ' čtvrtí · ' +
                  next.loops +
                  ' okruhů · výkon ' +
                  next.rate +
                  '/s'
                : current
                  ? 'Tato čtvrť vede do všech čtyř stran.'
                  : 'Vyber čtvrť v seznamu níže.'}
            </div>
            <Benefits tiles={tiles} />
            <p>
              Každá napájená čtvrť přidá 2 % na všech serverech. Spoj stejného typu přidá další bod. V
              zapojené čtvrti získáš navíc 12 % peněz a 8 % reputace.
            </p>
          </div>
        </section>
        <Utilities tiles={tiles} />
      </div>
      <Workshop change={change} />
      <DistrictTray key={at} at={at} change={change} />
      <details className="panel bb-rules">
        <summary>Jak fungují okruhy a bonusy</summary>
        <p>
          Šedé konce vedení musí mířit k sobě. Okruh vznikne, když se z jednoho napájeného pole dostaneš po
          vedení zpět jinou cestou. Výkon začíná na 1 bodu za sekundu po uzavření prvního okruhu. Každý okruh
          přidá 3 body a spoj různých typů 1 bod.
        </p>
        <p>
          Při 1 000 bodech proběhne zvolená služba. Když není co prodloužit nebo snížit, nabití počká. Při
          rozpojení sítě se postup neztratí.
        </p>
        <p>
          Spoje zkrátí dobu a kryty sníží růst stopy nejvýš o 10 %. Trhy zvýší odměny za průnik, data a trezor
          až o 14 %. Věže přidají nejvýš 14 % reputace. Místní bonusy se přičtou zvlášť. Změny platí pro nově
          spuštěné operace.
        </p>
      </details>
    </div>
  )
}
