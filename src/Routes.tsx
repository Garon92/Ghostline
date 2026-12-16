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
import { streets } from './renewal'
import type { Game } from './game'
import './routes.css'

export const places = {
  home: ['Mapa spojů', 'Dohodni se s hackery o příjmu a přístupu k serverům.', Map],
  network: ['Servery', 'Otevři detail nebo označ víc serverů pro společný plán.', Server],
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
  dawn: ['Obnova města', 'Investuj do místních služeb a změň podmínky ve čtvrtích.', Sunrise],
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
export const stops = [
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
] as const
export type Stop = (typeof stops)[number]
const city: Place[] = [...stops]
const terms: [string, string, Place][] = [
  [
    'Spoj',
    'V aktivní čtvrti dostaneš každých 5 s $10, při sdílení každý $5. Spoj tě pustí přes hlídku. Pro vstup ještě potřebuješ dekodér.',
    'home',
  ],
  [
    'Místní podpora',
    'Dokonči příběh ve Vysílání. Místní ti za 1 laskavost zaplatí první stavbu určenou koncem příběhu. Potřebuješ společný spoj s volajícím, jeho utajený záznam nebo nahrávku či předmět z téže čtvrti.',
    'dawn',
  ],
  [
    'Frekvence a ozvěna',
    'Frekvence na serverech mění výnosy a čas úkonů. Uložená ozvěna ti dovolí otevřít místní příběh ve Vysílání a pomůže při obnově čtvrti.',
    'network',
  ],
  [
    'Předmět ze čtvrti',
    'S parťákem ho najdeš v Propasti na poli s diamantem. Dostaneš ho až po návratu. Vystavit nebo vyměnit ho můžeš v Dražbách.',
    'auction',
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
    'Celková stopa',
    'Společné riziko v celé síti. Klesá o bod každé 4 s. Při 100 % ztratíš pětinu peněz z peněženky a těžba na serverech skončí.',
    'network',
  ],
  [
    'Otisk na serveru',
    'Zůstane i po skončení přístupu a při nulové stopě. Smazání otisku uzavře místní přístup a sníží celkovou stopu. Těžba zůstane.',
    'network',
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
  switch (here) {
    case 'network':
      return samples ? ['market', 'Prodat vzorky · ' + samples] : ['software', 'Vylepšit dekodér']
    case 'market':
      return g.exchange?.agreements?.length
        ? ['bank', 'Spravovat úschovy']
        : samples
          ? ['software', 'Vzorky do výzkumu']
          : ['network', 'Získat data']
    case 'bank':
      return ['market', 'Vyjednat obchod']
    case 'processes':
      return ['dispatch', g.dispatch?.enabled ? 'Upravit automatizaci' : 'Zapnout automatizaci']
    case 'hardware':
      return ['processes', 'Vytížení počítače']
    case 'software':
      return ['market', 'Dokoupit vzorky']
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
  // Direct name matches first, then destinations, then incidental mentions.
  function definitions(first: boolean) {
    if (!glossary && !q) return null
    return terms
      .filter(([name, desc]) => (first ? !!q && found(name) : !q || (!found(name) && found(desc))))
      .sort(([x], [y]) => Number(normalize(y) === q) - Number(normalize(x) === q))
      .map(([name, desc, id]) => (
        <button className="index-term" key={name} onClick={() => visit(id)}>
          <span>
            <b>{name}</b>
            <small>{desc}</small>
            <em>{places[id][0]} →</em>
          </span>
        </button>
      ))
  }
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
              {definitions(true)}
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
              {definitions(false)}
              <div className="index-empty">Nic nenalezeno. Zkus kratší výraz nebo jiný název.</div>
            </div>
          </Modal>,
          document.body,
        )}
    </>
  )
}
export function Wayfinding({ page }: { page: Page }) {
  const { g, go } = useGame()
  if (page === 'home' || page === 'city') return null
  const here = page
  const [label, why, Icon] = places[here],
    [target, action] = next(g, here)
  return (
    <div className="pathline">
      <button className="path-back" onClick={() => go('home')} title={streets[g.pulse?.zone ?? 0]}>
        <ArrowLeft size={15} />
        Mapa
      </button>
      <Directory here={here} />
      <div className="path-purpose">
        <b>
          <Icon size={15} />
          {label}
        </b>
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
