import { useEffect, useRef, type CSSProperties } from 'react'
import {
  AudioLines,
  Radio,
  Volume2,
  VolumeX,
  Headphones,
  Speaker,
  CloudRain,
  Crosshair,
  Activity,
  Keyboard,
  Play,
} from 'lucide-react'
import { channels, standard, type Mix, meter, play } from './sound'
import { type Cue } from './fx'
import { moodOf } from './soundEvents'
import { stations } from './score'
import { PanelTitle, useGame } from './ui'

const tracks = {
  master: { Icon: Speaker, name: 'Celkem' },
  music: { Icon: AudioLines, name: 'Hudba' },
  city: { Icon: CloudRain, name: 'Město' },
  fx: { Icon: Crosshair, name: 'Události' },
  ui: { Icon: Keyboard, name: 'Ovládání' },
}
const mixes: [string, Mix][] = [
  ['Studio', standard],
  ['Noční déšť', { master: 67, music: 36, city: 87, fx: 65, ui: 29 }],
  ['Soustředění', { master: 75, music: 38, city: 23, fx: 94, ui: 0 }],
]
const cues: [Cue, string][] = [
  ['breach', 'Přístup'],
  ['download', 'Data'],
  ['threat', 'Útok'],
  ['safe', 'Odražení'],
  ['hot', 'Přehřátí'],
  ['tune', 'Rádio'],
]

// Log-spaced FFT buckets, with a slowly falling peak marker per band.
function Spectrum() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!,
      c = el.getContext('2d')
    if (!c) return
    let id = 0,
      previous = -300
    const peak = new Float32Array(54),
      data = new Uint8Array(1024)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    function paint(now: number) {
      id = requestAnimationFrame(paint)
      if (now - previous < (reduce.matches ? 500 : 42)) return
      previous = now
      const node = meter()
      if (node) node.getByteFrequencyData(data)
      else data.fill(0)
      const { width: w, height: h } = el
      c!.clearRect(0, 0, w, h)
      const step = w / peak.length
      for (let i = 0; i < peak.length; i++) {
        const bin = (i: number) => Math.floor(1.6 * Math.pow(370, i / peak.length))
        let max = 0
        for (let b = bin(i); b < Math.max(bin(i) + 1, bin(i + 1)); b++) max = Math.max(max, data[b])
        const level = max / 255
        peak[i] = node ? Math.max(peak[i] - 0.033, level) : 0
        c!.fillStyle = 'rgba(119,217,208,' + (0.18 + level * 0.68) + ')'
        c!.fillRect(i * step, h - 3, step - 4, -Math.max(3, level * (h - 12)))
        if (peak[i] > 0.02) {
          c!.fillStyle = i < 35 ? '#d4fff8' : '#ffaf7c'
          c!.fillRect(i * step, h - 8 - peak[i] * (h - 12), step - 4, 3)
        }
      }
    }
    paint(0)
    return () => cancelAnimationFrame(id)
  }, [])
  return <canvas aria-hidden ref={canvas} width="864" height="172" />
}

export function AudioPanel() {
  const { g, mix, setMix, sound, toggleSound } = useGame()
  const mood = moodOf(g)
  const live = sound && !!mix.master
  const audible = live && meter()
  return (
    <section className="panel inset studio">
      <PanelTitle
        icon={Headphones}
        extra={
          <button
            className="audio-toggle mixer-switch"
            role="switch"
            aria-checked={sound}
            aria-label="Zvuk hry"
            onClick={() => toggleSound()}
          >
            {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
            {sound ? 'Ztišit' : 'Zapnout zvuk'} <kbd>M</kbd>
          </button>
        }
      >
        Zvukový pult
      </PanelTitle>
      <div className="studio-grid">
        <div className="receiver" data-station={mood}>
          <div className="station-code">
            <Radio size={15} /> GL / 07 <b>{!live ? 'VYPNUTO' : !audible ? 'KLIKNI PRO POSLECH' : 'ŽIVĚ'}</b>
          </div>
          <h3>{stations[mood]}</h3>
          <span>
            {mood === 'alarm' ? 'Ohrožení' : mood === 'shelter' ? 'Pod ochranou' : 'Noční město'} · 76 BPM
          </span>
          <Spectrum />
          <div className="frequencies" aria-hidden>
            <span>40 Hz</span>
            <span>250</span>
            <span>1k</span>
            <span>4k</span>
            <span>12k</span>
          </div>
        </div>
        <div className="strips">
          {channels.map((id) => {
            const { name, Icon } = tracks[id]
            return (
              <label className="fader" key={id}>
                <Icon size={16} />
                {name}
                <input
                  aria-label={name}
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={mix[id]}
                  aria-valuetext={mix[id] + ' %'}
                  style={{ '--value': mix[id] + '%' } as CSSProperties}
                  onChange={(e) => setMix({ ...mix, [id]: e.target.valueAsNumber })}
                />
                <output>{mix[id]} %</output>
              </label>
            )
          })}
          <div className="presets">
            {mixes.map(([title, preset]) => (
              <button
                key={title}
                aria-pressed={channels.every((id) => mix[id] === preset[id])}
                onClick={() => setMix(preset)}
              >
                {title}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="audition">
        <strong>
          <Activity size={16} />
          Poslech signálů
        </strong>
        {cues.map(([id, label]) => (
          <button
            key={id}
            disabled={!mix.fx || !mix.master}
            className="preview-cue"
            data-sound={id}
            onClick={() => {
              if (!sound) toggleSound(false)
              play(id)
            }}
          >
            <Play size={11} />
            {label}
          </button>
        ))}
      </div>
      <p>
        {!mix.fx || !mix.master
          ? 'Pro poslech signálů zesil Celkem a Události.'
          : !sound
            ? 'Poslechem signálu zapneš i zvuk hry. Hlasitosti si můžeš upravit předem.'
            : 'Hudba reaguje na stav sítě. Šest sekund před nechráněným útokem uslyšíš poslední varování.'}
      </p>
    </section>
  )
}
