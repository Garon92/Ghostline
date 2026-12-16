import { useState } from 'react'
import { Database, Contact, MessagesSquare, ChevronRight, ScanEye, ChevronDown } from 'lucide-react'
import type { Target, Bot } from './game.ts'
import { Avatar, left, money, normalize, PanelTitle, time, useGame } from './ui'
import { callFavor, invitationLength, trust, useRecord, type Evidence } from './street.ts'
import { letters } from './letters.ts'
import { demand, work, workTitles } from './demand.ts'

export function Rotation() {
  const { g } = useGame()
  const next = work.find((k) => demand(g, k) > 1)
  return next ? (
    <div className="rotation">Různorodá práce · {workTitles[next]} právě vynášejí o 25 % víc.</div>
  ) : null
}
export function Favors({ b }: { b: Bot }) {
  const { g, commit, open } = useGame()
  const n = trust(g, b.id)
  const peace = (b.truceUntil ?? 0) > g.time
  const t = g.targets.find((t) => t.id === b.holding)
  if (!n && !peace) return null
  return (
    <div className="file-lead">
      <div className="split">
        <strong>
          {b.name} · Laskavosti {n}/5
        </strong>
        {peace && <span className="cash">Příměří · {left(b.truceUntil!, g.time)}</span>}
      </div>
      {!!n && (
        <div className="street-buttons">
          <button
            className="btn small"
            data-help="shelter"
            onClick={() => commit(callFavor(g, b.id, 'shelter'), 'Krytí prodlouženo o 75 s.')}
          >
            Štít +75 s
          </button>
          <button
            className="btn subtle small"
            data-help="truce"
            onClick={() => commit(callFavor(g, b.id, 'truce'), 'Zášť smazána, příměří +10 min.')}
          >
            Příměří +10 min
          </button>
          {t && (
            <button
              className="btn subtle small"
              data-help="access"
              onClick={() => {
                if (commit(callFavor(g, b.id, 'access'))) open(t.id)
              }}
            >
              {t.name} · Pozvat na {invitationLength(g) / 60} min
            </button>
          )}
        </div>
      )}
    </div>
  )
}
export function EvidenceRow({ t }: { t: Target }) {
  const { g, commit, open, go } = useGame()
  const b = g.bots.find((b) => b.id === t.witness)
  const invited = (t.invitedUntil ?? 0) > g.time
  if (!b || t.bot)
    return invited ? (
      <p className="cash">
        Pozvání platí ještě {left(t.invitedUntil!, g.time)}. Hlídka tě pustí, potřebuješ dekodér úrovně{' '}
        {t.level}.
      </p>
    ) : null
  function use(option: Evidence) {
    if (commit(useRecord(g, t.id, option), g.logs[0]?.text) && option === 'tip') open(t.witness!)
  }
  return (
    <div className="file-lead">
      <div className="split">
        <button onClick={() => open(b.id)}>
          <Avatar id={b.id} />
          {b.name}
          <ChevronRight size={14} />
        </button>
        <button className="text-button" onClick={() => go('city', 'db')}>
          <Database size={14} />
          Databáze
        </button>
      </div>
      {invited && <small className="cash">Pozvánka · {left(t.invitedUntil!, g.time)}</small>}
      {t.usedRecord ? (
        <small>
          Záznam{' '}
          {t.usedRecord === 'tip' ? 'předán kontaktu' : t.usedRecord === 'print' ? 'zveřejněn' : 'prodán'}.
        </small>
      ) : (
        <>
          <p>V protokolu zůstalo jméno. Jednou se můžeš rozhodnout, komu záznam dáš.</p>
          <div className="street-buttons">
            <button
              className="btn small"
              data-record="tip"
              disabled={trust(g, b.id) >= 5}
              onClick={() => use('tip')}
            >
              Krýt · +{Math.min(2, 5 - trust(g, b.id))} laskavosti
            </button>
            <button className="btn subtle small" data-record="print" onClick={() => use('print')}>
              Zveřejnit · +{30 * t.level} REP
            </button>
            <button className="btn subtle small" data-record="credit" onClick={() => use('credit')}>
              Prodat · {money(140 * t.level)}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
export function Records() {
  const { g, open, go } = useGame()
  const [filter, setFilter] = useState(''),
    [unused, setUnused] = useState(false),
    [size, setSize] = useState(12)
  const query = normalize(filter.trim())
  const contacts = g.bots.filter(
    (b) => (trust(g, b.id) > 0 || (b.truceUntil ?? 0) > g.time) && normalize(b.name).includes(query),
  )
  const visits = g.targets
    .filter(
      (t) =>
        !t.bot &&
        t.visits &&
        (!unused || (!t.usedRecord && t.witness)) &&
        normalize(
          [t.name, t.ip, t.district, t.specialty, g.bots.find((b) => b.id === t.witness)?.name].join(' '),
        ).includes(query),
    )
    .sort((a, b) => (b.lastVisit ?? 0) - (a.lastVisit ?? 0))
  const [shown, show] = useState('')
  return (
    <div className="stack">
      <section className="panel inset city-records">
        <PanelTitle icon={ScanEye}>Paměť sítě</PanelTitle>
        <div className="street-buttons">
          <input
            type="search"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value)
              setSize(12)
            }}
            aria-label="Hledat v databázi"
            placeholder="Jméno, server, IP, čtvrť…"
          />
          <button className="btn small subtle" aria-pressed={unused} onClick={() => setUnused(!unused)}>
            {unused ? 'Zobrazit všechny' : 'Jen volné záznamy'}
          </button>
          <span className="mono steel">{visits.length} / 512</span>
        </div>
        <p>
          Po průniku můžeš jednou na každém serveru prodat záznam, zveřejnit ho nebo krýt někoho z města
          výměnou za laskavost.
        </p>
        {visits.slice(0, size).map((t) => (
          <div key={t.id} className="db-line">
            <div className="split">
              <button className="text-button" onClick={() => open(t.id)}>
                {t.name} <ChevronRight size={14} />
              </button>
              <span>{t.district ?? t.ip}</span>
              <button
                onClick={() => show(shown === t.id ? '' : t.id)}
                className={t.usedRecord ? 'steel' : 'cash'}
                disabled={!t.witness}
              >
                {!t.witness ? 'Navštiv znovu' : t.usedRecord ? 'Vyřízeno' : 'Záznam'}
                <ChevronDown size={16} />
              </button>
            </div>
            {shown === t.id && <EvidenceRow t={t} />}
          </div>
        ))}
        {!visits.length && (
          <button className="text-button cash" onClick={() => go('network')}>
            Prozkoumat servery <ChevronRight size={14} />
          </button>
        )}
        {size < visits.length && (
          <button className="btn small" onClick={() => setSize(size + 24)}>
            Další záznamy
          </button>
        )}
      </section>
      <section className="panel inset">
        <PanelTitle icon={Contact}>Laskavosti · {contacts.length}</PanelTitle>
        <p>
          Jedna volba stojí jednu laskavost. Příměří ukončí i rozběhnutou hrozbu od tohoto člověka. Pozvání
          obejde hlídku na jeho serveru, stále potřebuješ dost silný dekodér.
        </p>
        <div className="contact-grid">
          {contacts.map((b) => (
            <div key={b.id}>
              <button onClick={() => open(b.id)}>
                <Avatar id={b.id} />
                {b.name}
                <ChevronRight size={14} />
              </button>
              <Favors b={b} />
            </div>
          ))}
        </div>
      </section>
      {!!g.life?.archive.length && (
        <section className="panel inset">
          <PanelTitle icon={MessagesSquare}>Archiv vysílání</PanelTitle>
          {g.life.archive.map((a, i) => {
            const s = letters[a.story]
            return (
              <details key={i} className="db-line">
                <summary>
                  {g.bots.find((b) => b.id === a.caller)?.name} · {s.name}
                </summary>
                <p>{s.voice}</p>
                <b>{s.lines[a.path]}</b>
                <p>{s.follow[a.path]}</p>
                <b>{s.choices[a.ending]}</b>
                <p>{s.endings[a.ending]}</p>
              </details>
            )
          })}
          <small className="steel mono">Místní čas {time(g.time)}</small>
        </section>
      )}
    </div>
  )
}
