import { useState } from 'react'
import { AudioLines } from 'lucide-react'
import { Receiver } from './Receiver'
import { Radio, ArrowRight, RadioTower } from 'lucide-react'
import { broadcast, tune } from './frequencies'
import { left, useGame } from './ui'

export function Transmission({ compact = false, inspect }: { compact?: boolean; inspect?: () => void }) {
  const { g, go, commit } = useGame()
  const radio = broadcast(g)
  const [decoding, setDecoding] = useState(false)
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
          <Radio size={15} /> {radio.tuned ? 'Odpojit frekvenci' : 'Naladit zdarma'}
        </button>
        <button className="echo-open" onClick={() => setDecoding(true)}>
          <AudioLines size={15} />
          {g.radioArchive?.lastSlot === radio.slot ? 'Přehrát ozvěnu' : 'Zachytit ozvěnu'}
        </button>
        <button className="text-button" onClick={inspect ?? (() => go('network', 'signal'))}>
          Servery ve čtvrti <ArrowRight size={14} />
        </button>
      </div>
      {decoding && <Receiver key={radio.slot} close={() => setDecoding(false)} />}
    </section>
  )
}
