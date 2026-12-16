import { useState, useMemo, useRef, useEffect, type MouseEvent } from 'react'
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Check,
  Globe2,
  ListChecks,
  Fingerprint,
  Pickaxe,
  Search,
  Play,
  Radio,
  Radar,
  Server,
  Star,
  ShieldCheck,
  ShieldAlert,
  LockKeyhole,
  Timer,
  Unlock,
  Workflow,
  X,
  SlidersHorizontal,
  Square,
  SquareMinus,
  SquareCheck,
  HardDrive,
  Database,
  Trophy,
  Share2,
  Vault,
  Tent,
  type LucideIcon,
} from 'lucide-react'
import { actions, slots, type Specialty } from './game'
import { money, left, normalize, useGame } from './ui'
import { broadcast } from './frequencies'
import { exposure } from './dispatch'
import { categories } from './exchange'
import { launchBatch, type BatchMode } from './batch'
import {
  facets,
  keys,
  initial,
  empty,
  searchDirectory,
  sorting,
  toggleFilter,
  type Filters,
  type Sort,
} from './serverFilters'
import { Select } from './Select'
import { Transmission } from './Transmission'
import { Parallel } from './Parallel'
import { TraceSummary } from './Trace'
import { MapPanel } from './Dashboard'
import { targetRegion } from './NetworkMap'
import './directory.css'

const pageSize = 24
const saved = 'ghostline.directory',
  selection = 'ghostline.selected'
const types: Record<Specialty, [LucideIcon, string]> = {
  Archiv: [Database, '#73cee8'],
  Trezor: [Vault, '#96edb8'],
  Těžba: [Pickaxe, '#f3bf80'],
  Úkryt: [Tent, '#84aafb'],
  Prestiž: [Trophy, '#d7adff'],
  Rozcestník: [Share2, '#56e7db'],
}
const sortKeys = Object.keys(sorting) as Sort[]
const quick: [Sort, string][] = [
  ['vault', 'Trezory'],
  ['mining', 'Těžba'],
  ['data', 'Data'],
  ['fresh', 'Nové uzly'],
]
function read(key: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function persist(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
function Matrix({ visible, selected, busy }: { visible: string[]; selected: string[]; busy: string[] }) {
  const paths = ['', '', '']
  const checked = new Set(selected),
    active = new Set(busy)
  for (const id of visible) {
    const i = Number(id.slice(5)) - 1
    paths[active.has(id) ? 2 : checked.has(id) ? 1 : 0] +=
      'M' + (i % 64) * 6 + ' ' + Math.floor(i / 64) * 5 + 'h4v3h-4z'
  }
  return (
    <svg className="srv-matrix" viewBox="0 0 384 40" aria-hidden="true">
      {paths.map((d, i) => (
        <path key={i} d={d} fill={['#2a6972', '#5afbec', '#ffb56a'][i]} />
      ))}
    </svg>
  )
}

export function Network({ initialFilter }: { initialFilter?: string }) {
  const { g, open, go, favorites, favorite, commit, toast } = useGame()
  const [f, update] = useState(() => initial(read(saved), initialFilter))
  const [selected, select] = useState<string[]>(() => {
    const initial = read(selection)
    const valid = new Set(g.targets.filter((t) => !t.bot).map((t) => t.id))
    return Array.isArray(initial) ? [...new Set(initial.filter((v) => valid.has(v)))] : []
  })
  const [bundle, prepare] = useState<{ single?: string; mode: BatchMode } | null>(null)
  const [advanced, more] = useState(false)
  const [risk, inspect] = useState(f.tags.includes('trace'))
  const head = useRef<HTMLElement>(null),
    locator = useRef<HTMLElement>(null),
    bar = useRef<HTMLDivElement>(null)
  const previous = useRef('')
  const { tags, category, district, tier, query, sort, page } = f
  const radio = broadcast(g)
  const used = g.tasks.length,
    capacity = slots(g),
    reserved = exposure(g)
  const q = normalize(query.trim()).split(/\s+/).filter(Boolean)
  const { districts, index } = useMemo(
    () => ({
      districts: [...new Set(g.targets.flatMap((t) => (t.district ? [t.district] : [])))].sort((a, b) =>
        a.localeCompare(b, 'cs'),
      ),
      index: new Map(
        g.targets.map((t) => [
          t.id,
          normalize(
            [t.name, t.ip, t.specialty, t.district, t.trait, targetRegion(t), t.description].join(' '),
          ),
        ]),
      ),
    }),
    [g.targets],
  )
  const { list, total, counts } = searchDirectory(g, f, favorites, selected, (t, guard) =>
    q.every((term) => index.get(t.id)!.includes(term) || (guard && normalize(guard).includes(term))),
  )
  const visible = list.map((r) => r.t.id)
  const pages = Math.ceil(list.length / pageSize)
  const current = Math.min(page, Math.max(0, pages - 1))
  const offset = current * pageSize
  const rows = list.slice(offset, offset + pageSize)
  const ids = visible.slice(offset, offset + pageSize)
  const checked = ids.filter((id) => selected.includes(id))
  const hidden = selected.filter((id) => !visible.includes(id)).length
  const nFilters = tags.length + [category, district, tier, query.trim()].filter(Boolean).length
  const marked = tags.includes('trace')
  const signal = tags.includes('signal')
  const preview = marked
    ? 'erase'
    : sort === 'data'
      ? 'data'
      : sort === 'vault'
        ? 'vault'
        : sort === 'mining'
          ? 'mining'
          : tags.includes('access')
            ? 'data'
            : 'breach'
  const suggested = rows
    .filter(
      ({ flags: s, t }) =>
        s.free &&
        (preview === 'erase'
          ? s.trace
          : preview === 'data'
            ? !s.access || !t.downloaded
            : preview === 'mining'
              ? !s.mining
              : preview === 'vault'
                ? s.full
                : !s.access),
    )
    .slice(0, capacity - used)
    .map((r) => r.t.id)
  function groupMode(): BatchMode {
    if (preview !== 'breach') return preview
    const chosen = g.targets.filter((t) => selected.includes(t.id))
    if (!chosen.some((t) => t.accessUntil > g.time)) return 'breach'
    if (chosen.every((t) => t.accessUntil <= g.time || !t.downloaded)) return 'data'
    return chosen.every((t) => t.refillAt <= g.time)
      ? 'vault'
      : chosen.every((t) => t.linkUntil <= g.time)
        ? 'mining'
        : 'data'
  }
  function reveal() {
    head.current?.scrollIntoView({ block: 'start' })
  }
  function change(patch: Partial<Filters>) {
    update({ ...f, page: 0, ...patch })
  }
  function clear() {
    update(empty)
    inspect(false)
  }
  function automate() {
    if (!persist(selection, selected))
      return toast('Výběr nelze předat. Povol úložiště prohlížeče.', 'warning')
    go('city', 'dispatch', 'selection')
  }
  function setIds(next: string[]) {
    select(next)
    if (!next.length && tags.includes('selected')) change({ tags: tags.filter((k) => k !== 'selected') })
  }
  function tick(e: MouseEvent, id: string) {
    const start = visible.indexOf(previous.current),
      end = visible.indexOf(id)
    const group =
      e.shiftKey && start !== -1 ? visible.slice(Math.min(start, end), Math.max(start, end) + 1) : [id]
    previous.current = id
    setIds(
      selected.includes(id)
        ? selected.filter((v) => !group.includes(v))
        : [...new Set([...selected, ...group])],
    )
  }
  function quickStart(id: string) {
    const result = launchBatch(g, [id], 'breach', false)
    commit(result.rows[0].issue)
  }
  useEffect(() => {
    persist(selection, selected)
  }, [selected])
  useEffect(() => {
    persist(saved, f)
  }, [f])
  const pager = (
    <div className="pager">
      <span>
        {list.length ? offset + 1 : 0}–{Math.min(list.length, offset + pageSize)} z {list.length}
      </span>
      {pages > 1 && (
        <>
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
        </>
      )}
    </div>
  )
  function navigate(n: number) {
    change({ page: n })
    bar.current?.scrollIntoView({ block: 'start' })
  }
  const onPage = checked.length > 0 && checked.length === ids.length
  const allPage = () =>
    setIds(onPage ? selected.filter((v) => !ids.includes(v)) : [...new Set([...selected, ...ids])])
  const autoSet = () => setIds(suggested)
  return (
    <div className="stack srv">
      <section ref={head} className="srv-filters" data-advanced={advanced}>
        <div className="srv-head">
          <h2>
            <Server size={21} />
            Adresář{' '}
            <em>
              {list.length} / {index.size - g.bots.length}
            </em>
          </h2>
          <Matrix visible={visible} selected={selected} busy={g.tasks.map((t) => t.targetId)} />
          <button data-jump="map" onClick={() => locator.current?.scrollIntoView({ block: 'start' })}>
            <Globe2 size={16} />
            Mapa sítě
          </button>
          <button
            data-jump="radio"
            onClick={() => {
              change({ tags: ['signal'], query: '', tier: '', district: '', category: '' })
              inspect(false)
            }}
          >
            <Radio size={16} />
            {radio.name}
          </button>
          <button data-jump="dispatch" onClick={() => go('city', 'dispatch')}>
            <Workflow size={16} />
            Automatizace
          </button>
        </div>
        <div className="srv-query">
          <label className="search">
            <Search size={16} />
            <input
              aria-label="Hledat podle IP, názvu, oblasti nebo vlastností"
              type="search"
              value={query}
              onChange={(e) => change({ query: e.target.value })}
              placeholder="Server, IP, čtvrť, hacker…"
            />
          </label>
          <button className="srv-more" aria-expanded={advanced} onClick={() => more(!advanced)}>
            <SlidersHorizontal size={14} />
            {advanced ? 'Skrýt filtry' : 'Další filtry'}
            {(district || category || tier) && ' •'}
          </button>
          <Select
            label="Čtvrť"
            value={district}
            onChange={(district) => change({ district })}
            items={[
              { value: '', label: 'Všechny čtvrti' },
              ...districts.map((d) => ({ value: d, label: d })),
            ]}
          />
          <Select
            label="Specializace"
            value={category}
            onChange={(category) => change({ category })}
            items={[
              { value: '', label: 'Všechny typy' },
              ...categories.map((c) => ({ value: c.id, label: c.id })),
            ]}
          />
          <Select
            label="Úroveň"
            value={tier}
            onChange={(tier) => change({ tier })}
            items={[
              { value: '', label: 'Všechny úrovně' },
              ...Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: 'Úroveň ' + (i + 1) })),
            ]}
          />
          <Select
            label="Řadit podle"
            value={sort}
            onChange={(value) => change({ sort: value as Sort })}
            items={sortKeys.map((k) => ({ value: k, label: sorting[k] }))}
          />
        </div>
        <div className="srv-tags">
          <button
            aria-pressed={!tags.length}
            onClick={() => {
              change({ tags: [] })
              inspect(false)
            }}
          >
            Vše <b>{total}</b>
          </button>
          {keys.map((k) => (
            <button
              data-filter={k}
              key={k}
              data-extra={!['free', 'access', 'busy', 'trace', 'fav'].includes(k)}
              aria-label={facets[k]}
              aria-pressed={tags.includes(k)}
              onClick={() => {
                if (k === 'trace') inspect(!marked)
                update(toggleFilter(f, k))
              }}
            >
              {tags.includes(k) ? (
                <Check size={13} />
              ) : k === 'fav' ? (
                <Star size={13} />
              ) : k === 'trace' ? (
                <Fingerprint size={13} />
              ) : null}
              {facets[k]} <b>{counts[k]}</b>
            </button>
          ))}
          <button
            className="srv-reset"
            data-used={!!nFilters || sort !== 'level'}
            aria-label="Zrušit filtry"
            onClick={clear}
          >
            <X size={14} />
            Zrušit filtry
          </button>
        </div>
        <div className="srv-ranks">
          <div className="shortlist">
            {quick.map(([k, label]) => (
              <button
                key={k}
                aria-pressed={sort === k && tags.includes('free')}
                onClick={() => {
                  change({
                    sort: k,
                    tags: [...new Set([...tags.filter((t) => t !== 'busy'), 'free' as const])],
                  })
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <span>
            <HardDrive size={14} />
            Dekodér {g.upgrades.decoder} · Volno {capacity - used}/{capacity}
          </span>
          <button className="srv-risk" data-risk aria-expanded={risk} onClick={() => inspect(!risk)}>
            <Radar size={15} />
            Celková stopa{' '}
            <b className={reserved >= 75 ? 'rust' : 'amber'}>
              {g.trace} %{reserved > g.trace ? ' → až ' + reserved + ' %' : ''}
            </b>
          </button>
        </div>
        {risk && (
          <div className="trace-info">
            <TraceSummary compact />
          </div>
        )}
        {signal && (
          <div className="trace-info">
            <Transmission
              inspect={() => {
                update({ ...empty, tags: ['signal'] })
                bar.current?.scrollIntoView({ block: 'start' })
              }}
            />
          </div>
        )}
      </section>
      <section className="nodes srv-list">
        <div className="srv-strip" ref={bar}>
          <div className="srv-primary">
            <button
              aria-label={onPage ? 'Zrušit výběr stránky' : 'Vybrat celou stránku'}
              title="Výběr na této stránce"
              data-check-all
              disabled={!rows.length}
              onClick={allPage}
            >
              {onPage ? (
                <SquareCheck size={18} />
              ) : checked.length ? (
                <SquareMinus size={18} />
              ) : (
                <Square size={18} />
              )}
            </button>
            <button
              className="srv-return"
              data-filters
              onClick={() => {
                more(true)
                reveal()
              }}
            >
              <SlidersHorizontal size={14} />
              Filtry{nFilters ? ' · ' + nFilters : ''}
            </button>
            {selected.length > 0 ? (
              <>
                <button
                  data-picked
                  title="Zobrazit pouze označené servery"
                  onClick={() => {
                    update({ ...empty, tags: ['selected'] })
                    inspect(false)
                    reveal()
                  }}
                >
                  Vybráno {selected.length}
                  {hidden > 0 ? ' · mimo filtr ' + hidden : ''}
                </button>
                <button aria-label="Zrušit výběr" onClick={() => setIds([])}>
                  <X size={14} />
                </button>
              </>
            ) : (
              <button
                data-fill
                onClick={autoSet}
                disabled={!suggested.length}
                title="Označit dostupné servery v pořadí seznamu podle počtu volných procesů"
              >
                <ListChecks size={16} />
                {suggested.length
                  ? 'Vybrat pro ' +
                    suggested.length +
                    ' ' +
                    (suggested.length === 1 ? 'proces' : suggested.length > 4 ? 'procesů' : 'procesy')
                  : used === capacity
                    ? 'Procesy obsazené'
                    : 'Vyber ručně'}
              </button>
            )}
            {pager}
          </div>
          <div className="srv-controls">
            {selected.length > 0 ? (
              <>
                <button data-automate="selection" onClick={automate}>
                  <Workflow size={15} />
                  Automatizovat
                </button>
                <button data-parallel className="srv-call" onClick={() => prepare({ mode: groupMode() })}>
                  <Play size={14} />
                  Spustit vybrané…
                </button>
              </>
            ) : (
              <span>Shift + klik · Označit rozsah</span>
            )}
          </div>
        </div>
        <div className="srv-headings">
          <span>Server / IP</span>
          <span>Čtvrť · Typ</span>
          <span>Stav</span>
          <span>{sort === 'data' ? 'Data' : rows[0]?.metric === 'link' ? 'Těžba' : 'Trezor'}</span>
          <span>Akce</span>
        </div>
        {rows.map(({ t, job, guard, allowed, flags: s, metric, amount }) => {
          const [Icon, hue] = types[t.specialty]
          const locked = t.level > g.upgrades.decoder
          const available = !locked && !job && !s.access && allowed
          const a = available ? actions(g, t.id)[0] : null
          const risk = a && reserved + a.trace >= 100
          const reason = job
            ? 'Otevřít běžící plán'
            : s.access
              ? 'Práce na serveru'
              : !a
                ? 'Otevřít detail'
                : risk
                  ? 'Hrozí 100 % stopy. Zkontroluj riziko v detailu.'
                  : used >= capacity
                    ? 'Všechny procesy jsou obsazené.'
                    : a.description
          const erase = marked && t.traced && !job
          return (
            <div className="srv-row" key={t.id} data-id={t.id} data-picked={s.selected} data-active={!!job}>
              <button
                className="srv-check"
                aria-label={'Vybrat ' + t.name}
                aria-pressed={s.selected}
                onClick={(e) => tick(e, t.id)}
                title="Vybrat server · Shift pro rozsah"
              >
                {s.selected ? <SquareCheck size={18} /> : <Square size={18} />}
              </button>
              <button
                aria-pressed={s.fav}
                aria-label={(s.fav ? 'Odebrat z oblíbených · ' : 'Přidat do oblíbených · ') + t.name}
                className="srv-star"
                onClick={() => favorite(t.id)}
              >
                <Star size={15} fill={s.fav ? 'currentColor' : 'none'} />
              </button>
              <button className="node" onClick={() => open(t.id)}>
                <span className="node-name">
                  <b>{t.name}</b>
                  <small className="mono">{t.ip}</small>
                </span>
                <span className="srv-type">
                  <span>{t.district ?? 'Ústředí'}</span>
                  <small style={{ color: hue }}>
                    <Icon size={13} />
                    {t.specialty}
                  </small>
                </span>
                <span className="srv-state">
                  {job ? (
                    <strong className="steel">
                      <Timer size={14} />
                      {job.title} · {left(job.end, g.time)}
                      {job.auto && <Workflow size={12} />}
                    </strong>
                  ) : s.access ? (
                    <strong className="cash">
                      <Unlock size={14} />
                      Přístup {left(t.accessUntil, g.time)}
                    </strong>
                  ) : locked ? (
                    <span>
                      <LockKeyhole size={13} />
                      Dekodér {t.level}
                    </span>
                  ) : !allowed ? (
                    <span className="amber">
                      <ShieldAlert size={14} />
                      Hlídá {guard?.name}
                    </span>
                  ) : (
                    <span className="cash">
                      <ShieldCheck size={14} />
                      Volný · Úr. {t.level}
                    </span>
                  )}
                  <small>
                    {s.mining && (
                      <span className="blue">
                        <Pickaxe size={13} />
                        {left(t.linkUntil, g.time)}
                      </span>
                    )}
                    {s.trace && (
                      <span className="amber">
                        <Fingerprint size={13} />
                        Otisk
                      </span>
                    )}
                    {s.signal && (
                      <Radio className={radio.tuned ? 'cash' : 'amber'} size={14} aria-label="Frekvence" />
                    )}
                    {!s.mining && !s.trace && (
                      <span>
                        {guard && allowed
                          ? 'Průchod · ' + guard.name
                          : locked || !allowed || job || s.access
                            ? 'Úroveň ' + t.level
                            : s.fresh
                              ? 'Bez návštěvy'
                              : 'Navštíveno ' + t.visits + '×'}
                      </span>
                    )}
                  </small>
                  {job && (
                    <i
                      style={{
                        width: Math.min(100, (100 * (g.time - job.start)) / (job.end - job.start)) + '%',
                      }}
                    />
                  )}
                </span>
                <span
                  className="yield"
                  data-label={metric === 'link' ? 'Těžba' : metric === 'download' ? 'Data' : 'Trezor'}
                  title={
                    metric === 'link'
                      ? 'Těžba za sekundu'
                      : metric === 'download'
                        ? 'Odměna za data'
                        : 'Zůstatek nebo čas do doplnění trezoru'
                  }
                >
                  {metric === 'link' ? (
                    <Pickaxe size={14} />
                  ) : metric === 'download' ? (
                    <Database size={14} />
                  ) : (
                    <Vault size={14} />
                  )}
                  {metric === 'drain' && t.refillAt > g.time
                    ? left(t.refillAt, g.time)
                    : money(amount) + (metric === 'link' ? '/s' : '')}
                </span>
              </button>
              <button
                className="srv-now"
                data-fast={erase ? 'erase' : a && !risk ? 'breach' : 'detail'}
                aria-label={
                  erase
                    ? 'Smazat otisk · ' + t.name
                    : job
                      ? 'Plán · ' + t.name
                      : s.access
                        ? 'Akce · ' + t.name
                        : a && !risk
                          ? 'Průnik · ' + t.name + ' · +' + a.trace + ' bodů celkové stopy'
                          : 'Detail · ' + t.name
                }
                title={erase ? 'Náhled smazání otisku' : reason}
                disabled={!!a && !risk && !erase && used >= capacity}
                onClick={() =>
                  erase
                    ? prepare({ mode: 'erase', single: t.id })
                    : a && !risk
                      ? quickStart(t.id)
                      : open(t.id)
                }
              >
                {erase ? 'Smazat…' : job ? 'Plán' : s.access ? 'Akce' : a && !risk ? 'Průnik' : 'Detail'}
                {a && !risk && !erase ? (
                  <small>
                    {a.duration} s · +{a.trace} b.
                  </small>
                ) : (
                  <ChevronRight size={14} />
                )}
              </button>
            </div>
          )
        })}
        {!rows.length && (
          <div className="srv-empty">
            <b>
              {marked && !counts.trace && tags.length === 1 && !q.length && !tier && !category && !district
                ? 'Na žádném serveru nemáš otisk.'
                : 'Této kombinaci neodpovídá žádný server.'}
            </b>
            <button onClick={clear}>Zobrazit celý adresář</button>
          </div>
        )}
        {pages > 1 && (
          <div className="srv-bottom">
            <button onClick={reveal}>
              <ArrowUp size={15} />
              Filtry
            </button>
            {pager}
          </div>
        )}
      </section>
      <section className="srv-map" ref={locator}>
        <div>
          <button onClick={reveal}>
            <ArrowUp size={15} />
            Zpět na filtry
          </button>
          <span>Na mapě · {list.length}</span>
        </div>
        <MapPanel expanded visibleIds={visible} />
      </section>
      {bundle && (
        <Parallel
          ids={bundle.single ? [bundle.single] : selected}
          remove={(id) => setIds(selected.filter((v) => v !== id))}
          onClose={() => prepare(null)}
          start={bundle.mode}
          automatic={bundle.single ? undefined : automate}
          launched={(started) => setIds(selected.filter((v) => !started.includes(v)))}
        />
      )}
    </div>
  )
}
