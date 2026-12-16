import { useState, type CSSProperties } from 'react'
import { salvageLead, canReach, recover, type SearchCost, type SalvageLead } from './salvage'
import { artifacts, series, pieces, groups } from './auctions'
import { localBroadcast } from './street'
import { letters } from './letters'
import { outreach, projects } from './renewal'
import {
  Gem,
  BrickWall,
  Gauge,
  Crosshair,
  ArrowRight,
  ChevronRight,
  BatteryCharging,
  LockKeyhole,
  KeyRound,
  AlertTriangle,
  ArrowDownToLine,
  Boxes,
  Box,
  DoorOpen,
  Navigation,
  CircleDot,
  ChevronsDown,
  Radio,
  Radar,
} from 'lucide-react'
import {
  canMove,
  crews,
  fieldModules,
  routePartner,
  direct,
  reach,
  split,
  coordinate,
  distance,
  dive,
  east,
  entryCount,
  floorCap,
  kits,
  leave,
  prize,
  rescue,
  rivalPlan,
  scout,
  sectors,
  tileLabel,
  walk,
  width,
  type Kit,
} from './depth'
import { Avatar, money, useGame, PanelTitle } from './ui'
import { play } from './sound'
import './expedition.css'
const icons = {
  wall: BrickWall,
  void: CircleDot,
  cash: Box,
  cache: Boxes,
  noise: AlertTriangle,
  safe: LockKeyhole,
  cell: BatteryCharging,
  key: KeyRound,
  gate: DoorOpen,
}
const kitText = { jump: 'Přeskoky', hold: 'Brzdy', shell: 'Izolace' }
const tiles = {
  wall: 'Zablokováno',
  void: 'Prázdno',
  cash: 'Balík',
  cache: 'Velký balík',
  noise: 'Porucha',
  safe: 'Sejf',
  cell: 'Článek',
  key: 'Klíč',
  gate: 'Výstup',
}
function poly(line: number[]) {
  return line.map((n) => ((n % width) + 0.5) * 100 + ',' + (Math.floor(n / width) + 0.5) * 100).join(' ')
}
const signed = (n: number) => (n > 0 ? '+' : '') + n + ' %'
function StoryLead({ lead }: { lead: SalvageLead }) {
  const { go, g } = useGame()
  const relevant = letters[g.life?.story ?? 0].place === lead.district || !!localBroadcast(g, lead.site)
  return (
    <section className="depth-relic" style={{ '--relic': lead.color } as CSSProperties}>
      <strong>
        <Gem size={16} /> {lead.name} · {lead.district}
      </strong>
      {!lead.available ? (
        <button className="text-button" onClick={() => go('city', 'auction', 'collection')}>
          {lead.missing ? 'Už jsi ho vynesl. Další kus se dá vydražit.' : 'Už máš ve sbírce · ' + lead.set}{' '}
          <ArrowRight size={14} />
        </button>
      ) : (
        <>
          <p>{lead.lore}</p>
          <p>
            <b>{lead.depth}. patro</b> · Na označeném poli vyměň klíč nebo{' '}
            {lead.steps === 1 ? '1 tah' : '2 tahy'}
            {lead.charge ? ' či jedno použití výbavy' : ''} za předmět. Vynes ho v nákladu k východu.
          </p>
          <span>
            {lead.set} · {lead.count}/{lead.size} · {lead.effect} {signed(lead.partial)} od 2 kusů,{' '}
            {signed(lead.full)} za celou sadu.
          </span>
          {lead.story && (
            <p>
              <b>
                {lead.story.title} · {lead.story.choice}
              </b>{' '}
              · {lead.story.effect}. {lead.story.text}
            </p>
          )}
          {lead.building && (
            <p>
              <b>{lead.building.name}</b> · {lead.building.effect}.
            </p>
          )}
          {lead.relay && (
            <p>
              {lead.partner} může vyzvednout předmět za tebe.{' '}
              {lead.caller ? 'Zná místo z vašeho vysílání.' : 'Jste přátelé.'}
            </p>
          )}
          {(!lead.story || !lead.building) && (
            <div className="relic-links">
              {!lead.story && (
                <button className="text-button" onClick={() => go('city', 'street', lead.site)}>
                  {relevant ? 'Místní příběh pomůže s nálezem' : 'Nejdřív dořeš současné vysílání'}{' '}
                  <ArrowRight size={13} />
                </button>
              )}
              {!lead.building && (
                <button className="text-button" onClick={() => go('city', 'dawn', lead.district)}>
                  Vylepšit podmínky ve čtvrti <ArrowRight size={13} />
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}

function RecoveryPanel({ lead, onTake }: { lead: SalvageLead; onTake: (method: SearchCost) => void }) {
  const { g } = useGame()
  const d = g.deep!.current!,
    f = d.floor,
    find = d.recovery
  if (!find || !lead.available) return null
  const here = f.depth === lead.depth
  const ready = canReach(g)
  const cell = find.cell === undefined ? '' : coordinate(find.cell)
  const missed = !find.packed && (f.depth > lead.depth || (here && east(f.player)))
  const location = here ? cell : lead.depth + '. patro'
  return (
    <section className="depth-relic" data-find={find.item} style={{ '--relic': lead.color } as CSSProperties}>
      <strong>
        <Gem size={15} />
        {lead.name} · {find.packed ? 'v nákladu' : missed ? 'mimo dosah' : location}
      </strong>
      {find.packed ? (
        <p>U výstupu vyber náklad a doplníš sadu {lead.set}. Při neúspěchu zůstane předmět v Propasti.</p>
      ) : missed ? (
        <p>V další výpravě ze čtvrti {lead.district} můžeš zkusit vyzvednutí znovu.</p>
      ) : !here ? (
        <p>
          {lead.district} · V {lead.depth}. patře hledej značku na poli. Můžeš si schovat klíč na vyzvednutí.
        </p>
      ) : ready ? (
        <>
          <p>Přidej předmět do nákladu, nebo pokračuj dál. Při vyzvednutí soupeř stojí.</p>
          <div className="find-pay">
            <button data-find-pay="steps" disabled={f.steps <= lead.steps} onClick={() => onTake('steps')}>
              Věnovat {lead.steps === 1 ? '1 tah' : '2 tahy'} · zbude {Math.max(0, f.steps - lead.steps)}
            </button>
            <button data-find-pay="key" disabled={!f.keys} onClick={() => onTake('key')}>
              {f.keys ? 'Použít klíč' : 'Chybí klíč'}
            </button>
            {lead.charge && (
              <button data-find-pay="charge" disabled={!f.charges} onClick={() => onTake('charge')}>
                {kitText[d.kit]} −1
              </button>
            )}
          </div>
        </>
      ) : (
        <p>
          {lead.relay ? 'Ty nebo ' + lead.partner + ' musíte na ' : 'Dojdi na '}
          {cell}
          {lead.radius ? ' nebo na sousední pole' : ''}. Cena je {lead.steps === 1 ? '1 tah' : '2 tahy'} nebo
          klíč{lead.charge ? ' či použití výbavy' : ''}.
        </p>
      )}
    </section>
  )
}

export function Expedition({ startSite }: { startSite?: string } = {}) {
  const { g, commit, open, go } = useGame()
  const choices = crews(g)
  const [selected, setSite] = useState(startSite ?? '')
  const withSite = choices.find((c) => c.site === selected)?.site ?? ''
  const [hold, setHold] = useState(false),
    [quit, setQuit] = useState(false)
  const s = g.deep,
    d = s?.current,
    last = s?.result
  const lead = salvageLead(g, d?.escort?.site ?? withSite)
  const stored = last?.artifact === undefined ? undefined : artifacts[last.artifact]
  const local = stored && outreach(g, stored.district)
  function action(err: string | null) {
    if (!commit(err)) return
    setHold(false)
    setQuit(false)
    play(s?.result ? (s.result.won ? 'win' : 'loss') : !d || east(d.floor.player) ? 'unlock' : 'choose')
  }
  if (!d)
    return (
      <section className="panel inset plunge">
        <PanelTitle
          icon={ChevronsDown}
          extra={<span className="steel mono">Osobní rekord · {money(s?.best ?? 0)}</span>}
        >
          Propast
        </PanelTitle>
        <div className="plunge-intro">
          <div>
            <small>UZEL 00 / POD MĚSTEM</small>
            <h2>Vezmeš kořist, nebo půjdeš hlouběji?</h2>
            <p>
              Pět pater. Proti tobě vždy jeden hacker. Vyraz zleva, naber náklad a dojdi k zelenému výstupu
              vpravo, dokud máš tahy. U východu můžeš vybrat dolary, nebo vsadit celý náklad na další patro.
            </p>
            <strong>Vstup je zdarma. Ohrozíš jen náklad z téhle výpravy.</strong>
          </div>
          <svg viewBox="0 0 280 165" aria-hidden>
            {[4, 3, 2, 1, 0].map((n) => (
              <g key={n} transform={'translate(0 ' + n * 18 + ')'}>
                <path
                  d="M22 42 129 3 251 42 143 84Z"
                  fill="#07181f"
                  stroke={n === 4 ? '#ec774f' : '#418b91'}
                  strokeWidth="1.5"
                />
                <path
                  d="M22 42 143 84 251 42"
                  stroke={n === 4 ? '#ffa77c' : '#82ddd8'}
                  fill="none"
                  strokeWidth="2"
                />
                <text x="260" y="46" fontFamily="var(--mono)" fontSize="12" fill="#94cecd">
                  0{n + 1}
                </text>
              </g>
            ))}
            <path
              d="M63 43 118 22 167 39 134 53 173 66 221 47"
              fill="none"
              stroke="#fdad7a"
              strokeWidth="2.5"
            />
            {[
              [63, 43],
              [118, 22],
              [167, 39],
              [134, 53],
              [173, 66],
              [221, 47],
            ].map(([x, y]) => (
              <rect key={x} x={x - 4} y={y - 4} width="8" height="8" fill="#fec797" />
            ))}
          </svg>
        </div>
        {last && (
          <div className="return-line" role="status">
            <b className={last.won ? 'cash' : 'amber'}>{last.reason}</b> {last.depth}. patro ·{' '}
            {money(last.money)} · +{last.rep} REP
            {stored && g.auction && (
              <button
                className="text-button"
                data-collection
                onClick={() => go('city', 'auction', 'collection')}
              >
                {series[stored.set].name} · {pieces(g.auction, stored.set)}/{groups[stored.set].length} ·
                Otevřít sbírku <ArrowRight size={14} />
              </button>
            )}
            {local?.ready && (
              <button
                className="text-button"
                data-restore-place
                onClick={() => go('city', 'dawn', local.district)}
              >
                {local.caller.name} · {projects[local.type].name} za 1 laskavost <ArrowRight size={14} />
              </button>
            )}
          </div>
        )}
        <div className="under-team">
          <b>Vyrazit s parťákem</b>
          {choices.length > 0 ? (
            <>
              <p>
                Parťák má vlastní trasu a bere čtvrtinu dolarů při úspěchu. Každé patro může z velkého balíku
                vynést i vzorek z vašeho spoje. Ukáže se v zásobách po návratu.
              </p>
              <div>
                <button className="btn small subtle" aria-pressed={!withSite} onClick={() => setSite('')}>
                  Sólo
                </button>
                {choices.map((c) => (
                  <button
                    className="btn small subtle"
                    key={c.site}
                    data-escort={c.id}
                    aria-pressed={withSite === c.site}
                    onClick={() => setSite(c.site)}
                  >
                    <Avatar id={c.id} />
                    {c.name} · {c.server} / {c.type}
                  </button>
                ))}
              </div>
              {withSite && (
                <small>
                  {g.lab?.installed
                    ? fieldModules[g.lab.installed]
                    : 'Modul z laboratoře můžeš parťákovi půjčit před vstupem.'}
                </small>
              )}
            </>
          ) : (
            <button className="text-button" onClick={() => go('home')}>
              Sdílej spoj na mapě a vezmi s sebou parťáka <ArrowRight size={14} />
            </button>
          )}
        </div>
        {lead && <StoryLead lead={lead} />}
        <h3>Vyber výbavu a vstup</h3>
        <div className="loadouts">
          {(Object.keys(kits) as Kit[]).map((id, i) => (
            <button key={id} data-kit-run={id} onClick={() => action(dive(g, id, withSite))}>
              <b>
                0{i + 1} / {kits[id].name}
                <ArrowRight size={14} />
              </b>
              <span>{kits[id].text}</span>
            </button>
          ))}
        </div>
      </section>
    )
  const f = d.floor,
    foe = g.bots.find((b) => b.id === f.foe)!,
    next = rivalPlan(g, f),
    value = prize(d)
  const escaped = east(f.player)
  const ahead = scout(g)
  const e = d.escort
  const teammate = g.bots.find((b) => b.id === e?.id)
  const delivery = g.targets.find((t) => t.id === e?.site)
  const route = routePartner(g, d)
  const exits = f.tiles.flatMap((t, i) => (t === 'gate' ? [coordinate(i)] : []))
  const express = f.express
  const locked = escaped || !f.steps
  const marked = lead?.available && !d.recovery?.packed ? d.recovery?.cell : undefined
  const run = s.runs,
    turn = f.turn
  function step(i: number) {
    action(walk(g, i, hold))
  }
  return (
    <section className="panel inset plunge">
      <PanelTitle
        icon={Radar}
        extra={
          <span className="mono steel">
            Patro {f.depth}/{floorCap}
          </span>
        }
      >
        Propast · {sectors[f.sector].name}
      </PanelTitle>
      <div className="expedition">
        <div>
          {f.depth > 1 && (
            <div className="depth-route">
              <span>
                <DoorOpen size={15} />
                Výstup {exits.join(' / ')}
              </span>
              <b>{express ? 'Expres · +50 %' : 'Běžná trasa'}</b>
            </div>
          )}
          <div className="depth-stats">
            <b className={f.steps <= 3 ? 'rust' : 'steel'}>{f.steps} tahů</b>
            <span>
              <KeyRound size={15} />
              {f.keys}
            </span>
            <span>{f.loot} dílů</span>
            <strong className="cash">{money(value.money)}</strong>
          </div>
          <div className="grid-field">
            <svg viewBox="0 0 600 500" preserveAspectRatio="none" aria-hidden>
              <polyline points={poly(f.trail)} stroke="#ff9f69" strokeDasharray="9 7" />
              {e && <polyline points={poly(e.path)} stroke="#b899ff" strokeDasharray="4 5" />}
              <polyline points={poly(f.path)} stroke="#39cbbf" />
            </svg>
            {f.tiles.map((t, i) => {
              const here = f.player === i,
                enemy = f.rival === i,
                Icon = here ? Navigation : enemy ? Crosshair : icons[t]
              const label = here ? 'Ty' : enemy ? 'Rival' : e?.at === i ? 'Parťák' : tileLabel(d, i)
              const jump = canMove(d, i) && distance(f.player, i) === 2
              return (
                <button
                  key={i}
                  data-cell={i}
                  data-tile={t}
                  data-relic={marked === i || undefined}
                  data-self={here || undefined}
                  data-mate={e?.at === i || undefined}
                  data-aim={route === i || undefined}
                  data-enemy={enemy || undefined}
                  data-off={(t === 'cell' && (express || east(f.rival))) || undefined}
                  data-warn={(next === i && !hold) || undefined}
                  data-jump={jump || undefined}
                  title={
                    coordinate(i) +
                    ' · ' +
                    tiles[t] +
                    ' · ' +
                    label +
                    (marked === i ? ' · ' + lead?.name : '')
                  }
                  aria-label={
                    coordinate(i) +
                    ' ' +
                    tiles[t] +
                    ' ' +
                    label +
                    (jump ? ' · přeskok' : '') +
                    (marked === i ? ' · ' + lead?.name : '')
                  }
                  disabled={!canMove(d, i)}
                  onClick={() => step(i)}
                >
                  <small>{coordinate(i)}</small>
                  <Icon size={22} />
                  <span>{label}</span>
                  {marked === i ? <Gem className="relic-marker" size={14} aria-hidden /> : jump && <b>↠</b>}
                </button>
              )
            })}
          </div>
          {lead && <RecoveryPanel lead={lead} onTake={(method) => action(recover(g, method, run, turn))} />}
          {e && teammate && delivery && (
            <div className="under-team" data-team={e.id}>
              <b>
                <Avatar id={e.id} />
                {teammate.name} · {coordinate(e.at)} {route >= 0 && !locked ? '→ ' + coordinate(route) : ''}
              </b>
              {!locked && (
                <>
                  <p>
                    Nejdřív seber kořist ty, pak jde {teammate.name} a nakonec {foe.name}. Můžeš změnit další
                    krok parťáka.
                  </p>
                  <div>
                    <button
                      className="btn small subtle"
                      aria-pressed={e.order === undefined}
                      onClick={() => commit(direct(g, null))}
                    >
                      Auto
                    </button>
                    {reach(d).map((n) => (
                      <button
                        key={n}
                        className="btn small subtle"
                        data-order={n}
                        aria-pressed={e.order === n}
                        onClick={() => commit(direct(g, n))}
                      >
                        {coordinate(n)} · {tiles[f.tiles[n]]}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <small>
                {delivery.specialty} · vzorky {e.samples} · podíl pro {teammate.name} {money(split(d))} · tvůj{' '}
                {money(value.money)}
              </small>
              {e.module && <small>{fieldModules[e.module]}</small>}
            </div>
          )}
          <div className="depth-note" role="status">
            {f.memo || 'Přesun na ' + coordinate(f.player) + '. Pokračuj k pravému okraji.'}
          </div>
        </div>
        <div className="depth-info">
          {escaped ? (
            <div className="exit-choice">
              <b className="cash">Jsi u výstupu</b>
              <button className="btn" data-cashout onClick={() => action(leave(g, 'cash'))}>
                <ArrowDownToLine size={17} />
                Vzít {money(value.money)} · {value.rep} REP
                {d.recovery?.packed && lead?.available ? ' + předmět' : ''}
              </button>
              {ahead && (
                <>
                  <div className="depth-ahead">
                    <small>Průzkum · Patro {f.depth + 1}</small>
                    <strong>{sectors[ahead.sector].name}</strong>
                    <span>
                      Výstup {ahead.exits.join(' / ')} · {g.bots.find((b) => b.id === ahead.foe)?.name}
                    </span>
                    <p>{sectors[ahead.sector].desc} Pokud nestihneš výstup, přijdeš o celý náklad.</p>
                  </div>
                  <button className="btn subtle" data-deeper onClick={() => action(leave(g, 'lower'))}>
                    Hlouběji · {ahead.steps} tahů <ChevronRight size={16} />
                  </button>
                  <button
                    className="btn subtle depth-express"
                    data-express
                    onClick={() => action(leave(g, 'express'))}
                  >
                    <Gauge size={16} /> Expres · {ahead.express} tahů · +50 %
                  </button>
                  <small>
                    Expres přidá 50 % k nákladu získanému v příštím patře. Články a záchranný signál tam
                    nefungují.
                  </small>
                </>
              )}
            </div>
          ) : !f.steps ? (
            <div className="exit-choice">
              <b className="amber">Dál už nemáš tahy.</b>
              <button className="btn" data-rescue onClick={() => action(rescue(g))}>
                Záchranný signál · +4 tahy
              </button>
              <button className="text-button" onClick={() => action(leave(g, 'quit'))}>
                Odejít bez nákladu
              </button>
            </div>
          ) : (
            <>
              <button className="foe" onClick={() => open(foe.id)}>
                <Avatar id={foe.id} />
                <span>
                  <strong>
                    {foe.name} · {foe.style}
                  </strong>
                  <small>
                    {east(f.rival)
                      ? 'Už odešel'
                      : next < 0 || hold
                        ? 'Čeká'
                        : 'Míří na ' + coordinate(next) + ' · Jdeš první'}
                  </small>
                </span>
                <ChevronRight size={15} />
              </button>
              <p>
                {sectors[f.sector].desc} Když soupeř odejde první, články se vypnou a zbývají ti nejvýš tři
                tahy.
              </p>
              {express && (
                <div className="depth-warning">
                  Expres · bonus už je v cenách. Bez článků a záchrany do konce patra.
                </div>
              )}
              <div className="kit-line">
                {kits[d.kit].name} · {kitText[d.kit]} × {f.charges}
              </div>
              {d.kit === 'hold' && (
                <button
                  className="btn subtle small"
                  disabled={!f.charges || !!f.freeze || east(f.rival)}
                  aria-pressed={hold}
                  onClick={() => setHold(!hold)}
                >
                  {f.freeze ? 'Brzda aktivní' : hold ? 'Uvolnit brzdu' : 'Zabrzdit soupeře na dva tahy'}
                </button>
              )}
              {d.kit !== 'hold' && <p>{kits[d.kit].text}</p>}
            </>
          )}
          <div className="depth-how">
            <strong>Směr doprava →</strong>
            <p>
              Každý krok stojí tah. Klíč otevře jeden sejf, aktivní článek doplní tahy.{' '}
              {f.depth === 1
                ? 'V prvním patře můžeš odejít kterýmkoliv výstupem vpravo.'
                : 'Blok je neprůchozí. Hledej zelené dveře vpravo.'}{' '}
              Náklad vybereš až u dveří.
            </p>
            <span>
              <Radio size={14} />
              Signály {entryCount(g)}/8 · {express ? 'Expres' : d.rescued ? 'využito' : 'za první průnik'}
            </span>
            {g.role === 'Převozník' && <span>Převozník · +2 tahy v každém patře</span>}
            <p>Jeden díl má cenu {money(d.unit)}. Výpravu můžeš kdykoliv opustit a vrátit se k ní později.</p>
          </div>
          {!locked && (
            <button
              className="text-button rust"
              onClick={() => (quit ? action(leave(g, 'quit')) : setQuit(true))}
            >
              {quit ? 'Potvrdit odchod bez nákladu' : 'Vzdát výpravu'}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
