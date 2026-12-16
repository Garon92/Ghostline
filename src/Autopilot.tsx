import { useMemo, useState } from 'react'
import {
  Activity,
  ListChecks,
  Server,
  X,
  ChevronDown,
  ChevronLeft,
  Archive,
  FlaskConical,
  Factory,
  MapPin,
  ArrowRight,
  Check,
  ChevronRight,
  CirclePause,
  Clock3,
  Gauge,
  History,
  Layers,
  Play,
  Route,
  Save,
  ShieldCheck,
  Vault,
  type LucideIcon,
} from 'lucide-react'
import { slots, titles, type Op, type Game } from './game'
import { capacity, families, fileName, findFile, used } from './drive'
import {
  capacityLimit,
  selectionProgress,
  selectionRule,
  remainingPlans,
  dispatchBudget,
  type Preview,
  isObjective,
  objectiveRule,
  objectiveState,
  type Objective,
  configure,
  defaults,
  previewDispatch,
  priorities,
  routes,
  ruleIssue,
  type Rule,
} from './dispatch'
import { blueprints } from './lab'
import { recipes, products, formula } from './logistics'
import { broadcast } from './frequencies'
import { control } from './pulse'
import { streets } from './renewal'
import { money, time, useGame, normalize, pct, left } from './ui'
import { Select } from './Select'
import './dispatch.css'

const profiles: { name: string; settings: Partial<Rule> }[] = [
  { name: 'Průzkum', settings: { priority: 'fresh', route: 'survey', ceiling: 50 } },
  { name: 'Sběr programů', settings: { priority: 'files', route: 'data', collect: true } },
  { name: 'Výdělek', settings: { priority: 'profit', route: 'business', lanes: 2, ceiling: 80 } },
  { name: 'Podpora klanu', settings: { priority: 'fronts', route: 'survey', lanes: 2 } },
]
const levels = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))
const about = {
  fresh: 'Při shodě rozhodne pořadí v adresáři.',
  files: 'Přednost mají programy, které nemáš, potom vyšší verze a nové edice.',
  fronts: 'Přednost mají čtvrti, o které tvůj klan právě bojuje.',
  profit: 'Počítá se odhad odměn včetně celé těžby podle současného výkonu.',
  prestige: 'Počítá se součet REP za celý plán včetně bonusů.',
}
type SwitchKey = 'once' | 'collect' | 'bank' | 'shield' | 'manual'
function Switch({
  name,
  icon: Icon,
  label,
  info,
  rule,
  change,
}: {
  name: SwitchKey
  icon: LucideIcon
  label: string
  info: string
  rule: Rule
  change: (patch: Partial<Rule>) => void
}) {
  return (
    <button
      role="switch"
      aria-checked={!!rule[name]}
      aria-label={label}
      data-pilot={name}
      className="pilot-switch"
      onClick={() => change({ [name]: !rule[name] })}
    >
      <Icon size={18} />
      <span>
        <b>{label}</b>
        <small>{info}</small>
      </span>
      <i />
    </button>
  )
}

function Goals({ rule, choose, reset }: { rule: Rule; choose: (id: Objective) => void; reset: () => void }) {
  const { g } = useGame()
  const radio = broadcast(g)
  const count = g.targets.filter((t) => !t.bot && (t.invitedUntil ?? 0) > g.time).length
  const p = g.pulse
  const option = (id: Objective, title: string, state: string) => (
    <button key={id} data-priority={id} onClick={() => choose(id)} aria-pressed={rule.priority === id}>
      <b>{title}</b>
      <small>{state}</small>
    </button>
  )
  return (
    <section id="pilot-goals" tabIndex={-1} className="panel pilot-goals">
      <h3>
        <Route size={17} /> Cíl automatiky
        {isObjective(rule.priority) && (
          <button className="text-button" data-pilot="clear-goal" onClick={reset}>
            Zrušit cíl <X size={14} />
          </button>
        )}
      </h3>
      <div>
        <span>
          <MapPin size={15} />
          Město
        </span>
        {option('links', 'Spoje', p?.moves ? control(p) + ' vlastních' : 'Bez spoje')}
        {option(
          'invites',
          'Pozvánky',
          count ? 'Aktivní · ' + count : radio.tuned ? 'Naladěno' : 'Bez signálu',
        )}
        {option('pressure', 'Klany', g.clans ? g.clans.fronts.length + ' fronty' : 'Bez klanu')}
      </div>
      <div>
        <span>
          <FlaskConical size={15} />
          Výzkum
        </span>
        {blueprints.map((b) => {
          const state = objectiveState(g, { ...rule, priority: b.id })
          return option(
            b.id,
            b.title,
            g.lab?.unlocked.includes(b.id)
              ? 'Hotovo'
              : g.lab?.project?.id === b.id
                ? 'Probíhá'
                : 'Vzorky ' + (2 - state.missing.length) + '/2',
          )
        })}
      </div>
      <div>
        <span>
          <Factory size={15} />
          Dílna
        </span>
        {products.map((id) => {
          const found = objectiveState(g, { ...rule, priority: id }).found
          return option(
            id,
            recipes[id].name,
            found?.installed ? 'Zapojeno' : found?.archived ? 'V archivu' : found ? 'Na disku' : 'Chybí',
          )
        })}
      </div>
    </section>
  )
}

function Purpose({ rule }: { rule: Rule }) {
  const { g, go } = useGame()
  const id = rule.priority
  if (!isObjective(id)) return null
  const { b, missing, product, complete } = objectiveState(g, rule)
  const links = id === 'links'
  return (
    <div className="pilot-purpose" data-intent={id}>
      <strong>{priorities[id]}</strong>
      {b ? (
        <>
          <small>{b.effect}</small>
          {!complete && (
            <div>
              {b.materials.map((m) => (
                <span className={missing.includes(m) ? 'amber' : 'cash'} key={m}>
                  {missing.includes(m) ? 'Chybí ' : '✓ '}
                  {m}
                </span>
              ))}
            </div>
          )}
        </>
      ) : product ? (
        <small>
          {recipes[product].effect} Recept odemkne zapojený program typu{' '}
          {families.filter((f) => formula[f] === product).join(' nebo ')}.
        </small>
      ) : (
        <small>
          {links
            ? 'Jen tvé spoje v aktuální čtvrti.'
            : id === 'pressure'
              ? 'Jen aktivní fronty. Přednost má remíza, pak nejmenší ztráta.'
              : 'Nejdřív pozvánka s nejkratší platností, pak naladěné vysílání.'}
        </small>
      )}
      {(b || product) && !complete && (
        <small>
          Po získání {b ? 'obou vzorků' : 'programu'} se automatika vypne. Spuštěné plány doběhnou.
        </small>
      )}
      <div>
        {b ? (
          <>
            <button className="text-button" onClick={() => go('software', 'lab')}>
              Výzkum <ArrowRight size={13} />
            </button>
            {!!missing.length && !complete && (
              <button className="text-button" onClick={() => go('market', missing[0])}>
                Koupit · {missing[0]} <ArrowRight size={13} />
              </button>
            )}
          </>
        ) : product ? (
          <>
            <button className="text-button" onClick={() => go('city', 'drive')}>
              Disk <ArrowRight size={13} />
            </button>
            <button className="text-button" onClick={() => go('city', 'backbone', 'workshop')}>
              Dílna <ArrowRight size={13} />
            </button>
          </>
        ) : links ? (
          <button className="text-button" onClick={() => go('home')}>
            Mapa · {streets[g.pulse?.zone ?? 0]} <ArrowRight size={13} />
          </button>
        ) : id === 'pressure' ? (
          <button className="text-button" onClick={() => go('city', 'clans')}>
            Klanové fronty <ArrowRight size={13} />
          </button>
        ) : (
          <>
            <button className="text-button" onClick={() => go('city', 'street')}>
              Vysílání <ArrowRight size={13} />
            </button>
            <button className="text-button" onClick={() => go('network', 'signal')}>
              Signál <ArrowRight size={13} />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function selection(g: Game) {
  try {
    return selectionRule(g, JSON.parse(sessionStorage.getItem('ghostline.selected') ?? 'null'))
  } catch {
    return selectionRule(g, [])
  }
}

type Editor = { rule: Rule; change: (patch: Partial<Rule>) => void }
const perPage = 6
function Scope({ rule, change, edited }: Editor & { edited: boolean }) {
  const { g, open, favorites } = useGame()
  const ids = rule.sites
  const last = !edited && !!g.dispatch?.stopped
  const progress = selectionProgress(g, rule, last)
  const seen = new Set(rule.once && (last || g.dispatch?.enabled) ? g.dispatch?.runSites : undefined)
  const servers = useMemo(() => g.targets.filter((t) => !t.bot), [g.targets])
  const lookup = useMemo(() => new Map(servers.map((t) => [t.id, t])), [servers])
  const chosen = useMemo(() => new Set(ids), [ids])
  const [expanded, expand] = useState(ids?.length === 0)
  const [search, query] = useState('')
  const [group, filter] = useState<'all' | 'mine' | 'fav'>('all')
  const [page, show] = useState(0)
  const matches = useMemo(() => {
    if (!expanded) return []
    const needle = normalize(search.trim())
    return servers.filter(
      (t) =>
        (group === 'all' || (group === 'mine' ? chosen.has(t.id) : favorites.includes(t.id))) &&
        (!needle || normalize([t.name, t.ip, t.district, t.specialty].join(' ')).includes(needle)),
    )
  }, [expanded, search, servers, group, chosen, favorites])
  const total = Math.ceil(matches.length / perPage)
  const current = Math.max(0, Math.min(page, total - 1))
  const visible = matches.slice(current * perPage, (current + 1) * perPage)
  const compact = ids?.slice(0, 3) ?? []
  function select(id: string) {
    change({ sites: chosen.has(id) ? ids!.filter((x) => x !== id) : [...chosen, id] })
  }
  function edit(group: 'mine' | 'all' = 'all') {
    expand(true)
    query('')
    show(0)
    filter(group)
  }
  return (
    <section
      id="pilot-scope"
      tabIndex={-1}
      className="panel pilot-scope"
      data-scope={ids ? 'selection' : 'all'}
    >
      <div className="pilot-row">
        <h3>
          <Server size={17} /> Cílové servery
        </h3>
        <button
          className="text-button"
          data-pilot="edit-sites"
          aria-expanded={expanded}
          onClick={() => (expanded ? expand(false) : edit())}
        >
          {expanded ? 'Sbalit' : ids ? 'Upravit výběr' : 'Vybrat servery'}
          <ChevronDown size={14} />
        </button>
      </div>
      <div className="pilot-row">
        <span>
          {ids ? 'Jen výběr · ' + ids.length + ' / ' + servers.length : 'Celý adresář · ' + servers.length}
        </span>
        {ids && (
          <button
            className="text-button"
            data-pilot="all-sites"
            onClick={() => {
              change({ sites: undefined, once: undefined })
              expand(false)
            }}
          >
            Celý adresář
            <ArrowRight size={13} />
          </button>
        )}
      </div>
      {ids && !ids.length && (
        <small className="pilot-alert">Prázdný výběr. Přidej server nebo vyber celý adresář.</small>
      )}
      {ids && !!ids.length && !expanded && (
        <div className="pilot-ids">
          {compact.map((id) => (
            <span key={id} data-started={seen.has(id)}>
              <button onClick={() => open(id)} data-site-open={id}>
                {seen.has(id) && <Play size={11} aria-label="Plán spuštěn" />}
                {lookup.get(id)?.name ?? id}
              </button>
              <button
                aria-label={'Odebrat ' + (lookup.get(id)?.name ?? id)}
                data-site-remove={id}
                onClick={() => select(id)}
              >
                <X size={14} />
              </button>
            </span>
          ))}
          {ids.length > compact.length && (
            <button className="text-button" onClick={() => edit('mine')}>
              + {ids.length - compact.length} dalších
            </button>
          )}
        </div>
      )}
      {expanded && (
        <div className="pilot-picker">
          <div className="pilot-chips">
            {(
              [
                ['all', 'Adresář'],
                ['mine', 'Výběr · ' + chosen.size],
                ['fav', 'Oblíbené'],
              ] as const
            ).map(([v, title]) => (
              <button
                key={v}
                className={'tag' + (group === v ? ' selected' : '')}
                aria-pressed={group === v}
                onClick={() => {
                  filter(v)
                  show(0)
                }}
              >
                {title}
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label="Hledat servery pro automatiku"
            placeholder="Název, IP, typ nebo čtvrť"
            value={search}
            onChange={(e) => {
              query(e.target.value)
              show(0)
            }}
          />
          <div className="pilot-results">
            {visible.map((t) => (
              <div key={t.id}>
                <button data-site-toggle={t.id} aria-pressed={chosen.has(t.id)} onClick={() => select(t.id)}>
                  <i>{chosen.has(t.id) && <Check size={14} />}</i>
                  <span>
                    {t.name}
                    <small>{seen.has(t.id) ? 'Plán spuštěn' : (t.district ?? t.ip)}</small>
                  </span>
                  <span className={t.level > g.upgrades.decoder ? 'amber' : ''}>
                    Úr. {t.level}
                    <small>{t.specialty}</small>
                  </span>
                </button>
                <button
                  title={'Detail · ' + t.name}
                  aria-label={'Detail · ' + t.name}
                  onClick={() => open(t.id)}
                >
                  <ArrowRight size={15} />
                </button>
              </div>
            ))}
            {!visible.length && (
              <small>{group === 'mine' && !chosen.size ? 'Přidej server z adresáře.' : 'Žádná shoda.'}</small>
            )}
          </div>
          <div className="pilot-row">
            {group !== 'mine' && (
              <button
                className="text-button"
                data-pilot="add-results"
                disabled={!matches.some((t) => !chosen.has(t.id))}
                onClick={() => change({ sites: [...new Set([...chosen, ...matches.map((t) => t.id)])] })}
              >
                Přidat nalezené · {matches.filter((t) => !chosen.has(t.id)).length}
              </button>
            )}
            {chosen.size > 0 && (
              <button
                className="text-button"
                onClick={() => {
                  change({ sites: [] })
                  edit()
                }}
              >
                Vyprázdnit
              </button>
            )}
            {total > 1 && (
              <div className="pilot-pager">
                <button aria-label="Předchozí servery" disabled={!current} onClick={() => show(current - 1)}>
                  <ChevronLeft size={15} />
                </button>
                {current + 1}/{total}
                <button
                  aria-label="Další servery"
                  disabled={current >= total - 1}
                  onClick={() => show(current + 1)}
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {ids && (
        <div className="pilot-pass">
          <div className="pilot-row">
            <small>Výběr určuje servery. Automatika použije vlastní plán.</small>
            <button className="text-button" onClick={() => jump('rules')}>
              Plán · {routes[rule.route].title} <ArrowRight size={13} />
            </button>
          </div>
          <Switch
            rule={rule}
            change={change}
            name="once"
            icon={ListChecks}
            label="Každý server jednou"
            info={
              rule.once
                ? 'Po posledním startu se automatika vypne. Počítá se i zrušený plán.'
                : 'Po ukončení přístupu se smí na server vrátit.'
            }
          />
          {rule.once && !!progress.total && (
            <div className="pilot-pass-count" data-pilot="progress">
              <div className="pilot-row">
                <span>
                  {last
                    ? 'Poslední běh'
                    : edited && g.dispatch?.enabled
                      ? 'Po změně'
                      : 'Spuštěno na serverech'}
                </span>
                <b>
                  {progress.started} / {progress.total}
                </b>
              </div>
              <div className="track">
                <i style={{ width: pct(progress.started / progress.total) }} />
              </div>
            </div>
          )}
        </div>
      )}
      <div className="pilot-run-limit">
        <label htmlFor="pilot-plans">{rule.once ? 'Limit plánů' : 'Počet plánů'}</label>
        <div className="pilot-amounts">
          <button
            aria-pressed={rule.stopAfter === undefined}
            onClick={() => change({ stopAfter: undefined })}
          >
            {rule.once ? 'Celý výběr' : 'Bez limitu'}
          </button>
          {[1, 3, 10].map((n) => (
            <button key={n} aria-pressed={rule.stopAfter === n} onClick={() => change({ stopAfter: n })}>
              {n}
            </button>
          ))}
          <input
            id="pilot-plans"
            data-pilot="stop-after"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={Number.isFinite(rule.stopAfter) ? rule.stopAfter : ''}
            placeholder="Počet"
            onChange={(e) =>
              change({
                stopAfter:
                  e.target.value === '' && !e.target.validity.badInput ? undefined : e.target.valueAsNumber,
              })
            }
          />
        </div>
      </div>
      <small>
        {rule.once
          ? rule.stopAfter === undefined
            ? 'Nedostupné servery počkají, až se uvolní nebo upravíš pravidla.'
            : 'Platí nižší z obou limitů. Spuštěné plány doběhnou.'
          : rule.stopAfter === undefined
            ? 'Plány se opakují, dokud automatiku nevypneš nebo nesplníš cíl.'
            : 'Po posledním startu se automatika vypne. Spuštěné plány doběhnou.'}{' '}
        Jeden plán zahrnuje průnik i navazující kroky.
      </small>
    </section>
  )
}

function Budget({ rule, quote }: { rule: Rule; quote: Preview }) {
  const { g } = useGame()
  const q = useMemo(() => dispatchBudget(g, rule, quote), [g, rule, quote])
  const under = q.peak <= rule.ceiling
  const segments = [q.current, q.pending, q.proposed ?? 0]
  return (
    <section className="pilot-budget" data-pilot="budget">
      <div className="pilot-row">
        <strong>Celková stopa</strong>
        <b className={under ? 'cash' : 'rust'}>
          {q.peak} % / limit {rule.ceiling} %
        </b>
      </div>
      <div className="pilot-meter" aria-hidden="true">
        {segments.map((n, i) => (
          <i key={i} style={{ width: pct(n / 100) }} />
        ))}
        <span style={{ left: pct(rule.ceiling / 100) }} />
      </div>
      <div className="pilot-trace-legend">
        <span>Teď {q.current} %</span>
        <span>Fronta +{q.pending}</span>
        {q.proposed !== undefined && (
          <span>
            {quote.pick ? 'Plán' : 'Minimum'} +{q.proposed}
          </span>
        )}
      </div>
      <small>Počítám všechny kladné přírůstky. Budoucí pokles ani smazání otisku předem neodečítám.</small>
      <div className="pilot-row">
        <strong>Procesy</strong>
        <span>
          Obsazeno {q.busy} / {q.total}
        </span>
      </div>
      <div className="pilot-lanes">
        {Array.from({ length: q.total }, (_, i) => {
          const job = g.tasks[i]
          const label = job
            ? job.auto
              ? 'Auto'
              : 'Ruční'
            : i < q.limit
              ? 'Volno'
              : rule.manual && i === q.total - 1
                ? 'Rezerva'
                : 'Limit'
          return (
            <span key={i} data-lane={label} title={job?.title}>
              {label}
            </span>
          )
        })}
      </div>
      <small>
        Do limitu {q.limit} z {q.total} se počítají i ruční procesy.{' '}
        {q.manual
          ? 'Poslední místo zůstává pro ruční práci nebo štít.'
          : q.open
            ? 'Volná místa pro další plány · ' + q.open + '.'
            : 'Další plán čeká na místo.'}
      </small>
    </section>
  )
}
function ruleLabel(g: Game, rule: Rule) {
  const first = rule.sites && g.targets.find((t) => t.id === rule.sites?.[0])
  const where = !rule.sites
    ? 'Celý adresář'
    : first
      ? first.name + (rule.sites.length > 1 ? ' + ' + (rule.sites.length - 1) : '')
      : 'Bez serverů'
  return [where, routes[rule.route].title, priorities[rule.priority]].join(' · ')
}

function draftChanges(g: Game, live: Rule, draft: Rule) {
  const changes: string[] = []
  if (
    draft.priority !== live.priority ||
    draft.route !== live.route ||
    JSON.stringify(live.sites) !== JSON.stringify(draft.sites)
  )
    changes.push(ruleLabel(g, draft))
  if (draft.from !== live.from || draft.to !== live.to) changes.push('Úrovně ' + draft.from + '–' + draft.to)
  if (draft.types.join() !== live.types.join()) changes.push(draft.types.join(', ') || 'Všechny typy')
  if (draft.ceiling !== live.ceiling)
    changes.push('Celková stopa ' + live.ceiling + ' → ' + draft.ceiling + ' %')
  if (draft.lanes !== live.lanes) changes.push('Procesy ' + live.lanes + ' → ' + draft.lanes)
  if (draft.manual !== live.manual) changes.push(draft.manual ? 'S ruční rezervou' : 'Bez ruční rezervy')
  if (draft.shield !== live.shield) changes.push(draft.shield ? 'Se štítem' : 'Bez štítu')
  if (draft.collect !== live.collect) changes.push(draft.collect ? 'Ukládat programy' : 'Bez kopií')
  if (draft.bank !== live.bank || draft.reserve !== live.reserve)
    changes.push(draft.bank ? 'Spořit nad ' + money(draft.reserve) : 'Bez vkladů')
  if (draft.sites && !!draft.once !== !!live.once)
    changes.push(draft.once ? 'Každý server jednou' : 'Opakovat servery')
  if (draft.stopAfter !== live.stopAfter)
    changes.push(draft.stopAfter ? 'Počet plánů · ' + draft.stopAfter : 'Bez limitu plánů')
  return changes.join(' · ')
}

function Live({
  rule,
  edited,
  quote,
  issue,
  complete,
  discard,
  apply,
  stop,
}: {
  rule: Rule
  edited: boolean
  quote: Preview
  issue: string | null
  complete: string
  discard: () => void
  apply: (active: boolean) => void
  stop: () => void
}) {
  const { g, go, open, paused } = useGame()
  const d = g.dispatch
  const active = !!d?.enabled
  const actual = active ? d.rule : rule
  const remaining = remainingPlans(g, rule)
  const usedUp = active && remaining === 0
  const finished = !active && !edited && d?.stopped === 'selection'
  const capped = finished || (!active && !edited && d?.stopped === 'limit')
  const progress = selectionProgress(g, actual, capped)
  const allowed = !issue && !complete
  const jobs = g.tasks.filter((job) => job.auto)
  const second = Math.floor(g.time)
  const running = useMemo(
    () => (active && edited ? previewDispatch(g, d.rule) : quote),
    [g, active, d?.rule, edited, second, g.serial, quote],
  )
  const runningLimit = actual.stopAfter
  const reason = paused
    ? 'Hra je pozastavená.'
    : running.pick
      ? 'Příště · ' + running.pick.target.name
      : running.reason
  return (
    <section
      tabIndex={-1}
      id="pilot-live"
      className="panel pilot-header"
      data-enabled={active}
      data-edited={edited}
    >
      <div className="pilot-live" data-pilot="live">
        <h2>
          <Activity size={21} />
          {active
            ? 'Automatika běží'
            : complete
              ? 'Cíl splněn'
              : capped
                ? finished
                  ? 'Výběr vyčerpán'
                  : 'Limit splněn'
                : 'Automatika vypnutá'}
        </h2>
        <p>{ruleLabel(g, actual)}</p>
        <div className="pilot-status">
          <span>
            {actual.once
              ? 'Servery · ' + progress.started + ' / ' + progress.total
              : active || capped
                ? 'Spuštěno · ' + (d?.runStarted ?? 0) + (runningLimit ? ' / ' + runningLimit : '')
                : runningLimit
                  ? 'Počet plánů · ' + runningLimit
                  : 'Bez limitu plánů'}
          </span>
          {actual.once && runningLimit !== undefined && (
            <span>
              Plány · {active || capped ? (d?.runStarted ?? 0) : 0} / {runningLimit}
            </span>
          )}
          <span>Celková stopa do {actual.ceiling} %</span>
          <span>
            Procesy do {capacityLimit(g, actual)}/{slots(g)}
          </span>
        </div>
        {(active || paused || capped) && (
          <small>{capped ? 'Dokončí se už spuštěné plány. Nový běh začne od nuly.' : reason}</small>
        )}
      </div>
      <div className="pilot-head-actions">
        <button
          className={'btn ' + (active ? 'subtle' : '')}
          data-pilot="toggle"
          disabled={!active && !allowed}
          onClick={() => (active ? stop() : apply(true))}
        >
          {active ? <CirclePause size={16} /> : <Play size={16} />}
          {active
            ? 'Vypnout'
            : capped
              ? 'Spustit znovu'
              : quote.pick || !allowed
                ? 'Zapnout'
                : 'Zapnout a čekat'}
        </button>
        {edited && !active && (
          <button
            className="btn small subtle"
            data-pilot="save"
            disabled={!!issue}
            onClick={() => apply(false)}
          >
            <Save size={14} />
            Uložit bez spuštění
          </button>
        )}
      </div>
      {!!jobs.length && (
        <div className="pilot-jobs">
          <div className="pilot-row">
            <strong>{active ? 'Automatické procesy' : 'Dobíhající procesy'}</strong>
            <button className="text-button" onClick={() => go('processes')}>
              Správa procesů <ArrowRight size={13} />
            </button>
          </div>
          {jobs.map((job) => {
            const target = g.targets.find((t) => t.id === job.targetId)
            return (
              <button
                key={job.id}
                data-auto-id={job.id}
                onClick={() => (target ? open(target.id) : go('processes'))}
              >
                <span>{target?.name ?? 'Systém'}</span>
                <span>
                  {job.title}
                  {job.next?.length ? ' + ' + job.next.length : ''}
                </span>
                <span>{left(job.end, g.time)}</span>
                <i style={{ width: pct((g.time - job.start) / (job.end - job.start)) }} />
              </button>
            )
          })}
        </div>
      )}
      {(edited || issue || (!active && complete)) && (
        <div className="pilot-draft" data-pilot="draft">
          <div>
            {edited && <strong>{active ? 'Návrh · zatím neběží' : 'Neuložený návrh'}</strong>}
            {edited && active && !issue && <p>{draftChanges(g, actual, rule)}</p>}
            <small>
              {issue ||
                complete ||
                (active
                  ? usedUp
                    ? 'Po použití návrhu se automatika hned zastaví.'
                    : Number.isFinite(remaining)
                      ? 'Po změně spustím nejvýš ' +
                        remaining +
                        (remaining === 1 ? ' plán.' : remaining <= 4 ? ' plány.' : ' plánů.')
                      : 'Změny se projeví až po použití.'
                  : 'Zapnutím návrh uložíš a spustíš.')}
            </small>
          </div>
          {edited && (
            <div className="pilot-head-actions">
              <button className="text-button" data-pilot="discard" onClick={discard}>
                Zahodit změny
              </button>
              {active && (
                <button
                  className="btn small"
                  disabled={!allowed}
                  data-pilot="save"
                  onClick={() => apply(true)}
                >
                  <Check size={14} />
                  {usedUp ? 'Použít a zastavit' : 'Použít změny'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function jump(id: string) {
  const target = document.getElementById('pilot-' + id)
  target?.focus({ preventScroll: true })
  target?.scrollIntoView({ block: 'start' })
}
function Forecast({ rule, edited, quote, change }: Editor & { edited: boolean; quote: Preview }) {
  const { g, open } = useGame()
  const { pick, done, reason } = quote
  const ops: Op[] = ['breach', ...routes[rule.route].next]
  return (
    <section id="pilot-preview" tabIndex={-1} className="panel pilot-preview">
      <h3>
        <Route size={17} />
        {edited ? 'Náhled návrhu' : g.dispatch?.enabled ? 'Další plán' : 'Náhled plánu'}
      </h3>
      <Purpose rule={rule} />
      {!done && (
        <div className="pilot-path">
          {ops.map((op, i) => (
            <div key={op}>
              <span>0{i + 1}</span>
              {titles[op]}
              {i < ops.length - 1 && <ChevronRight size={14} />}
            </div>
          ))}
        </div>
      )}
      {pick ? (
        <div className="pilot-next">
          <button onClick={() => open(pick.target.id)} data-pilot="inspect">
            <strong>{pick.target.name}</strong>
            <span>
              {pick.target.specialty} · Úr. {pick.target.level}
            </span>
            <ArrowRight size={16} />
          </button>
          {pick.why && (
            <small className="pilot-why">
              {pick.target.district ? pick.target.district + ' · ' : ''}
              {pick.why}
            </small>
          )}
          <div className="pilot-numbers">
            <b className="cash">+{money(pick.money)}</b>
            <b>+{pick.rep} REP</b>
            <span>
              <Clock3 size={14} />
              {pick.seconds} s
            </span>
          </div>
          {rule.priority === 'files' && !rule.collect && (
            <small className="pilot-alert">Pro uložení zapni kopírování programů.</small>
          )}
          {rule.collect && (
            <small>
              {pick.file
                ? 'K uložení · ' + fileName(findFile(pick.target))
                : 'Soubor už máš nebo se nevejde na disk.'}
            </small>
          )}
        </div>
      ) : (
        <p className="pilot-wait" data-complete={done} role="status">
          {reason}
        </p>
      )}

      {!pick && !done && (
        <div className="pilot-repair">
          {rule.sites && (
            <button className="text-button" onClick={() => jump('scope')}>
              Upravit výběr <ArrowRight size={13} />
            </button>
          )}
          {(rule.types.length > 0 || rule.from !== 1 || rule.to !== 8) && (
            <button className="text-button" onClick={() => change({ types: [], from: 1, to: 8 })}>
              Zrušit filtr typů a úrovní
            </button>
          )}
          {(quote.minPeak !== undefined ||
            g.tasks.length >= capacityLimit(g, rule) ||
            g.trace >= rule.ceiling) && (
            <button className="text-button" onClick={() => jump('limits')}>
              Upravit limity <ArrowRight size={13} />
            </button>
          )}
        </div>
      )}
      {!done && <Budget rule={rule} quote={quote} />}
      {!isObjective(rule.priority) && (
        <small>
          {rule.priority === 'fronts' && !g.clans
            ? 'Zatím nemáš klan. Rozhoduje počet návštěv.'
            : about[rule.priority]}
        </small>
      )}
      <button className="text-button pilot-back" onClick={() => jump('live')}>
        {g.dispatch?.enabled ? 'Spravovat běh' : 'Přejít ke spuštění'} <ArrowRight size={14} />
      </button>
    </section>
  )
}

export function Autopilot({ initialPriority }: { initialPriority?: string } = {}) {
  const { g, commit, go } = useGame()
  const d = g.dispatch
  const [rule, setRule] = useState<Rule>(() =>
    initialPriority === 'selection' ? selection(g) : objectiveRule(g, initialPriority ?? ''),
  )
  const active = !!d?.enabled
  const goal = objectiveState(g, rule)
  const issue = ruleIssue(rule) || goal.issue
  const savedRule = d?.rule ?? defaults
  const edited = useMemo(() => JSON.stringify(rule) !== JSON.stringify(savedRule), [rule, savedRule])
  const change = (patch: Partial<Rule>) => setRule((r) => ({ ...r, ...patch }))
  function discard() {
    setRule(d?.rule ?? defaults)
    if (initialPriority) go('city', 'dispatch')
  }
  function apply(enabled: boolean) {
    const err = configure(g, rule, enabled)
    if (
      commit(
        err,
        enabled
          ? g.dispatch?.enabled
            ? active
              ? 'Nová pravidla platí.'
              : 'Automatika zapnuta.'
            : g.dispatch?.stopped === 'selection'
              ? 'Výběr vyčerpán. Automatika vypnuta.'
              : 'Limit splněn. Automatika vypnuta.'
          : 'Pravidla uložena.',
      ) &&
      initialPriority
    ) {
      // A reload after committing the draft must restore the saved rule, not
      // re-import the directory snapshot or reset the chosen route.
      go('city', 'dispatch')
    }
  }
  const stop = () => commit(configure(g, d?.rule ?? rule, false), 'Automatika vypnuta. Plány doběhnou.')
  const blocks = capacity(g) - used(g)
  const switches = { rule, change }
  const second = Math.floor(g.time)
  const quote = useMemo(() => previewDispatch(g, rule), [g, rule, second, g.serial])
  return (
    <div className="pilot-page stack">
      <Live {...{ rule, edited, issue, complete: goal.complete, quote, discard, apply, stop }} />
      <div className="pilot-jumps">
        {[
          ['live', 'Stav'],
          ['scope', 'Servery'],
          ['preview', 'Náhled'],
          ['goals', 'Cíle'],
          ['rules', 'Pravidla'],
          ['limits', 'Limity'],
          ['tools', 'Akce'],
          ['history', 'Deník'],
        ].map(([id, label]) => (
          <button key={id} data-pilot-jump={id} aria-label={'Přejít na ' + label} onClick={() => jump(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="pilot-main">
        <div className="pilot-column">
          <Scope {...switches} edited={edited} />
          <Goals
            rule={rule}
            choose={(id) => setRule(objectiveRule(g, id, rule))}
            reset={() => change({ priority: 'fresh' })}
          />
          <section id="pilot-rules" tabIndex={-1} className="panel pilot-fields">
            <h3>
              <Layers size={17} />
              Pravidla výběru
            </h3>
            <div className="pilot-chips">
              {profiles.map((p) => (
                <button key={p.name} className="tag" onClick={() => change(p.settings)}>
                  {p.name}
                </button>
              ))}
            </div>
            <div className="pilot-two">
              <div>
                <small>Plán</small>
                <Select
                  label="Plán automatizace"
                  value={rule.route}
                  items={Object.entries(routes).map(([value, r]) => ({ value, label: r.title }))}
                  onChange={(v) => change({ route: v as Rule['route'] })}
                />
              </div>
              <div>
                <small>Přednost</small>
                <Select
                  label="Přednost"
                  value={rule.priority}
                  items={Object.entries(priorities).map(([value, label]) => ({ value, label }))}
                  onChange={(v) =>
                    isObjective(v)
                      ? setRule(objectiveRule(g, v, rule))
                      : change({ priority: v as Rule['priority'] })
                  }
                />
              </div>
            </div>
            <div id="pilot-limits" tabIndex={-1} className="pilot-limits">
              <div>
                <small>Od úrovně</small>
                <Select
                  label="Od úrovně"
                  value={String(rule.from)}
                  items={levels(8)}
                  onChange={(v) => change({ from: +v, to: Math.max(rule.to, +v) })}
                />
              </div>
              <div>
                <small>Do úrovně</small>
                <Select
                  label="Do úrovně"
                  value={String(rule.to)}
                  items={levels(8)}
                  onChange={(v) => change({ to: +v, from: Math.min(rule.from, +v) })}
                />
              </div>
              <div>
                <small>Procesů</small>
                <Select
                  label="Limit procesů"
                  value={String(rule.lanes)}
                  items={levels(slots(g))}
                  onChange={(v) => change({ lanes: +v })}
                />
              </div>
            </div>
            <small>
              Dekodér pustí nejvýš na úroveň {g.upgrades.decoder}. Počítám všechny běžící procesy, včetně
              ručních.
            </small>
            <div className="pilot-chips">
              <button
                className={'tag' + (!rule.types.length ? ' selected' : '')}
                aria-pressed={!rule.types.length}
                onClick={() => change({ types: [] })}
              >
                Všechny typy
              </button>
              {families.map((f) => {
                const has = rule.types.includes(f)
                return (
                  <button
                    key={f}
                    className={'tag' + (has ? ' selected' : '')}
                    aria-pressed={has}
                    onClick={() =>
                      change({ types: has ? rule.types.filter((t) => t !== f) : [...rule.types, f] })
                    }
                  >
                    {has && <Check size={12} />}
                    {f}
                  </button>
                )
              })}
            </div>
            <div className="pilot-ceiling">
              <label htmlFor="pilot-limit">
                <Gauge size={16} />
                Limit celkové stopy <b>{rule.ceiling} %</b>
              </label>
              <input
                id="pilot-limit"
                type="range"
                min={1}
                max={99}
                value={rule.ceiling}
                onChange={(e) => change({ ceiling: Number(e.target.value) })}
              />
              <small>Zahrnuje i rozběhnutou práci. Pokud by nový plán překročil limit, počká.</small>
            </div>
            <Switch
              {...switches}
              name="manual"
              icon={Layers}
              label="Nechat místo pro ruční práci"
              info={
                'Nové plány do ' + capacityLimit(g, rule) + ' z ' + slots(g) + ' procesů. Obrana má přednost.'
              }
            />
          </section>
          <section id="pilot-tools" tabIndex={-1} className="panel pilot-fields">
            <h3>
              <ShieldCheck size={17} />
              Doplňkové akce
            </h3>
            <Switch
              {...switches}
              name="shield"
              icon={ShieldCheck}
              label="Spouštět štít"
              info="Na hrozbu nad sílu obrany potřebuji 4 s a volný proces. Při nebezpečí čekám."
            />
            <Switch
              {...switches}
              name="collect"
              icon={Archive}
              label="Ukládat programy"
              info={'Jen z vlastních automatických průniků. Volné bloky na disku · ' + blocks + '.'}
            />
            <Switch
              {...switches}
              name="bank"
              icon={Vault}
              label="Spořit u Centrálu"
              info="Každých 15 s a při hrozbě uložím přebytek. Z banky nic nevyberu."
            />
            {rule.bank && (
              <label className="pilot-reserve">
                Ponechat v peněžence
                <input
                  aria-label="Ponechat v peněžence"
                  type="number"
                  min={0}
                  step={1}
                  value={Number.isFinite(rule.reserve) ? rule.reserve : ''}
                  onChange={(e) => change({ reserve: e.target.valueAsNumber })}
                />{' '}
                $
              </label>
            )}
            {issue && <small className="pilot-alert">{issue}</small>}
            {edited && (
              <div className="pilot-head-actions">
                <button
                  className="btn small"
                  disabled={!!issue || !!(active && goal.complete)}
                  onClick={() => apply(active)}
                >
                  {active
                    ? remainingPlans(g, rule) === 0
                      ? 'Použít a zastavit'
                      : 'Použít pravidla'
                    : 'Uložit pravidla'}
                </button>
                <button className="text-button" onClick={discard}>
                  Vrátit pravidla
                </button>
              </div>
            )}
          </section>
        </div>
        <div className="pilot-column">
          <Forecast rule={rule} edited={edited} quote={quote} change={change} />
          <section id="pilot-history" tabIndex={-1} className="panel pilot-history">
            <h3>
              <History size={17} />
              Deník automatiky
            </h3>
            <aside className="pilot-counts">
              <span>
                Plány <b>{d?.started ?? 0}</b>
              </span>
              <span>
                Kopie <b>{d?.copied ?? 0}</b>
              </span>
              <span>
                Štíty <b>{d?.shields ?? 0}</b>
              </span>
              <span>
                Vklady <b>{money(d?.saved ?? 0)}</b>
              </span>
            </aside>
            {!d?.history.length ? (
              <p>Zatím bez záznamů. Tady uvidíš zahájené plány, ochranu, vklady i soubory.</p>
            ) : (
              d.history.map((entry, i) => (
                <div key={i}>
                  <time>{time(entry.time)}</time>
                  <span>{entry.text}</span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
