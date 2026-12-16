import { type CSSProperties, useEffect, useState } from 'react'
import { AudioLines, Check, ChevronRight, Radio, Headphones, Play, VolumeX, ArrowRight } from 'lucide-react'
import { sideband, lockSignal, recordEcho, zones } from './frequencies'
import { tune as tuneMap } from './pulse'
import { letters } from './letters'
import { mailReady } from './street'
import { echoes } from './echoes'
import { scan, silence, signature } from './sound'
import { left, time, Modal, PanelTitle, useGame } from './ui'
import './receiver.css'

function Scope({ offset, drift }: { offset: number; drift: number }) {
  function wave(x: number, phase: number) {
    return Array.from({ length: 321 }, (_, i) => {
      const a = 2 * Math.PI * (((i - 160) / 320) * (4 * Math.pow(2, x / 51)) + phase / 200)
      const y = 54 - 31 * Math.sin(a) - 7 * Math.sin(a * 2)
      return (i === 0 ? 'M' : 'L') + i * 1.5 + ' ' + y.toFixed(2)
    }).join(' ')
  }
  return (
    <svg className="scope" viewBox="0 0 480 108" aria-hidden>
      <path d="M0 54 H480 M240 0 V108" stroke="#78b8b966" />
      <path d={wave(0, 0)} stroke="#f9aa6b" strokeWidth="2" strokeDasharray="5 3" />
      <path className="carrier" d={wave(offset, drift)} stroke="#70ffdc" strokeWidth="1.8" />
    </svg>
  )
}

function Recording({ district }: { district: string }) {
  const { sound, toggleSound, mix } = useGame()
  return (
    <div className="fragment">
      <blockquote>{echoes[district]}</blockquote>
      <button
        className="text-button preview-cue"
        disabled={!mix.fx || !mix.master}
        onClick={() => {
          if (!sound) toggleSound(false)
          signature(zones.indexOf(district))
        }}
      >
        <Play size={13} />
        Přehrát znělku čtvrti
      </button>
    </div>
  )
}

function FollowRecording({ district }: { district: string }) {
  const { g, go, commit } = useGame()
  const zone = zones.indexOf(district)
  if (g.life?.archive.some((h) => letters[h.story].place === district))
    return (
      <button className="text-button" onClick={() => go('city', 'dawn', district)}>
        Použít nahrávku při obnově <ArrowRight size={14} />
      </button>
    )
  if (!mailReady(g) || g.life?.path !== undefined)
    return <small>Po dořešení současného vysílání můžeš nahrávkou otevřít místní příběh.</small>
  const here = letters[g.life?.story ?? 0].place === district
  return (
    <button
      className="text-button"
      data-echo-story
      onClick={() => {
        if (here || commit(tuneMap(g, zone))) go('city', 'street', here ? undefined : 'radio')
      }}
    >
      {here ? 'Pokračovat ve Vysílání' : 'Přeladit mapu a otevřít místní příběh'} <ArrowRight size={14} />
    </button>
  )
}
export function Recordings() {
  const { g } = useGame()
  const rows = g.radioArchive?.recordings
  if (!rows?.length) return null
  return (
    <section className="panel inset collection">
      <PanelTitle icon={AudioLines}>
        Ozvěny města · {rows.length}/{zones.length}
      </PanelTitle>
      {rows.map((r) => (
        <details key={r.district}>
          <summary>
            <ChevronRight size={14} />
            {r.district}
            <time>{time(r.time)}</time>
          </summary>
          <Recording district={r.district} />
          <FollowRecording district={r.district} />
        </details>
      ))}
    </section>
  )
}

function Dial({
  title,
  value,
  delta,
  readout,
  update,
}: {
  title: string
  value: number
  delta: number
  readout: string
  update: (x: number) => void
}) {
  const percent = delta === 0 ? 'Shoda' : Math.max(1, 100 - Math.abs(delta)) + ' %'
  return (
    <label className="tuner">
      <span>{title}</span>
      <strong>{readout}</strong>
      <b className={delta === 0 ? 'cash' : 'amber'}>
        {delta === 0 ? <Check size={14} /> : null}
        {percent}
      </b>
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={value}
        aria-label={title}
        aria-valuetext={readout + ' · ' + percent}
        style={{ '--value': value + '%' } as CSSProperties}
        onChange={(e) => update(e.target.valueAsNumber)}
      />
    </label>
  )
}
export function Receiver({ close }: { close: () => void }) {
  const { g, commit, go, sound, mix, toggleSound } = useGame()
  const s = sideband(g)
  const [dial, setDial] = useState(0),
    [phase, setPhase] = useState(0)
  const { offset, drift, locked } = lockSignal(g, dial, phase)
  const a = Math.abs(offset) <= 2 ? 0 : offset,
    b = Math.abs(drift) <= 3 ? 0 : drift
  const listen = sound && !!mix.master && !!mix.fx && !s.captured
  useEffect(() => {
    if (listen) scan(Math.tanh(a / 29), Math.tanh(b / 33))
    else silence()
  }, [listen, a, b])
  useEffect(() => () => silence(), [])
  function save() {
    if (commit(recordEcho(g, s.slot, dial, phase))) signature(s.zone)
  }
  return (
    <Modal title="Ozvěny města" onClose={close} className="echo-modal">
      <div className="echo-id">
        <Radio size={16} />
        Ozvěny města · {left(s.until, g.time)}
      </div>
      <h2>{s.district}</h2>
      {g.threat && (
        <button className="rust text-button" onClick={close}>
          Hrozí útok za {left(g.threat.at, g.time)} · Zpět k obraně
        </button>
      )}
      {s.captured ? (
        <div className="echo-saved">
          <strong className="cash">
            <Check size={17} />
            Uloženo do logu · +1 vzorek
          </strong>
          <Recording district={s.district} />
          <FollowRecording district={s.district} />
          <p>
            {s.category.title} můžeš využít při výzkumu nebo prodat na burze. Další ozvěna přijde za{' '}
            {left(s.until, g.time)}.
          </p>
          <div className="split">
            <button className="btn small" onClick={() => go('market', s.category.id)}>
              Na burzu <ArrowRight size={15} />
            </button>
            <button className="text-button" onClick={() => go('log')}>
              Archiv ozvěn
            </button>
          </div>
        </div>
      ) : (
        <>
          <p>
            Srovnej plnou vlnu s přerušovanou. Hledej shodu u obou posuvníků. Když se trefíš, šum ustoupí a
            tóny splynou.
          </p>
          <Scope offset={a} drift={b} />
          <div className="tuning">
            <Dial
              title="Frekvence"
              value={dial}
              delta={a}
              readout={(88 + dial * 0.2).toFixed(1).replace('.', ',') + ' MHz'}
              update={setDial}
            />
            <Dial
              title="Fáze"
              value={phase}
              delta={b}
              readout={Math.round(phase * 1.8) + '°'}
              update={setPhase}
            />
          </div>
          <div className="echo-action">
            <span>Vzorek · {s.category.title}</span>
            <button className="text-button" onClick={() => toggleSound(false)}>
              {sound ? <Headphones size={14} /> : <VolumeX size={14} />}
              {sound ? 'Ztišit' : 'Zapnout zvuk'}
            </button>
          </div>
          <button className="btn capture" disabled={!locked} onClick={save}>
            <AudioLines size={17} />
            {locked ? 'Uložit ozvěnu' : 'Hledám shodu'}
          </button>
          {sound && (!mix.master || !mix.fx) && <p>Poslech je ztlumený. V pultu zesil Celkem a Události.</p>}
        </>
      )}
    </Modal>
  )
}
