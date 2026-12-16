import { useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronsDown,
  ChevronsUp,
  MapPin,
  MoveRight,
  TrainFront,
} from 'lucide-react'
import { PlatformArt } from './PlatformArt'
import { Directory, places, type Stop } from './Routes'
import { left, money, useGame, type UI } from './ui'
import { mailReady, contact, localBroadcast } from './street'
import { letters } from './letters'
import { outreach, projects, streets, lit } from './renewal'
import { priorities } from './dispatch'
import { yieldRate, board, you } from './pulse'
import { crews } from './depth'
import { salvageLead } from './salvage'
import { recipes } from './logistics'
import { stock } from './exchange'
import { play } from './sound'
import './metro.css'

type Station = Stop | 'home'
const lines: { name: string; color: string; stops: Station[] }[] = [
  { name: 'Kontakty', color: '#69eddb', stops: ['street', 'db', 'clans', 'hall'] },
  { name: 'Provoz', color: '#a6beff', stops: ['drive', 'backbone', 'estate', 'dispatch'] },
  { name: 'Město', color: '#ffad72', stops: ['grid', 'auction', 'dawn', 'home'] },
]
const short: Partial<Record<Station, string>> = {
  dawn: 'Obnova',
  drive: 'Disk',
  backbone: 'Páteř',
  home: 'Mapa',
}
type Jump = [string, string, () => void]
function signals(
  { g, go, open }: UI,
  here: Stop,
  site?: string,
): { info: Record<Station, string>; lit: Station[]; jump: Jump } {
  const p = g.pulse,
    zone = p?.zone ?? 0,
    l = g.life,
    a = g.auction,
    r = g.estate?.run,
    files = g.drive?.files ?? [],
    job = g.drive?.project,
    w = g.backbone?.workshop,
    d = g.dispatch,
    deep = g.deep?.current
  const links = p ? board(p).links.filter((l) => l.holder === you) : []
  const records = g.targets.filter((t) => t.witness && !t.usedRecord && t.visits)
  const ready = mailReady(g),
    party = crews(g)[0]
  const item = g.deep?.result?.artifact
  const builds = w?.bins.reduce((sum, b) => sum + b.quantity, 0) ?? 0
  const local = l?.archive.map((x) => outreach(g, letters[x.story].place)).find((q) => q?.ready)
  const alt = here === 'street' && site ? localBroadcast(g, site) : undefined
  const caller = alt?.caller ?? contact(g)
  const info: Record<Station, string> = {
    street: ready
      ? caller.name + ' na příjmu'
      : l?.returned === letters.length
        ? 'Archiv uzavřen'
        : 'Ozve se za ' + left(l?.until ?? 0, g.time),
    db: records.length
      ? 'Záznamy · ' + records.length
      : l && Object.values(l.favors).some(Boolean)
        ? 'Laskavosti · ' + Object.values(l.favors).reduce((s, n) => s + n, 0)
        : 'Záznamy a laskavosti',
    clans: g.clans ? 'Vlna za ' + left(g.clans.next, g.time) : 'Boj o čtvrti',
    hall: 'Noc ' + (l?.round ?? 1) + ' · ' + (g.role ?? 'Vybrat identitu'),
    drive: job
      ? 'Hotovo za ' + left(job.end, g.time)
      : files.length
        ? 'Programy · ' + files.length
        : 'Programy a studium',
    backbone: builds
      ? 'K vyzvednutí · ' + builds
      : w?.line
        ? 'Dílna · ' + recipes[w.line.kind].name
        : 'Dílna a napájení',
    estate: r ? 'Směna · ' + left(r.end, g.time) : 'Těžba a rozvoz',
    dispatch: d?.enabled ? priorities[d.rule.priority] : 'Plány na pozadí',
    grid: deep ? 'Patro ' + deep.floor.depth : party ? 'Parťák · ' + party.name : 'Výpravy pro kořist',
    auction: a?.lots.length
      ? 'Konec za ' + left(Math.min(...a.lots.map((x) => x.end)), g.time)
      : 'Sady a výměny',
    dawn: local ? 'Podpora · ' + local.caller.name : 'Svítí ' + lit(g) + ' / 29 čtvrtí',
    home: links.length ? 'Tvé spoje · +' + money(yieldRate(p!)) + '/s' : streets[zone],
  }
  const active: Station[] = []
  if (ready) active.push('street')
  if (records.length) active.push('db')
  if (g.clans) active.push('clans')
  if (local) active.push('dawn')
  if (builds) active.push('backbone')
  if (job) active.push('drive')
  if (d?.enabled) active.push('dispatch')
  if (deep || party) active.push('grid')
  if (a?.lots.some((v) => v.proxy)) active.push('auction')
  if (r) active.push('estate')
  function jump(): Jump {
    const area = streets[zone]
    const target = g.targets.find((t) => t.id === l?.destination && (t.invitedUntil ?? 0) > g.time)
    const c = party && salvageLead(g, party.site)
    const source = records.find((t) => t.witness === l?.sender) ?? records[0]
    const name = g.bots.find((b) => b.id === source?.witness)?.name
    const visit: Jump = ['Přes sdílený spoj získáš parťáka na výpravu.', 'Najít spoj', () => go('home')]
    const samples = stock(g)
    const research: Jump = [
      'Ze dvou druhů vzorků vytvoříš modul pro příští výpravu.',
      'Výzkum',
      () => go('software'),
    ]
    if (here === 'street' || here === 'db' || here === 'hall') {
      if (local)
        return [
          local.district + ' · ' + local.caller.name + ' pomůže se stavbou za 1 laskavost.',
          projects[local.type].name,
          () => go('city', 'dawn', String(streets.indexOf(local.district))),
        ]
      if (here !== 'street' && ready)
        return [
          caller.name + ' čeká na tvoji odpověď.',
          letters[l?.story ?? 0].name,
          () => go('city', 'street'),
        ]
      if (target && !target.visits && !ready)
        return [
          'Na serveru ' +
            target.name +
            ' tě čeká pozvání. Platí ještě ' +
            left(target.invitedUntil!, g.time) +
            '.',
          'Otevřít ' + target.name,
          () => open(target.id),
        ]
      if (source && here !== 'db')
        return [
          name + ' má záznam na ' + source.name + '. Utajením získáš laskavosti.',
          'Otevřít záznam',
          () => open(source.id),
        ]
      if (here === 'db')
        return [
          records.length
            ? 'Záznamy získáš při první návštěvě serveru.'
            : 'Na navštívených serverech najdeš jména dalších kontaktů.',
          'Najít server',
          () => go('network'),
        ]
      if (c?.available)
        return [
          c.partner + ' tě může doprovodit pro ' + c.name + ' do ' + c.depth + '. patra.',
          'Propast ve dvou',
          () => go('city', 'grid', c.site),
        ]
      if (here === 'hall')
        return ['Každou noc volby mění podmínky ve městě.', 'Hlasování', () => go('city', 'street')]
      if (target)
        return [
          'Dokud pozvání platí, může tvoje úkony převzít automat.',
          'Využít pozvánky',
          () => go('city', 'dispatch', 'invites'),
        ]
      if (ready)
        return [
          caller.name +
            ' vysílá ze čtvrti ' +
            letters[alt?.story ?? l?.story ?? 0].place +
            '. Podívej se, co už o sobě víte.',
          'Profil · ' + caller.name,
          () => open(caller.id),
        ]
      return [area + ' · Získej společný spoj pro další výpravu.', 'Živá síť', () => go('home')]
    }
    if (here === 'clans')
      return g.clans
        ? [
            'Průniky v místech bojů získají klanu další vliv.',
            'Podpořit automaticky',
            () => go('city', 'dispatch', 'pressure'),
          ]
        : ['Krytí a laskavosti využiješ při vysílání zástupců.', 'Moje kontakty', () => go('city', 'db')]
    if (here === 'drive')
      return files.length
        ? ['Zapojené programy umožní nové recepty v dílně.', 'Páteř a dílna', () => go('city', 'backbone')]
        : ['Po průniku najdeš na serveru program ke zkopírování.', 'Najít server', () => go('network')]
    if (here === 'backbone')
      return builds
        ? ['Hotové výrobky můžeš použít na mapě bez posunu času.', 'Použít na mapě', () => go('home')]
        : links.length || w?.line
          ? [
              'Rozvoz zpřístupní výrobky z dílny ve všech čtvrtích.',
              'Zapnout rozvoz',
              () => go('city', 'estate'),
            ]
          : ['Dílna odebírá signál z tvého vlastního nebo sdíleného spoje.', 'Získat spoj', () => go('home')]
    if (here === 'estate')
      return ['Spuštěná směna může rozvážet vybavení pro mapu.', 'Co vyrobit', () => go('city', 'backbone')]
    if (here === 'dispatch')
      return d?.enabled
        ? ['Automat sdílí volné procesy s ručními úkony.', 'Běžící úkony', () => go('processes')]
        : research
    if (here === 'dawn')
      return [
        ready
          ? 'Dokončením příběhu můžeš získat místní podporu na stavbu.'
          : 'Výsledek příběhu rozhoduje, kterou službu místní zaplatí.',
        'Vysílání',
        () => go('city', 'street'),
      ]
    if (here === 'auction')
      return c?.available
        ? [
            c.district + ' · ' + c.name + ' můžeš také vynést z Propasti.',
            'Vyrazit s ' + c.partner,
            () => go('city', 'grid', c.site),
          ]
        : [
            'Výměnu předmětů usnadní místní nahrávky a přátelé.',
            'Zachytit ozvěnu',
            () => go('network', 'signal'),
          ]
    if (deep)
      return [
        'Výprava zůstane rozehraná, i když odejdeš.',
        'Pokračovat',
        () => document.querySelector('.plunge')?.scrollIntoView({ block: 'start' }),
      ]
    if (item !== undefined && a?.owned[item])
      return [
        'Vynesený předmět můžeš vystavit a posílit svou čtvrť.',
        'Otevřít sbírku',
        () => go('city', 'auction', 'collection'),
      ]
    if (samples) return research
    return party
      ? ['Z výpravy můžeš přinést předmět do sbírky.', 'Dražby', () => go('city', 'auction')]
      : visit
  }
  return { info, lit: active, jump: jump() }
}

export function Metro({ active, item }: { active: Stop; item?: string }) {
  const game = useGame(),
    { g, go } = game
  const [small, collapse] = useState(false)
  const [hover, inspect] = useState<Station>()
  const { info, lit, jump } = signals(game, active, item)
  const line = lines.findIndex((l) => l.stops.includes(active))
  const route = lines[line]
  const [label, why] = places[active]
  const focus = hover && hover !== active ? hover : undefined
  function change(id: Station) {
    inspect(undefined)
    if (id === 'home') go('home')
    else if (id !== active) {
      play('route')
      go('city', id)
    } else document.querySelector('.metro-floor')?.scrollIntoView({ block: 'start' })
  }
  return (
    <section
      className="metro"
      aria-label="Podsvětí"
      style={{ '--rail': route.color } as CSSProperties}
      data-small={small || undefined}
    >
      <div className="metro-panorama">
        <PlatformArt line={line} active={!game.paused && lit.includes(active)} />
        <div className="metro-tools">
          <Directory here={active} />
          <button
            className="metro-compact"
            onClick={() => collapse(!small)}
            aria-expanded={!small}
            aria-label={small ? 'Rozbalit plán' : 'Zmenšit plán'}
          >
            {small ? <ChevronsDown size={16} /> : <ChevronsUp size={16} />}
          </button>
        </div>
        <div className="metro-intro">
          <div className="metro-code">
            <TrainFront size={15} />
            Linka {String.fromCharCode(65 + line)} · {route.name} <i />{' '}
            <span>Noc {String(g.life?.round ?? 1).padStart(2, '0')}</span>
          </div>
          <h2>{label}</h2>
          <p className="path-purpose">{why}</p>
        </div>
      </div>
      <div
        className="metro-routes"
        role="navigation"
        aria-label="Stanice Podsvětí"
        onMouseLeave={() => inspect(undefined)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) inspect(undefined)
        }}
      >
        {lines.map(({ name, color, stops }, j) => (
          <div key={j} className="metro-line" style={{ '--ink': color } as CSSProperties}>
            <div className="metro-line-key">
              <b>{String.fromCharCode(65 + j)}</b>
              <span>{name}</span>
            </div>
            {stops.map((id) => {
              const [title, , Icon] = places[id]
              return (
                <button
                  key={id}
                  className={id === 'home' ? 'path-back' : ''}
                  data-stop={id}
                  aria-current={active === id ? 'page' : undefined}
                  data-ready={lit.includes(id) || undefined}
                  onClick={() => change(id)}
                  onMouseLeave={() => inspect(undefined)}
                  onMouseEnter={() => inspect(id)}
                  onFocus={(e) => e.currentTarget.matches(':focus-visible') && inspect(id)}
                >
                  <i />
                  <Icon size={16} />
                  <span>
                    <b>
                      {short[id] ?? title}
                      {id === 'home' && <ArrowUpRight size={13} />}
                    </b>
                    <small>{info[id]}</small>
                  </span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="metro-next">
        {focus ? (
          <>
            <MapPin size={16} />
            <span>
              <b>{places[focus][0]} · </b>
              {places[focus][1]}
            </span>
            <small>{info[focus]}</small>
          </>
        ) : (
          <>
            <MoveRight size={17} />
            <span>{jump[0]}</span>
            <button data-connect={active} onClick={jump[2]}>
              {jump[1]} <ArrowRight size={14} />
            </button>
          </>
        )}
      </div>
    </section>
  )
}
