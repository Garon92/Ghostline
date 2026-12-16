import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  ArrowRight,
  ChevronRight,
  ChevronUp,
  CircuitBoard,
  Clock3,
  Fingerprint,
  ListFilter,
  Logs,
  Pickaxe,
  Plus,
  Radio,
  ShieldCheck,
  Thermometer,
  Unlock,
  Workflow,
  X,
  Zap,
} from 'lucide-react'
import { cancel, defense, income, slots, titles, type Task } from './game'
import { plannedSteps } from './chain'
import { selectionProgress, capacityLimit, configure, previewDispatch, priorities, routes } from './dispatch'
import { rigModifiers } from './rig'
import { left, money, pct, time, useGame } from './ui'
import { TraceSummary } from './Trace'
import './operationsbar.css'

const views = { jobs: 'Procesy', trace: 'Stopa', auto: 'Automatika' }
export type OperationsView = keyof typeof views
type Panel = {
  view: OperationsView | null
  select: (view: OperationsView | null) => void
  children: ReactNode
}

const automatic = (task: Task) => task.auto === true
const progress = (job: Task, now: number) => pct((now - job.start) / (job.end - job.start))
function Running({ task }: { task: Task }) {
  const { g, commit, open } = useGame()
  const [confirm, ask] = useState(false)
  const prompt = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (confirm) prompt.current?.scrollIntoView({ block: 'nearest' })
  }, [confirm])
  const target = g.targets.find((t) => t.id === task.targetId)
  const title = target?.name ?? 'Můj systém'
  const steps = task.next?.length ? plannedSteps(g, task) : []
  const blocked = steps.find((s) => s.disabled)
  const eta = steps.reduce((end, s) => end + s.duration, task.end)
  return (
    <li className="ops-job" data-running={task.id} data-auto={automatic(task)}>
      <div className="ops-job-head">
        {target ? (
          <button className="ops-jump" onClick={() => open(target.id)} aria-label={'Otevřít ' + title}>
            <b>{title}</b>
            <ChevronRight size={14} />
          </button>
        ) : (
          <b className="ops-own">
            <ShieldCheck size={15} />
            {title}
          </b>
        )}
        <span className="ops-origin">{automatic(task) ? 'Auto' : 'Ručně'}</span>
        <span className="ops-eta">
          <Clock3 size={14} />
          {left(task.end, g.time)}
        </span>
        <button
          className="ops-stop"
          data-stop={task.id}
          aria-expanded={confirm}
          aria-label={'Zrušit proces · ' + title}
          title="Zrušit proces"
          onClick={() => ask(!confirm)}
        >
          <X size={15} />
        </button>
      </div>
      <div className="ops-step">
        <strong>{task.title}</strong>
        {task.money > 0 && <span className="cash">+{money(task.money)}</span>}
        {task.trace !== 0 && (
          <span className={task.trace > 0 ? 'amber' : 'cash'}>
            Stopa {task.trace > 0 ? '+' : 'až −'}
            {Math.abs(task.trace)} b.
          </span>
        )}
      </div>
      <div className="ops-meter">
        <i style={{ width: progress(task, g.time) }} />
      </div>
      {!!task.next?.length && (
        <div className="ops-next">
          <span>Pak {task.next.map((op) => titles[op]).join(' → ')}</span>
          {blocked ? (
            <strong className="amber">{blocked.disabled}</strong>
          ) : (
            <strong>Celý plán asi {left(eta, g.time)}</strong>
          )}
        </div>
      )}
      {confirm && (
        <div ref={prompt} className="ops-confirm">
          <span>
            {task.next?.length
              ? 'Zrušit i zbývající plán na tomto serveru?'
              : 'Opravdu zrušit běžící proces?'}{' '}
            {g.dispatch?.enabled && 'Automatika může místo znovu využít.'}
          </span>
          <button className="btn small subtle" onClick={() => ask(false)}>
            Ponechat
          </button>
          <button
            className="btn small"
            data-abort={task.id}
            onClick={() => commit(cancel(g, task.id), 'Proces zrušen.')}
          >
            Zrušit proces
          </button>
        </div>
      )}
    </li>
  )
}

function Jobs({ jobs }: { jobs: Task[] }) {
  const { g, go, open } = useGame()
  const [filter, setFilter] = useState<'all' | 'manual' | 'auto'>('all')
  const total = slots(g),
    free = total - jobs.length
  const automated = jobs.filter(automatic).length
  const visible = filter === 'all' ? jobs : jobs.filter((job) => automatic(job) === (filter === 'auto'))
  const opened = g.targets.filter((t) => t.accessUntil > g.time)
  const mining = g.targets.filter((t) => t.linkUntil > g.time)
  const auto = g.dispatch
  return (
    <>
      <div className="ops-info">
        <div>
          <h2>
            {jobs.length} / {total} míst obsazeno
          </h2>
          <p>
            {!free
              ? 'Další proces můžeš spustit po uvolnění místa.'
              : !jobs.length
                ? 'Na serveru spusť Průnik. Tady pak najdeš průběh i další kroky.'
                : 'Nejdřív skončí první v seznamu. Další kroky používají stejné místo.'}
          </p>
        </div>
        {(free > 0 || g.upgrades.ram < 8) && (
          <button className="btn small" onClick={() => (free ? go('network') : go('hardware'))}>
            {free ? (
              <>
                <Plus size={16} />
                Nový proces
              </>
            ) : (
              <>
                <CircuitBoard size={16} />
                Více RAM
              </>
            )}
          </button>
        )}
      </div>
      {(automated > 0 || filter !== 'all') && (
        <div className="ops-filter" role="group" aria-label="Původ procesu">
          <ListFilter size={15} />
          {(['all', 'manual', 'auto'] as const).map((id, i) => (
            <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {['Vše', 'Ručně', 'Auto'][i]} · {[jobs.length, jobs.length - automated, automated][i]}
            </button>
          ))}
        </div>
      )}
      {visible.length > 0 ? (
        <ol className="ops-list">
          {visible.map((t) => (
            <Running task={t} key={t.id} />
          ))}
        </ol>
      ) : (
        filter !== 'all' && (
          <button className="text-button" onClick={() => setFilter('all')}>
            Žádný proces ve výběru · zobrazit vše
          </button>
        )
      )}
      <div className="ops-links">
        {!!opened.length && (
          <button onClick={() => (opened.length === 1 ? open(opened[0].id) : go('network', 'access'))}>
            <Unlock size={15} />
            Přístupy · {opened.length}
          </button>
        )}
        {!!mining.length && (
          <button onClick={() => go('network', 'mining')}>
            <Pickaxe size={15} />
            Těžba · {mining.length}
          </button>
        )}
        <button onClick={() => go('software')}>
          <ShieldCheck size={15} />
          {g.shieldUntil > g.time ? 'Štít · ' + left(g.shieldUntil, g.time) : 'Firewall · ' + defense(g)}
        </button>
        {g.rig && (
          <button onClick={() => go('hardware')}>
            <Thermometer size={15} />
            {rigModifiers(g).name} · {Math.floor(g.rig.heat)} °C
          </button>
        )}
        {g.ally && (
          <button onClick={() => open(g.ally!.botId)}>
            <Radio size={15} />
            {g.bots.find((b) => b.id === g.ally!.botId)?.name} · {left(g.ally.until, g.time)}
          </button>
        )}
        {g.lab?.project && (
          <button onClick={() => go('software', 'lab')}>
            <Zap size={15} />
            Výzkum · {left(g.lab.project.until, g.time)}
          </button>
        )}
      </div>
      <div className="ops-more">
        <button className="text-button" onClick={() => go('processes')}>
          Správa procesů <ArrowRight size={14} />
        </button>
        <button className="text-button" onClick={() => go('log')}>
          Log <ArrowRight size={14} />
        </button>
      </div>
      {auto?.enabled && (
        <p>
          Automatika smí využít až {capacityLimit(g, auto.rule)} z {total} míst.
        </p>
      )}
    </>
  )
}

function Automatic() {
  const { g, go, commit } = useGame()
  const d = g.dispatch
  const r = d?.rule
  const status = d?.enabled && r ? previewDispatch(g, r) : undefined
  return (
    <>
      <div className="ops-info">
        <div>
          <h2>Automatika · {d?.enabled ? 'zapnutá' : 'vypnutá'}</h2>
          <p>
            {d?.enabled
              ? 'Po vypnutí doběhnou i navazující kroky.'
              : d?.stopped === 'limit'
                ? 'Limit plánů splněn. Novým spuštěním začne počítání od nuly.'
                : d?.stopped === 'selection'
                  ? 'Výběr vyčerpán. Na každém z vybraných serverů už byl spuštěn plán.'
                  : d?.stopped === 'objective'
                    ? 'Cíl splněn. Vyber nové zadání.'
                    : r
                      ? 'Můžeš znovu použít uložená pravidla.'
                      : 'Vyber úkol a servery. Automatika bude spouštět plány na volných místech za tebe.'}
          </p>
        </div>
        {d && r && (
          <button
            className={'btn small ' + (d.enabled ? 'subtle' : '')}
            data-ops-toggle
            onClick={() => commit(configure(g, r, !d.enabled))}
          >
            {d.enabled ? 'Vypnout automatiku' : 'Zapnout automatiku'}
          </button>
        )}
      </div>
      {d && r && (
        <>
          <div className="ops-rule">
            <span>
              Plán <b>{routes[r.route].title}</b>
            </span>
            <span>
              Priorita <b>{priorities[r.priority]}</b>
            </span>
            <span>
              Místa{' '}
              <b>
                Až {capacityLimit(g, r)} / {slots(g)}
              </b>
            </span>
            <span>
              Limit stopy <b>{r.ceiling} %</b>
            </span>
            <span>
              Servery{' '}
              <b>
                {r.sites
                  ? r.once
                    ? 'Jednou · ' + selectionProgress(g, r, true).started + ' / ' + r.sites.length
                    : 'Výběr · ' + r.sites.length
                  : 'Celý adresář'}
              </b>
            </span>
            <span>
              Spuštěné plány{' '}
              <b>
                {d.runStarted ?? 0}
                {r.stopAfter ? ' / ' + r.stopAfter : r.once ? ' · bez opakování' : ' · bez limitu'}
              </b>
            </span>
          </div>
          {status && (
            <p className="ops-result">
              {status.pick ? 'Další kandidát · ' + status.pick.target.name : status.reason}
            </p>
          )}
          {d.history[0] && (
            <p>
              Poslední změna · {time(d.history[0].time)}
              <br />
              {d.history[0].text}
            </p>
          )}
        </>
      )}
      <div className="ops-more">
        <button className="btn small" onClick={() => go('city', 'dispatch')}>
          {r ? 'Upravit pravidla' : 'Nastavit automatiku'} <ArrowRight size={14} />
        </button>
      </div>
    </>
  )
}

function OperationsSheet({ view, select, children, jobs }: Panel & { jobs: Task[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  useLayoutEffect(() => {
    body.current?.scrollTo(0, 0)
    dialog.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
  }, [view])
  return (
    <dialog
      id="operations-sheet"
      className="ops-sheet"
      ref={dialog}
      aria-label="Přehled operací"
      onCancel={(e) => {
        e.preventDefault()
        select(null)
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) select(null)
      }}
    >
      <div className="ops-head" role="group" aria-label="Zobrazení přehledu">
        {(Object.keys(views) as OperationsView[]).map((id, i) => {
          const Icon = [Activity, Fingerprint, Workflow][i]
          return (
            <button key={id} data-pane={id} aria-pressed={view === id} onClick={() => select(id)}>
              <Icon size={16} />
              {views[id]}
            </button>
          )
        })}
        <button className="ops-dismiss" onClick={() => select(null)} aria-label="Zavřít přehled">
          <X size={19} />
        </button>
      </div>
      <div className="ops-body" ref={body}>
        {view === 'jobs' ? <Jobs jobs={jobs} /> : view === 'auto' ? <Automatic /> : <TraceSummary />}
      </div>
      {children}
    </dialog>
  )
}

export function OperationsBar({ view, select, children }: Panel) {
  const { g, go, open } = useGame()
  const jobs = [...g.tasks].sort((a, b) => a.end - b.end || a.id - b.id)
  const next = jobs[0]
  const target = next && g.targets.find((t) => t.id === next.targetId)
  const total = slots(g)
  const enabled = !!g.dispatch?.enabled
  const heat = g.trace
  const thermal = g.rig && (g.rig.profile !== 'normal' || g.rig.throttled || g.rig.heat >= 80)
  const incomeTotal = g.targets.reduce((n, t) => n + (t.linkUntil > g.time ? income(g, t) : 0), 0)
  const access = g.targets.filter((t) => t.accessUntil > g.time)
  const trigger = (id: OperationsView) => ({
    'data-ops': id,
    'aria-controls': view ? 'operations-sheet' : undefined,
    'aria-expanded': view === id,
    'aria-haspopup': 'dialog' as const,
    onClick: () => select(id),
  })
  return (
    <>
      <footer className="ops-bar" aria-label="Živé operace">
        <button
          className="live-load"
          {...trigger('jobs')}
          aria-label={'Zobrazit procesy, obsazeno ' + jobs.length + ' z ' + total}
        >
          <Activity size={18} />
          <span className="ops-stack">
            <span>Procesy</span>
            <strong>
              {jobs.length}/{total} <ChevronUp size={13} />
            </strong>
          </span>
          <span className="ops-slots" aria-hidden>
            {Array.from({ length: total }, (_, i) => (
              <i key={i} data-used={i < jobs.length} />
            ))}
          </span>
        </button>
        {next ? (
          <button
            className="live-job ops-main"
            title={next.title + ' · ' + (target?.name ?? 'Můj systém')}
            onClick={() => (target ? open(next.targetId) : go('processes'))}
          >
            <span className="ops-stack">
              <span>{target?.name ?? 'Můj systém'}</span>
              <strong>
                <b>{next.title}</b>
                {left(next.end, g.time)} {!!next.next?.length && <em>+{next.next.length}</em>}
              </strong>
            </span>
            <i style={{ width: progress(next, g.time) }} />
          </button>
        ) : (
          !incomeTotal &&
          !access.length && (
            <button className="ops-main ops-start" onClick={() => go('network')}>
              <Plus size={16} />
              <span>Nový proces</span>
            </button>
          )
        )}
        {incomeTotal > 0 && (
          <button
            className={'live-income cash ' + (!next ? 'ops-main' : 'ops-extra')}
            onClick={() => go('network', 'mining')}
            title="Moje těžba"
          >
            <Pickaxe size={16} />
            <span className="ops-stack">
              <span>Těžba</span>
              <strong>+{money(incomeTotal)}/s</strong>
            </span>
          </button>
        )}
        {!!access.length && (
          <button
            className={'live-access ' + (next || incomeTotal ? 'ops-extra' : 'ops-main')}
            onClick={() => (access.length === 1 ? open(access[0].id) : go('network', 'access'))}
            title="Otevřený přístup"
          >
            <Unlock size={15} />
            <span className="ops-stack">
              <span>Přístupy</span>
              <strong>{access.length}</strong>
            </span>
          </button>
        )}
        <button className="ops-log" onClick={() => go('log')} title="Otevřít log">
          <Logs size={15} />
          <span>{g.logs[0]?.text ?? 'Log operací'}</span>
        </button>
        {g.rig && thermal && (
          <button
            className={'live-thermal ' + (g.rig.heat >= 80 || g.rig.throttled ? 'rust' : 'steel')}
            onClick={() => go('hardware')}
            title="Upravit výkon sestavy"
          >
            <Thermometer size={15} />
            <span className="ops-stack">
              <span>{rigModifiers(g).name}</span>
              <strong>{Math.floor(g.rig.heat)} °C</strong>
            </span>
          </button>
        )}
        <button className="ops-defense" onClick={() => go('software')}>
          <ShieldCheck size={16} />
          <span>
            {g.shieldUntil > g.time ? 'Štít ' + left(g.shieldUntil, g.time) : 'Firewall ' + defense(g)}
          </span>
        </button>
        <button className="live-trace" {...trigger('trace')} data-warm={heat >= 75}>
          <Fingerprint size={19} />
          <span className="ops-stack">
            <span>Celková stopa</span>
            <strong>
              {heat} %
              <span className="ops-gauge">
                <i style={{ width: pct(heat / 100) }} />
              </span>
            </strong>
          </span>
        </button>
        <button
          className="ops-switch"
          {...trigger('auto')}
          data-enabled={enabled}
          aria-label={'Automatika · ' + (enabled ? 'zapnutá' : 'vypnutá')}
        >
          <Workflow size={18} />
          <span className="ops-stack">
            <span>
              Auto<span>matika</span>
            </span>
            <strong>{enabled ? 'Zap.' : 'Vyp.'}</strong>
          </span>
        </button>
      </footer>
      {view && (
        <OperationsSheet jobs={jobs} view={view} select={select}>
          {children}
        </OperationsSheet>
      )}
    </>
  )
}
