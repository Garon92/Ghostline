import { Directory } from './Routes'
import { Select } from './Select'
import { broadcast } from './frequencies'
import { MapSupplies } from './Workshop.tsx'
import { preferredCategory, stock } from './exchange'
import { crews } from './depth'
import { localBroadcast, mailReady } from './street'
import { salvageLead } from './salvage'
import { letters } from './letters'
import { localSupport } from './clans'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CornerDownRight,
  Crosshair,
  FastForward,
  Handshake,
  MapPin,
  RadioTower,
  Route,
  Shield,
  ShieldCheck,
  Signal,
  Siren,
  Terminal,
  Waypoints,
  X,
} from 'lucide-react'
import { Avatar, left, money, useGame, time } from './ui'
import { play } from './sound'
import { Nightscape } from './Nightscape'
import { streets, outreach, projects } from './renewal'
import { latest, relationText, sentiment } from './memories'
import {
  accept,
  proposal,
  actorOf,
  board,
  control,
  current,
  edges,
  neighbors,
  options,
  personal,
  playSignal,
  points,
  siteOf,
  tune,
  yieldRate,
  you,
  type Choice,
  type Pulse,
} from './pulse'
import type { Game } from './game'
import './livecity.css'

const glyphs = {
  share: Handshake,
  take: Crosshair,
  rescue: ShieldCheck,
  side: Route,
  keep: Shield,
  decoy: Waypoints,
  pass: FastForward,
}
const sounds = {
  share: 'split',
  take: 'route',
  rescue: 'split',
  side: 'rival',
  keep: 'counter',
  decoy: 'counter',
  pass: 'rival',
} as const
const edge = (a: number, b: number) =>
  'M' + points[a].x + ' ' + points[a].y + ' L' + points[b].x + ' ' + points[b].y
function title(g: Game, id: string) {
  return id === you ? 'Ty' : id ? actorOf(g, id).name : 'Volný'
}
function intent(g: Game, p: Pulse) {
  const b = board(p),
    q = b.plan,
    l = b.links[q.to],
    actor = title(g, q.actor),
    victim = title(g, l.holder),
    where = siteOf(g, l).name
  const from = latest(g, q.actor)
  if (q.accomplice) return actor + ' a ' + title(g, q.accomplice) + ' chtějí zpět ' + where
  if (q.reason === 'feud' && p.rifts[q.actor])
    return actor + ' vyřizuje spor s ' + title(g, p.rifts[q.actor]) + ' · ' + where
  if (q.reason === 'revenge') return actor + ' jde po tvém spoji ' + where
  if (q.reason === 'follow' && from?.subject) return actor + ' tě našel přes ' + from.subject + ' · ' + where
  if (p.debts[q.actor] && l.holder !== you) return actor + ' ti za krytí otevře ' + where
  if (personal(g, q.actor) && l.holder === you) return actor + ' tě poznal · ' + where + ' zůstává'
  if (l.holder === you) return actor + ' míří na tvůj spoj ' + where
  if (l.holder) return actor + ' chce převzít ' + where + ' · drží ' + victim
  return actor + ' míří na ' + where
}
function line(g: Game, p: Pulse, i: number) {
  const b = board(p),
    l = b.links[i],
    a = b.plan,
    here = siteOf(g, l),
    enemy = title(g, a.actor)
  const hit = i === a.to
  const source = latest(g, a.actor)
  if (hit && a.accomplice)
    return (
      'Můj signál sis nechal. Teď jdeme po tvém. ' +
      title(g, a.accomplice) +
      ' bere druhou stranu. Na jedno krytí jsme dva.'
    )
  if (hit && a.reason === 'follow' && source) return source.text + ' Teď mě najdeš u ' + here.name + '.'
  if (hit && a.reason === 'feud' && p.rifts[a.actor])
    return (
      'Ten podraz si pamatuju. ' +
      title(g, p.rifts[a.actor]) +
      ' má pořád podíl na ' +
      here.name +
      '. Chci ho odtud dostat.'
    )
  if (hit && p.debts[a.actor] && l.holder !== you)
    return 'Mám u tebe dluh. Nech mě jednat a tenhle spoj ti otevřu. O příjem se rozdělíme.'
  if (l.holder === you && hit) {
    if (p.debts[a.actor] || personal(g, a.actor)) return 'Poznávám tvoji značku. Nechám ti tenhle spoj.'
    const guard = Object.keys(p.debts).find((k) => p.debts[k] && k !== a.actor)
    return guard
      ? 'Jdu si pro tvůj signál. Slyším tu ještě jeden hlas. Je to ' + title(g, guard) + '?'
      : 'Máš tu dobrý příjem. Buď se rozdělíme, nebo ti ten spoj vezmu.'
  }
  if (l.holder === you)
    return l.partner
      ? 'Na tomhle spoji už jedete spolu. Otevři server nebo vyber jinou střechu.'
      : 'Držíš spoj. Můžeš sem pustit dalšího člověka. Až někdo půjde po tvých spojích, vrátí ti to.'
  if (l.holder && hit) {
    if (l.holder === 'bot-1' && l.site === 'node-49' && !p.moves)
      return 'V prádelně pod konečnou se pořád svítí. Těžím tam přes Endstop. Panther mi chce vzít poslední linku. Podržíš mě? Výnos napůl.'
    return enemy + ' mi jde po signálu. Pomoz mi udržet ' + here.name + ' a příště půjdu krýt já tebe.'
  }
  if (l.holder)
    return 'Držím tuhle linku. Pusť mě k půlce výnosu a máš u mě krytí. Nebo se o ni chceš přetahovat?'
  if (hit) {
    if (personal(g, a.actor) || p.debts[a.actor]) return 'Chytám volný signál. Půjdeme do toho spolu?'
    const offer =
      sentiment(g, a.actor) < 0
        ? 'Po tom, co se stalo, beru celý spoj. Nebo se dnes dohodneme?'
        : 'Pokud máš zájem, rozdělíme se.'
    const opener = {
      Kurýr: 'Mám zásilku a nikdo mi pořád neotvírá. Přehodím ji sem.',
      Lovec: 'Tady se mi každý večer ztrácí cizí stopa. Chci si to místo pohlídat.',
      Těžař: 'Dole v suterénu zbyl kus výkonu. Chci ho zapojit k sobě.',
      Makléř: 'Tudy za pár minut poteče půlka trhu. Zajímá mě tahle trasa.',
      Duelant: 'Dívají se sem lidi z ligy. Kdo z nás tu bude první?',
      Stín: 'Tady je klid. Konečně nějaké místo, kde se dá zmizet.',
      Archivář: 'Našel jsem tu druhou polovinu záznamu. Potřebuju tenhle spoj.',
      Strážce: 'Z druhé strany někdo volá o pomoc. Jdu otevřít průchod.',
    }
    return opener[actorOf(g, a.actor).style] + ' ' + offer
  }
  return 'Nikdo tu zatím nevysílá. Když obsadíš spoj, místní hlídka tě pustí na server.'
}

function Aerial({ p, i, pick }: { p: Pulse; i: number; pick: (n: number) => void }) {
  const { g } = useGame(),
    b = board(p),
    q = b.plan
  const a = points[q.from],
    t = points[q.to]
  const help = personal(g, q.actor) || !!p.debts[q.actor]
  const focus = neighbors(i)
  const cross = b.links[i]
  return (
    <div className="pc-sky" data-friendly={help || undefined}>
      <Nightscape points={points} phase={p.zone} />
      <svg className="pc-routes" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        {edges.map(([n, k]) => (
          <path
            key={n + '-' + k}
            d={edge(n, k)}
            className={
              b.links[n].holder === you && b.links[k].holder === you
                ? 'ours'
                : (n === i || k === i) && focus.includes(i === k ? n : k)
                  ? 'near'
                  : ''
            }
          />
        ))}
        <path className="target-dark" d={edge(q.from, q.to)} />
        <path className="target-line-move" d={edge(q.from, q.to)} />
        <path className="target-pulse" d={edge(q.from, q.to)} pathLength="100" />
      </svg>
      <div
        className="pc-sight"
        style={{ left: a.x * 0.45 + t.x * 0.55 + '%', top: a.y * 0.45 + t.y * 0.55 + '%' }}
      >
        <span style={{ transform: 'rotate(' + Math.atan2(t.y - a.y, t.x - a.x) + 'rad)' }}>
          <ChevronRight size={17} />
        </span>
      </div>
      {b.links.map((l, n) => {
        const person = l.holder
        const server = siteOf(g, l)
        const owner = title(g, l.holder)
        const joint = l.holder === you && l.partner
        const kind =
          l.holder === you ? 'own' : l.holder ? (sentiment(g, l.holder) > 0 ? 'friendly' : 'taken') : 'empty'
        return (
          <button
            key={l.site}
            className="pc-node"
            data-pin={n}
            data-kind={kind}
            aria-label={server.name + ' · ' + owner}
            aria-pressed={i === n}
            data-hit={q.to === n || undefined}
            onClick={() => pick(n)}
            style={{ left: points[n].x + '%', top: points[n].y + '%' }}
          >
            <span className="pc-dot">{person ? <Avatar id={person} /> : <Waypoints size={18} />}</span>
            <span className="pc-label">
              <b>{server.name}</b>
              <small>{joint ? 'Ty + ' + title(g, l.partner!) : owner}</small>
            </span>
          </button>
        )
      })}
      <span aria-hidden className="pc-coord">
        {cross.site.replace('node-', 'N° ')} / {String(Math.floor(3 + g.time / 3600) % 24).padStart(2, '0')}
        {time(g.time).slice(2)}
      </span>
    </div>
  )
}

function Aside({ p }: { p: Pulse }) {
  const { g, commit } = useGame()
  const o = proposal(g, p)
  if (!o) return null
  const serial = p.serial
  return (
    <button
      className="pc-aside"
      data-offer={o.kind}
      onClick={() => {
        if (commit(accept(g, serial, o.id, o.foe, o.to))) play('split')
      }}
    >
      <Avatar id={o.id} />
      <span>
        <b>{title(g, o.id)} · soukromě</b>
        <span>{o.text}</span>
        <strong>
          {o.action} <ArrowRight size={14} />
        </strong>
      </span>
    </button>
  )
}

function Decision({ p, i, choose }: { p: Pulse; i: number; choose: (k: Choice) => void }) {
  const { g, open } = useGame()
  const b = board(p),
    q = b.plan,
    l = b.links[i],
    t = siteOf(g, l)
  const actor =
    i === q.to && (['ambush', 'follow', 'feud'].includes(q.reason) || p.debts[q.actor] || l.holder === you)
      ? q.actor
      : l.holder && l.holder !== you
        ? l.holder
        : i === q.to
          ? q.actor
          : l.partner
  const bname = actor ? actorOf(g, actor) : undefined
  const choices = options(g, p, i)
  const mine = l.holder === you && q.to !== i
  return (
    <div className="pc-decision">
      <div className="pc-info">
        <span>
          <MapPin size={14} />
          {t.name}
        </span>
        {mine ? (
          <small>
            {t.specialty} · Úr. {t.level}
          </small>
        ) : (
          <button className="pc-minor" onClick={() => open(t.id)}>
            Otevřít server · Úr. {t.level} <ArrowUpRight size={14} />
          </button>
        )}
      </div>
      {mine ? (
        <Crossroads p={p} i={i} />
      ) : (
        <div className="pc-message" key={p.serial + '-' + i}>
          {bname ? (
            <button className="pc-author" onClick={() => open(bname.id)}>
              <Avatar id={bname.id} />
              <span>
                <b>
                  {bname.name}
                  <ChevronRight size={14} />
                </b>
                <small>
                  {bname.style} · {relationText(g, bname.id)}
                </small>
              </span>
            </button>
          ) : (
            <b className="pc-loc">
              <RadioTower size={20} />
              {l.holder === you ? 'Tvoje linka' : 'Volný kanál'}
            </b>
          )}
          <p>{line(g, p, i)}</p>
        </div>
      )}
      {!p.moves && (
        <div className="pc-lesson">
          <Signal size={17} />
          <span>
            <b>Co získáš se spojem?</b> Příjem a průchod přes hlídku serveru. Sdílením získáš i parťáka na
            výpravy.
          </span>
        </div>
      )}
      {(q.to === i || mine) && <Aside p={p} />}
      {q.to !== i && choices.length > 0 && (
        <div className="pc-lesson">
          <CornerDownRight size={16} />
          <span>
            Pokud zasáhneš tady, {title(g, q.actor)} mezitím provede tah u {siteOf(g, b.links[q.to]).name}.
            {choices.some((x) => x.kind === 'decoy') ? ' Odklonění výpadu je výjimka.' : ''}
          </span>
        </div>
      )}
      {!!choices.length && (
        <div className="pc-choices">
          {choices
            .filter((x) => x.kind !== 'pass')
            .map((x, j) => {
              const Icon = glyphs[x.kind]
              return (
                <button
                  className="pc-choice"
                  data-play={x.kind}
                  data-first={!j || undefined}
                  key={x.kind}
                  onClick={() => choose(x.kind)}
                >
                  <Icon size={18} />
                  <span>
                    <b>{x.title}</b>
                    <small>{x.reason}</small>
                  </span>
                  {x.cash > 0 ? (
                    <strong>
                      +{money(x.cash)}
                      <small>+{x.rep} REP</small>
                    </strong>
                  ) : (
                    <ChevronRight size={15} />
                  )}
                </button>
              )
            })}
        </div>
      )}
      <MapSupplies i={i} />
    </div>
  )
}
function Chatter({ p }: { p: Pulse }) {
  const { g, open } = useGame(),
    [all, show] = useState(false)
  const last = latest(g),
    r = p.last && p.last.at + 32 > g.time ? p.last : undefined
  const reply = r?.id ? latest(g, r.id) : undefined
  const incoming =
    reply && last && last.at <= r!.at ? reply : last && last.at + 90 > g.time ? last : undefined
  const info = p.notes.find((n) => n.kind !== 'voice' && (!r || n.at >= r.at))
  return (
    <div className="pc-radio">
      <div className="pc-heard" aria-live="polite">
        {incoming ? (
          <button
            className="pc-tx"
            key={incoming.seq}
            data-reaction={incoming.id}
            onClick={() => open(incoming.id)}
          >
            <Avatar id={incoming.id} />
            <span>
              <b>
                {title(g, incoming.id)} <i>{relationText(g, incoming.id)}</i>
              </b>
              <small>{incoming.text}</small>
            </span>
          </button>
        ) : (
          <div className="pc-tx">
            <RadioTower size={21} />
            <span>
              <b>Odposlech</b>
              <small>Vyber spoj na mapě. Reagovat můžeš hned. Když nic neuděláš, hackeři jednají sami.</small>
            </span>
          </div>
        )}
        {(r || info) && (
          <div className="pc-tx pc-report">
            <CornerDownRight size={18} />
            <span>
              <b>
                {r?.text ?? 'V éteru'} {r?.money ? '+' + money(r.money) : ''}
              </b>
              <small>
                {info?.text ??
                  (r?.id && p.debts[r.id]
                    ? 'Krytí můžeš využít při obraně, na mapě i při jednání v klanu.'
                    : r?.id && sentiment(g, r.id) <= -2
                      ? title(g, r.id) + ' tě může následovat až do Propasti.'
                      : 'Klepnutím na portrét otevřeš profil a dohody.')}
              </small>
            </span>
          </div>
        )}
      </div>
      {!!p.notes.length && (
        <button className="pc-history-toggle" onClick={() => show(!all)} aria-expanded={all}>
          {all ? 'Zavřít' : 'Historie'} · {p.notes.length}
        </button>
      )}
      {all && (
        <div className="pc-history">
          {p.notes.map((n, k) => (
            <div className="pc-event" key={k}>
              <time>{time(n.at)}</time>
              {n.text}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Crossroads({ p, i }: { p: Pulse; i: number }) {
  const { g, go, open } = useGame()
  const b = board(p),
    here = b.links[i],
    chosen =
      here.holder === you
        ? here
        : (b.links.find((l) => l.holder === you && l.site === p.last?.site) ??
          b.links.find((l) => l.holder === you && l.partner) ??
          b.links.find((l) => l.holder === you))
  const district = streets[p.zone]
  const feud = b.crew.find((w) => p.rifts[w] && b.crew.includes(p.rifts[w]))
  const ally = chosen?.partner && crews(g).find((c) => c.site === chosen.site)
  const contact =
    chosen?.partner || here.partner || (here.holder && here.holder !== you ? here.holder : b.plan.actor)
  const trade = ally && stock(g, ally.type) > 0 ? ally.type : preferredCategory(g, contact).id
  const chapter = g.life?.archive.find((h) => letters[h.story].place === district)
  const local = chosen && localBroadcast(g, chosen.site)
  const issue = local?.story ?? g.life?.story ?? 0
  const onAir = letters[issue].place === district && mailReady(g)
  const relic = ally ? salvageLead(g, ally.site) : null
  const grant = outreach(g, district)
  const support = localSupport(g, district)
  const inFront = g.clans?.fronts.some((f) => f.district === district)
  const agreement = g.exchange?.agreements?.find((a) => a.dealer === contact)
  if (!chosen && !chapter && !agreement && !inFront) return null
  return (
    <div className="pc-openings" aria-label="Co můžeš dělat se spojem">
      <div className="pc-overview">
        <b>
          {ally && <Avatar id={ally.id} />}{' '}
          {ally ? 'Tvůj parťák · ' + ally.name : chosen ? 'Tvůj spoj · ' + siteOf(g, chosen).name : district}
        </b>
        <span>
          {ally
            ? 'Každý dostává $1/s. ' + ally.name + ' svůj díl používá na burze.'
            : chosen
              ? 'Tvůj spoj tě dostane přes místní hlídku. Můžeš ho zapojit i do výroby.'
              : chapter
                ? letters[chapter.story].endings[chapter.ending]
                : 'Získaný spoj pomůže tvému klanu ve zdejší čtvrti.'}
        </span>
      </div>
      <div className="pc-links pc-uses">
        {chosen && (
          <button data-route="server" onClick={() => open(chosen.site)}>
            <span>
              <b>Otevřít {siteOf(g, chosen).name}</b>
              <small>
                {g.upgrades.decoder < siteOf(g, chosen).level
                  ? 'Potřebuješ dekodér ' + siteOf(g, chosen).level
                  : 'Vstup bez dohody s hlídkou'}
              </small>
            </span>
            <ArrowRight size={14} />
          </button>
        )}
        {ally && (
          <button data-route="dive" onClick={() => go('city', 'grid', ally.site)}>
            <span>
              <b>Propast ve dvou</b>
              <small>
                {relic?.available
                  ? relic.name + ' · ' + relic.depth + '. patro'
                  : 'Získat vzorky · ' + ally.type}
              </small>
            </span>
            <ArrowRight size={14} />
          </button>
        )}
        {onAir && (
          <button data-route="story" onClick={() => go('city', 'street', local?.site)}>
            <span>
              <b>Vysílání · {local?.caller.name ?? title(g, g.life?.caller ?? 'bot-1')}</b>
              <small>{letters[issue].name}</small>
            </span>
            <ArrowRight size={14} />
          </button>
        )}
        {grant?.ready && (
          <button data-route="build" onClick={() => go('city', 'dawn', district)}>
            <span>
              <b>Obnova · {grant.caller.name}</b>
              <small>{projects[grant.type].name} · 1 laskavost</small>
            </span>
            <ArrowRight size={14} />
          </button>
        )}
        {chosen && (
          <button data-route="links" onClick={() => go('city', 'dispatch', 'links')}>
            <span>
              <b>Automatizace</b>
              <small>Využít moje spoje</small>
            </span>
            <ArrowRight size={14} />
          </button>
        )}
        <button data-route="deal" onClick={() => go('market', agreement?.category ?? trade, contact)}>
          <span>
            <b>{agreement ? 'Úschova · ' + left(agreement.due, g.time) : 'Obchod · ' + title(g, contact)}</b>
            <small>{agreement ? 'Podmínky předání' : 'Vyjednat cenu · ' + trade}</small>
          </span>
          <ArrowRight size={14} />
        </button>
        {feud && (
          <button onClick={() => go('city', 'street', 'circle')}>
            <span>
              <b>
                Spor · {title(g, feud)} × {title(g, p.rifts[feud])}
              </b>
              <small>Podpora v Zadní místnosti</small>
            </span>{' '}
            <ArrowRight size={14} />
          </button>
        )}
        {chosen && (
          <button onClick={() => go('city', 'backbone')}>
            <span>
              <b>Dílna Páteře</b>
              <small>Vyrábět vybavení pro mapu</small>
            </span>
            <ArrowRight size={14} />
          </button>
        )}
        {(inFront || p.debts[contact]) && (
          <button onClick={() => go('city', 'clans', contact)}>
            <span>
              <b>Klany</b>
              <small>
                {inFront ? 'Vliv za vlnu +' + support.total : 'Vyslat zástupce · ' + title(g, contact)}
              </small>
            </span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  )
}

export function LiveCity() {
  const { g, commit, open } = useGame()
  const [selected, pin] = useState<number | null>(null)
  const [tips, explain] = useState(false)
  const p = current(g),
    b = board(p),
    q = b.plan,
    serial = p.serial
  const earned =
    p.last && p.last.at + 32 > g.time
      ? b.links.findIndex((l) => l.holder === you && l.site === p.last?.site)
      : -1
  const i = selected ?? (earned >= 0 && b.links[q.to].holder !== you ? earned : q.to)
  const help = personal(g, q.actor) || !!p.debts[q.actor]
  const prev = useRef(serial),
    incoming = useRef(g.memories?.seq)
  useEffect(() => {
    if (prev.current !== serial) {
      if (prev.current < serial) play('incoming')
      prev.current = serial
    }
    if (incoming.current !== g.memories?.seq && g.memories?.seq && p.last?.at !== latest(g)?.at)
      play('incoming')
    incoming.current = g.memories?.seq
  }, [g, serial, g.memories?.seq, p.last?.at])
  function travel(delta: number) {
    const zone = (p.zone + delta + streets.length) % streets.length
    if (commit(tune(g, zone))) {
      pin(null)
      play('retune')
      prev.current = p.serial
    }
  }
  function choose(k: Choice) {
    if (commit(playSignal(g, serial, i, k))) {
      pin(null)
      play(sounds[k])
      prev.current = p.serial
      incoming.current = g.memories?.seq
    }
  }
  const own = control(p)
  const radio = broadcast(g)
  const list = streets.map((label, j) => {
    const links = p.boards[j]?.links
    const held = links?.filter((l) => l.holder === you).length ?? 0
    const joint = links?.find((l) => l.partner)?.partner
    const facts = [
      g.clans?.fronts.some((f) => f.district === label) ? 'Klan' : '',
      radio.district === label ? 'Frekvence' : '',
      joint ? title(g, joint) : '',
      held ? held + '/7' : '',
    ]
      .filter(Boolean)
      .join(' · ')
    return {
      label,
      value: String(j),
      detail: facts || '–',
      searchText: [facts, ...(p.boards[j]?.crew ?? []).map((id) => title(g, id))].join(' '),
    }
  })
  return (
    <section className="pc-live" aria-label="Živá síť">
      <div className="pc-frame">
        <div className="pc-map">
          <div className="pc-mast">
            <div className="pc-zones">
              <button aria-label="Předchozí čtvrť" onClick={() => travel(-1)}>
                <ChevronLeft size={17} />
              </button>
              <div>
                <small>
                  <span>
                    ŽIVÁ SÍŤ <i />
                  </span>{' '}
                  {String(p.zone + 1).padStart(2, '0')} / 29
                </small>
                <h2>
                  <Select
                    label="Přeladit čtvrť"
                    hint="Příjem a průchod přes hlídku platí jen v naladěné čtvrti. Dílna čerpá ze všech spojů."
                    items={list}
                    value={String(p.zone)}
                    onChange={(v) => travel(Number(v) - p.zone)}
                    data-action="district"
                  />
                </h2>
              </div>
              <button aria-label="Další čtvrť" onClick={() => travel(1)}>
                <ChevronRight size={17} />
              </button>
            </div>
            <div className="pc-meter">
              <b>{own} / 7</b>
              <span>tvoje spoje</span>
            </div>
            <div className="pc-meter">
              <b>+{money(yieldRate(p))}/s</b>
              <span>příjem</span>
            </div>
            <button
              className="pc-question"
              onClick={() => explain(!tips)}
              aria-label="Pravidla živé sítě"
              aria-expanded={tips}
            >
              {tips ? <X size={18} /> : <CircleHelp size={18} />}
            </button>
          </div>
          <Aerial
            p={p}
            i={i}
            pick={(n) => {
              pin(n)
              play('choose')
            }}
          />
          <div className="pc-air">
            <div className="pc-crew">
              {b.crew.map((id) => (
                <button
                  key={id}
                  onClick={() => open(id)}
                  data-trust={p.debts[id] ? 'friend' : sentiment(g, id) < 0 ? 'enemy' : ''}
                >
                  <Avatar id={id} />
                  <span>
                    <b>{title(g, id)}</b>
                    <small>{p.debts[id] ? 'Krytí ×' + p.debts[id] : relationText(g, id)}</small>
                  </span>
                </button>
              ))}
            </div>
            <Directory />
            <button
              aria-label="Přejít k příkazové konzoli"
              className="pc-minor pc-console"
              onClick={() => document.getElementById('command')?.focus()}
            >
              <Terminal size={16} /> Konzole
            </button>
          </div>
        </div>
        <div className="pc-channel">
          <button
            className="pc-intent"
            data-goal={q.to}
            data-friendly={help || undefined}
            onClick={() => pin(q.to)}
          >
            {help ? <Handshake size={18} /> : <Siren size={18} />}
            <span>
              {i !== q.to && (
                <small>
                  Reagovat na další tah <ArrowRight size={13} />
                </small>
              )}
              {intent(g, p)}
            </span>
            <strong>za {left(q.due, g.time)}</strong>
          </button>
          {p.last && p.last.at + 32 > g.time && (
            <div className="pc-outcome" role="status">
              {p.last.text} {p.last.money ? '+' + money(p.last.money) : ''}
            </div>
          )}
          <Decision p={p} i={i} choose={choose} />
          <div className="pc-step">
            <button onClick={() => choose('pass')} data-play="pass">
              <FastForward size={15} />
              Nechat tah proběhnout
            </button>
            <small>
              {p.won.includes(p.zone) ? 'Čtvrť získána' : 'Za 4 spoje +' + money(600 * g.upgrades.decoder)}
            </small>
          </div>
        </div>
      </div>
      <Chatter p={p} />
      {!(b.links[i].holder === you && q.to !== i) && <Crossroads p={p} i={i} />}
      {tips && (
        <div className="pc-guide">
          <b>Co se tu děje?</b>
          <p>
            Čtvrti a místní kontakty můžeš vyhledat přes název čtvrti. Přerušovaná čára ukazuje další tah.
            Klepni na bod a rozhodni, komu připadne spoj. Pokud hraješ jinde, ostatní mezitím provedou svůj
            záměr. Tlačítko Nechat tah proběhnout ho vyhodnotí hned. Převzatý spoj ti otevře průchod kolem
            hlídky. Stále potřebuješ dost silný dekodér. Po přeladění se výplaty, tahy a průchod přes hlídku v
            předchozí čtvrti pozastaví. Dílna může dál využívat všechny spoje.
          </p>
          <p>
            Za nový spoj dostaneš jednou odměnu. Vlastní spoj nese $2/s. Při sdílení dostaneš $1/s a stejná
            částka přibude parťákovi na burze. Výplata z aktivní čtvrti se připisuje každých pět sekund. Při
            ztrátě spoje ti zůstane vše, co jsi už získal.
          </p>
          <p>
            Při dělení i záchraně vzniká dluh. Jeden hacker může dlužit až dvě krytí. Krytí může zachránit
            spoj před jedním útočníkem i peněženku při selhání obrany. Když se dlužník sám vydá pro nový spoj,
            může ti místo toho přenechat polovinu. Proti dvojici musíš zasáhnout sám. Přátelé od vztahu +3 tě
            nenapadnou. Soukromá nabídka platí jen do dalšího tahu. Záznamy serverů a dohody umí vztah
            napravit.
          </p>
          <button className="btn small" onClick={() => explain(false)}>
            Rozumím <ArrowRight size={14} />
          </button>
        </div>
      )}
    </section>
  )
}
