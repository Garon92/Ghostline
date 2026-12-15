import { useState } from 'react'
import {
  Activity,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Cpu,
  Fingerprint,
  Gauge,
  Globe2,
  MemoryStick,
  Monitor,
  Pickaxe,
  ShieldCheck,
  Target,
  Terminal,
  Trophy,
  Unlock,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  GOAL,
  cancel,
  missionAction,
  ranking,
  shield,
  slots,
  type Mission,
  type Task,
  type Tone,
} from './game'
import {
  Avatar,
  PanelTitle,
  Rewards,
  StatusTag,
  TraceTag,
  left,
  money,
  num,
  opText,
  pct,
  time,
  useGame,
} from './ui'
import { NetworkMap } from './NetworkMap'

export function TaskBar({ task }: { task: Task }) {
  const { g, commit } = useGame()
  return (
    <div className="task-bar">
      <div>
        <b>
          {task.title} · {g.targets.find((t) => t.id === task.targetId)?.name || 'Můj systém'}
        </b>
        <span>{left(task.end, g.time)}</span>
      </div>
      <div className="track">
        <i style={{ width: pct((g.time - task.start) / (task.end - task.start)) }} />
      </div>
      <button
        className="icon-btn"
        title="Zrušit proces"
        aria-label="Zrušit proces"
        onClick={() => commit(cancel(g, task.id), 'Proces zrušen.')}
      >
        <X size={15} />
      </button>
    </div>
  )
}
function MissionButton({ m, hero = false }: { m: Mission; hero?: boolean }) {
  const { g, act } = useGame()
  const action = missionAction(g, m)
  const task = g.tasks.find((t) => t.targetId === m.targetId)
  if (task) return <TaskBar task={task} />
  const text = hero && m.progress === 0 ? 'Spustit misi' : action.title
  return (
    <div className="mission-cta">
      <button
        className="btn"
        disabled={!!action.disabled}
        onClick={() => act(action)}
        title={action.description + ' · ' + action.duration + ' s'}
      >
        {text}
        {!hero && ' · ' + action.duration + ' s'} <ArrowRight size={17} />
      </button>
      {action.disabled ? <small>{action.disabled}</small> : !hero ? <TraceTag value={action.trace} /> : null}
    </div>
  )
}
function Featured() {
  const { g, go } = useGame()
  const [picked, setPicked] = useState(0)
  const list = g.missions
  const i = Math.max(
    0,
    list.findIndex((v) => v.id === picked),
  )
  const m = list[i]
  const background = g.tasks.filter((t) => t.targetId !== m.targetId)
  function step(by: number) {
    setPicked(list[(i + by + list.length) % list.length].id)
  }
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <button className="kicker" onClick={() => go('missions')}>
            <Target size={16} />
            {m.progress ? 'Rozpracovaná mise · ' + m.progress + '/' + m.steps.length : 'Dostupná mise'}
          </button>
          <h2>{m.title}</h2>
          <p>{m.description}</p>
          <Rewards m={m} />
          <MissionButton m={m} hero />
        </div>
        <div className="carousel">
          <button className="round" aria-label="Předchozí mise" onClick={() => step(-1)}>
            <ChevronLeft size={17} />
          </button>
          {list.map((v, k) => (
            <button
              key={v.id}
              aria-label={v.title}
              className={'page-dot ' + (i === k ? 'active' : '')}
              onClick={() => setPicked(v.id)}
            >
              <i />
            </button>
          ))}
          <button className="round" aria-label="Další mise" onClick={() => step(1)}>
            <ChevronRight size={17} />
          </button>
        </div>
      </section>
      {background.length > 0 && (
        <div className="panel running">
          <PanelTitle icon={Activity} to="processes" label="Procesy">
            Probíhá · {g.tasks.length} / {slots(g)}
          </PanelTitle>
          {background.map((t) => (
            <TaskBar key={t.id} task={t} />
          ))}
        </div>
      )}
    </>
  )
}
export function MapPanel({ expanded = false }: { expanded?: boolean }) {
  const { g, open } = useGame()
  return (
    <section className={'panel map-panel ' + (expanded ? 'large-map' : '')}>
      <PanelTitle icon={Globe2} to={expanded ? undefined : 'network'} label="Otevřít síť">
        Mapa sítě
      </PanelTitle>
      <div className="map-box">
        <NetworkMap game={g} onSelect={open} expanded={expanded} />
      </div>
      <div className="legend">
        <span>
          <i className="dot cash" />
          Ty
        </span>
        <span>
          <i className="dot purple" />
          Servery
        </span>
        <span>
          <i className="dot pink" />
          Boti
        </span>
      </div>
    </section>
  )
}
function Meter({
  icon: Icon,
  label,
  amount,
  value,
  color,
  hint,
  action,
}: {
  icon: LucideIcon
  label: string
  amount: number
  value: string
  color: string
  hint: string
  action: () => void
}) {
  return (
    <button className={'meter ' + color} title={hint} onClick={action}>
      <Icon size={20} />
      <span className="meter-name">{label}</span>
      <b>{value}</b>
      <span className="track">
        <i style={{ width: pct(amount) }} />
      </span>
    </button>
  )
}
function SystemStatus() {
  const { g, go } = useGame()
  const cpu = g.upgrades.cpu,
    firewall = g.upgrades.firewall,
    count = slots(g)
  return (
    <section className="panel system">
      <PanelTitle icon={Monitor} to="hardware" label="Vylepšit">
        Stav systému
      </PanelTitle>
      <div className="meters">
        <Meter
          icon={Cpu}
          label="Procesor"
          amount={cpu / 6}
          hint="Rychlost procesoru"
          value={(1 + (cpu - 1) * 0.2).toFixed(1).replace('.', ',') + ' GHz'}
          color="purple"
          action={() => go('hardware')}
        />
        <Meter
          icon={MemoryStick}
          label="Paměť RAM"
          amount={g.tasks.length / count}
          hint="Využitá paměť · 1 GB na proces"
          value={g.tasks.length + ' / ' + count + ' GB'}
          color="blue"
          action={() => go('processes')}
        />
        <Meter
          icon={ShieldCheck}
          label="Firewall"
          amount={firewall / 6}
          hint="Ochrana před boty"
          value={'Úroveň ' + firewall}
          color="cash"
          action={() => go('software')}
        />
        <Meter
          icon={Fingerprint}
          label="Digitální stopa"
          amount={g.trace / 100}
          hint="Smaž stopy na navštívených uzlech"
          value={g.trace + ' %'}
          color={g.trace < 75 ? 'amber' : 'pink'}
          action={() => go('network')}
        />
      </div>
    </section>
  )
}
const logTags: Record<Tone, string> = { info: 'INFO', success: 'OK', warning: 'POZOR', danger: 'ALARM' }
export function Log({ small = false }: { small?: boolean }) {
  const { g } = useGame()
  const [filter, setFilter] = useState('all')
  const logs = small ? g.logs.slice(0, 5) : g.logs.filter((l) => filter === 'all' || filter === l.tone)
  return (
    <section className={'panel log ' + (small ? 'mini' : 'full')}>
      <PanelTitle
        icon={Terminal}
        to={small ? 'log' : undefined}
        label="Všechny záznamy"
        extra={
          !small && (
            <select aria-label="Filtrovat záznamy" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">Všechny typy</option>
              <option value="info">Informace</option>
              <option value="success">Úspěchy</option>
              <option value="warning">Varování</option>
              <option value="danger">Hrozby</option>
            </select>
          )
        }
      >
        Systémový log
      </PanelTitle>
      <div className="log-body">
        {logs.map((l) => (
          <div className="log-line" key={l.id}>
            <time>{time(l.time)}</time>
            <span className={l.tone}>[{logTags[l.tone]}]</span>
            <span>{l.text}</span>
          </div>
        ))}
        {!logs.length && <p>Žádné záznamy tohoto typu.</p>}
        <span className="prompt">
          &gt; <i />
        </span>
      </div>
    </section>
  )
}
export function Ranking({ small = false }: { small?: boolean }) {
  const { g, open, go } = useGame()
  const list = ranking(g)
  const me = list.find((r) => r.id === 'player')!
  const rows = small ? list.slice(0, 3) : list
  return (
    <div className={'ranking ' + (small ? 'mini' : 'stack')}>
      {!small && (
        <section className="panel inset">
          <PanelTitle icon={Trophy}>{g.wonAt ? 'Síť ovládnuta' : 'Cíl hry'}</PanelTitle>
          <p>
            {g.wonAt
              ? 'Vítězství v čase ' + time(g.wonAt) + '. Můžeš dál sbírat reputaci.'
              : 'Získej alespoň ' +
                num(GOAL) +
                ' REP a předstižni všechny boty. Vyber soupeře a vyzvi ho na souboj o reputaci.'}
          </p>
          <div className="split">
            <strong className="purple">
              #{me.rank} · {g.name}
            </strong>
            <b>
              {num(g.rep)} / {num(GOAL)} REP
            </b>
          </div>
          <div className="track purple">
            <i style={{ width: pct(g.rep / GOAL) }} />
          </div>
        </section>
      )}
      <section className="panel rank-panel">
        <PanelTitle
          icon={Trophy}
          to={small ? 'ranking' : undefined}
          label="Žebříček"
          extra={
            !small && (
              <span className="tag purple">
                Výhry {g.bots.filter((b) => b.defeated).length}/{g.bots.length}
              </span>
            )
          }
        >
          {small ? 'Nejlepší hackeři' : 'Pořadí v síti'}
        </PanelTitle>
        {rows.map((r) => (
          <button
            key={r.id}
            className={'rank-row ' + (r.id === 'player' ? 'me' : '')}
            onClick={() => (r.id === 'player' ? go('settings') : open(r.id))}
          >
            <span className={'place p' + r.rank}>{r.rank <= 3 ? <Trophy size={16} /> : '#' + r.rank}</span>
            <Avatar id={r.id} />
            <strong>
              {r.name}
              {r.id === 'player' && ' (ty)'}
            </strong>
            {!small && <small>{g.bots.find((b) => b.id === r.id)?.style || 'Hráč'}</small>}
            {!small && g.bots.find((b) => b.id === r.id)?.defeated && (
              <CircleCheck size={16} aria-label="Poražen" className="cash" />
            )}
            <span className="rank-rep">{num(r.rep)} REP</span>
          </button>
        ))}
        {small && me.rank > 3 && (
          <button className="your-rank" onClick={() => go('ranking')}>
            Tvoje pozice <b>#{me.rank}</b>
          </button>
        )}
      </section>
    </div>
  )
}
export function DuelReminder() {
  const { g, open } = useGame()
  const d = g.duel!
  const bot = g.bots.find((b) => b.id === d.botId)!
  return (
    <button className="panel duel-reminder" onClick={() => open(bot.id)}>
      <Avatar id={bot.id} />
      <span>
        <b>Souboj · {bot.name}</b> {opText[d.steps[d.progress]]}
      </span>
      <strong className="mono">{left(d.until, g.time)}</strong>
      <ArrowRight size={17} />
    </button>
  )
}
export function Dashboard() {
  const { g, open } = useGame()
  const active = g.targets.filter((t) => t.accessUntil > g.time).sort((a, b) => b.accessUntil - a.accessUntil)
  return (
    <div className="dash">
      <Featured />
      {active.length > 0 && (
        <div className="panel links">
          <span>
            <Unlock size={17} className="cash" />
            Otevřený přístup
          </span>
          {active.map((t) => (
            <button key={t.id} onClick={() => open(t.id)}>
              {t.name}
              <small>{left(t.accessUntil, g.time)}</small>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
      )}
      <MapPanel />
      <SystemStatus />
      <Log small />
      <Ranking small />
    </div>
  )
}
export function Missions() {
  const { g, open } = useGame()
  return (
    <div className="stack">
      <div className="split">
        <span className="muted">Splň jednotlivé kroky. Odměna se připíše automaticky.</span>
        <span className="tag mint">
          <CircleCheck size={15} />
          Splněno {g.completed}
        </span>
      </div>
      {g.missions.map((m) => {
        const t = g.targets.find((t) => t.id === m.targetId)!
        return (
          <section className="panel mission" key={m.id}>
            <div>
              <div className="target-line">
                <button className="text-button" onClick={() => open(t.id)}>
                  <Target size={15} />
                  {t.name}
                </button>
                <StatusTag level={t.level} />
              </div>
              <h2>{m.title}</h2>
              <p>{m.description}</p>
              <div className="steps">
                {m.steps.map((op, i) => (
                  <span key={op} className={i < m.progress ? 'cash' : m.progress === i ? 'purple' : ''}>
                    {i < m.progress ? <Check size={15} /> : <b>{i + 1}</b>}
                    {opText[op]}
                  </span>
                ))}
              </div>
            </div>
            <div className="mission-end">
              <Rewards m={m} />
              <MissionButton m={m} />
            </div>
          </section>
        )
      })}
    </div>
  )
}
export function Processes() {
  const { g, go, act, open } = useGame()
  const mining = g.targets.filter((t) => t.linkUntil > g.time)
  const barrier = shield(g)
  return (
    <div className="stack">
      <section className="panel inset">
        <PanelTitle
          icon={Activity}
          extra={
            <span className="purple mono">
              {g.tasks.length} / {slots(g)}
            </span>
          }
        >
          Aktivní procesy
        </PanelTitle>
        {g.tasks.map((t) => (
          <TaskBar key={t.id} task={t} />
        ))}
        {g.tasks.length === 0 && (
          <div className="empty">
            <Gauge size={36} />
            <p>Všechny procesy jsou volné.</p>
            <button className="btn small" onClick={() => go('missions')}>
              Vybrat misi <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>
      <section className="panel inset">
        <PanelTitle icon={ShieldCheck}>Ochrana počítače</PanelTitle>
        <p>
          Firewall úrovně {g.upgrades.firewall} zastaví stejně silné i slabší útoky. Štít tě na 30 sekund
          ochrání před všemi soupeři.
        </p>
        <button className="btn small" disabled={!!barrier.disabled} onClick={() => act(barrier)}>
          {g.shieldUntil > g.time
            ? 'Štít aktivní · ' + left(g.shieldUntil, g.time)
            : barrier.disabled || 'Aktivovat štít · 4 s'}
        </button>
      </section>
      <section className="panel inset">
        <PanelTitle
          icon={Pickaxe}
          extra={<b className="cash">+{money(mining.reduce((v, t) => v + t.level * 2, 0))}/s</b>}
        >
          Těžba
        </PanelTitle>
        {mining.length === 0 && (
          <p>Získej přístup k uzlu a spusť na něm těžbu. Výdělek ti bude chodit dvě minuty.</p>
        )}
        {mining.map((t) => (
          <button key={t.id} className="mining split" onClick={() => open(t.id)}>
            {t.name}
            <span>{left(t.linkUntil, g.time)}</span>
            <b className="cash">+{money(t.level * 2)}/s</b>
          </button>
        ))}
        <button className="text-button" onClick={() => go('network')}>
          Otevřít síť <ArrowRight size={15} />
        </button>
      </section>
    </div>
  )
}
