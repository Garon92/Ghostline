import { useState } from 'react'
import { Factory, Cable, PackageOpen, Handshake, Boxes, ArrowRight } from 'lucide-react'
import { PanelTitle, useGame, money } from './ui'
import { Select } from './Select'
import { districts, roles, services, network, place, rotate, type Layout } from './backbone'
import { btc, runningService, services as shifts } from './estate'
import { families, programs } from './drive'
import { board, siteOf, tune } from './pulse'
import {
  batchFor,
  configure,
  express,
  formula,
  outletProduct,
  partnerProduct,
  production,
  products,
  recipes,
  rushCost,
  sources,
  stock,
  supplyAction,
  useSupply,
  work,
} from './logistics'
import './workshop.css'

const icons = { bridge: Cable, accord: Handshake, archive: PackageOpen }
const routeName = (from: number, to: number) => districts[from].name + ' → ' + districts[to].name

// Suggest a reversible edit. Prefer preserving all powered tiles and existing
// loops to simply placing the new district at the first free position.
function wire(tiles: Layout, from: number) {
  let best: { tiles: Layout; at: number; score: number } | undefined
  for (let at = 0; at < 9; at++) {
    let candidate = place(tiles, at, from)
    for (let turn = 0; turn < 4; turn++) {
      const n = network(candidate)
      const score = n.count * 10 + n.loops * 5 + n.links - (tiles[at] ? 1 : 0)
      if (n.lit[at] && n.lines[at] && (!best || best.score < score)) best = { tiles: candidate, at, score }
      candidate = rotate(candidate, at)
    }
  }
  return best
}
export function Workshop({ change }: { change: (tiles: Layout) => void }) {
  const { g, go, commit } = useGame()
  const a = g.backbone!
  const line = a.workshop?.line
  const list = sources(g)
  const [site, pick] = useState(line?.site)
  const [destination, setDestination] = useState(line?.to)
  const [product, setProduct] = useState(line?.kind)
  const source = list.find((s) => s.target.id === site) ?? list.find((s) => s.exits.length) ?? list[0]
  const to = source?.exits.find((id) => id === destination) ?? source?.exits[0]
  const partner = source?.partner
  const proposed = source && to === undefined ? wire(a.tiles, source.from) : undefined
  const selected = to !== undefined ? (product ?? outletProduct[districts[to].role]) : undefined
  const draft = selected ? { site: source.target.id, to, kind: selected } : undefined
  const q = draft && production(g, draft)
  const saved = draft && line && line.site === draft.site && line.to === draft.to && line.kind === draft.kind
  const active = line && production(g, line)
  const progress =
    active?.error === null ? (batchFor(g, active.from, active.to, active.kind)?.progress ?? 0) : 0
  const bins = a.workshop?.bins.filter((b) => b.quantity > 0 || b.progress > 0) ?? []
  function visit(zone: number) {
    if (commit(tune(g, zone))) go('home')
  }
  return (
    <section className="panel wk" id="workshop" tabIndex={-1}>
      <PanelTitle
        icon={Factory}
        extra={
          <button className="text-button" onClick={() => go('home')}>
            Mapa <ArrowRight size={14} />
          </button>
        }
      >
        Dílna
      </PanelTitle>
      <div className="wk-body">
        {line && active && (
          <div className="wk-current" data-idle={!!active.error}>
            <div>
              <b>
                {recipes[line.kind].name} ·{' '}
                {active.error ? 'Čeká' : Math.ceil((work - progress) / active.speed) + ' s do expedice'}
              </b>
              <span>{active.error ?? routeName(active.from, active.to)}</span>
              {active.error === null && (
                <div className="wk-bar">
                  <i style={{ width: (100 * progress) / work + '%' }} />
                </div>
              )}
            </div>
            <button className="btn small subtle" onClick={() => commit(configure(g))}>
              Zastavit
            </button>
          </div>
        )}
        {!source ? (
          <div className="wk-current">
            <div>
              <b>Začni v Dolní smyčce</b>
              <span>
                Na mapě převezmi volný uzel nebo se o něj rozděl. Pak se vrať tlačítkem Dílna Páteře. Ze spoje
                vyrobíš třeba Spojku pro zabrání sousedního uzlu bez čekání na tah.
              </span>
            </div>
            <button className="btn small" onClick={() => visit(0)}>
              Na mapu · Dolní smyčka
            </button>
          </div>
        ) : (
          <>
            <div className="wk-select">
              <div>
                <span>Zdroj z mapy</span>
                <Select
                  label="Zdroj dílny"
                  data-action="wk-site"
                  value={source.target.id}
                  items={list.map((s) => ({
                    value: s.target.id,
                    label: s.target.name + (s.partner ? ' + ' + s.partner.name : ''),
                    detail:
                      districts[s.from].name + ' · ' + (s.exits.length ? s.target.specialty : 'bez vedení'),
                  }))}
                  onChange={(v) => {
                    pick(v)
                    setProduct(undefined)
                    setDestination(undefined)
                  }}
                />
              </div>
              {to !== undefined && (
                <div>
                  <span>Kam doručit · určuje recept</span>
                  <Select
                    label="Doručovací čtvrť"
                    data-action="wk-to"
                    items={source.exits.map((id) => ({
                      value: String(id),
                      label: districts[id].name,
                      detail:
                        roles[districts[id].role].name +
                        ' · ' +
                        recipes[outletProduct[districts[id].role]].name,
                    }))}
                    value={String(to)}
                    onChange={(v) => {
                      setDestination(Number(v))
                      setProduct(undefined)
                    }}
                  />
                </div>
              )}
            </div>
            {to === undefined ? (
              <div className="wk-current">
                <div>
                  <b>{districts[source.from].name} nemá sousední vedení</b>
                  <span>
                    {proposed
                      ? 'Navržené zapojení na pole ' +
                        (proposed.at + 1) +
                        ' · připojeno ' +
                        network(proposed.tiles).count +
                        ' / 9. Vrátíš tlačítkem Zpět na desce.'
                      : 'Vlož čtvrť do středu desky a vedle ní druhou. Otoč pole, aby na sebe vedení navazovala.'}
                  </span>
                </div>
                {proposed && (
                  <button className="btn small" onClick={() => change(proposed.tiles)}>
                    Připojit pole {proposed.at + 1}
                  </button>
                )}
              </div>
            ) : (
              <>
                <p>
                  Vyber výrobek. Na mapě otevři cílový uzel a v nabídce <b>Dílna</b> použij hotový kus.
                  Použitím kusu neurychlíš soupeřův tah.
                </p>
                <div className="wk-products">
                  {products.map((kind) => {
                    const Icon = icons[kind]
                    const rec = recipes[kind]
                    const result = production(g, { site: source.target.id, to, kind })
                    const access =
                      result.error !== null
                        ? families
                            .filter((f) => formula[f] === kind)
                            .map((f) => programs[f].name)
                            .join(' / ')
                        : [
                            result.base && roles[districts[to].role].name,
                            result.skilled && partner?.name,
                            result.program && programs[result.program.family].name,
                          ]
                            .filter(Boolean)
                            .join(' + ')
                    return (
                      <button
                        key={kind}
                        aria-pressed={kind === selected}
                        data-product={kind}
                        data-locked={!!result.error}
                        onClick={() => setProduct(kind)}
                      >
                        <b>
                          <Icon size={16} /> {rec.name}
                        </b>
                        <span>{rec.effect}</span>
                        <small>
                          {result.error
                            ? 'Zapoj na disku · ' + access
                            : access + ' · kus za ' + Math.ceil(work / result.speed) + ' s'}
                        </small>
                      </button>
                    )
                  })}
                </div>
                {partner && (
                  <p>
                    <b>{partner.name}</b> · {partner.style} zná recept{' '}
                    <b>{recipes[partnerProduct(partner.style)].name}</b> a přidá mu 1 bod za sekundu.
                  </p>
                )}
                {draft &&
                  q &&
                  (q.error !== null ? (
                    <div className="wk-row">
                      <span>{q.error}</span>
                      <button
                        className="text-button"
                        data-source-program={draft.kind}
                        onClick={() => go('city', 'dispatch', draft.kind)}
                      >
                        Najít program automaticky <ArrowRight size={14} />
                      </button>
                      <button className="text-button" onClick={() => go('city', 'drive')}>
                        Disk <ArrowRight size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="wk-quote">
                        <b>
                          {recipes[q.kind].name} · {q.speed} b/s · další kus za{' '}
                          {Math.ceil((work - (batchFor(g, q.from, q.to, q.kind)?.progress ?? 0)) / q.speed)} s
                        </b>
                        <span>
                          {[
                            'Dílna 1',
                            q.match && source.target.specialty + ' +1',
                            q.skilled && partner?.name + ' +1',
                            q.loop && services[a.service].name + ' +2',
                            q.global && shifts[recipes[q.kind].service].name + ' +1',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        <span>
                          {q.global
                            ? 'Doručení po celém městě'
                            : routeName(q.from, q.to) + ' · doručení do obou čtvrtí'}
                        </span>
                      </div>
                      <div className="wk-row">
                        <button
                          className="btn small"
                          data-workshop="start"
                          disabled={!!saved}
                          onClick={() => commit(configure(g, draft), 'Dílna vyrábí.')}
                        >
                          {saved ? 'Ve výrobě' : line ? 'Přepnout výrobu' : 'Vyrábět zdarma'}
                        </button>
                        <button
                          className="btn small subtle"
                          data-express="cash"
                          disabled={g.money < rushCost.cash}
                          onClick={() =>
                            commit(express(g, draft, 'cash'), 'Hotovo · ' + recipes[q.kind].name)
                          }
                        >
                          1 ks hned · {money(rushCost.cash)}
                        </button>
                        {g.estate && (
                          <button
                            className="btn small subtle"
                            data-express="btc"
                            disabled={g.estate.wallet < rushCost.btc}
                            onClick={() =>
                              commit(express(g, draft, 'btc'), 'Hotovo · ' + recipes[q.kind].name)
                            }
                          >
                            1 ks hned · {btc(rushCost.btc)}
                          </button>
                        )}
                      </div>
                    </>
                  ))}
              </>
            )}
          </>
        )}
        {!!bins.length && (
          <div className="wk-shelf">
            <b>Zásoby · vyber čtvrť na mapě</b>
            {bins.map((b) => (
              <div key={[b.from, b.to, b.kind].join('/')} className="wk-row">
                <b>
                  {recipes[b.kind].name} × {b.quantity}
                  {!!b.progress && ' · výroba ' + Math.floor((b.progress / work) * 100) + ' %'}
                </b>
                <div className="wk-row">
                  <button className="text-button" onClick={() => visit(b.from)}>
                    {districts[b.from].name}
                  </button>
                  <ArrowRight size={13} />
                  <button className="text-button" onClick={() => visit(b.to)}>
                    {districts[b.to].name}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <details>
          <summary>Recepty a zásobování</summary>
          <p>
            Vyrábíš na jedné lince. Volba cílové rozvodny určí recept. Spoj a Kryt dávají Spojku, Trh Dohodu a
            Věž Zásilku. Další recepty otevře partner ze sdíleného spoje nebo zapojený program na disku.
          </p>
          <p>
            Za {work} bodů vyrobíš kus. Každou sekundu získáš 1 bod. Shodná specializace uzlu, partnera i
            běžící ústředny přidá po bodu. Uzavři okruh a zvol městskou službu se stejnou dvojicí typů
            rozvoden pro další 2 body.
          </p>
          <p>
            Při změně zdroje, služby nebo ztrátě spoje se zásoby i rozpracované kusy zachovají. Zboží využiješ
            na obou koncích vedení. Běžící služba ústředny doručí svůj výrobek i jinam.
          </p>
          <div className="wk-row">
            <button className="text-button" onClick={() => go('city', 'drive')}>
              Disk <ArrowRight size={14} />
            </button>
            <button className="text-button" onClick={() => go('city', 'estate')}>
              Ústředny <ArrowRight size={14} />
            </button>
          </div>
        </details>
      </div>
    </section>
  )
}

export function Distribution() {
  const { g, go } = useGame()
  return (
    <section className="panel wk">
      <PanelTitle
        icon={Boxes}
        extra={
          <button className="text-button" onClick={() => go('city', 'backbone')}>
            Dílna <ArrowRight size={14} />
          </button>
        }
      >
        Rozvoz
      </PanelTitle>
      <div className="wk-body">
        <p>
          Výrobky z Páteře využiješ na mapě v obou propojených čtvrtích. Pro doručení do všech čtvrtí zapni na
          jednom serveru odpovídající službu a spusť směnu.
        </p>
        <div className="wk-products">
          {products.map((k) => {
            const r = recipes[k]
            const Icon = icons[k]
            const live = runningService(g, r.service)
            const planned = g.estate?.rooms.some((room) => room.slots.includes(r.service))
            return (
              <div key={k} data-live={live}>
                <b>
                  <Icon size={16} />
                  {shifts[r.service].name}
                </b>
                <span>
                  {r.name} × {stock(g, k).total}
                </span>
                <small>{live ? 'Celé město' : planned ? 'Čeká na spuštění' : 'Rozvoz vypnutý'}</small>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function MapSupplies({ i }: { i: number }) {
  const { g, go, commit } = useGame()
  const p = g.pulse
  if (!p?.moves) return null
  const serial = p.serial
  const items = products.map((kind) => ({ kind, ...stock(g, kind) })).filter((item) => item.total)
  const ready = items.reduce((n, x) => n + x.ready, 0)
  const line = g.backbone?.workshop?.line
  const active = line && production(g, line)
  const progress =
    active?.error === null ? (batchFor(g, active.from, active.to, active.kind)?.progress ?? 0) : 0
  const status =
    active?.error === null
      ? recipes[active.kind].name + ' za ' + Math.ceil((work - progress) / active.speed) + ' s'
      : active
        ? 'výroba čeká'
        : 'vyrobit tah navíc'
  return (
    <details className="wk-map">
      <summary>
        <Boxes size={14} /> Dílna ·{' '}
        {ready ? ready + ' ks · použít na uzlu' : items.length ? 'mimo dosah' : status}
      </summary>
      <div className="wk-body">
        {items.length ? (
          <p>
            Nejdřív se spotřebují místní zásoby. Soupeřův tah zůstane v plánu. Za obsazení tímto způsobem
            nedostaneš jednorázovou odměnu.
          </p>
        ) : (
          <p>
            {active?.error === null
              ? recipes[active.kind].effect + ' ' + routeName(active.from, active.to)
              : (active?.error ??
                'V Páteři vyber vlastní nebo sdílený spoj a sousední čtvrť. Získáš zboží pro tahy navíc.')}
          </p>
        )}
        {items.map(({ kind, ready, total }) => {
          const q = supplyAction(g, i, kind)
          const r = recipes[kind]
          const valid =
            q.error && ready ? board(p).links.find((_, at) => !supplyAction(g, at, kind).error) : undefined
          return (
            <button
              key={kind}
              data-supply={kind}
              disabled={!ready || !!q.error}
              onClick={() => commit(useSupply(g, serial, i, kind), r.name + ' · použito')}
            >
              <b>
                {r.name} × {ready}
                {ready < total ? ' / ' + total : ''}
              </b>
              <span>
                {!ready
                  ? 'Pro rozvoz spusť službu ' + shifts[r.service].name
                  : valid
                    ? q.error + ' Zkus ' + siteOf(g, valid).name + '.'
                    : (q.error ?? q.label)}
              </span>
            </button>
          )
        })}
        <button className="text-button" onClick={() => go('city', 'backbone')}>
          Otevřít dílnu v Páteři <ArrowRight size={14} />
        </button>
      </div>
    </details>
  )
}
