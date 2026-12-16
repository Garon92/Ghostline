import { insider, readMove } from './rivals'
import { preferredCategory } from './exchange'
import { crews } from './depth'
import { Memory } from './Memory'
import { relationText, sentiment } from './memories'
import { Favors } from './Contacts'
import { ClanTag } from './Clans.tsx'
import { Select } from './Select'
import { useState, useEffect, type ReactNode } from 'react'
import {
  ArrowRight,
  ChevronRight,
  Crosshair,
  Handshake,
  Radio,
  Server,
  Shield,
  Search,
  Star,
  Fingerprint,
  Swords,
  Zap,
} from 'lucide-react'
import {
  challenge,
  duelOffer,
  partner,
  partnerOffer,
  play,
  ranking,
  moves,
  type Move,
  type Bot,
  type Game,
  type PactTerm,
} from './game'
import { Avatar, Modal, left, money, normalize, num, pct, useGame } from './ui'

function relation(g: Game, b: Bot) {
  if (g.ally?.botId === b.id) return 'Spojenec'
  if (g.threat?.botId === b.id) return 'Útočí'
  if (g.duel?.botId === b.id) return 'Souboj'
  if (b.grudge) return 'Nepřítel'
  return relationText(g, b.id)
}
const moveIcons = { strike: Crosshair, guard: Shield, feint: Zap }
const moveName = (m: Move) => moves.find((x) => x.id === m)!.title

function Tactics({ b }: { b: Bot }) {
  const { g, commit } = useGame()
  const duel = g.duel!
  function choose(move: Move) {
    commit(play(g, move))
  }
  useEffect(() => {
    function hotkey(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        !(e.key === '1' || e.key === '2' || e.key === '3')
      )
        return
      e.preventDefault()
      choose(moves[Number(e.key) - 1].id)
    }
    window.addEventListener('keydown', hotkey)
    return () => window.removeEventListener('keydown', hotkey)
  })
  const last = duel.rounds.at(-1)
  const contact = insider(g, b.id)
  const round = duel.rounds.length
  return (
    <div className="tactics">
      <div className="clockline">
        <b>Souboj / kolo {duel.rounds.length + 1} z 7</b>
        <span>{left(duel.until, g.time)}</span>
      </div>
      <div className="track">
        <i style={{ width: pct((duel.until - g.time) / duel.duration) }} />
      </div>
      <div className="versus">
        <div>
          <Avatar />
          <b>{g.name}</b>
        </div>
        <div>
          <strong>
            {duel.yours} : {duel.theirs}
          </strong>
          <small>Do 3 bodů</small>
        </div>
        <div>
          <Avatar id={b.id} />
          <b>{b.name}</b>
        </div>
      </div>
      <div className="intel" aria-live="polite">
        {last ? (
          <div className={last.point > 0 ? 'cash' : last.point < 0 ? 'rust' : 'muted'}>
            {moveName(last.you)} × {moveName(last.rival)} ·{' '}
            {last.point > 0 ? 'Bod pro tebe' : last.point < 0 ? 'Bod pro soupeře' : 'Remíza'}
          </div>
        ) : (
          <div>Soupeř si pamatuje tvoje tahy i v odvetě.</div>
        )}
        <b>{duel.hint}</b>
        {contact && (
          <button
            className="text-button"
            data-spot={contact.id}
            onClick={() => commit(readMove(g, contact.id, round))}
          >
            {contact.name} zná soupeře · odhalit tento tah za 1 krytí
          </button>
        )}
      </div>
      <div className="move-grid">
        {moves.map((m, i) => {
          const Icon = moveIcons[m.id]
          return (
            <button key={m.id} data-move={m.id} onClick={() => choose(m.id)} title={m.description}>
              <kbd>{i + 1}</kbd>
              <Icon size={24} />
              <b>{m.title}</b>
              <small>Porazí {moveName(m.beats).toLowerCase()}</small>
            </button>
          )
        })}
      </div>
      <p>
        Po sedmi kolech vyhrává vyšší skóre. Při shodě se sázka vrací. Po vypršení času přijdeš o{' '}
        {money(duel.stake)}.
      </p>
      <div className="rounds">
        {duel.rounds.map((r, i) => (
          <span key={i} className={r.point === 1 ? 'cash' : r.point === -1 ? 'rust' : 'muted'}>
            {i + 1} / {moveName(r.you)} × {moveName(r.rival)}{' '}
            <b>{r.point > 0 ? '+1' : r.point < 0 ? '−1' : '='}</b>
          </span>
        ))}
      </div>
    </div>
  )
}

function RivalOptions({ b }: { b: Bot }) {
  const { g, open, commit, go } = useGame()
  const contact = preferredCategory(g, b.id)
  const joint = crews(g).find((c) => c.id === b.id)
  const rival = g.bots.find((w) => w.id === g.pulse?.rifts[b.id])
  const [term, setTerm] = useState<PactTerm>(120)
  const pact = partnerOffer(g, b.id, term)
  const duel = duelOffer(g, b.id)
  const reader = insider(g, b.id)
  const allied = g.ally?.botId === b.id
  const held = g.targets.find((t) => t.id === b.holding)
  const last = g.lastDuel?.botId === b.id ? g.lastDuel : null
  const released =
    last?.result === 'win' && g.targets.find((t) => t.id === last.holding && (t.freeUntil ?? 0) > g.time)
  return (
    <>
      {last && (
        <section
          className={
            'settled ' + (last.result === 'win' ? 'cash' : last.result === 'draw' ? 'steel' : 'rust')
          }
          role="status"
        >
          <b>
            {{ win: 'Výhra', loss: 'Prohra', draw: 'Remíza', timeout: 'Čas vypršel' }[last.result]} ·{' '}
            {last.yours} : {last.theirs}
          </b>
          <span>
            {last.result === 'win'
              ? '+' + money(last.money) + ' · +' + last.rep + ' REP'
              : last.result === 'draw'
                ? 'Sázka se vrací'
                : '−' + money(last.stake)}
          </span>
        </section>
      )}
      {released && (
        <button className="held cash" onClick={() => open(released.id)}>
          <Server size={16} /> Uvolněno · {released.name} · {left(released.freeUntil!, g.time)}
          <ArrowRight size={16} />
        </button>
      )}
      <p>
        {b.personality} {b.strategy}
      </p>
      <ClanTag b={b} />
      <Memory b={b} />
      <div className="pc-links">
        {rival && (
          <button onClick={() => open(rival.id)}>
            Spor s {rival.name} <ArrowRight size={13} />
          </button>
        )}
        <button onClick={() => go('market', contact.id, b.id)}>
          Domluvit obchod · {contact.id} <ArrowRight size={13} />
        </button>
        {joint && (
          <button onClick={() => go('city', 'grid', joint.site)}>
            Do Propasti ve dvou · {joint.server} <ArrowRight size={13} />
          </button>
        )}
      </div>
      <Favors b={b} />
      <div className="r-stats">
        {(
          [
            ['Útok', b.attack],
            ['Obrana', b.defense],
            ['Rychlost', b.speed],
            ['Zášť', b.grudge],
          ] as const
        ).map(([label, value], i) => (
          <span key={label}>
            {label}{' '}
            <b>
              {value}/{i === 3 ? 4 : 8}
            </b>
            <span className="track">
              <i style={{ width: pct(value / (i === 3 ? 4 : 8)) }} />
            </span>
          </span>
        ))}
      </div>
      {held && (
        <button className={'held ' + (allied ? 'cash' : 'amber')} onClick={() => open(held.id)}>
          <Server size={17} />
          {allied ? 'Přístup přes dohodu' : 'Hlídá'} · {held.name} <small>Úr. {held.level}</small>
          <ArrowRight size={17} />
        </button>
      )}
      <div className="decisions">
        <article className="treaty">
          <h3>
            <Handshake size={18} />
            {allied ? 'Spojenec' : 'Dohoda'}
          </h3>
          <p>
            {pact.benefit} {held && 'Hlídání obejdeš. Potřebuješ dekodér úrovně ' + held.level + '.'}
          </p>
          {allied ? (
            <b className="cash">Zbývá {left(g.ally!.until, g.time)}</b>
          ) : (
            <>
              <div className="terms">
                {([120, 300] as const).map((t) => (
                  <button key={t} aria-pressed={term === t} onClick={() => setTerm(t)}>
                    {t / 60} min
                  </button>
                ))}
              </div>
              <button
                className="btn small ally"
                disabled={!!pact.disabled}
                onClick={() => commit(partner(g, b.id, term), 'Dohoda uzavřena.')}
              >
                Spojit se · {money(pact.cost)}
              </button>
              <small>{pact.disabled || 'Ukončí nepřátelství. Můžeš mít jednoho spojence.'}</small>
            </>
          )}
        </article>
        <article className="contest">
          <h3>
            <Swords size={18} />
            Souboj
          </h3>
          <p>
            Vyhraj {money(duel.money)} a {duel.rep} REP{held ? ' a uvolni server na 3 minuty' : ''}. Při
            prohře přijdeš o sázku.{' '}
            {reader &&
              reader.name + ' zná svého rivala. Během hry ti může za 1 krytí jednou prozradit jeho tah.'}
          </p>
          <b>
            Limit {duel.duration} s · {b.wins} výher / {b.losses} proher
          </b>
          <button
            className="btn small challenge"
            disabled={!!duel.disabled}
            onClick={() => commit(challenge(g, b.id))}
          >
            Vsadit {money(duel.stake)} a hrát
          </button>
          <small>{duel.disabled || 'Do tří bodů. Výhra zvyšuje riziko odvety.'}</small>
        </article>
      </div>
    </>
  )
}
export function HackerDetails({ b, close, children }: { b: Bot; close: () => void; children: ReactNode }) {
  const { g, favorite, favorites } = useGame()
  const pinned = favorites.includes(b.id)
  const duel = g.duel?.botId === b.id
  return (
    <Modal title={b.name} onClose={close} className={'hacker-modal ' + (duel ? 'live-duel' : '')}>
      {duel ? (
        <Tactics b={b} />
      ) : (
        <>
          <div className="rival-intro">
            <Avatar id={b.id} />
            <div>
              <small>Hacker / {relation(g, b)}</small>
              <h2>{b.name}</h2>
              <b>
                {b.style} · Síla {b.power}
              </b>
              <span>
                #{ranking(g).find((r) => r.id === b.id)?.rank} · {num(b.rep)} REP
              </span>
            </div>
            <button
              className={'icon-btn ' + (pinned ? 'amber' : '')}
              onClick={() => favorite(b.id)}
              aria-pressed={pinned}
              aria-label={pinned ? 'Odebrat z oblíbených' : 'Uložit do oblíbených'}
            >
              <Star size={17} fill={pinned ? 'currentColor' : 'none'} />
            </button>
          </div>
          <RivalOptions b={b} />
        </>
      )}
      {children}
    </Modal>
  )
}

export function Hackers() {
  const { g, open, favorites, go } = useGame()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('Všichni')
  const [style, setStyle] = useState('')
  const [order, setOrder] = useState('power')
  const query = normalize(q.trim())
  const held = new Map(g.targets.filter((t) => !t.bot).map((t) => [t.id, t]))
  const list = g.bots
    .filter((b) => {
      const server = held.get(b.holding)
      return (
        (!style || style === b.style) &&
        (!query ||
          normalize([b.name, b.style, b.personality, server?.name, server?.district].join(' ')).includes(
            query,
          )) &&
        (filter === 'Všichni' ||
          (filter === 'Hlídají server'
            ? !!server
            : filter === 'Oblíbení'
              ? favorites.includes(b.id)
              : filter === 'Rivalové'
                ? b.grudge || g.threat?.botId === b.id || sentiment(g, b.id) <= -3
                : filter === 'Souboje'
                  ? b.wins + b.losses > 0
                  : g.ally?.botId === b.id))
      )
    })
    .sort((a, b) =>
      order === 'rep'
        ? b.rep - a.rep
        : order === 'name'
          ? a.name.localeCompare(b.name, 'cs')
          : order === 'anger'
            ? b.grudge - a.grudge
            : a.power - b.power,
    )
  return (
    <div className="stack roster">
      <div className="intel-heading">
        <div>
          <small>
            Kontakty / {list.length} z {g.bots.length}
          </small>
          <h2>Hackeři</h2>
          <p>
            Hlídají servery, obchodují a pamatují si tvoje tahy. Uzavři dohodu pro společný přístup, nebo v
            souboji uvolni jejich servery.
          </p>
        </div>
        <button className="btn subtle" onClick={() => go('ranking')}>
          Žebříček <ArrowRight size={15} />
        </button>
      </div>
      <div className="roster-filters">
        <label className="search">
          <Search size={16} />
          <input
            aria-label="Najít hackera"
            value={q}
            type="search"
            placeholder="Jméno nebo server"
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <Select
          label="Vztah"
          value={filter}
          onChange={setFilter}
          items={['Všichni', 'Hlídají server', 'Oblíbení', 'Rivalové', 'Souboje', 'Spojenec'].map((x) => ({
            value: x,
            label: x,
          }))}
        />
        <Select
          label="Styl hackera"
          value={style}
          onChange={setStyle}
          items={[
            { value: '', label: 'Všechny styly' },
            ...[...new Set(g.bots.map((b) => b.style))].map((x) => ({ value: x, label: x })),
          ]}
        />
        <Select
          label="Pořadí hackerů"
          value={order}
          onChange={setOrder}
          items={[
            { value: 'power', label: 'Podle síly' },
            { value: 'rep', label: 'Podle reputace' },
            { value: 'name', label: 'Podle jména' },
            { value: 'anger', label: 'Nejvyšší zášť' },
          ]}
        />
      </div>
      {g.ally && (
        <button className="alliance-strip" onClick={() => open(g.ally!.botId)}>
          <Radio size={16} />
          Spojenec · {g.bots.find((b) => b.id === g.ally!.botId)?.name} · {left(g.ally.until, g.time)}
          <ChevronRight size={16} />
        </button>
      )}
      <div className="roster-grid">
        {list.map((b) => {
          const state = relation(g, b)
          return (
            <button className="contact" key={b.id} onClick={() => open(b.id)}>
              <Avatar id={b.id} />
              <span>
                <b>
                  {b.name}{' '}
                  {favorites.includes(b.id) && <Star size={12} className="amber" fill="currentColor" />}
                </b>
                <small>
                  {b.style} / Síla {b.power}
                </small>
                <small className="jurisdiction">
                  <Server size={12} />
                  {held.get(b.holding)?.name ?? 'Bez serveru'}
                </small>
              </span>
              <span
                className={
                  state === 'Spojenec' || sentiment(g, b.id) > 0
                    ? 'cash'
                    : state === 'Neutrální'
                      ? 'muted'
                      : 'rust'
                }
              >
                <Fingerprint size={16} />
                {state}
              </span>
            </button>
          )
        })}
      </div>
      {!list.length && <p>Žádný hacker neodpovídá filtrům.</p>}
    </div>
  )
}
