import { Radio, ArrowRight, RadioTower } from 'lucide-react'
import { broadcast, tune } from './frequencies'
import { left, useGame } from './ui'

export function Transmission({ compact = false, inspect }: { compact?: boolean; inspect?: () => void }) {
  const { g, go, commit } = useGame()
  const radio = broadcast(g)
  return (
    <section className={'airwave' + (radio.tuned ? ' tuned' : '') + (compact ? ' compact' : '')}>
      <div className="wave-lead">
        <RadioTower size={20} />
        <span>
          <b>{radio.name}</b> · {radio.district}
        </span>
        <time>{left(radio.until, g.time)}</time>
      </div>
      <div className="wave-copy">
        {radio.effect} <span> / {radio.cost}</span>
      </div>
      <div className="wave-actions">
        <button className="listen" aria-pressed={radio.tuned} onClick={() => commit(tune(g, radio.slot))}>
          <Radio size={15} /> {radio.tuned ? 'Odpojit vysílání' : 'Naladit zdarma'}
        </button>
        <button className="text-button" onClick={inspect ?? (() => go('network', 'signal'))}>
          Servery ve čtvrti <ArrowRight size={14} />
        </button>
      </div>
    </section>
  )
}
