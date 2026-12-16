import { ArrowRight, Fingerprint, Radar } from 'lucide-react'
import { serviceEnd } from './banking'
import { exposure } from './dispatch'
import { left, useGame } from './ui'
import { plannedSteps } from './chain'
import type { Target } from './game'
import './trace.css'

export function TraceSummary({ compact = false }: { compact?: boolean }) {
  const { g, go } = useGame()
  const marks = g.targets.filter((t) => !t.bot && t.traced).length
  const mlha = serviceEnd(g, 'mlha')
  const peak = exposure(g)
  const pending = g.tasks.flatMap((t) => {
    const steps = [t, ...(t.next?.length ? plannedSteps(g, t) : [])]
    const up = steps.reduce((n, a) => n + Math.max(a.trace, 0), 0)
    const down = steps.reduce((n, a) => n + Math.max(-a.trace, 0), 0)
    const name = g.targets.find((x) => x.id === t.targetId)?.name
    return name && (up || down) ? [{ id: t.id, name, up, down }] : []
  })
  return (
    <section className="risk-meter" aria-label="Jak funguje stopa">
      <div className="risk-stats">
        <span>
          <Radar size={16} /> Celková stopa <b className={g.trace >= 75 ? 'rust' : 'amber'}>{g.trace} %</b>
        </span>
        <span>
          Rozběhnuté plány <b>+{peak - g.trace} b.</b>
        </span>
        <span>
          Odhad až <b className={peak >= 75 ? 'rust' : 'amber'}>{peak} %</b>
        </span>
      </div>
      <div className="risk-scale">
        <i style={{ width: g.trace + '%' }} />
        <i style={{ width: peak - g.trace + '%' }} />
      </div>
      {pending.length > 0 && (
        <div className="risk-lines">
          {pending.map(({ name, id, up, down }) => (
            <span key={id}>
              {name} {up > 0 && <b>+{up} b.</b>}
              {down > 0 && (
                <em>
                  {up > 0 ? ' · pak ' : ''}až −{down} b.
                </em>
              )}
            </span>
          ))}
        </div>
      )}
      <p>
        Stopa je společná pro celou síť. Klesá o bod každé 4 s
        {mlha > g.time ? ' a díky Mlze ještě o bod za sekundu po dobu ' + left(mlha, g.time) : ''}. Odhad
        přičítá všechny naplánované kroky. Pro jistotu nepočítá s poklesem ani smazáním. Při 100 % přijdeš o
        pětinu peněz v peněžence a zastaví se těžba na serverech.
      </p>
      <p>
        <strong>Otisk</strong> zůstane na jednotlivém serveru i při 0 %. Můžeš ho smazat i po vypršení
        přístupu. Tím snížíš celkovou stopu, zavřeš přístup jen tam a těžba poběží dál.
      </p>
      <div className="risk-links">
        {!compact && (
          <button onClick={() => go('network', 'trace')}>
            <Fingerprint size={15} />
            Moje otisky · {marks}
            <ArrowRight size={14} />
          </button>
        )}
        <button onClick={() => go('bank', 'mlha')}>
          Mlha · Rychlejší pokles <ArrowRight size={14} />
        </button>
      </div>
    </section>
  )
}

export function TraceLocal({ t, drop }: { t: Target; drop: number }) {
  const { g } = useGame()
  const peak = exposure(g)
  return (
    <>
      <details className="local-imprint">
        <summary>
          <span className={g.trace >= 75 ? 'rust' : 'amber'}>
            <Radar size={14} />
            Celková stopa <b>{g.trace} %</b>
          </span>
          <span className={t.traced ? 'amber' : ''}>
            <Fingerprint size={14} />
            {t.traced ? 'Otisk zde' : 'Bez otisku'}
          </span>
          <span>Jak to funguje?</span>
        </summary>
        <p>
          {t.traced ? 'Smazat otisk' : 'Po první akci tu zůstane otisk.'}{' '}
          {t.traced
            ? '· Celková stopa klesne až o ' + drop + ' bodů. Přístup tady skončí, těžba zůstane.'
            : 'Smazáním snížíš celkovou stopu až o ' + drop + ' bodů.'}{' '}
          {peak > g.trace && 'S probíhajícími plány odhad až ' + peak + ' %.'}
        </p>
        <TraceSummary />
      </details>
      {t.traced && (
        <div className="erase-note">
          <b>Po smazání</b>{' '}
          {g.trace === 0
            ? 'stopa zůstane na 0 %'
            : g.trace + ' → ' + Math.max(0, g.trace - drop) + ' % při současné stopě'}
          . Zavře se jen zdejší přístup, těžba zůstane.
        </div>
      )}
    </>
  )
}
