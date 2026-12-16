import { useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  Aperture,
  Orbit,
  AudioLines,
  Crown,
  CloudRain,
  Flag,
  Clock3,
  ChevronRight,
  Plus,
  Search,
  Users,
  Shield,
  Zap,
  Crosshair,
  X,
  History,
} from 'lucide-react'
import type { Bot, Target } from './game'
import { Avatar, left, money, normalize, pct, time, useGame } from './ui'
import {
  automate,
  attributes,
  banners,
  bounty,
  clans,
  crewLimit,
  deploy,
  fieldLimit,
  forces,
  foundingCost,
  joinClan,
  leaveClan,
  loyalty,
  projectedLead,
  rallyGap,
  recruit,
  recruitOffer,
  release,
  rivalFocus,
  sameClan,
  sideOf,
  siteBonus,
  starters,
  strength,
  waves,
  waveTime,
} from './clans'
import { residentPass } from './street'
import './clans.css'

const badges = [Orbit, CloudRain, AudioLines, Aperture, Crown]
const marks = { attack: Crosshair, defense: Shield, speed: Zap }
const accent = (color: string) => ({ '--flag': color }) as CSSProperties

export function ClanTag({ b }: { b: Bot }) {
  const { g, go } = useGame()
  const side = sideOf(g, b),
    group = banners(g.clans)[side],
    Icon = badges[side]
  return (
    <button className="clan-tag" style={accent(group.color)} onClick={() => go('city', 'clans')}>
      <Icon size={15} />
      {group.name} ·{' '}
      {sameClan(g, b) ? (b.grudge ? 'Osobní spor' : 'Tvůj klan') : 'Věrnost ' + loyalty(g, b) + ' %'}{' '}
      <ChevronRight size={14} />
    </button>
  )
}
export function ZoneTag({ t }: { t: Target }) {
  const { g, go } = useGame()
  const s = g.clans
  if (!s || !t.district) return null
  const f = s.fronts.find((f) => f.district === t.district),
    held = s.territory[t.district] === s.side
  if (!f && !held) return null
  return (
    <button className="clan-tag" style={accent(banners(s)[s.side].color)} onClick={() => go('city', 'clans')}>
      <Flag size={14} />
      <span>
        {held ? 'Tvá čtvrť · +25 % odměny, −10 % času' : ''}
        {held && f ? ' · ' : ''}
        {f && 'Spor o vliv · +20 % REP i stopy · ' + ('+' + siteBonus + ' za průnik')}
      </span>
      <ChevronRight size={14} />
    </button>
  )
}

function Enrollment() {
  const { g, open, commit } = useGame()
  const [name, set] = useState('')
  const founders = starters(g, clans.length)
  return (
    <>
      <div className="clan-brief">
        <h2>Válka o čtvrti</h2>
        <p>
          Sto hackerů, čtyři klany. Během šesti minut rozhodneš o třech čtvrtích. Rozděl tým, nebo soustřeď
          síly tam, kde potřebuješ převahu.
        </p>
        <span>Členové tvého klanu na tebe nezaútočí, pokud nechovají osobní zášť.</span>
      </div>
      <div className="clan-picks">
        {clans.map((c, i) => {
          const Icon = badges[i],
            crew = starters(g, i)
          return (
            <article className="panel" style={accent(c.color)} key={c.name}>
              <h3>
                <Icon size={25} />
                {c.name}
              </h3>
              <p>{c.motto}</p>
              <small>Tvůj tým · 3 z 25 členů</small>
              <div>
                {crew.map((b) => (
                  <button key={b.id} onClick={() => open(b.id)}>
                    <Avatar id={b.id} />
                    {b.name}
                  </button>
                ))}
              </div>
              <button className="clan-act" onClick={() => commit(joinClan(g, i))}>
                Vstoupit zdarma
                <ArrowRight size={15} />
              </button>
            </article>
          )
        })}
      </div>
      <form
        className="panel clan-found"
        onSubmit={(e) => {
          e.preventDefault()
          commit(joinClan(g, clans.length, name))
        }}
      >
        <div>
          <h3>
            <Crown size={19} />
            Vlastní klan
          </h3>
          <p>Za podpisový bonus přejdou {founders.map((b) => b.name).join(' a ')}. Další členy najmeš sám.</p>
        </div>
        <input
          placeholder="Název klanu"
          aria-label="Název klanu"
          value={name}
          maxLength={18}
          onChange={(e) => set(e.target.value)}
        />
        <button className="btn" disabled={!name.trim() || g.money < foundingCost}>
          Založit za {money(foundingCost)}
        </button>
      </form>
    </>
  )
}

function Districts() {
  const { g, open } = useGame()
  const s = g.clans!,
    sides = banners(s),
    gains = forces(g, s)
  return (
    <div className="clan-zones">
      {s.fronts.map((f, i) => {
        const Icon = marks[f.skill],
          holder = sides[s.territory[f.district]]
        const candidates = g.targets.filter((t) => t.district === f.district && t.level <= g.upgrades.decoder)
        const free = candidates.filter(
          (t) => residentPass(g, t) || !g.bots.some((b) => b.holding === t.id && g.ally?.botId !== b.id),
        )
        const target =
          free.find((t) => t.accessUntil <= g.time && !g.tasks.some((job) => job.targetId === t.id)) ??
          free[0] ??
          candidates[0]
        const lead = projectedLead(s, i, gains)
        const max = Math.max(15, ...f.score.map((n, j) => n + gains[i][j]))
        return (
          <article key={f.district} className="panel clan-front">
            <small>
              <Icon size={14} />
              {String.fromCharCode(65 + i)} / {attributes[f.skill]}
            </small>
            <h3>{f.district}</h3>
            <div className="clan-incumbent">{holder ? 'Drží ' + holder.name : 'Neutrální území'}</div>
            {sides.map((c, j) => {
              const Badge = badges[j]
              const moving = g.bots.filter((b) => sideOf(g, b) === j && s.orders[b.id] === i)
              return (
                <div
                  key={j}
                  className="clan-score"
                  style={accent(c.color)}
                  title={moving.map((b) => b.name).join(', ')}
                >
                  <span>
                    <Badge size={14} />
                    {j === s.side ? 'Ty' : c.name}
                    {j !== s.side && rivalFocus(j, s.round) === i && (
                      <Flag size={12} aria-label="Přednostní čtvrť" fill="currentColor" />
                    )}
                    <strong>{f.score[j]}</strong>
                    <b>+{gains[i][j]}</b>
                  </span>
                  <div>
                    <i style={{ width: pct(f.score[j] / max) }} />
                    <em style={{ width: pct(gains[i][j] / max) }} />
                  </div>
                </div>
              )
            })}
            <div className="clan-projection" data-winning={lead > 0}>
              <span>Po vlně</span>
              <b>{lead > 0 ? 'Náskok +' + lead : lead === 0 ? 'Remíza' : 'Ztráta −' + -lead}</b>
              {lead <= 0 && <small>Do vedení · {Math.ceil((1 - lead) / siteBonus)}× průnik</small>}
            </div>
            <button className="clan-act" disabled={!target} onClick={() => target && open(target.id)}>
              {target ? (
                <>
                  {target.name} · +{siteBonus}
                  <ArrowRight size={14} />
                </>
              ) : (
                'Další uzly vyžadují dekodér'
              )}
            </button>
          </article>
        )
      })}
    </div>
  )
}

function Squad() {
  const { g, open, commit } = useGame(),
    s = g.clans!
  const [releaseId, setRelease] = useState('')
  const crew = s.team.map((id) => g.bots.find((b) => b.id === id)!)
  const busy = s.team.filter((id) => s.orders[id] !== undefined).length
  return (
    <section className="panel clan-team">
      <h3>
        <Users size={18} />
        Nasazení týmu
        <small>
          {busy}/{fieldLimit} v terénu
        </small>
      </h3>
      <div className="clan-auto">
        <button className="clan-act" aria-pressed={s.auto} onClick={() => commit(automate(g, !s.auto))}>
          <Zap size={14} />
          {s.auto ? 'Automatika zapnutá' : 'Zapnout automatiku'}
        </button>
        <p>
          {s.auto
            ? 'Tým před každou vlnou přerozdělí síly podle soupeřů. Ruční rozkaz automatiku vypne.'
            : 'Vyber A, B nebo C. Číslo ukazuje příspěvek za vlnu. Druhým kliknutím člena stáhneš.'}
        </p>
      </div>
      {crew.map((b) => {
        const id = b.id,
          at = s.orders[id],
          tired = (s.shifts[id] ?? 0) >= 3,
          conflict = !!b.grudge || g.threat?.botId === id || g.duel?.botId === id
        return (
          <div className="clan-operative" key={id}>
            <button className="clan-face" onClick={() => open(id)}>
              <Avatar id={id} />
              <span>
                {b.name}
                <small>
                  {b.style} · věrnost {loyalty(g, b)} %
                </small>
              </span>
            </button>
            <small>
              {conflict
                ? 'Osobní spor'
                : tired
                  ? 'Pauza · 1 vlna'
                  : at === undefined
                    ? 'V záloze'
                    : 'V terénu · ' + (3 - (s.shifts[id] ?? 0)) + '/3'}
            </small>
            <div className="clan-assign">
              {s.fronts.map((f, i) => {
                const active = at === i
                return (
                  <button
                    key={i}
                    title={f.district}
                    aria-pressed={active}
                    disabled={!active && (tired || conflict || (busy >= fieldLimit && at === undefined))}
                    onClick={() => commit(deploy(g, id, active ? null : i))}
                  >
                    {String.fromCharCode(65 + i)} <b>+{strength(g, b, f)}</b>
                  </button>
                )
              })}
            </div>
            {crew.length > 2 && (
              <button
                className="icon-btn"
                title="Uvolnit místo"
                aria-label={'Propustit ' + b.name}
                onClick={() => setRelease(releaseId === id ? '' : id)}
              >
                <X size={15} />
              </button>
            )}
            {releaseId === id && (
              <div className="clan-confirm">
                Vrátí se k původnímu klanu. Odměna se nevrací.
                <button
                  onClick={() => {
                    commit(release(g, id))
                    setRelease('')
                  }}
                >
                  Propustit
                </button>
              </div>
            )}
          </div>
        )
      })}
      <p>
        Rozkazy pro A, B a C platí i v dalších kolech. Po třech vlnách si člen jednu odpočine a vrátí se sám.
        Vedení ve čtvrti zvyšuje věrnost, ztráta ji snižuje. Za každých 25 % získá bod síly. Dohoda i vlastní
        server ve čtvrti přidají po třech bodech.
      </p>
    </section>
  )
}

function Recruitment() {
  const { g, open, commit } = useGame(),
    s = g.clans!,
    sides = banners(s)
  const [q, setQ] = useState(''),
    [page, setPage] = useState(0)
  const rows = g.bots
    .filter(
      (b) =>
        !s.team.includes(b.id) &&
        normalize(b.name + ' ' + b.style + ' ' + sides[sideOf(g, b)].name).includes(normalize(q.trim())),
    )
    .map((b) => ({ b, ...recruitOffer(g, b) }))
    .sort((a, b) => Number(!!a.disabled) - Number(!!b.disabled) || b.b.power - a.b.power)
  const pages = Math.max(1, Math.ceil(rows.length / 5)),
    p = Math.min(pages - 1, page)
  return (
    <section className="panel clan-hire">
      <h3>
        <Plus size={19} />
        Nábor
        <small>
          {s.team.length}/{crewLimit} v týmu
        </small>
      </h3>
      <div className="clan-search">
        <Search size={16} />
        <input
          aria-label="Najít posilu"
          placeholder="Jméno, styl nebo klan"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(0)
          }}
        />
      </div>
      {rows.slice(p * 5, p * 5 + 5).map(({ b, price, disabled }) => (
        <div key={b.id} className="clan-recruit">
          <button className="clan-face" onClick={() => open(b.id)}>
            <Avatar id={b.id} />
            <span>
              {b.name}
              <small>
                {sides[sideOf(g, b)].name} · {loyalty(g, b)} %
              </small>
            </span>
          </button>
          <span className="clan-attrs" title="Útok, obrana a rychlost">
            <Crosshair size={13} />
            {b.attack}
            <Shield size={13} />
            {b.defense}
            <Zap size={13} />
            {b.speed}
          </span>
          <button className="clan-act" disabled={!!disabled} onClick={() => commit(recruit(g, b.id))}>
            {disabled || 'Najmout · ' + money(price)}
          </button>
        </div>
      ))}
      {!rows.length && <p>Žádná shoda.</p>}
      <div className="clan-pager">
        <button disabled={p === 0} onClick={() => setPage(p - 1)}>
          Zpět
        </button>
        {p + 1}/{pages}
        <button disabled={p >= pages - 1} onClick={() => setPage(p + 1)}>
          Další
        </button>
      </div>
      <p>
        Odměnu dostane hacker jednorázově. Členové tvého klanu stojí polovinu. Cizí člen s věrností od 70 %
        přejde jen po dohodě.
      </p>
    </section>
  )
}

function War() {
  const { g, commit, open } = useGame(),
    s = g.clans!,
    sides = banners(s),
    side = sides[s.side],
    Icon = badges[s.side]
  const [leave, setLeave] = useState(false)
  const prize = bounty(g)
  const held = Object.keys(s.territory).filter((zone) => s.territory[zone] === s.side)
  return (
    <>
      <div className="clan-banner" style={accent(side.color)}>
        <div>
          <h2>
            <Icon size={23} />
            {side.name}
          </h2>
          <small>
            Kolo {s.round} · Vlna {s.wave}/{waves}
          </small>
        </div>
        <div>
          <span>
            Čtvrti <b>{held.length}</b> · Výhry <b>{money(s.earned)}</b>
          </span>
          <small>
            Za čtvrť {money(prize.money)} a {prize.rep} REP
          </small>
        </div>
        <div>
          <span>
            <Clock3 size={15} />
            Vlna za {left(s.next, g.time)}
          </span>
          <small>Konec kola za {time(s.next - g.time + (waves - s.wave) * waveTime).slice(3)}</small>
        </div>
      </div>
      <p>
        Každou minutu se připíše zobrazený přírůstek. Po šesti vlnách získá čtvrť nejsilnější klan. Každý
        průnik v těchto čtvrtích přidá {siteBonus} body vlivu. Akce tu přidají o 20 % víc stopy i REP.
      </p>
      <Districts />
      <p className="clan-key">
        <Flag size={14} fill="currentColor" /> Vlajka označuje hlavní cíl soupeře. V posledních dvou vlnách se
        na něj víc soustředí, pokud ztrácí 1 až {rallyGap} bodů. Odhad platí při současném nasazení.
      </p>
      <div className="clan-cols">
        <Squad />
        <Recruitment />
      </div>
      <section className="panel clan-record">
        <h3>
          <Flag size={17} />
          Území
        </h3>
        <p>
          Ve svých čtvrtích získáš o 25 % víc za průnik, data i trezor. Akce trvají o 10 % kratší dobu.
          Příměří v klanu neplatí při osobní zášti.
        </p>
        {held.map((zone) => {
          const t =
            g.targets.find(
              (t) =>
                t.district === zone &&
                t.level <= g.upgrades.decoder &&
                !g.bots.some((b) => b.holding === t.id),
            ) ?? g.targets.find((t) => t.district === zone)!
          return (
            <button className="clan-tag" key={zone} onClick={() => open(t.id)}>
              {zone}
              <ChevronRight size={14} />
            </button>
          )
        })}
        {!!s.history.length && (
          <>
            <h3>
              <History size={17} />
              Poslední výsledky
            </h3>
            {s.history.slice(0, 6).map((h) => (
              <div className="clan-result" key={h.round + h.district}>
                <span>
                  #{h.round} · {h.district}
                </span>
                <b style={{ color: sides[h.winner].color }}>{sides[h.winner].name}</b>
                <span>
                  {h.winner === s.side
                    ? '+' + money(h.money) + ' · +' + h.rep + ' REP'
                    : 'Ty ' + h.mine + ' / vítěz ' + h.score}
                </span>
              </div>
            ))}
          </>
        )}
        <div className="clan-exit">
          <button onClick={() => setLeave(!leave)}>{leave ? 'Zrušit' : 'Odejít z klanu'}</button>
          {leave && (
            <span>
              Ztratíš tým, výsledky a kontrolu nad čtvrtěmi.{' '}
              <button onClick={() => commit(leaveClan(g))}>Potvrdit odchod</button>
            </span>
          )}
        </div>
      </section>
    </>
  )
}

export function Clans() {
  const { g } = useGame()
  return <div className="clan-page">{g.clans ? <War /> : <Enrollment />}</div>
}
