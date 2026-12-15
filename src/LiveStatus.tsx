import { rigModifiers } from './rig'
import { Thermometer, Activity, Fingerprint, Pickaxe, ShieldCheck, Unlock, Zap } from 'lucide-react'
import { defense, income, slots } from './game'
import { left, money, pct, useGame } from './ui'

export function LiveStatus() {
  const { g, go, open } = useGame()
  const next = g.tasks.reduce<(typeof g.tasks)[number] | undefined>(
    (job, t) => (!job || t.end < job.end ? t : job),
    undefined,
  )
  const name = g.targets.find((t) => t.id === next?.targetId)?.name
  const earnings = g.targets.reduce((n, t) => n + (t.linkUntil > g.time ? income(g, t) : 0), 0)
  const access = g.targets.filter((t) => t.accessUntil > g.time)
  return (
    <>
      <button className="live-load" onClick={() => go('processes')} title="Spravovat procesy">
        <Activity size={15} />
        <span>Procesy</span> {g.tasks.length}/{slots(g)}
      </button>
      {next && (
        <button
          className="live-job"
          title={next.title + (name ? ' · ' + name : '')}
          onClick={() => (name ? open(next.targetId) : go('processes'))}
        >
          <b>{name ?? 'Štít'}</b> {left(next.end, g.time)}{' '}
          {!!next.next?.length && <em>+{next.next.length}</em>}
          <i style={{ width: pct((g.time - next.start) / (next.end - next.start)) }} />
        </button>
      )}
      {!!access.length && (
        <button
          className="live-access"
          onClick={() => (access.length === 1 ? open(access[0].id) : go('network', 'access'))}
          title="Otevřený přístup"
        >
          <Unlock size={14} />
          {access.length}
        </button>
      )}
      {earnings > 0 && (
        <button className="live-income cash" onClick={() => go('network', 'mining')} title="Moje těžba">
          <Pickaxe size={14} />+{money(earnings)}/s
        </button>
      )}
      {g.rig && (g.rig.profile !== 'normal' || g.rig.throttled || g.rig.heat >= 80) && (
        <button
          className={'live-thermal ' + (g.rig.heat >= 80 || g.rig.throttled ? 'rust' : 'steel')}
          onClick={() => go('hardware')}
          title="Upravit výkon sestavy"
        >
          <Thermometer size={14} />
          <span>{rigModifiers(g).name} · </span>
          {Math.floor(g.rig.heat)} °C
        </button>
      )}
      <button className="status-firewall" onClick={() => go('software')}>
        <ShieldCheck size={14} />
        {g.shieldUntil > g.time ? 'Štít ' + left(g.shieldUntil, g.time) : 'Firewall ' + defense(g)}
      </button>
      <button
        className={'live-trace ' + (g.trace >= 75 ? 'rust' : '')}
        onClick={() => go('network', 'trace')}
        title="Moje stopy"
      >
        <Fingerprint size={15} />
        <span>Stopa</span>
        {g.trace} %
        <span className="trace-meter">
          <i style={{ width: g.trace + '%' }} />
        </span>
      </button>
      {g.ally && (
        <button className="cash" onClick={() => open(g.ally!.botId)}>
          {g.bots.find((b) => b.id === g.ally!.botId)?.name} · {left(g.ally.until, g.time)}
        </button>
      )}
      {g.lab?.project && (
        <button className="steel" onClick={() => go('software', 'lab')}>
          <Zap size={13} />
          Výzkum · {left(g.lab.project.until, g.time)}
        </button>
      )}
    </>
  )
}
