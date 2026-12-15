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
  Star,
  Eye,
  Unlock,
} from 'lucide-react'
import { actions, ranking, challenge, duelOffer, income, downloadValue } from './game'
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
import { categories } from './exchange'
import { MapPanel, TaskBar } from './Dashboard'

const filters = ['Vše', 'Dostupné', 'Servery', 'Boti', 'Přístup', 'Moje stopy', 'Oblíbené']
export function Network() {
  const { g, open, favorites } = useGame()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState(0)
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('level')
  const [tier, setTier] = useState('')
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const q = normalize(query.trim())
  const bots = new Map(g.bots.map((b) => [b.id, b]))
  const targets = g.targets.filter(
    (t) =>
      [
        true,
        t.level <= g.upgrades.decoder,
        !t.bot,
        t.bot,
        t.accessUntil > g.time,
        t.traced,
        favorites.includes(t.id),
      ][filter] &&
      (!tier || t.level === Number(tier)) &&
      (!category || t.specialty === category) &&
      (!q || normalize([t.name, t.ip, t.specialty, bots.get(t.id)?.style].join(' ')).includes(q)),
  )
  targets.sort((a, b) => {
    switch (sort) {
      case 'vault':
        return (b.refillAt > g.time ? 0 : b.loot) - (a.refillAt > g.time ? 0 : a.loot)
      case 'mining':
        return income(g, b) - income(g, a)
      case 'data':
        return downloadValue(b) - downloadValue(a)
      case 'fresh':
        return a.visits - b.visits || a.level - b.level
      case 'name':
        return a.name.localeCompare(b.name, 'cs')
      default:
        return a.level - b.level
    }
  })
  function clear() {
    setQuery('')
    setFilter(0)
    setCategory('')
    setTier('')
    setSort('level')
  }
  return (
    <div className="stack">
      <MapPanel expanded visibleIds={targets.map((t) => t.id)} />
      <section className="panel nodes">
        <PanelTitle
          icon={Database}
          extra={
            <span className="mono amber">
              <Fingerprint size={16} /> Stopa {g.trace} %
            </span>
          }
        >
          Adresář · {targets.length}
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
              placeholder="Název, IP nebo styl"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        <div className="node-tools">
          <select aria-label="Specializace" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Všechny typy</option>
            {categories.map((c) => (
              <option key={c.id}>{c.id}</option>
            ))}
          </select>
          <select aria-label="Úroveň" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="">Všechny úrovně</option>
            {Array.from({ length: 8 }, (_, i) => (
              <option key={i} value={i + 1}>
                Úroveň {i + 1}
              </option>
            ))}
          </select>
          <select aria-label="Řadit podle" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="level">Podle úrovně</option>
            <option value="fresh">Neprozkoumané</option>
            <option value="name">Podle názvu</option>
            <option value="vault">Nejbohatší trezor</option>
            <option value="mining">Nejlepší těžba</option>
            <option value="data">Nejcennější data</option>
          </select>
          <button className="text-button" onClick={clear}>
            Zrušit filtry
          </button>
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
            <span className="node-icons">
              {favorites.includes(t.id) && (
                <Star size={15} fill="currentColor" aria-label="Oblíbené" className="amber" />
              )}
              {t.accessUntil > g.time && <Unlock size={16} aria-label="Otevřený přístup" className="cash" />}
              {t.linkUntil > g.time && <Pickaxe size={16} aria-label="Těžba" className="blue" />}
              {t.traced && <Fingerprint size={16} aria-label="Moje stopa" className="amber" />}
              {t.visits > 0 && <Eye size={16} aria-label="Navštíveno" />}
            </span>
            <span className="specialty">{t.specialty}</span>
            <span className="yield mono cash">
              {sort === 'mining'
                ? money(income(g, t)) + '/s'
                : sort === 'data'
                  ? money(downloadValue(t))
                  : t.refillAt > g.time
                    ? left(t.refillAt, g.time)
                    : money(t.loot)}
            </span>
            <small>{bots.get(t.id)?.style || 'Server'}</small>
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
  if (bot.defeated) return <div className="victory cash">Souboj vyhrán</div>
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
        {(d?.steps ?? offer.steps).map((op, i) => (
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
  const { g, go, act, favorite, favorites } = useGame()
  const t = g.targets.find((t) => t.id === id)!
  const bot = g.bots.find((b) => b.id === id)
  const job = g.tasks.find((job) => job.targetId === id)
  const pinned = favorites.includes(id)
  const feature = categories.find((c) => c.id === t.specialty)!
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
      <p>
        {bot && (
          <b className="purple">
            #{ranking(g).find((r) => r.id === id)?.rank} · {bot.style} · {num(bot.rep)} REP
            <br />
          </b>
        )}
        {bot ? bot.personality + ' ' + bot.strategy : t.description}
      </p>
      {bot && (
        <div className="abilities">
          {(
            [
              ['Útok', bot.attack],
              ['Obrana', bot.defense],
              ['Rychlost', bot.speed],
            ] as const
          ).map(([label, score]) => (
            <div key={label}>
              {label} <b>{score}/8</b>
              <div className="track">
                <i style={{ width: score * 12.5 + '%' }} />
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="bonus">
        <strong>{t.specialty}</strong> · {feature.hint}
        <span>{t.visits ? 'Průniky · ' + num(t.visits) : 'Nový uzel'}</span>
      </div>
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
              className={'option ' + (duelOp === a.op ? 'needed' : '')}
              disabled={!!a.disabled}
              onClick={() => act(a)}
              title={a.disabled || a.description}
            >
              <Icon size={20} />
              <span>
                <strong>
                  {a.title} {duelOp === a.op && <small className="purple">· Souboj</small>}
                </strong>
                <small>{done && !locked && !job ? a.disabled : a.description}</small>
                {a.op === 'download' && !done && <small className="blue">+1 vzorek · {feature.title}</small>}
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
