import { connection, tune, you } from './pulse'
import { neighborhood, projects, streets } from './renewal'
import { EvidenceRow, Rotation } from './Contacts'
import { residentPass } from './street'
import { FindFile } from './Drive.tsx'
import { ZoneTag } from './Clans.tsx'
import { Glyph } from './Glyph'
import { type ReactNode } from 'react'
import { ArrowRight, Radio, Pickaxe, Star, ShieldAlert, Unlock } from 'lucide-react'
import { actions, owner, imprintDrop, slots } from './game'
import { Avatar, Modal, StatusTag, left, money, num, useGame } from './ui'
import { targetRegion } from './NetworkMap'
import { HackerDetails } from './Hackers'
import { categories } from './exchange'
import { Transmission } from './Transmission'
import { Immediate, ServerLinks, ServerPlan } from './ServerPlan'
import { broadcast } from './frequencies'
import { TraceLocal } from './Trace'
export { Network } from './Directory.tsx'

export function TargetDetails({
  id,
  close,
  children,
}: {
  id: string
  close: () => void
  children: ReactNode
}) {
  const { g, go, favorite, favorites, open, commit } = useGame()
  const t = g.targets.find((t) => t.id === id)!
  const bot = g.bots.find((b) => b.id === id)
  if (bot)
    return (
      <HackerDetails b={bot} close={close}>
        {children}
      </HackerDetails>
    )
  const radio = broadcast(g)
  const guard = owner(g, t)
  const job = g.tasks.find((job) => job.targetId === id)
  const building = neighborhood(g, t)
  const pinned = favorites.includes(id)
  const feature = categories.find((c) => c.id === t.specialty)!
  const locked = g.upgrades.decoder < t.level
  const access = t.accessUntil > g.time
  const zone = streets.findIndex((name) => name === t.district)
  const paused =
    zone !== g.pulse?.zone && g.pulse?.boards[zone]?.links.some((l) => l.site === id && l.holder === you)
  const options = actions(g, t.id)
  return (
    <Modal title={t.name} onClose={close} className="target-modal server-inspector">
      <div className="server-mast">
        <div className="target-head">
          <span className="tile">
            <Glyph name="network" size={28} />
          </span>
          <div>
            <h2>{t.name}</h2>
            <small className="mono">Server · {t.ip}</small>
          </div>
          <button
            className={'icon-btn favorite ' + (pinned ? 'amber' : '')}
            aria-pressed={pinned}
            aria-label={pinned ? 'Odebrat z oblíbených' : 'Uložit do oblíbených'}
            onClick={() => favorite(id)}
          >
            <Star size={18} fill={pinned ? 'currentColor' : 'none'} />
          </button>
          <StatusTag level={t.level} />
        </div>
        <TraceLocal t={t} drop={imprintDrop(t)} />
      </div>
      {guard && (
        <button className="guard-link" onClick={() => open(guard.id)}>
          <Avatar id={guard.id} />
          <span>
            <b>
              Hlídá {guard.name} · {guard.style}
            </b>
            <small>
              {residentPass(g, t)
                ? (t.invitedUntil ?? 0) > g.time
                  ? 'Pozvánka · ' + left(t.invitedUntil!, g.time)
                  : connection(g, t)
                    ? 'Tvůj spoj · volný průchod'
                    : building === 1
                      ? 'Místní azyl'
                      : 'Tichá dohoda'
                : g.ally?.botId === guard.id
                  ? 'Dohoda aktivní · ' + left(g.ally.until, g.time)
                  : 'Uzavři dohodu nebo vyhraj souboj'}
            </small>
          </span>
          <ArrowRight size={17} />
        </button>
      )}
      <div className="bonus">
        <strong>{t.specialty}</strong> · {feature.hint}
        <span>{t.visits ? 'Průniky · ' + num(t.visits) : 'Nový uzel'}</span>
      </div>
      {t.trait && <div className="tradeoff">{t.trait}</div>}
      {t.district === radio.district && <Transmission compact />}
      <div className="target-info">
        {access && (
          <span className="cash">
            <Unlock size={15} />
            Přístup {left(t.accessUntil, g.time)}
          </span>
        )}
        {t.linkUntil > g.time && (
          <span className="blue">
            <Pickaxe size={15} />
            Těžba {left(t.linkUntil, g.time)}
          </span>
        )}
        <span>
          Procesy {g.tasks.length}/{slots(g)}
        </span>
        <span className="cash">{money(g.money)}</span>
      </div>
      {paused && (
        <div className="rotation">
          Máš tu spoj. Přeladěním přesuneš příjem i průchod přes hlídku do této čtvrti.
          <button
            className="text-button cash"
            data-retune={zone}
            onClick={() => commit(tune(g, zone), 'Aktivní čtvrť · ' + t.district)}
          >
            <Radio size={15} />
            Přeladit na {t.district}
          </button>
        </div>
      )}
      {connection(g, t) && (
        <div className="rotation">
          Tvůj spoj tě pustí přes hlídku.{' '}
          {locked
            ? 'Pro vstup ještě potřebuješ silnější dekodér.'
            : access
              ? 'Vzorky dat využiješ na burze nebo ve výzkumu.'
              : 'Průnik ti dočasně otevře přístup k datům, trezoru a těžbě.'}
        </div>
      )}
      {locked && (
        <button className="text-button briefing amber" onClick={() => go('software')}>
          <ShieldAlert size={16} />
          Vylepši dekodér na úroveň {t.level}
          <ArrowRight size={15} />
        </button>
      )}
      {!job &&
        !locked &&
        (!guard || guard.id === g.ally?.botId || residentPass(g, t)) &&
        options[0].disabled &&
        !access && <p>{options[0].disabled}</p>}
      {job ? <ServerPlan job={job} t={t} /> : <Immediate t={t} options={options} locked={locked} />}
      <p>
        <span className="location mono">
          {t.district && t.district + ' · '}Brána {targetRegion(t)}
        </span>
        {t.description}
      </p>
      <Rotation />
      {building !== undefined && (
        <button className="text-button cash" onClick={() => go('city', 'dawn')}>
          {projects[building].name} · {projects[building].effect}
        </button>
      )}
      <ZoneTag t={t} />
      <FindFile t={t} />
      <EvidenceRow t={t} />
      <ServerLinks t={t} />
      {children}
    </Modal>
  )
}
