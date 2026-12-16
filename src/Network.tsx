import { connection, tune, you } from './pulse'
import { neighborhood, projects, streets } from './renewal'
import { EvidenceRow, Rotation } from './Contacts'
import { residentPass } from './street'
import { FindFile } from './Drive.tsx'
import { ZoneTag } from './Clans.tsx'
import { Select } from './Select'
import { Glyph } from './Glyph'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Radio,
  Database,
  Fingerprint,
  Pickaxe,
  Search,
  Gauge,
  ShieldAlert,
  Star,
  Eye,
  Unlock,
} from 'lucide-react'
import { actions, owner, income, downloadValue, vaultValue } from './game'
import { Avatar, Modal, PanelTitle, StatusTag, left, money, num, normalize, useGame } from './ui'
import { targetRegion } from './NetworkMap'
import { HackerDetails } from './Hackers'
import { categories } from './exchange'
import { MapPanel } from './Dashboard'
import { Transmission } from './Transmission'
import { Immediate, ServerLinks, ServerPlan } from './ServerPlan'
import { broadcast } from './frequencies'

const pageSize = 24
const filters = ['Vše', 'Volné', 'Hlídané', 'Těžba', 'Přístup', 'Moje stopy', 'Oblíbené', 'Frekvence']
const shortcuts = ['all', 'free', 'guarded', 'mining', 'access', 'trace', 'fav', 'signal']
export function Network({ initialFilter }: { initialFilter?: string }) {
  const { g, open, favorites, go } = useGame()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState(Math.max(0, shortcuts.indexOf(initialFilter ?? '')))
  const radio = broadcast(g)
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('level')
  const [tier, setTier] = useState('')
  const [district, setDistrict] = useState('')
  const [page, setPage] = useState(0)
  const list = useRef<HTMLElement>(null)
  function reveal() {
    list.current?.scrollIntoView({ block: 'start' })
  }
  useEffect(() => {
    if (initialFilter && shortcuts.includes(initialFilter) && initialFilter !== 'signal') {
      const frame = requestAnimationFrame(reveal)
      return () => cancelAnimationFrame(frame)
    }
  }, [initialFilter])
  const q = normalize(query.trim())
  // Index only static text. The game loop mutates timers and balances five times a second.
  const { districts, index } = useMemo(() => {
    const districts = [...new Set(g.targets.flatMap((t) => (t.district ? [t.district] : [])))].sort((a, b) =>
      a.localeCompare(b, 'cs'),
    )
    const index = new Map(
      g.targets.map((t) => [
        t.id,
        normalize([t.name, t.ip, t.specialty, t.district, t.trait, targetRegion(t), t.description].join(' ')),
      ]),
    )
    return { districts, index }
  }, [g.targets])
  const guards = new Map(g.bots.filter((b) => b.holding).map((b) => [b.holding, b]))
  const targets = g.targets.filter(
    (t) =>
      !t.bot &&
      [
        true,
        t.level <= g.upgrades.decoder &&
          (!guards.has(t.id) || guards.get(t.id)?.id === g.ally?.botId || residentPass(g, t)),
        guards.has(t.id),
        t.linkUntil > g.time,
        t.accessUntil > g.time,
        t.traced,
        favorites.includes(t.id),
        t.district === radio.district,
      ][filter] &&
      (!tier || t.level === Number(tier)) &&
      (!category || t.specialty === category) &&
      (!district || t.district === district) &&
      (!q || index.get(t.id)!.includes(q) || normalize(guards.get(t.id)?.name ?? '').includes(q)),
  )
  targets.sort((a, b) => {
    switch (sort) {
      case 'vault':
        return (b.refillAt > g.time ? 0 : vaultValue(g, b)) - (a.refillAt > g.time ? 0 : vaultValue(g, a))
      case 'mining':
        return income(g, b) - income(g, a)
      case 'data':
        return downloadValue(b, g) - downloadValue(a, g)
      case 'fresh':
        return a.visits - b.visits || a.level - b.level
      case 'name':
        return a.name.localeCompare(b.name, 'cs')
      default:
        if (filter === 4) return a.accessUntil - b.accessUntil
        if (filter === 3) return a.linkUntil - b.linkUntil
        return a.level - b.level
    }
  })
  const metric =
    sort === 'mining' || (filter === 3 && sort !== 'data' && sort !== 'vault')
      ? 'link'
      : sort === 'data'
        ? 'download'
        : 'drain'
  const pages = Math.ceil(targets.length / pageSize)
  const current = Math.min(page, Math.max(0, pages - 1))
  const offset = current * pageSize
  function navigate(n: number) {
    setPage(n)
    list.current?.scrollIntoView({ block: 'start' })
  }
  const pager = pages > 1 && (
    <div className="pager">
      <span>
        {offset + 1}–{Math.min(offset + pageSize, targets.length)} z {targets.length}
      </span>
      <button
        className="icon-btn"
        aria-label="Předchozí strana"
        disabled={!current}
        onClick={() => navigate(current - 1)}
      >
        <ChevronLeft size={17} />
      </button>
      <Select
        label="Strana adresáře"
        value={String(current)}
        onChange={(v) => navigate(Number(v))}
        items={Array.from({ length: pages }, (_, i) => ({
          value: String(i),
          label: i + 1 + ' / ' + pages,
          searchText: String(i + 1),
        }))}
      />
      <button
        className="icon-btn"
        aria-label="Další strana"
        disabled={current === pages - 1}
        onClick={() => navigate(current + 1)}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  )
  function clear() {
    setPage(0)
    setDistrict('')
    setQuery('')
    setFilter(0)
    setCategory('')
    setTier('')
    setSort('level')
  }
  return (
    <div className="stack">
      <div className="net-tools">
        <Transmission
          inspect={() => {
            clear()
            setFilter(7)
            reveal()
          }}
        />
        <section className="shortlist">
          <div>
            <Gauge size={17} /> Dostupné servery <small>Dekodér {g.upgrades.decoder}</small>
          </div>
          <div>
            {[
              ['vault', 'Trezory'],
              ['mining', 'Těžba'],
              ['data', 'Data'],
              ['fresh', 'Nové uzly'],
            ].map(([value, label]) => (
              <button
                key={value}
                aria-pressed={filter === 1 && sort === value}
                onClick={() => {
                  clear()
                  setSort(value)
                  setFilter(1)
                  reveal()
                }}
              >
                {label}
                <ArrowRight size={13} />
              </button>
            ))}
          </div>
          <span>Seřadí volné servery podle výnosu nebo návštěv.</span>
        </section>
      </div>
      <MapPanel expanded visibleIds={targets.map((t) => t.id)} />
      <section className="panel nodes" ref={list}>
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
        {filter === 5 && (
          <div className="trace-info">
            <span>Vyber server a smaž stopy. Přístup tím skončí, těžba poběží dál.</span>
            <button className="text-button" onClick={() => go('bank', 'mlha')}>
              Mlha · Útlum stopy <ArrowRight size={14} />
            </button>
          </div>
        )}
        {filter === 7 && (
          <div className="trace-info">
            <span>
              {radio.name} · {radio.district} · {left(radio.until, g.time)}
              {radio.tuned ? ' · Naladěno' : ''}
            </span>
          </div>
        )}
        <div className="filters">
          <div>
            {filters.map((name, i) => (
              <button
                key={i}
                className={filter === i ? 'tag selected' : 'tag'}
                aria-pressed={filter === i}
                onClick={() => {
                  setFilter(i)
                  setPage(0)
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <label className="search">
            <Search size={16} />
            <input
              aria-label="Hledat podle IP, názvu, oblasti nebo vlastností"
              placeholder="Název, IP, čtvrť…"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(0)
              }}
            />
          </label>
        </div>
        <div className="node-tools">
          <Select
            label="Čtvrť"
            value={district}
            onChange={(v) => {
              setDistrict(v)
              setPage(0)
            }}
            items={[
              { value: '', label: 'Všechny čtvrti' },
              ...districts.map((d) => ({ value: d, label: d })),
            ]}
          />
          <Select
            label="Specializace"
            value={category}
            onChange={(v) => {
              setCategory(v)
              setPage(0)
            }}
            items={[
              { value: '', label: 'Všechny typy' },
              ...categories.map((c) => ({ value: c.id, label: c.id })),
            ]}
          />
          <Select
            label="Úroveň"
            value={tier}
            onChange={(v) => {
              setTier(v)
              setPage(0)
            }}
            items={[
              { value: '', label: 'Všechny úrovně' },
              ...Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: 'Úroveň ' + (i + 1) })),
            ]}
          />
          <Select
            label="Řadit podle"
            value={sort}
            onChange={(v) => {
              setSort(v)
              setPage(0)
            }}
            items={[
              { value: 'level', label: 'Podle úrovně' },
              { value: 'fresh', label: 'Neprozkoumané' },
              { value: 'name', label: 'Podle názvu' },
              { value: 'vault', label: 'Stav trezoru' },
              { value: 'mining', label: 'Výnos těžby' },
              { value: 'data', label: 'Cena dat' },
            ]}
          />
          <button className="text-button" onClick={clear}>
            Zrušit filtry
          </button>
        </div>
        {pager}
        {targets.slice(offset, offset + pageSize).map((t) => (
          <button key={t.id} className="node" onClick={() => open(t.id)}>
            <span className="tile">
              <Glyph name="network" size={21} />
            </span>
            <span className="node-name">
              <b>{t.name}</b>
              <small className="mono">{t.ip}</small>
              {filter === 4 && <small className="cash">Přístup · {left(t.accessUntil, g.time)}</small>}
              {filter === 3 && <small className="cash">Těžba · {left(t.linkUntil, g.time)}</small>}
              {guards.has(t.id) && (
                <small
                  className={guards.get(t.id)?.id === g.ally?.botId || residentPass(g, t) ? 'cash' : 'amber'}
                >
                  Hlídá {guards.get(t.id)?.name}
                </small>
              )}
            </span>
            <span className="node-icons">
              {t.district === radio.district && (
                <Radio size={16} aria-label="Frekvence" className={radio.tuned ? 'cash' : 'amber'} />
              )}
              {favorites.includes(t.id) && (
                <Star size={15} fill="currentColor" aria-label="Oblíbené" className="amber" />
              )}
              {t.accessUntil > g.time && <Unlock size={16} aria-label="Otevřený přístup" className="cash" />}
              {t.linkUntil > g.time && <Pickaxe size={16} aria-label="Těžba" className="blue" />}
              {t.traced && <Fingerprint size={16} aria-label="Moje stopa" className="amber" />}
              {t.visits > 0 && <Eye size={16} aria-label="Navštíveno" />}
            </span>
            <span className="specialty">{t.specialty}</span>
            <span
              className="yield mono cash"
              title={
                {
                  link: 'Těžba za sekundu',
                  download: 'Odměna za data',
                  drain: 'Obsah trezoru nebo čas do doplnění',
                }[metric]
              }
            >
              <Glyph name={metric} size={15} />
              {metric === 'link'
                ? money(income(g, t)) + '/s'
                : metric === 'download'
                  ? money(downloadValue(t, g))
                  : t.refillAt > g.time
                    ? left(t.refillAt, g.time)
                    : money(vaultValue(g, t))}
            </span>
            <small>{t.district || 'Ústředí'}</small>
            <StatusTag level={t.level} />
            <ChevronRight size={17} />
          </button>
        ))}
        {pager}
        {!targets.length && (
          <div className="empty">
            <p>
              {!q && !tier && !category && !district && filter === 5
                ? 'Nikde nemáš stopy.'
                : !q && !tier && !category && !district && filter === 6
                  ? 'Ulož si server hvězdičkou v jeho detailu.'
                  : 'Žádný uzel neodpovídá filtru.'}
            </p>
            <button
              className="btn small"
              onClick={() => {
                clear()
                setFilter(1)
              }}
            >
              Zobrazit volné servery <ArrowRight size={14} />
            </button>
          </div>
        )}
      </section>
    </div>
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
    <Modal title={t.name} onClose={close} className="target-modal">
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
      <p>
        <span className="location mono">
          {t.district && t.district + ' · '}Brána {targetRegion(t)}
        </span>
        {t.description}
      </p>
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
        <span className={g.trace >= 75 ? 'rust' : 'amber'}>
          <Fingerprint size={15} />
          Stopa {g.trace} %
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
