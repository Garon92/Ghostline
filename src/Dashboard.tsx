import { useState } from 'react'
import {
  Activity,
  ArrowRight,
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
  Gpu,
  UsersRound,
  Terminal,
  Trophy,
  Unlock,
  X,
  type LucideIcon,
} from 'lucide-react'
import { income, upgrades, cancel, ranking, shield, slots, type Task, type Tone } from './game'
import { Avatar, PanelTitle, left, money, num, opText, pct, time, useGame } from './ui'
import { Terminal as Console } from './Terminal'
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
function Featured() {
  const { g, open } = useGame()
  const [position, setPosition] = useState(0)
  const rivals = g.bots.filter((b) => b.power <= g.upgrades.decoder && !b.defeated)
  const bots = rivals.length ? rivals : g.bots
  const next = (n: number) => setPosition((position + n + bots.length) % bots.length)
  return (
    <>
      <Console />
      {g.tasks.length > 0 && (
        <div className="panel running">
          <PanelTitle icon={Activity} to="processes" label="Procesy">
            Probíhá · {g.tasks.length} / {slots(g)}
          </PanelTitle>
          {g.tasks.map((t) => (
            <TaskBar key={t.id} task={t} />
          ))}
        </div>
      )}
      <section className="panel contacts">
        <div className="contacts-title">
          <UsersRound size={17} />
          <span>V dosahu</span>
        </div>
        <button className="icon-btn" aria-label="Předchozí soupeř" onClick={() => next(-1)}>
          <ChevronLeft size={17} />
        </button>
        <div className="people">
          {Array.from({ length: Math.min(bots.length, 6) }, (_, n) => bots[(position + n) % bots.length]).map(
            (b) => (
              <button key={b.id} onClick={() => open(b.id)} title={b.name + ' · ' + b.strategy}>
                <Avatar id={b.id} />
                <span>
                  <b>{b.name}</b>
                  <small>{b.style}</small>
                </span>
              </button>
            ),
          )}
        </div>
        <button className="icon-btn" aria-label="Další soupeř" onClick={() => next(1)}>
          <ChevronRight size={17} />
        </button>
      </section>
    </>
  )
}
export function MapPanel({ expanded = false, visibleIds }: { expanded?: boolean; visibleIds?: string[] }) {
  const { g, open } = useGame()
  return (
    <section className={'panel map-panel ' + (expanded ? 'large-map' : '')}>
      <PanelTitle icon={Globe2} to={expanded ? undefined : 'network'} label="Otevřít síť">
        Mapa sítě
      </PanelTitle>
      <div className="map-box">
        <NetworkMap game={g} onSelect={open} expanded={expanded} visibleIds={visibleIds} />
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
  const stats = upgrades(g)
  const gear = (id: string) => stats.find((u) => u.id === id)!
  const firewall = g.upgrades.firewall
  return (
    <section className="panel system">
      <PanelTitle icon={Monitor} to="hardware" label="Vylepšit">
        Stav systému
      </PanelTitle>
      <div className="meters">
        <Meter
          icon={Cpu}
          label="CPU"
          amount={g.upgrades.cpu / 8}
          hint="Procesor"
          value={gear('cpu').current}
          color="purple"
          action={() => go('hardware')}
        />
        <Meter
          icon={MemoryStick}
          label="RAM"
          amount={g.upgrades.ram / 8}
          hint={'Souběžné procesy · ' + g.tasks.length + '/' + slots(g)}
          value={gear('ram').current + ' · ' + g.tasks.length + '/' + slots(g) + ' procesů'}
          color="blue"
          action={() => go('processes')}
        />
        <Meter
          icon={Gpu}
          label="GPU"
          amount={g.upgrades.gpu / 8}
          hint="Grafická karta a těžba"
          value={gear('gpu').current}
          color="pink"
          action={() => go('hardware')}
        />
        <Meter
          icon={ShieldCheck}
          label="Firewall"
          amount={firewall / 8}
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
        <section className="panel inset stand">
          <div className="split">
            <h2>
              #{me.rank} · {g.name}
            </h2>
            <strong className="purple mono">{num(g.rep)} REP</strong>
          </div>
          <p>
            {me.rank === 1
              ? 'Vedeš žebříček.'
              : 'Na posun o příčku výš potřebuješ ještě ' +
                num(list[me.rank - 2].rep - g.rep + 1) +
                ' REP.'}{' '}
            Kliknutím na soupeře zobrazíš jeho schopnosti a můžeš ho vyzvat na souboj.
          </p>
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
            <p>Počítač je připravený. Můžeš spustit další procesy.</p>
            <button className="btn small" onClick={() => go('network')}>
              Prozkoumat síť <ArrowRight size={16} />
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
          extra={<b className="cash">+{money(mining.reduce((v, t) => v + income(g, t), 0))}/s</b>}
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
            <b className="cash">+{money(income(g, t))}/s</b>
          </button>
        ))}
        <button className="text-button" onClick={() => go('network')}>
          Otevřít síť <ArrowRight size={15} />
        </button>
      </section>
    </div>
  )
}
