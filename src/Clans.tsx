import { useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  RadioTower,
  Handshake,
  Landmark,
  HandHeart,
  UserRoundPlus,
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
  delegates,
  delegationOffer,
  localSupport,
  honorarium,
  recentCover,
  localRival,
  rivalsOf,
  sendDelegate,
  type DelegationRequest,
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
import { residentPass, sideFor, trust } from './street'
import { relationText, sentiment } from './memories'
import { tune } from './pulse'
import { streets } from './renewal'
import { Select } from './Select'
import { factions } from './letters'
import './clans.css'

const badges = [Orbit, CloudRain, AudioLines, Aperture, Crown]
const marks = { attack: Crosshair, defense: Shield, speed: Zap }
const accent = (color: string) => ({ '--flag': color }) as CSSProperties

export function ClanTag({ b }: { b: Bot }) {
  const { g, go, commit } = useGame()
  const side = sideOf(g, b),
    group = banners(g.clans)[side],
    Icon = badges[side]
  const s = g.clans
  const member = s?.team.includes(b.id)
  const { price, disabled } = recruitOffer(g, b)
  const canSend =
    s && !s.delegation && (trust(g, b.id) > 0 || !!g.pulse?.debts[b.id] || !!recentCover(g, b.id))
  return (
    <div className="clan-profile" style={accent(group.color)}>
      <button className="clan-tag" onClick={() => go('city', 'clans')}>
        <Icon size={15} />
        <span>
          {sameClan(g, b) ? 'Tvůj klan' : 'Klan'} · {group.name} · věrnost {loyalty(g, b)} %
        </span>
        <ChevronRight size={14} />
      </button>
      {s && !member && !disabled && (
        <button
          className="clan-tag"
          onClick={() => commit(recruit(g, b.id), b.name + ' je v týmu. Nasazení najdeš v klanu.')}
        >
          <UserRoundPlus size={15} /> Najmout do týmu · {money(price)}
        </button>
      )}
      {canSend && (
        <button className="clan-tag" onClick={() => go('city', 'clans', b.id)}>
          <HandHeart size={15} /> Vybrat jako vyslance <ChevronRight size={14} />
        </button>
      )}
      {sameClan(g, b) && b.grudge > 0 ? (
        <small>Osobní zášť ruší klanové příměří.</small>
      ) : member ? (
        <small>Je ve tvém týmu. Každých 25 % věrnosti přidá bod síly.</small>
      ) : s && disabled ? (
        <small>Nábor · {disabled}</small>
      ) : null}
    </div>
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
          Vyber tým a rozestav ho do tří čtvrtí. Každou minutu připíše body vlivu. Po šesti minutách získáš za
          každou vyhranou čtvrť {money(bounty(g).money)} a {bounty(g).rep} REP.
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
              <small>Tvůj tým · {crew.length} z 25 členů</small>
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

function StreetLink({ district }: { district: string }) {
  const { g, commit, go } = useGame()
  const support = localSupport(g, district)
  const rivals = g.bots.flatMap((b) => {
    if (sameClan(g, b) || g.clans!.orders[b.id] !== g.clans!.fronts.findIndex((f) => f.district === district))
      return []
    const id = localRival(g, b.id, district)
    return id ? [b.name + ' × ' + g.bots.find((other) => other.id === id)!.name] : []
  })
  return (
    <div className="clan-local">
      <button
        onClick={() => {
          if (commit(tune(g, streets.indexOf(district)))) go('home')
        }}
        aria-label={'Živá síť · ' + district}
        title={'Otevřít síť · ' + district}
      >
        <RadioTower size={15} />
        <span>Spoje na mapě · {support.links}/7</span>
        <strong>+{support.links}/vlna</strong>
        <ArrowRight size={14} />
      </button>
      {support.delegated > 0 && (
        <small>
          Vyslanec +{support.delegated}
          {support.political ? ' · vláda +' + support.political : ''}
        </small>
      )}
      {rivals.length > 0 && <small className="amber">Osobní spor · {rivals.join(', ')}</small>}
    </div>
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
            <div className="clan-head">
              <span>Vliv</span>
              <span>Teď</span>
              <span>Vlna</span>
            </div>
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
            <StreetLink district={f.district} />
            <div className="clan-projection" data-winning={lead > 0}>
              <span>Po vlně</span>
              <b>{lead > 0 ? 'Náskok +' + lead : lead === 0 ? 'Remíza' : 'Ztráta −' + -lead}</b>
              {lead <= 0 && <small>Do vedení · {Math.ceil((1 - lead) / siteBonus)}× průnik</small>}
            </div>
            <button className="clan-act" disabled={!target} onClick={() => target && open(target.id)}>
              {target ? (
                <>
                  Průnik · {target.name} +{siteBonus}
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

const talks = [
  { mode: 'banner', name: 'Získat pro klan', icon: UserRoundPlus },
  { mode: 'peace', name: 'Usmířit dvojici', icon: Handshake },
  { mode: 'campaign', name: 'Ovlivnit volby', icon: Landmark },
] as const
function Council({ contactId }: { contactId?: string }) {
  const { g, commit, go, open } = useGame(),
    s = g.clans!
  const [choice, setChoice] = useState(''),
    [second, setSecond] = useState('')
  const sitting = s.delegation
  const contacts = delegates(g)
  const options = contacts.flatMap((b) =>
    (['debt', 'favor', 'honor'] as const).flatMap((source) => {
      const n =
        source === 'debt'
          ? (g.pulse?.debts[b.id] ?? 0)
          : source === 'favor'
            ? trust(g, b.id)
            : Number(!!recentCover(g, b.id))
      const currency = source === 'debt' ? 'krytí' : source === 'favor' ? 'laskavost' : money(honorarium)
      return n
        ? [
            {
              b,
              source,
              currency,
              value: b.id + source,
              label: b.name + ' · ' + (source === 'honor' ? 'poděkování ' + currency : currency + ' ×' + n),
              detail: relationText(g, b.id) + ' · ' + banners(s)[sideOf(g, b)].name,
            },
          ]
        : []
    }),
  )
  // Cover can be spent automatically while the player is reading the offers.
  // Never switch to a different person or payment source under the same button.
  const [pick, setPick] = useState(
    () => (contactId ? options.find((o) => o.b.id === contactId) : options[0])?.value ?? '',
  )
  const selected = options.find((o) => o.value === pick)
  if (!sitting && !selected && options.length)
    return (
      <section className="panel clan-council">
        <h3>
          <HandHeart size={18} />
          Vyslanec klanu
        </h3>
        <p>Kontakt nebo způsob úhrady se změnil. Vyber novou nabídku.</p>
        <Select label="Kontakt a cena" value="" items={options} onChange={setPick} />
      </section>
    )
  if (sitting) {
    const b = g.bots.find((b) => b.id === sitting.id)!
    const support = localSupport(g, sitting.district)
    const result =
      sitting.mode === 'campaign'
        ? 'Proud ' + factions[sitting.bloc].name + ' získal ' + sitting.votes + ' hlasů.'
        : sitting.mode === 'peace'
          ? b.name +
            ' a ' +
            g.bots.find((actor) => actor.id === sitting.other)!.name +
            ' uzavřeli příměří pro toto kolo.'
          : b.name + ' zastupuje tvůj klan. Věrnost ' + loyalty(g, b) + ' %.'
    return (
      <section className="panel clan-council">
        <h3>
          <HandHeart size={18} />
          Vyslanec klanu <small>Rozhodnuto</small>
        </h3>
        <div className="clan-envoy">
          <button className="clan-face" onClick={() => open(b.id)}>
            <Avatar id={b.id} />
            <span>
              {b.name}
              <small>{sitting.district}</small>
            </span>
          </button>
          <p>
            {result} Za vlnu získáš <b>+{support.delegated + support.political}</b>. Při výhře se {b.name}{' '}
            vrátí na mapu s krytím.
          </p>
        </div>
      </section>
    )
  }
  if (!selected)
    return (
      <section className="panel clan-council">
        <h3>
          <HandHeart size={18} />
          Vyslanec klanu
        </h3>
        <div className="clan-envoy">
          <p>
            Získej krytí za společný spoj na mapě nebo laskavost za odpověď ve vysílání. Jednou za kolo můžeš
            požádat o změnu stran, smír nebo hlasy do voleb.
          </p>
          <button className="clan-act" onClick={() => go('home')}>
            <RadioTower size={14} /> Živá síť
          </button>
          <button className="clan-act" onClick={() => go('city', 'street')}>
            Vysílání <ArrowRight size={14} />
          </button>
        </div>
      </section>
    )
  const { b, source, currency } = selected
  const district = s.fronts.find((f) => f.district === choice)?.district ?? s.fronts[0].district
  const rivalPool = rivalsOf(g, b.id)
  const other = rivalPool.find((r) => r.id === second) ?? rivalPool[0]
  const bloc = factions[sideFor(b)]

  return (
    <section className="panel clan-council">
      <h3>
        <HandHeart size={18} />
        Vyslanec klanu <small>1 volba za kolo</small>
      </h3>
      <div className="clan-pacts">
        <Select label="Kontakt a cena" value={selected.value} items={options} onChange={setPick} />
        <Select
          label="Čtvrť vyslance"
          value={district}
          items={s.fronts.map((f, i) => ({
            label: String.fromCharCode(65 + i) + ' · ' + f.district,
            value: f.district,
          }))}
          onChange={setChoice}
        />
      </div>
      <div className="clan-envoy">
        <button className="clan-face" onClick={() => open(b.id)}>
          <Avatar id={b.id} />
          <span>
            {b.name} · {relationText(g, b.id)}
            <small>
              {banners(s)[sideOf(g, b)].name} · věrnost {loyalty(g, b)} %
            </small>
          </span>
        </button>
        <p>
          {source === 'debt'
            ? 'Utratíš 1 krytí ze Živé sítě. Na ochranu peněženky nebo spojů ti pak zbude ' +
              ((g.pulse?.debts[b.id] ?? 1) - 1) +
              ' ze 2.'
            : source === 'favor'
              ? 'Utratíš 1 laskavost. Na štít, příměří nebo pozvání na server ti pak zbude ' +
                (trust(g, b.id) - 1) +
                ' z 5.'
              : b.name + ' tě dřív kryl. Za zastupování dostane přímo od tebe ' + money(honorarium) + '.'}
        </p>
      </div>
      <div className="clan-votes">
        {talks.map(({ mode, name, icon: Icon }) => {
          const proposal: DelegationRequest = {
            id: b.id,
            source,
            district,
            round: s.round,
            mode,
            ...(mode === 'peace' && other ? { other: other.id } : {}),
          }
          const offer = delegationOffer(g, proposal)
          return (
            <article
              key={mode}
              style={accent(mode === 'campaign' ? bloc.color : mode === 'peace' ? '#86ceaa' : '#79c9e2')}
            >
              <b>
                <Icon size={16} />
                {mode === 'banner' && sameClan(g, b) ? 'Zvýšit věrnost' : name}
              </b>
              {mode === 'peace' && other && (
                <Select
                  label="Druhý účastník sporu"
                  items={rivalPool.map((r) => ({
                    label: r.name,
                    value: r.id,
                    detail: banners(s)[sideOf(g, r)].name,
                  }))}
                  value={other.id}
                  onChange={setSecond}
                />
              )}
              <p>{offer.disabled ?? offer.agreement?.detail}</p>
              {mode === 'campaign' && !offer.disabled && <small>Při výhře ve volbách · {bloc.text}</small>}
              {offer.disabled === null && (
                <span>
                  {district} · +{offer.agreement.points} za vlnu
                  {mode === 'campaign' && g.life?.control === offer.agreement.bloc ? ' · vláda +3' : ''}
                </span>
              )}
              <button
                className="clan-act"
                data-delegation={mode}
                aria-label={name + ' · ' + b.name + ' · ' + (source === 'honor' ? currency : '1 ' + currency)}
                disabled={!!offer.disabled}
                onClick={() => commit(sendDelegate(g, proposal), b.name + ' · ' + district)}
              >
                {mode === 'campaign'
                  ? 'Hlasovat'
                  : mode === 'peace'
                    ? 'Usmířit'
                    : sameClan(g, b)
                      ? 'Posílit'
                      : 'Převést'}{' '}
                · {source === 'honor' ? currency : '1 ' + currency}
                <ArrowRight size={14} />
              </button>
            </article>
          )
        })}
      </div>
      <p>
        Vyslanec pomáhá do konce kola. Výhra ve vybrané čtvrti ti vrátí kontakt na mapu s jedním krytím navíc,
        nejvýš do dvou.
      </p>
    </section>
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
      <div className="clan-legend">
        {s.fronts.map((f, i) => (
          <span key={f.district}>
            <b>{String.fromCharCode(65 + i)}</b>
            {f.district}
          </span>
        ))}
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
                  {b.style} · věrnost {loyalty(g, b)} %{sentiment(g, b.id) >= 3 ? ' · přítel' : ''}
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
                    : s.fronts[at].district}
            </small>
            <div className="clan-assign">
              {s.fronts.map((f, i) => {
                const active = at === i
                return (
                  <button
                    key={i}
                    title={f.district}
                    aria-label={
                      (active ? 'Stáhnout ' : 'Nasadit ') +
                      b.name +
                      ' · ' +
                      f.district +
                      ' · +' +
                      strength(g, b, f) +
                      ' za vlnu'
                    }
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
      <p>Rozkazy platí i v dalších kolech. Po třech vlnách si člen jednu odpočine a vrátí se sám.</p>
      <details className="clan-explain">
        <summary>Jak se počítá síla týmu?</summary>
        <p>Věrnost klanu přidá bod síly za každých 25 %. Roste, když vedeš, a při ztrátě klesá.</p>
        <p>
          Osobní vztah od +3 znamená přátelství. Přítel má +2 k síle a při nasazení získá o dva body věrnosti
          víc.
        </p>
        <p>Dohoda, místní server a společný spoj v dané čtvrti přidají po 3 bodech.</p>
      </details>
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
                {sides[sideOf(g, b)].name} · věrnost {loyalty(g, b)} %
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
        přejde po dohodě nebo z přátelství.
      </p>
    </section>
  )
}

function War({ contactId }: { contactId?: string }) {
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
      {contactId && <Council key={s.round} contactId={contactId} />}
      <div className="clan-jump">
        <button
          className="clan-act"
          onClick={() => document.querySelector('.clan-team')?.scrollIntoView({ block: 'start' })}
        >
          <Users size={15} />
          {s.team.some((id) => s.orders[id] !== undefined) ? 'Upravit nasazení' : 'Nasadit tým'}{' '}
          <ArrowRight size={14} />
        </button>
        <p>Nasazený tým získá každou minutu body vlivu. Po šesti vlnách získá čtvrť klan s nejvíc body.</p>
      </div>
      <Districts />
      <p className="clan-key">
        <RadioTower size={14} />
        Vlastní i sdílený spoj přidá +1 za vlnu. Průnik přidá +{siteBonus} hned po dokončení. Akce ve sporných
        čtvrtích přidají o 20 % víc REP i stopy.
      </p>
      <details className="clan-explain">
        <summary>Co značí vlajka a osobní spory?</summary>
        <p>
          Vlajka označuje hlavní cíl soupeře. V posledních dvou vlnách na něj přidá síly, pokud ztrácí 1 až{' '}
          {rallyGap} bodů. Soupeři vyhledávají i čtvrti, kde mají osobní spory.
        </p>
      </details>
      {!contactId && <Council key={s.round} />}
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
                  {h.envoy && <small className="steel"> · {h.envoy}</small>}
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

export function Clans({ contactId }: { contactId?: string }) {
  const { g } = useGame()
  return <div className="clan-page">{g.clans ? <War contactId={contactId} /> : <Enrollment />}</div>
}
