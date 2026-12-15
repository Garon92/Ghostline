import { useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ChevronRight,
  Clock3,
  Database,
  Fingerprint,
  Pickaxe,
  Search,
  Server,
  ShieldAlert,
  Target,
  Unlock,
} from 'lucide-react'
import { actions, missionAction, ranking, challenge, duelOffer } from './game'
import {
  Avatar,
  Modal,
  PanelTitle,
  StatusTag,
  TraceTag,
  left,
  money,
  num,
  opIcon,
  opText,
  useGame,
} from './ui'
import { MapPanel, TaskBar } from './Dashboard'

const filters = ['Vše', 'Servery', 'Boti', 'Přístup', 'Moje stopy']
export function Network() {
  const { g, open } = useGame()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState(0)
  const targets = g.targets.filter(
    (t) =>
      [true, !t.bot, t.bot, t.accessUntil > g.time, t.traced][filter] &&
      (t.name + ' ' + t.ip).toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <div className="stack">
      <MapPanel expanded />
      <section className="panel nodes">
        <PanelTitle
          icon={Database}
          extra={
            <span className="mono amber">
              <Fingerprint size={16} /> Stopa {g.trace} %
            </span>
          }
        >
          Adresář uzlů
        </PanelTitle>
        <div className="filters">
          <div>
            {filters.map((name, i) => (
              <button key={i} className={filter === i ? 'tag selected' : 'tag'} onClick={() => setFilter(i)}>
                {name}
              </button>
            ))}
          </div>
          <label className="search">
            <Search size={16} />
            <input
              aria-label="Hledat podle IP nebo názvu"
              placeholder="Název nebo IP"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        {targets.map((t) => (
          <button key={t.id} className="node" onClick={() => open(t.id)}>
            {t.bot ? (
              <Avatar id={t.id} />
            ) : (
              <span className="tile">
                <Server size={18} />
              </span>
            )}
            <span className="node-name">
              <b>{t.name}</b>
              <small className="mono">{t.ip}</small>
            </span>
            <div className="node-icons">
              {g.missions.some((m) => m.targetId === t.id) && (
                <Target aria-label="Mise" size={16} className="purple" />
              )}
              {t.accessUntil > g.time && <Unlock size={16} aria-label="Otevřený přístup" className="cash" />}
              {t.linkUntil > g.time && <Pickaxe size={16} aria-label="Těžba" className="blue" />}
              {t.traced && <Fingerprint size={16} aria-label="Moje stopa" className="amber" />}
            </div>
            <small>{t.bot ? 'Bot' : 'Server'}</small>
            <StatusTag level={t.level} />
            <ChevronRight size={17} />
          </button>
        ))}
        {!targets.length && <p className="empty">Žádný uzel neodpovídá filtru.</p>}
      </section>
    </div>
  )
}
function Duel({ id }: { id: string }) {
  const { g, commit } = useGame()
  const bot = g.bots.find((b) => b.id === id)!
  const d = g.duel?.botId === id ? g.duel : null
  const offer = duelOffer(g, id)
  if (bot.defeated) return <div className="victory cash">Souboj vyhrán · +{bot.power * 60} REP</div>
  return (
    <section className="duel">
      <div className="split">
        <strong>Souboj o {offer.rep} REP</strong>
        {d ? (
          <b className="mono amber">{left(d.until, g.time)}</b>
        ) : (
          <button className="btn small" disabled={!!offer.disabled} onClick={() => commit(challenge(g, id))}>
            Vyzvat · {offer.duration} s
          </button>
        )}
      </div>
      <div className="steps">
        {offer.steps.map((op, i) => (
          <span key={op} className={d ? (i < d.progress ? 'cash' : i === d.progress ? 'purple' : '') : ''}>
            {i + 1}. {opText[op]}
          </span>
        ))}
      </div>
      {!d && <small>{offer.disabled || 'Dokonči kroky v pořadí a v limitu, jinak získá body soupeř.'}</small>}
    </section>
  )
}
export function TargetDetails({
  id,
  close,
  children,
}: {
  id: string
  close: () => void
  children: ReactNode
}) {
  const { g, go, act } = useGame()
  const t = g.targets.find((t) => t.id === id)!
  const bot = g.bots.find((b) => b.id === id)
  const job = g.tasks.find((job) => job.targetId === id)
  const mission = g.missions.find((m) => m.targetId === id)
  const needed = mission && missionAction(g, mission).op
  const duelOp = g.duel?.botId === id ? g.duel.steps[g.duel.progress] : null
  const locked = g.upgrades.decoder < t.level
  const access = t.accessUntil > g.time
  const options = actions(g, t.id)
  return (
    <Modal title={t.name} onClose={close} className="target-modal">
      <div className="target-head">
        {bot ? (
          <Avatar id={id} />
        ) : (
          <span className="tile">
            <Server size={24} />
          </span>
        )}
        <div>
          <h2>{t.name}</h2>
          <small className="mono">
            {bot ? 'Bot' : 'Server'} · {t.ip}
          </small>
        </div>
        <StatusTag level={t.level} />
      </div>
      <p>
        {bot && (
          <b className="purple">
            #{ranking(g).find((r) => r.id === id)?.rank} · {bot.style} · {num(bot.rep)} REP
            <br />
          </b>
        )}
        {t.description}
      </p>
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
        <span className={g.trace >= 75 ? 'pink' : 'amber'}>
          <Fingerprint size={15} />
          Stopa {g.trace} %
        </span>
        <span className="cash">{money(g.money)}</span>
      </div>
      {mission && (
        <button className="text-button briefing" onClick={() => go('missions')}>
          <Target size={16} />
          {mission.title} · {mission.progress}/{mission.steps.length}
          <ArrowRight size={15} />
        </button>
      )}
      {locked && (
        <button className="text-button briefing amber" onClick={() => go('software')}>
          <ShieldAlert size={16} />
          Vylepši dekodér na úroveň {t.level}
          <ArrowRight size={15} />
        </button>
      )}
      {bot && !locked && <Duel id={id} />}
      {g.threat && (
        <button className="btn subtle small" onClick={() => go('processes')}>
          Příchozí útok za {left(g.threat.at, g.time)} · Obrana
        </button>
      )}
      {job ? (
        <TaskBar task={job} />
      ) : (
        !locked && options[0].disabled && !access && <p>{options[0].disabled}</p>
      )}
      <div className="options">
        {options.map((a) => {
          const Icon = opIcon[a.op]
          const done =
            (access && a.op === 'breach') ||
            (a.op === 'drain' && t.refillAt > g.time) ||
            (a.op === 'download' && t.downloaded && access) ||
            (a.op === 'link' && t.linkUntil > g.time)
          return (
            <button
              key={a.op}
              className={'option ' + ((duelOp || needed) === a.op ? 'needed' : '')}
              disabled={!!a.disabled}
              onClick={() => act(a)}
              title={a.disabled || a.description}
            >
              <Icon size={20} />
              <span>
                <strong>
                  {a.title}{' '}
                  {duelOp === a.op ? (
                    <small className="purple">· Souboj</small>
                  ) : (
                    needed === a.op && <small className="purple">· Mise</small>
                  )}
                </strong>
                <small>{done && !locked && !job ? a.disabled : a.description}</small>
              </span>
              <div>
                <span>
                  <Clock3 size={13} />
                  {a.duration} s
                </span>
                <TraceTag value={a.trace} />
              </div>
            </button>
          )
        })}
      </div>
      {children}
    </Modal>
  )
}
