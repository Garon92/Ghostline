import { useEffect, useState } from 'react'
import { Metro } from './Metro'
import { stops, type Stop } from './Routes'
import { outreach, projects } from './renewal'
import { Dawn, DaybreakLink } from './Dawn'
import { inviteEcho, gifts, back } from './circle'
import {
  RadioTower,
  ChevronsDown,
  Gavel,
  HardDrive,
  Users,
  Workflow,
  Server,
  Database,
  Trophy,
  Cable,
  Landmark,
  Radio,
  ArrowRight,
  BookOpen,
  Fingerprint,
  ChevronRight,
  Signal,
} from 'lucide-react'
import { Expedition } from './Expedition'
import { Saleroom } from './Saleroom'
import { Autopilot } from './Autopilot'
import { Backbone } from './Backbone.tsx'
import { Drive } from './Drive.tsx'
import { Estate } from './Estate.tsx'
import { Clans } from './Clans.tsx'
import { contact, league, listen, localBroadcast, mailReady, sides, sponsor, trust } from './street'
import { letters, factions } from './letters'
import { laws, milestones, amend } from './charter'
import { changeRole, roles } from './roles'
import { strengthOf } from './backbone'
import { Records } from './Contacts'
import { Avatar, PanelTitle, left, money, num, pct, time, useGame } from './ui'
import './city.css'

const tabs = [
  ['street', 'Vysílání', RadioTower],
  ['backbone', 'Páteř', Cable],
  ['grid', 'Propast', ChevronsDown],
  ['clans', 'Klany', Users],
  ['drive', 'Disk', HardDrive],
  ['estate', 'Ústředny', Server],
  ['auction', 'Dražby', Gavel],
  ['dispatch', 'Automatizace', Workflow],
  ['db', 'Databáze', Database],
  ['hall', 'Síň slávy', Trophy],
] as const
function Doorways({ compact = false }: { compact?: boolean }) {
  const { g, go } = useGame()
  const run = g.estate?.run
  const lot = g.auction?.lots[0]
  const hints = [
    'Signál',
    g.backbone ? strengthOf(g) + ' / 9 online' : 'Výroba na mapu',
    g.deep?.current ? 'Patro ' + g.deep.current.floor.depth : 'Kořist a vzorky',
    g.clans ? 'Vlna za ' + left(g.clans.next, g.time) : 'Boj o čtvrti',
    g.drive?.project
      ? left(g.drive.project.end, g.time)
      : g.drive?.files.length
        ? g.drive.files.length + ' soub.'
        : 'Programy',
    run ? 'Do ' + time(run.end) : 'Těžba BTC',
    lot ? 'Končí za ' + left(lot.end, g.time) : '29 relikvií',
    g.dispatch?.enabled ? 'Běží · ' + g.dispatch.started : 'Vlastní pravidla',
    g.targets.filter((t) => t.witness && !t.usedRecord).length + ' volných',
    g.role ?? '10 identit',
  ]
  return (
    <div className={'street-doors' + (compact ? ' compact' : '')}>
      {tabs.map(
        ([id, label, Icon], i) =>
          i > 0 &&
          (!compact || i <= 6) && (
            <button data-door={id} key={id} onClick={() => go('city', id)}>
              <Icon size={20} />
              <span>
                <b>{label}</b>
                <small>{hints[i]}</small>
              </span>
            </button>
          ),
      )}
    </div>
  )
}
export function HomeCity() {
  const { g, go } = useGame()
  const l = g.life,
    b = contact(g)
  return (
    <section className="streetline">
      <button className="street-page" data-city="street" onClick={() => go('city')}>
        <Avatar id={b.id} />
        <span>
          <small>{mailReady(g) ? 'Nový signál · ' + b.name : 'Podsvětí · Noc ' + (l?.round ?? 1)}</small>
          <b>
            {mailReady(g)
              ? letters[l?.story ?? 0].name
              : l?.returned === letters.length
                ? 'Zadní místnost'
                : 'Další vysílání · ' + left(l?.until ?? 0, g.time)}
          </b>
        </span>
        <ChevronRight size={17} />
      </button>
      <Doorways compact />
    </section>
  )
}
type Tuner = { site?: string; picked?: string; pick: (s?: string) => void }
function Mail({ site, picked, pick }: Tuner) {
  const { g, open, go, commit } = useGame()
  const l = g.life,
    last = l?.archive[0],
    ready = mailReady(g),
    done = l?.returned === letters.length
  const closed = !ready && l?.path === undefined && last
  const alt = localBroadcast(g, site) ?? localBroadcast(g)
  const local = alt && picked === alt.site ? alt : undefined
  const b = local?.caller ?? (closed ? g.bots.find((b) => b.id === closed.caller)! : contact(g))
  const story = letters[local?.story ?? (closed ? closed.story : (l?.story ?? 0))]
  const sponsor = closed && outreach(g, story.place)
  const answer = l?.path
  const serial = l?.serial ?? 0
  const v = answer === undefined ? 1 : 2
  const awards = [
    '+' + 25 * v * g.upgrades.decoder + ' REP',
    'Štít +' + 45 * v + ' s · −' + 20 * v + ' % stopy',
    '+' + money(250 * v * g.upgrades.decoder),
  ]
  const offered =
    l?.sender === b.id && g.targets.find((t) => t.id === l?.destination && (t.invitedUntil ?? 0) > g.time)
  return (
    <section className="panel inset city-mail">
      <div className="split">
        <span className="line-frequency">
          <Radio size={16} /> {ready ? 'PŘÍJEM' : closed ? 'DOZVUK' : 'ODESLÁNO'} / {story.place}
        </span>
        <span className="mono steel">
          {l?.returned ?? 0} / {letters.length}
        </span>
      </div>
      {alt && (
        <div className="street-switch">
          <button aria-pressed={!local} data-channel="city" onClick={() => pick(undefined)}>
            Městská linka · {contact(g).name}
            <small>{letters[l?.story ?? 0].name}</small>
          </button>
          <button aria-pressed={!!local} data-channel="local" onClick={() => pick(alt.site)}>
            {alt.site === 'radio' ? 'Ozvěna' : 'Tvůj spoj'} · {alt.caller.name}
            <small>{letters[alt.story].name}</small>
          </button>
        </div>
      )}
      <div className="voice-header">
        <button aria-label={'Otevřít profil ' + b.name} onClick={() => open(b.id)}>
          <Avatar id={b.id} />
        </button>
        <div>
          <h2>{story.name}</h2>
          <button className="text-button" onClick={() => open(b.id)}>
            {b.name} · {b.style} <ChevronRight size={14} />
          </button>
        </div>
        <svg className="voice-wave" viewBox="0 0 96 40" aria-hidden>
          {Array.from({ length: 32 }, (_, i) => {
            const a = 1 + Math.abs(Math.sin(i * 0.26 + serial) * Math.cos(i * 0.72) * 18)
            return <path key={i} d={'M' + (1 + 3 * i) + ' ' + (20 - a) + 'v' + 2 * a} />
          })}
        </svg>
      </div>
      {answer !== undefined && <small className="steel mono">Ty → {story.lines[answer]}</small>}
      <p className="letter-body">
        {closed
          ? story.endings[closed.ending]
          : answer === undefined || !ready
            ? story.voice
            : story.follow[answer]}
      </p>
      {ready ? (
        <>
          <div className="voice-options">
            {sides.map((i) => (
              <button
                data-reply={i}
                key={i}
                onClick={() =>
                  commit(
                    listen(
                      g,
                      serial,
                      i,
                      local ? { story: local.story, caller: local.caller.id, site: local.site } : undefined,
                    ),
                    'Odesláno · ' + awards[i] + ' · ' + factions[i].name,
                  )
                }
                style={{ borderLeftColor: factions[i].color }}
              >
                <span>
                  <small style={{ color: factions[i].color }}>{factions[i].name}</small>
                  {(answer === undefined ? story.lines : story.choices)[i]}
                  {answer !== undefined && (
                    <small className="voice-branch">
                      {
                        [
                          'Vyzvednutí i ze sousedního pole',
                          'K vyzvednutí stačí 1 tah',
                          'Vyzvednutí za výbavu',
                        ][i]
                      }{' '}
                      v Propasti
                      {g.renewal?.[story.place] === undefined
                        ? ' · Podpora stavby · ' + projects[i].name
                        : ''}
                    </small>
                  )}
                </span>
                <strong>{awards[i]}</strong>
              </button>
            ))}
          </div>
          <small>
            {answer === undefined
              ? 'Odpovědí podpoříš jednu stranu ve volbách. ' + b.name + ' ti otevře místní server.'
              : 'Tvá volba změní výpravy ve čtvrti ' + story.place + '.'}{' '}
            {trust(g, b.id) < 5
              ? '+1 laskavost od ' + b.name + '.'
              : 'Už máš 5 laskavostí od ' + b.name + '.'}
          </small>
        </>
      ) : done ? (
        <button className="text-button cash" onClick={() => go('city', 'db')}>
          Všechny příběhy máš v archivu <BookOpen size={16} />
        </button>
      ) : (
        <div className="echo-wait">
          <Signal size={17} />
          {closed ? 'Další zpráva' : 'Odpověď'} za {left(l!.until, g.time)} nebo po dalších akcích na
          serverech ({Math.min(3, l!.jobCount)} / 3)
        </div>
      )}
      {sponsor && (
        <div className="street-funding" data-supported={sponsor.ready || undefined}>
          <span>
            <b>
              {projects[sponsor.type].name} · {story.place}
            </b>
            {sponsor.ready
              ? sponsor.caller.name + ' zaplatí stavbu za 1 laskavost.'
              : 'Za pomoc s obnovou můžeš využít místní kontakt.'}
          </span>
          <button className="text-button" data-restore onClick={() => go('city', 'dawn', story.place)}>
            Obnova <ArrowRight size={14} />
          </button>
        </div>
      )}
      {offered && !ready && !closed && !offered.witness && (
        <small>
          Na serveru {offered.name} můžeš utajit záznam o {b.name} a dostat odpověď hned.
        </small>
      )}
      {(offered || !!trust(g, b.id)) && (
        <div className="street-buttons">
          {offered && (
            <button className="btn small" data-invite onClick={() => open(offered.id)}>
              {offered.name} · {left(offered.invitedUntil!, g.time)}
              <ArrowRight size={14} />
            </button>
          )}
          {offered && (
            <button className="text-button" data-use-invite onClick={() => go('city', 'dispatch', 'invites')}>
              Využít pozvánky v automatu <ArrowRight size={14} />
            </button>
          )}
          {!!trust(g, b.id) && (
            <button className="text-button" data-contact onClick={() => open(b.id)}>
              {b.name} · Laskavosti {trust(g, b.id)}
              <ChevronRight size={14} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}
function Election() {
  const { g, commit, go } = useGame()
  const l = g.life
  const active = l?.control === undefined ? undefined : factions[l.control]
  return (
    <section className="panel inset city-votes">
      <PanelTitle
        icon={Landmark}
        extra={<span className="mono steel">{l ? time(Math.ceil(l.next - g.time)).slice(3) : '08:00'}</span>}
      >
        Noc {String(l?.round ?? 1).padStart(2, '0')} · Vliv
      </PanelTitle>
      <p>
        {active ? (
          <>
            <b className="cash">Vládne {active.name}.</b> {active.text}
          </>
        ) : l ? (
          'Vítěz určí pravidla příští noci. Vliv získáš odpověďmi, prací na serverech a jedním veřejným hlasem.'
        ) : (
          'První odpověď nebo využitý záznam spustí volby. Každých osm minut vítěz změní pravidla města.'
        )}
      </p>
      {sides.map((i) => {
        const f = factions[i],
          votes = l?.votes[i] ?? 0
        return (
          <div key={i} className="vote-side">
            <div className="split">
              <b style={{ color: f.color }}>
                {f.name} · {num(votes)}
              </b>
              {l?.support === undefined ? (
                <button
                  disabled={!l}
                  data-vote={i}
                  className="text-button"
                  onClick={() => commit(sponsor(g, i), 'Podpora +30 · ' + f.name)}
                >
                  Podpořit +30
                </button>
              ) : (
                <span className="mono">
                  {l.support === i ? 'Tvůj hlas · ' : ''}+{l.player[i]}
                </span>
              )}
            </div>
            <div className="track">
              <i style={{ width: pct(votes / Math.max(1, ...(l?.votes ?? []))), background: f.color }} />
            </div>
            <small>{f.text}</small>
          </div>
        )
      })}
      <button className="text-button" onClick={() => go('city', 'hall')}>
        {l ? 'Ulice podporují ' + factions[l.momentum].name + ' · ' : ''}Výsledky <ArrowRight size={14} />
      </button>
    </section>
  )
}
function Constitution() {
  const { g, commit } = useGame()
  const n = (g.life?.round ?? 1) - 1
  return (
    <section className="panel inset city-charter">
      <PanelTitle icon={Landmark}>Budoucnost města</PanelTitle>
      <p>
        Každá etapa ti otevře další volbu. V každém řádku můžeš zapnout jedno pravidlo a kdykoli ho zdarma
        vyměnit. Pravidla zůstávají v platnosti i po dalších volbách.
      </p>
      {laws.map((law, j) => (
        <div key={j} className="law-row">
          <strong>
            {law.title} <small>{n < milestones[j] ? 'Po noci ' + milestones[j] : 'Otevřeno'}</small>
          </strong>
          {sides.map((i) => (
            <button
              key={i}
              data-amend={j + '-' + i}
              aria-pressed={g.charter?.[j] === i}
              disabled={n < milestones[j]}
              onClick={() => commit(amend(g, j, i), law.names[i])}
            >
              <b>{law.names[i]}</b>
              <span>{law.effects[i]}</span>
            </button>
          ))}
        </div>
      ))}
    </section>
  )
}
function Hall() {
  const { g, commit, open, go } = useGame()
  const l = g.life,
    order = l ? league(g, l) : []
  return (
    <div className="stack">
      <section className="panel inset">
        <PanelTitle icon={Fingerprint}>Identity · {g.role ?? 'bez identity'}</PanelTitle>
        <p>
          To, jak hraješ, odemyká nové schopnosti. Aktivní může být jedna. Přepnutí je zdarma a platí pro nové
          akce.
        </p>
        <div className="city-badges">
          {roles.map((r) => {
            const n = r.value(g)
            return (
              <button
                key={r.name}
                disabled={n < r.required}
                data-role={r.name}
                aria-pressed={g.role === r.name}
                onClick={() => commit(changeRole(g, r.name), g.role ?? 'Bez identity')}
              >
                <b>
                  {r.name}
                  {g.role === r.name ? ' / ON' : ''}
                </b>
                <span>{r.bonus}</span>
                <div className="track">
                  <i style={{ width: pct(n / r.required) }} />
                </div>
                <small>
                  {r.goal} · {num(n)}/{num(r.required)}
                </small>
              </button>
            )
          })}
        </div>
      </section>
      <section className="panel inset">
        <PanelTitle
          icon={Trophy}
          extra={
            <button className="text-button" onClick={() => go('ranking')}>
              Celkový žebříček <ArrowRight size={14} />
            </button>
          }
        >
          Noční liga
        </PanelTitle>
        <p>Počítá se jen reputace získaná od posledních voleb. Po noci ti veškerá reputace zůstane.</p>
        {!l && (
          <button className="text-button cash" onClick={() => go('city')}>
            Přijmout vysílání <ArrowRight size={14} />
          </button>
        )}
        {order.map(
          (p, i) =>
            (i < 5 || p.id === 'player') && (
              <div key={p.id} className="db-line split">
                <button
                  className={p.id === 'player' ? 'cash' : ''}
                  disabled={p.id === 'player'}
                  onClick={() => open(p.id)}
                >
                  #{i + 1} <Avatar id={p.id} />
                  {p.name}
                </button>
                <span className="mono">+{num(p.rep)} REP</span>
              </div>
            ),
        )}
        {l?.history.map((h) => (
          <div className="db-line split" key={h.id}>
            <span>
              Noc {h.id} · {factions[h.side].name} · {h.points.join(' / ')}
            </span>
            <span>Vítěz · {h.top}</span>
            <span className="steel mono">
              #{h.rank} · +{num(h.rep)} REP
            </span>
          </div>
        ))}
      </section>
      <DaybreakLink />
      <Constitution />
    </div>
  )
}
function Circle() {
  const { g, open, commit } = useGame()
  if (!g.life) return null
  const e = g.echoes,
    a = e?.active,
    q = e?.ticket
  const ally = g.bots.find((b) => b.id === a?.agent)
  return (
    <section className="panel inset city-circle">
      <PanelTitle icon={Users}>Zadní místnost</PanelTitle>
      {!e ? (
        <>
          <p>
            V podsvětí se o tebe začali zajímat. Vyber, kdo bude tvou spojkou. Při každém svém tahu ti pomůže
            a současně získá 15 REP v žebříčku. Služba závisí na povolání. Spojku můžeš později vyměnit.
          </p>
          <button className="btn small" data-meet onClick={() => commit(inviteEcho(g))}>
            Poslechnout nabídky <ArrowRight size={14} />
          </button>
        </>
      ) : (
        <>
          {ally && a && (
            <div className="file-lead">
              <div className="split">
                <button onClick={() => open(ally.id)}>
                  <Avatar id={ally.id} />
                  {ally.name} · {ally.style}
                  <ChevronRight size={14} />
                </button>
                <span className="cash mono">Další tah za {left(ally.nextAt, g.time)}</span>
              </div>
              <span>
                {gifts[ally.style]} {a.ties > 1 ? 'Věrnost +' + 10 * (a.ties - 1) + ' REP. ' : ''}Spojka
                dostane 15 REP za tah a nebude proti tobě útočit.
              </span>
              <small>Společné tahy · {a.payments}</small>
            </div>
          )}
          {q ? (
            <>
              <p>{q.why} Oba nabízejí spolupráci. Můžeš si ponechat jen jednu spojku.</p>
              <div className="contact-grid">
                {[q.a, q.b].map((id) => {
                  const b = g.bots.find((b) => b.id === id)!
                  return (
                    <div key={id} className="file-lead">
                      <div className="split">
                        <button onClick={() => open(b.id)}>
                          <Avatar id={b.id} />
                          {b.name} · {b.style} <ChevronRight size={14} />
                        </button>
                        <small>{num(b.rep)} REP</small>
                      </div>
                      <span>
                        {gifts[b.style]}{' '}
                        {e.backed[id] ? 'Věrnost +' + 10 * Math.min(2, e.backed[id]) + ' REP za tah.' : ''}
                      </span>
                      <button
                        className="btn small"
                        data-backer={id}
                        onClick={() => commit(back(g, q.id, id), 'Spojka · ' + b.name)}
                      >
                        Podpořit · {b.name}
                      </button>
                    </div>
                  )
                })}
              </div>
              <button className="text-button" onClick={() => commit(back(g, q.id, ''))}>
                Nechat to být
              </button>
            </>
          ) : (
            <small className="mono steel">Další dvě nabídky za {left(e.next, g.time)}.</small>
          )}
          {!!e.history.length && (
            <details className="db-line">
              <summary>Poslední dohody · {e.history.length}</summary>
              {e.history.map((h, i) => (
                <p key={i}>
                  <b>{g.bots.find((b) => b.id === h.who)?.name}</b> · {h.why}
                </p>
              ))}
            </details>
          )}
        </>
      )}
    </section>
  )
}
function Street(props: Tuner) {
  return (
    <>
      <div className="street-main">
        <Mail {...props} />
        <Election />
      </div>
      <DaybreakLink />
      <Circle />
      <Constitution />
    </>
  )
}
export function City({ section, item }: { section?: string; item?: string }) {
  const { g } = useGame()
  const [picked, pick] = useState<string | undefined>(item)
  useEffect(() => pick(item), [item, section])
  const powered = !!g.backbone
  useEffect(() => {
    if (section === 'backbone' && item === 'workshop')
      document.getElementById('workshop')?.scrollIntoView({ block: 'center' })
    if (section === 'street' && item === 'circle')
      document.querySelector('.city-circle')?.scrollIntoView({ block: 'center' })
  }, [section, item, powered])
  const active: Stop = stops.find((id) => id === section) ?? 'street'
  const pages = {
    street: <Street site={item} picked={picked} pick={pick} />,
    dawn: <Dawn initialDistrict={item} />,
    grid: <Expedition startSite={item} />,
    clans: <Clans contactId={item} />,
    drive: <Drive />,
    estate: <Estate />,
    auction: <Saleroom collection={item === 'collection'} />,
    dispatch: <Autopilot initialPriority={item} />,
    db: <Records contactId={item} />,
    hall: <Hall />,
    backbone: <Backbone />,
  }
  return (
    <div className="underground">
      <Metro active={active} item={active === 'street' ? picked : item} />
      <div className="stack metro-floor" key={active + '/' + (item ?? '')}>
        {pages[active]}
      </div>
    </div>
  )
}
