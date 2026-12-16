import { Select } from './Select'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Cable,
  ChevronsDown,
  Compass,
  Cpu,
  Database,
  Gavel,
  HardDrive,
  Handshake,
  Landmark,
  Layers,
  Map,
  MemoryStick,
  RadioTower,
  Search,
  Server,
  Signal,
  Sunrise,
  Trophy,
  Users,
  Workflow,
  X,
} from 'lucide-react'
import { Modal, normalize, useGame, type Page } from './ui'
import { stock } from './exchange'
import { sources } from './logistics'
import { crews } from './depth'
import { streets } from './renewal'
import type { Game } from './game'
import './routes.css'

const places = {
  home: ['Mapa spojů', 'Dohodni se s hackery o příjmu a přístupu k serverům.', Map],
  network: ['Servery', 'Otevři server, získej přístup a stáhni data nebo spusť těžbu.', Server],
  market: ['Burza dat', 'Prodej vzorky za dolary nebo je vyměň za jiné.', Layers],
  bank: ['Banky', 'Ulož peníze do bezpečí a vypořádej dohody.', Landmark],
  auction: ['Dražby', 'Sbírej předměty do sad, které vylepšují práci na serverech.', Gavel],
  hackers: [
    'Hackeři',
    'Najdi konkrétního člověka. Můžeš s ním obchodovat, uzavřít pakt nebo hrát o sázku.',
    Handshake,
  ],
  db: ['Databáze', 'Proměň záznamy ze serverů v laskavosti, peníze nebo reputaci.', Database],
  clans: ['Klany', 'Sestav tým a pošli ho do boje o výnosy z jednotlivých čtvrtí.', Users],
  street: ['Vysílání', 'Odpovědí ovlivníš osud čtvrti a podpoříš jednu ze tří stran ve volbách.', RadioTower],
  grid: [
    'Propast',
    'Projdi branou na pravém okraji. Pro sběr vzorků přizvi parťáka ze sdíleného spoje v aktivní čtvrti. Vztah musí být aspoň 0.',
    ChevronsDown,
  ],
  backbone: ['Páteř a dílna', 'Propoj čtvrti. Ze svých spojů pak vyrábíš vybavení na mapu.', Cable],
  estate: ['Ústředny', 'Rozděl elektřinu mezi pronájem, těžbu BTC a rozvoz výrobků.', Signal],
  drive: ['Disk a studium', 'Ukládej programy ze serverů a kombinuj jejich účinky.', HardDrive],
  dispatch: ['Automatizace', 'Nastav, které servery a úkony má počítač obsluhovat sám.', Workflow],
  processes: ['Procesy', 'Sleduj běžící úkony, těžbu a ochranu počítače.', MemoryStick],
  hardware: ['Hardware', 'Vylepši výkon, chlazení a počet souběžných úkonů.', Cpu],
  software: ['Software a výzkum', 'Vylepši dekodér nebo ze vzorků vyrob modul do počítače.', Layers],
  hall: ['Síň slávy', 'Vyber herní identitu a sleduj výsledky jednotlivých nocí.', Trophy],
  dawn: ['Rozsviť město', 'Investuj do místních služeb a změň podmínky ve čtvrtích.', Sunrise],
  ranking: ['Žebříček', 'Porovnej svoji reputaci s ostatními hackery.', Trophy],
  log: ['Log a nahrávky', 'Najdi výsledek starší akce nebo si pusť uloženou ozvěnu města.', BookOpen],
  guide: ['Nápověda', 'Pravidla, odměny a ovládání jednotlivých částí hry.', BookOpen],
  settings: ['Nastavení', 'Změň portrét, přezdívku a zvuk nebo začni znovu.', Cpu],
} as const
type Place = keyof typeof places
const groups: [string, Place[]][] = [
  ['Získat peníze a data', ['home', 'network', 'grid', 'market', 'bank', 'auction']],
  ['Najít lidi a získat vliv', ['hackers', 'db', 'street', 'clans', 'dawn', 'hall']],
  ['Vylepšit provoz', ['hardware', 'software', 'drive', 'processes', 'dispatch', 'backbone', 'estate']],
  ['Můj profil a historie', ['ranking', 'log', 'guide', 'settings']],
]
const city: Place[] = [
  'street',
  'grid',
  'db',
  'clans',
  'backbone',
  'drive',
  'estate',
  'dispatch',
  'auction',
  'hall',
  'dawn',
]
const terms: [string, string, Place][] = [
  [
    'Spoj',
    'V aktivní čtvrti dostaneš každých 5 s $10, při sdílení každý $5. Spoj tě pustí přes hlídku. Pro vstup ještě potřebuješ dekodér.',
    'home',
  ],
  [
    'Hlídka',
    'Hacker, který hlídá server. Může to být někdo jiný než majitel spoje. Pustí tě po dohodě nebo se spojem v aktivní čtvrti.',
    'network',
  ],
  [
    'Krytí',
    'Za sdílení nebo pomoc ti někdo dluží zásah. Může jednou zachránit spoj či peněženku. Krytí můžeš utratit také v klanu a proti jeho rivalovi.',
    'home',
  ],
  [
    'Laskavost',
    'Získáš ji například za utajení záznamu. Vyměníš ji za příměří, ochranu, přístup nebo rychlejší doručení obchodu.',
    'db',
  ],
  [
    'Vztah a věrnost',
    'Vztah k tobě rozhoduje o přátelství a rivalitě. Věrnost vyjadřuje, jak pevné je místo hackera v klanu.',
    'hackers',
  ],
  [
    'Vzorek dat',
    'Jeden kus z konkrétního oboru. Stáhneš ho ze serveru, získáš zachycením ozvěny či výpravou ve dvojici nebo koupíš. Dá se prodat, směnit nebo použít ve výzkumu.',
    'market',
  ],
  [
    'Program a modul',
    'Program najdeš na serveru a zapojíš na disku. Modul vyzkoumáš ze dvou druhů vzorků v Softwaru. Obojí mění tvoje možnosti.',
    'software',
  ],
  [
    'REP',
    'Body reputace určují pořadí v žebříčku. Získáváš je například na serverech a při pomoci hackerům.',
    'ranking',
  ],
  [
    'Stopa',
    'Při 100 % přijdeš o pětinu peněz v peněžence a zastaví se těžba na serverech. Stopy smažeš i po skončení přístupu.',
    'processes',
  ],
  [
    'BTC',
    'Herní měna z těžby v ústřednách. Má vlastní kurz v dolarech. Zaplatíš s ní i expresní výrobu v dílně.',
    'estate',
  ],
  [
    'Úschova',
    'Peníze a vzorky v přímé dohodě čekají na předání. V bankách si prohlédneš podmínky a zbývající čas.',
    'bank',
  ],
  [
    'Vliv a hlasy',
    'Vliv pomáhá klanu ovládnout čtvrť. Hlasy mění pravidla pro celé město po volbách.',
    'street',
  ],
]
function destination(go: ReturnType<typeof useGame>['go'], id: Place) {
  if (city.includes(id)) go('city', id)
  else go(id as Page)
}
function next(g: Game, here: Place): [Place, string] {
  const samples = stock(g)
  const shared = crews(g)[0]
  switch (here) {
    case 'network':
      return samples ? ['market', 'Prodat vzorky · ' + samples] : ['software', 'Vylepšit dekodér']
    case 'db':
      return g.targets.some((t) => t.witness && !t.usedRecord)
        ? ['hackers', 'Vztahy s kontakty']
        : ['network', 'Získat záznam']
    case 'grid':
      return g.deep?.current
        ? ['home', 'Moje spoje']
        : samples
          ? ['market', 'Nabídnout vzorky · ' + samples]
          : shared
            ? ['software', 'Moduly na výpravu']
            : ['home', 'Najít parťáka']
    case 'street':
      return g.life ? ['db', 'Moje laskavosti'] : ['hall', 'Identity a noční liga']
    case 'clans':
      return ['home', 'Posílit čtvrť spojem']
    case 'drive':
      return ['network', 'Najít program']
    case 'auction':
      return ['log', 'Prohlédnout nahrávky']
    case 'market':
      return g.exchange?.agreements?.length
        ? ['bank', 'Spravovat úschovy']
        : samples
          ? ['software', 'Vzorky do výzkumu']
          : ['network', 'Získat data']
    case 'bank':
      return ['market', 'Vyjednat obchod']
    case 'backbone':
      return sources(g).length ? ['estate', 'Rozvoz z dílny'] : ['home', 'Získat výrobní spoj']
    case 'estate':
      return ['backbone', 'Vyrobit vybavení']
    case 'processes':
      return ['dispatch', g.dispatch?.enabled ? 'Upravit automatizaci' : 'Zapnout automatizaci']
    case 'dispatch':
      return ['processes', 'Běžící úkony']
    case 'hardware':
      return ['processes', 'Vytížení počítače']
    case 'software':
      return ['market', 'Dokoupit vzorky']
    case 'hall':
    case 'dawn':
      return ['street', 'Ovlivnit volby']
    case 'ranking':
      return ['hall', 'Noční liga']
    case 'hackers':
      return ['db', 'Záznamy a laskavosti']
    case 'log':
      return ['network', 'Naladit další ozvěnu']
    default:
      return ['home', 'Živá síť']
  }
}
export function Directory({ here = 'home' }: { here?: Place }) {
  const { go } = useGame()
  const [show, toggle] = useState(false),
    [query, search] = useState(''),
    [glossary, explain] = useState(false)
  const q = normalize(query.trim())
  const found = (text: string) => normalize(text).includes(q)
  function close() {
    toggle(false)
    explain(false)
    search('')
  }
  function visit(id: Place) {
    close()
    if (here !== id) destination(go, id)
  }
  return (
    <>
      <button
        className="index-toggle"
        aria-haspopup="dialog"
        aria-expanded={show}
        onClick={() => toggle(true)}
      >
        <Compass size={17} /> Kde co je
      </button>
      {show &&
        createPortal(
          <Modal title="Kde co je" className="index-panel" onClose={close}>
            <div className="index-title">
              <Compass size={22} />
              <h2>Kde co je</h2>
            </div>
            <div className="index-controls">
              <label>
                <Search size={16} />
                <input
                  aria-label="Najít místo nebo pojem"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                  placeholder="Hledej třeba krytí, program, REP…"
                />
                {query && (
                  <button aria-label="Vyčistit hledání" onClick={() => search('')}>
                    <X size={14} />
                  </button>
                )}
              </label>
              <div>
                <button aria-pressed={!glossary} onClick={() => explain(false)}>
                  Podle činnosti
                </button>
                <button aria-pressed={glossary} onClick={() => explain(true)}>
                  Herní pojmy
                </button>
              </div>
            </div>
            <div className="index-items">
              {(!glossary || q) &&
                groups.map(([group, ids]) => {
                  const choices = ids.filter((id) =>
                    found(group + ' ' + id + ' ' + places[id].slice(0, 2).join(' ')),
                  )
                  return choices.length ? (
                    <section key={group}>
                      <h3>{group}</h3>
                      {choices.map((id) => {
                        const [label, purpose, Icon] = places[id]
                        return (
                          <button
                            data-street={city.includes(id) ? id : undefined}
                            data-place={id}
                            key={id}
                            onClick={() => visit(id)}
                            aria-current={id === here ? 'page' : undefined}
                          >
                            <Icon size={16} />
                            <span>
                              <b>
                                {label} {here === id && <em>Jsi tady</em>}
                              </b>
                              <small>{purpose}</small>
                            </span>
                            <ArrowRight size={13} />
                          </button>
                        )
                      })}
                    </section>
                  ) : null
                })}
              {(glossary || q) &&
                terms
                  .filter(([name, desc]) => found(name + ' ' + desc))
                  .map(([name, desc, id]) => (
                    <button className="index-term" key={name} onClick={() => visit(id)}>
                      <span>
                        <b>{name}</b>
                        <small>{desc}</small>
                        <em>{places[id][0]} →</em>
                      </span>
                    </button>
                  ))}
              <div className="index-empty">Nic nenalezeno. Zkus kratší výraz nebo jiný název.</div>
            </div>
          </Modal>,
          document.body,
        )}
    </>
  )
}
export function Wayfinding({ page, section }: { page: Page; section?: string }) {
  const { g, go } = useGame()
  if (page === 'home') return null
  const here: Place =
    page === 'city' ? (city.includes(section as Place) ? (section as Place) : 'street') : page
  const [label, why, Icon] = places[here],
    [target, action] = next(g, here)
  const hints = [
    'Městské volby',
    'Kořist a vzorky',
    'Záznamy a laskavosti',
    'Boj o čtvrti',
    'Výroba na mapu',
    'Programy',
    'Těžba a rozvoz',
    'Plány na pozadí',
    'Sbírky',
    'Liga a identity',
    'Služby ve čtvrtích',
  ]
  return (
    <div className="pathline">
      <button className="path-back" onClick={() => go('home')} title={streets[g.pulse?.zone ?? 0]}>
        <ArrowLeft size={15} />
        Mapa
      </button>
      <Directory here={here} />
      <div className="path-purpose">
        {page === 'city' ? (
          <Select
            label="Místo v Podsvětí"
            items={city.map((v, i) => ({
              value: v,
              label: places[v][0],
              detail: hints[i],
              searchText: hints[i],
            }))}
            value={here}
            onChange={(v) => go('city', v)}
          />
        ) : (
          <b>
            <Icon size={15} />
            {label}
          </b>
        )}
        <span>{why}</span>
      </div>
      <button
        className="path-next"
        onClick={() => (target === 'bank' ? go('bank', 'escrow') : destination(go, target))}
      >
        {action} <ArrowRight size={15} />
      </button>
    </div>
  )
}
