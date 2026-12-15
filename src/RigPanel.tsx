import { ArrowRight, Check, Fan, Gauge, Moon, SlidersHorizontal, Zap } from 'lucide-react'
import {
  cooling,
  fitCooler,
  limit,
  profileLock,
  profiles,
  readRig,
  resumeAt,
  rigModifiers,
  switchProfile,
  thermal,
  workload,
  type Profile,
  type RigState,
} from './rig'
import { money, PanelTitle, useGame } from './ui'
import './rig.css'

const modes = ['quiet', 'normal', 'boost'] as const
const icons = { quiet: Moon, normal: SlidersHorizontal, boost: Zap }
const percent = (ratio: number) => {
  const change = Math.round((ratio - 1) * 100)
  return change === 0 ? '—' : (change < 0 ? '−' : '+') + Math.abs(change) + ' %'
}
function Delta({ ratio, inverse = false }: { ratio: number; inverse?: boolean }) {
  const good = inverse ? ratio < 1 : ratio > 1
  return <span className={ratio === 1 ? 'muted' : good ? 'cash' : 'rust'}>{percent(ratio)}</span>
}

const angle = (degrees: number) => (degrees - 20) * 3 - 120
const ticks = Array.from({ length: 41 }, (_, i) => 20 + i * 2)
function ThermalDial({ r, load }: { r: RigState; load: number }) {
  const { eta, next } = thermal(r, load)
  const hot = r.throttled || eta !== null
  const trend = Math.abs(next - r.heat) < 0.05 ? 'Stabilní' : next > r.heat ? 'Zahřívání' : 'Chladnutí'
  const reading = Math.floor(r.heat * 10) / 10
  const marker = r.throttled ? resumeAt : limit
  const color = r.throttled ? 'var(--rust)' : hot ? 'var(--amber)' : 'var(--steel)'
  return (
    <div className="rig-thermal">
      <svg
        viewBox="0 0 170 128"
        className="rig-dial"
        role="meter"
        aria-label="Teplota sestavy"
        aria-valuenow={reading}
        aria-valuemin={20}
        aria-valuemax={100}
        aria-valuetext={reading + ' °C'}
      >
        <circle cx="85" cy="76" r="52" fill="#051015" stroke="#26434b" />
        <g transform="translate(85 76)">
          {ticks.map((t) => {
            const ink = t >= limit ? 'var(--rust)' : t >= 80 ? 'var(--amber)' : 'var(--steel)'
            return (
              <g key={t} transform={'rotate(' + angle(t) + ')'}>
                <path
                  d="M0 -68V-57"
                  stroke={ink}
                  strokeWidth="4.3"
                  opacity={t <= reading ? 1 : t >= limit ? 0.6 : 0.19}
                />
                {t % 10 === 0 && <path d="M0 -75V-70" stroke={ink} strokeWidth="1.25" />}
              </g>
            )
          })}
          <path d="M-5 -54H5L0 -47Z" transform={'rotate(' + angle(reading) + ')'} fill={color} />
          <path
            d="M-4 -76H4L0 -68Z"
            transform={'rotate(' + angle(marker) + ')'}
            fill={r.throttled ? 'var(--green)' : 'var(--rust)'}
          />
        </g>
        <g textAnchor="middle">
          <text x="85" y="58" fill="#96b9c3" fontSize="12">
            °C
          </text>
          <text x="85" y="87" fill={color} fontSize="30" fontWeight="650" letterSpacing="-2">
            {reading.toFixed(1).replace('.', ',')}
          </text>
          <text x="85" y="105" fill="#c6dce0" fontSize="11">
            {trend}
          </text>
          <text x="22" y="126" fill="#96b9c3" fontSize="11">
            20
          </text>
          <text x="148" y="126" fill="#96b9c3" fontSize="11">
            100
          </text>
        </g>
      </svg>
      <div className="rig-eta" title="Odhad při stejné zátěži každou sekundu">
        <strong style={{ color }}>
          {r.throttled
            ? 'Obnova za ' + eta + ' s'
            : eta
              ? 'Přehřátí za ' + eta + ' s'
              : 'Rezerva ' + Math.ceil(limit - r.heat) + ' °C'}
        </strong>
        <small>{r.throttled ? 'Návrat při ' + resumeAt + ' °C' : 'Limit ' + limit + ' °C'}</small>
      </div>
    </div>
  )
}

function SpeedProfiles() {
  const { g, commit } = useGame()
  const r = readRig(g)
  const lock = profileLock(g)
  function change(id: Profile) {
    commit(switchProfile(g, id), 'Profil · ' + profiles[id].name)
  }
  return (
    <div className="rig-profiles">
      <div className="rig-columns rig-labels" aria-hidden="true">
        <span>Profil</span>
        <span>Doba</span>
        <span>Stopa</span>
        <span>Těžba</span>
      </div>
      {modes.map((id) => {
        const active = !r.throttled && r.profile === id
        const p = profiles[id],
          Icon = active ? Check : icons[id]
        return (
          <button
            key={id}
            className="rig-columns rig-mode"
            data-profile={id}
            disabled={!!lock || active}
            aria-pressed={active}
            aria-label={p.name}
            aria-description={
              id === 'normal'
                ? 'Výchozí hodnoty'
                : 'Doba ' +
                  percent(p.duration) +
                  ', stopa ' +
                  percent(p.heat) +
                  ', těžba ' +
                  percent(p.income)
            }
            onClick={() => change(id)}
          >
            <span>
              <Icon size={15} />
              {p.name}
            </span>
            <Delta ratio={p.duration} inverse />
            <Delta ratio={p.heat} inverse />
            <Delta ratio={p.income} />
          </button>
        )
      })}
      <small className={lock ? 'rig-lock' : ''}>
        {r.throttled
          ? 'Omezení · doba ' +
            percent(rigModifiers(g).duration) +
            ' · těžba ' +
            percent(rigModifiers(g).income)
          : (lock ?? 'Změny oproti standardu · turbo hřeje víc.')}
      </small>
    </div>
  )
}

// Show a reproducible cooling comparison even while the machine is idle.
// Find the first concurrent workload that can overheat the current cooler.
function turboTest(r: RigState, load: number) {
  const scenario = { ...r, profile: 'boost' as const, heat: 36, throttled: false }
  let count = Math.max(1, load)
  while (count < 6 && !thermal(scenario, count).eta) count++
  const before = thermal(scenario, count).eta
  const after = thermal({ ...scenario, cooler: r.cooler + 1 }, count).eta
  return { count, before, after }
}
function Cooler({ load }: { load: number }) {
  const { g, commit } = useGame()
  const r = readRig(g)
  const part = cooling[r.cooler]
  const current = cooling[r.cooler - 1]?.name ?? 'Základní chladič'
  const test = turboTest(r, load)
  const eta = (s: number | null) => (s === null ? 'stabilní' : s + ' s')
  return (
    <div className="rig-cooling">
      <div className="rig-installed">
        <Fan size={24} />
        <div>
          <small>
            Chlazení · {r.cooler}/{cooling.length}
          </small>
          <strong>{current}</strong>
        </div>
      </div>
      <div
        className="rig-test"
        title="Čas do přehřátí při stálé zátěži od 36 °C. Každý proces i každá těžba přidají jednu jednotku."
      >
        <small>Turbo od 36 °C · zátěž ×{test.count}</small>
        <span>
          {eta(test.before)}
          {part && (
            <>
              <ArrowRight size={14} />
              <b className="cash">{eta(test.after)}</b>
            </>
          )}
        </span>
      </div>
      {part ? (
        <button
          className="btn small rig-fit"
          disabled={part.cost > g.money}
          title={part.cost > g.money ? 'Chybí ' + money(part.cost - g.money) : 'Namontovat chladič'}
          onClick={() => commit(fitCooler(g), part.name + ' je namontovaný.')}
        >
          {part.name} · {money(part.cost)}
        </button>
      ) : (
        <span className="rig-max cash">
          <Check size={16} />
          Nejvyšší úroveň
        </span>
      )}
    </div>
  )
}

export function RigPanel() {
  const { g } = useGame()
  const r = readRig(g)
  const load = workload(g)
  return (
    <section className="panel rig-panel">
      <PanelTitle
        icon={Gauge}
        extra={
          <span className="rig-load" title="Každý proces i každá těžba přidají jednu jednotku zátěže.">
            <span>
              Procesy {g.tasks.length} · Těžba {load - g.tasks.length} ·{' '}
            </span>
            Zátěž ×{load}
          </span>
        }
      >
        Výkon sestavy
      </PanelTitle>
      <div className="rig-controls">
        <ThermalDial r={r} load={load} />
        <SpeedProfiles />
        <Cooler load={load} />
      </div>
    </section>
  )
}
