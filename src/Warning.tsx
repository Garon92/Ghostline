import { useLayoutEffect, useRef } from 'react'
import { ShieldAlert } from 'lucide-react'
import { coverFor } from './pulse'
import { defense, shield } from './game'
import { activate, blocked, moveFunds, services } from './banking'
import { left, money, useGame } from './ui'
export function Warning() {
  const { g, act, go, commit } = useGame()
  const t = g.threat
  const warning = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = warning.current
    const parent = el?.parentElement
    if (!el || !parent?.classList.contains('content')) return
    const update = () => parent.style.setProperty('--warning-gap', el.offsetHeight + 12 + 'px')
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      observer.disconnect()
      parent.style.removeProperty('--warning-gap')
    }
  }, [!!t])
  if (!t) return null
  const a = shield(g)
  const pending = g.tasks.find((task) => task.op === 'shield' && task.end <= t.at)
  const safe =
    pending ||
    (g.ally && g.ally.until <= t.at ? g.upgrades.firewall : defense(g)) >= t.power ||
    g.shieldUntil > t.at
  const backup = coverFor(g, t.botId)
  const late = g.time + a.duration > t.at
  const ready = !blocked(g, 'bastion')
  return (
    <div ref={warning} role="alert" className={'threat ' + (safe ? 'safe' : '')}>
      <ShieldAlert size={22} />
      <div>
        <b>
          {g.bots.find((b) => b.id === t.botId)?.name} útočí za {left(t.at, g.time)}
        </b>
        <div>
          Síla {t.power} ·{' '}
          {pending
            ? 'Štít se aktivuje včas.'
            : safe
              ? 'Obrana útok zastaví.'
              : backup
                ? backup.name + ' za tebe může zasáhnout. Pokud mu zbude krytí, utratí jedno.'
                : late
                  ? 'Běžný štít už to nestihne.'
                  : a.disabled || 'Peníze v peněžence jsou v ohrožení.'}
        </div>
      </div>
      {!safe && (
        <>
          {!late && !a.disabled && (
            <button className="btn small" onClick={() => act(a)}>
              Štít · {a.duration} s
            </button>
          )}
          {(late || a.disabled) && (
            <button
              className="btn small"
              onClick={() =>
                ready ? commit(activate(g, 'bastion'), 'Okamžitý štít aktivní.') : go('bank', 'bastion')
              }
            >
              {ready ? 'Okamžitý štít · ' + money(services.bastion.cost) : 'Bastion ↗'}
            </button>
          )}
          {g.money > 0 && (
            <button
              className="btn subtle small"
              title="Převést celou peněženku do Centrálu"
              onClick={() => commit(moveFunds(g, 'money', 'bank', g.money), 'Peníze jsou v Centrálu.')}
            >
              Uložit {money(g.money)}
            </button>
          )}
        </>
      )}
    </div>
  )
}
