import { useState } from 'react'
import {
  Database,
  Contact,
  MessagesSquare,
  ChevronRight,
  ScanEye,
  ChevronDown,
  ShieldCheck,
  HandCoins,
  RadioTower,
} from 'lucide-react'
import type { Target, Bot } from './game.ts'
import { Avatar, left, money, normalize, PanelTitle, time, useGame } from './ui'
import { outreach, projects, streets } from './renewal'
import { quickReply, callFavor, invitationLength, trust, useRecord, type Evidence } from './street.ts'
import { board, you } from './pulse'
import { sentiment } from './memories'
import { rivalsOf } from './clans'
import { factions, letters } from './letters.ts'
import { demand, work, workTitles } from './demand.ts'

export function Rotation() {
  const { g } = useGame()
  const next = work.find((k) => demand(g, k) > 1)
  return next ? (
    <div className="rotation">Různorodá práce · {workTitles[next]} právě vynášejí o 25 % víc.</div>
  ) : null
}
export function Favors({ b, compact }: { b: Bot; compact?: boolean }) {
  const { g, commit, open, go } = useGame()
  const n = trust(g, b.id)
  const grant =
    n &&
    g.life?.archive
      .filter((a) => a.caller === b.id)
      .map((a) => outreach(g, letters[a.story].place))
      .find((q) => q?.ready)
  const peace = (b.truceUntil ?? 0) > g.time
  const t = g.targets.find((t) => t.id === b.holding)
  const cover = g.pulse?.debts[b.id] ?? 0
  const joint = g.pulse
    ? board(g.pulse).links.filter((l) => l.holder === you && l.partner === b.id).length
    : 0
  const records = !compact && g.targets.some((t) => t.witness === b.id && !t.usedRecord && t.visits)
  const rival = cover > 0 && rivalsOf(g, b.id)[0]
  if (!n && !peace && !cover && !records && !joint) return null
  return (
    <div className="file-lead contact-help">
      {(cover > 0 || joint > 0) && (
        <div className="help-line">
          <strong>
            <ShieldCheck size={15} />
            Krytí {cover}/2
          </strong>
          <span>
            {cover
              ? 'Automaticky chrání peněženku nebo spoje. Použitím ubude 1 krytí.'
              : 'Další krytí získáš sdílením spoje.'}
          </span>
          {rival && (
            <button className="text-button" onClick={() => open(rival.id)}>
              V souboji s {rival.name} můžeš za 1 krytí odhalit tah <ChevronRight size={14} />
            </button>
          )}
          {joint > 0 && (
            <button className="text-button" onClick={() => go('home')}>
              <RadioTower size={14} /> Sdílené spoje v aktivní čtvrti · Ty +{money(joint)}/s · {b.name} +
              {money(joint)}/s na obchodování <ChevronRight size={14} />
            </button>
          )}
        </div>
      )}
      {(n > 0 || peace || records || cover > 0) && (
        <div className="help-line">
          <strong>
            <HandCoins size={15} />
            Laskavosti {n}/5
          </strong>
          {peace && <span className="cash">Příměří · {left(b.truceUntil!, g.time)}</span>}
          {n > 0 ? (
            <>
              <span>Vyber pomoc za 1 laskavost od {b.name}.</span>
              <div className="contact-actions">
                <button
                  data-help="shelter"
                  onClick={() => commit(callFavor(g, b.id, 'shelter'), 'Štít prodloužen o 75 s.')}
                >
                  <b>Štít +75 s</b>
                  <span>Proti útokům na peněženku</span>
                </button>
                <button
                  data-help="truce"
                  onClick={() => commit(callFavor(g, b.id, 'truce'), 'Zášť smazána, příměří +10 min.')}
                >
                  <b>Příměří +10 min</b>
                  <span>
                    {g.threat?.botId === b.id
                      ? 'Zastaví právě probíhající útok'
                      : 'Ukončí zášť i útoky od ' + b.name}
                  </span>
                </button>
                {!!grant && (
                  <button onClick={() => go('city', 'dawn', String(streets.indexOf(grant.district)))}>
                    <b>{projects[grant.type].name}</b>
                    <span>{grant.district} · místo platby v dolarech</span>
                  </button>
                )}
                {t && (
                  <button
                    data-help="access"
                    onClick={() => {
                      if (commit(callFavor(g, b.id, 'access'))) open(t.id)
                    }}
                  >
                    <b>
                      {t.name} · +{invitationLength(g) / 60} min
                    </b>
                    <span className={t.level > g.upgrades.decoder ? 'amber' : ''}>
                      Bez hlídky · {t.level > g.upgrades.decoder ? 'chybí ' : ''}dekodér {t.level}
                    </span>
                  </button>
                )}
              </div>
            </>
          ) : (
            !records && <span>Získáš je za odpovědi ve vysílání nebo za utajení záznamu.</span>
          )}
          {records && n < 5 && (
            <button className="text-button" onClick={() => go('city', 'db', b.id)}>
              <Database size={14} /> Utajit záznam · získat laskavost <ChevronRight size={14} />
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
  const score = sentiment(g, b.id)
  const outcome = (delta: number) => 'Vztah ' + score + ' → ' + Math.max(-5, Math.min(5, score + delta))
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
          <p>V záznamu je {b.name}. Můžeš ho využít jen jednou.</p>
          <div className="contact-actions">
            <button data-record="tip" onClick={() => use('tip')}>
              <b>
                {trust(g, b.id) >= 5
                  ? 'Utajit · bez další laskavosti'
                  : 'Utajit · +' + (trust(g, b.id) === 4 ? '1 laskavost' : '2 laskavosti')}
              </b>
              <span>
                {quickReply(g, t) && 'Ihned získáš odpověď ve Vysílání · '}
                {outcome(1)}
                {b.grudge > 0 ? ' · zášť −' + Math.min(2, b.grudge) : ''} · {factions[1].name} + vliv
              </span>
            </button>
            <button data-record="print" onClick={() => use('print')}>
              <b>Zveřejnit · +{30 * t.level} REP</b>
              <span>
                {outcome(-2)} · {factions[0].name} + vliv
              </span>
            </button>
            <button data-record="credit" onClick={() => use('credit')}>
              <b>Prodat · {money(140 * t.level)}</b>
              <span>
                {outcome(-2)} · {factions[2].name} + vliv
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}
export function Records({ contactId }: { contactId?: string }) {
  const { g, open, go } = useGame()
  const contact = g.bots.find((b) => b.id === contactId)
  const [filter, setFilter] = useState(contact?.name ?? ''),
    [unused, setUnused] = useState(!!contact),
    [size, setSize] = useState(12)
  const query = normalize(filter.trim())
  const partners = new Set(g.pulse ? board(g.pulse).links.map((l) => l.partner) : [])
  const contacts = g.bots.filter(
    (b) =>
      (trust(g, b.id) > 0 || !!g.pulse?.debts[b.id] || partners.has(b.id) || (b.truceUntil ?? 0) > g.time) &&
      normalize(b.name).includes(query),
  )
  const visits = g.targets
    .filter(
      (t) =>
        !t.bot &&
        t.visits &&
        (!unused || (!t.usedRecord && t.witness)) &&
        (!contact || filter !== contact.name || t.witness === contact.id) &&
        normalize(
          [t.name, t.ip, t.district, t.specialty, g.bots.find((b) => b.id === t.witness)?.name].join(' '),
        ).includes(query),
    )
    .sort((a, b) => (b.lastVisit ?? 0) - (a.lastVisit ?? 0))
  const [shown, show] = useState(contact ? (visits.find((t) => t.witness === contact.id)?.id ?? '') : '')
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
          Po průniku otevři záznam u jména hackera. Utajení ti získá laskavost, zveřejnění reputaci a prodej
          peníze.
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
                {!t.witness
                  ? 'Navštiv znovu'
                  : (g.bots.find((b) => b.id === t.witness)?.name ?? '') +
                    (t.usedRecord ? ' · Vyřízeno' : ' · Záznam')}
                <ChevronDown size={16} />
              </button>
            </div>
            {shown === t.id && <EvidenceRow t={t} />}
          </div>
        ))}
        {!visits.length &&
          (filter || unused ? (
            <button
              className="text-button cash"
              onClick={() => {
                setFilter('')
                setUnused(false)
              }}
            >
              Žádný záznam · zrušit filtr <ChevronRight size={14} />
            </button>
          ) : (
            <button className="text-button cash" onClick={() => go('network')}>
              Prozkoumat servery <ChevronRight size={14} />
            </button>
          ))}
        {size < visits.length && (
          <button className="btn small" onClick={() => setSize(size + 24)}>
            Další záznamy
          </button>
        )}
      </section>
      <section className="panel inset">
        <PanelTitle icon={Contact}>Kontakty · {contacts.length}</PanelTitle>
        <p>
          {contacts.length
            ? 'Přes jméno otevřeš profil, souboje i nábor do týmu.'
            : 'První laskavost získáš za odpověď ve vysílání, krytí za sdílení spoje.'}
        </p>
        {!contacts.length && (
          <div className="street-buttons">
            <button className="text-button" onClick={() => go('city', 'street')}>
              Vysílání <ChevronRight size={14} />
            </button>
            <button className="text-button" onClick={() => go('home')}>
              Živá síť <ChevronRight size={14} />
            </button>
          </div>
        )}
        <div className="contact-grid">
          {contacts.map((b) => (
            <div key={b.id}>
              <button onClick={() => open(b.id)}>
                <Avatar id={b.id} />
                {b.name}
                <ChevronRight size={14} />
              </button>
              <Favors b={b} compact />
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
