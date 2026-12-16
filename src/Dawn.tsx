import { useState } from 'react'
import { ArrowRight, Sunrise } from 'lucide-react'
import { outreach, buildTogether, buildPrice, lit, projects, rebuildCity, streets } from './renewal'
import { factions, letters } from './letters'
import { sides } from './street'
import { money, PanelTitle, time, useGame } from './ui'
import { Select } from './Select'
import './dawn.css'

function Skyline({ selected }: { selected?: string }) {
  const { g } = useGame()
  return (
    <div className="dawn-art" aria-hidden>
      {streets.map((name, i) => {
        const b = g.renewal?.[name],
          h = 25 + ((i * 37 + i * i * 13) % 58)
        return (
          <span
            key={name}
            data-lit={b !== undefined || undefined}
            style={{
              height: h + '%',
              color: b === undefined ? '#38505a' : factions[b].color,
              outline: name === selected ? '1px solid #fff9' : undefined,
            }}
          >
            <i style={{ width: 30 + ((i * 17) % 55) + '%', height: 4 + ((i * 21) % 18) + '%' }} />
          </span>
        )
      })}
    </div>
  )
}
export function DaybreakLink({ home = false }: { home?: boolean }) {
  const { g, go } = useGame(),
    n = lit(g)
  if (home && !n && g.money < buildPrice(0)) return null
  return (
    <button className="dawn-link" onClick={() => go('city', 'dawn')} data-sky>
      <span>
        <Sunrise size={20} /> <b>{g.dawn ? 'První úsvit' : 'Rozsviť město'}</b>
        <small>{n} / 29 čtvrtí</small>
      </span>
      <Skyline />
      <ArrowRight size={17} />
    </button>
  )
}
export function Dawn({ initialDistrict }: { initialDistrict?: string } = {}) {
  const { g, commit, open, go } = useGame(),
    n = lit(g),
    d = g.dawn
  const initial = streets.find((s, i) => s === initialDistrict || String(i) === initialDistrict)
  const supported = g.life?.archive.map((a) => outreach(g, letters[a.story].place)).find((x) => x?.ready)
  const [district, select] = useState(initial ?? supported?.district ?? streets[g.pulse?.zone ?? 0])
  const sponsor = outreach(g, district)
  const current = g.renewal?.[district],
    cost = current === undefined ? buildPrice(n) : 0
  const win = d ? Math.max(...d.votes) : 0
  const site = g.targets.find((t) => t.district === district)!
  return (
    <section className="panel inset city-dawn">
      <PanelTitle icon={Sunrise} extra={<span className="cash mono">{money(g.money)}</span>}>
        Rozsviť město · {n} / 29
      </PanelTitle>
      <p>
        Můžeš investovat do kterékoli čtvrti. Vyber, co vznikne v jejích prázdných domech. Změna ovlivní všech
        šestnáct místních serverů. Přestavba je zdarma. Až budou svítit všechny, uvidíš první úsvit.
      </p>
      <Skyline selected={district} />
      {d && (
        <div className="dawn-ending">
          <strong>
            První úsvit · {time(d.at)} · {d.founder}
          </strong>
          <p>Jako poslední se rozsvítila čtvrť {d.final}.</p>
          <p>
            {d.votes.filter((v) => v === win).length > 1
              ? 'Ráno město poprvé slyší každý hlas stejně silně. Na nástupišti se někdo otočil a pozdravil tě pravým jménem.'
              : projects[d.votes.indexOf(win)].ending}
          </p>
          <small>{projects.map((a, i) => a.name + ' ' + d.votes[i]).join(' · ')}</small>
        </div>
      )}
      <div className="street-buttons">
        <Select
          label="Čtvrť k obnově"
          value={district}
          onChange={select}
          items={streets.map((s) => ({
            value: s,
            label: s + (g.renewal?.[s] !== undefined ? ' · ' + projects[g.renewal[s]].name : ''),
          }))}
        />
        <button className="text-button" onClick={() => open(site.id)}>
          {site.name} <ArrowRight size={14} />
        </button>
      </div>
      {sponsor && (
        <div className="street-funding" data-supported={sponsor.ready || undefined}>
          <span>
            <b>
              {sponsor.story.name} · {sponsor.caller.name}
            </b>
            {sponsor.proof ??
              'Propoj se s kontaktem ve čtvrti, utaj jeho místní záznam nebo získej místní předmět či nahrávku.'}
            {sponsor.ready
              ? ' Místní zaplatí stavbu, předměty i spoje ti zůstanou.'
              : !sponsor.favors
                ? ' Chybí laskavost od ' + sponsor.caller.name + '.'
                : ''}
          </span>
          {sponsor.ready ? (
            <button
              className="btn small"
              data-build-joint
              onClick={() =>
                commit(
                  buildTogether(g, district, sponsor.caller.id, sponsor.type),
                  projects[sponsor.type].name + ' · místní stavba otevřena',
                )
              }
            >
              {projects[sponsor.type].name} · 1 laskavost <ArrowRight size={15} />
            </button>
          ) : (
            <button className="text-button" onClick={() => go('city', 'db', sponsor.caller.id)}>
              Kontakt · {sponsor.caller.name}
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      )}
      <div className="city-badges">
        {sides.map((i) => (
          <button
            key={i}
            data-build={i}
            disabled={current === i || cost > g.money}
            aria-pressed={i === current}
            onClick={() => commit(rebuildCity(g, district, i, cost), district + ' · ' + projects[i].name)}
          >
            <b style={{ color: factions[i].color }}>{projects[i].name}</b>
            <span>{projects[i].effect}</span>
            <strong>
              {i === current ? 'Aktivní' : cost ? 'Postavit za ' + money(cost) : 'Přestavět zdarma'}
            </strong>
          </button>
        ))}
      </div>
      {cost > g.money && <p>Na stavbu za vlastní peníze ti v peněžence chybí {money(cost - g.money)}.</p>}
      <div className="district-lights">
        {streets.map((s, i) => {
          const a = g.renewal?.[s]
          return (
            <button
              key={s}
              aria-pressed={s === district}
              onClick={() => select(s)}
              style={{ color: a === undefined ? undefined : factions[a].color }}
            >
              {String(i + 1).padStart(2, '0')} · {s}
            </button>
          )
        })}
      </div>
    </section>
  )
}
