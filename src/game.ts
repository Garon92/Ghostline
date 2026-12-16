import { type Pulse, protect, newPulse, tickPulse, witness } from './pulse.ts'
import { type Memories, sentiment } from './memories.ts'
import { type Renewal, payoff } from './renewal.ts'
import { type Echoes, tickEcho, share } from './circle.ts'
import { type BackboneState, tickBackbone, backboneMods } from './backbone.ts'
import { type Charter, lawJob } from './charter.ts'
import { type Role, roleMods } from './roles.ts'
import {
  type CityLife,
  type Evidence,
  accessSeconds,
  nightMods,
  residentPass,
  tickLife,
  traceVisit,
} from './street.ts'
import { type AuctionState, tickAuction, auctionMods } from './auctions.ts'
import { type DispatchState, tickDispatch } from './dispatch.ts'
import { type Underground, admit } from './depth.ts'
import { type Receipt, receipt, demand } from './demand.ts'
import { type DriveState, driveMods, tickDrive } from './drive.ts'
import { type ClanState, clanMods, tickClans, clanJob, sameClan } from './clans.ts'
import { type EstateState, estateMods, tickEstate } from './estate.ts'
import { rigModifiers, tickRig, type RigState } from './rig.ts'
import { modifiers } from './frequencies.ts'
import { continueChain } from './chain.ts'
import { tickLab, activeModule, type LabState } from './lab.ts'
import { tickExchange, type ExchangeState } from './exchange.ts'
import { moveFunds, tickBanking, type BankingState } from './banking.ts'
import {
  type Duel,
  type DuelResult,
  type Move,
  ally,
  claim,
  defense,
  expirePact,
  log,
  operateHolding,
  owner,
  roll,
  settle,
  timestamp,
} from './rivals.ts'
export {
  type Duel,
  type DuelOffer,
  type DuelResult,
  type Move,
  type PartnerOffer,
  type PactTerm,
  challenge,
  defense,
  duelOffer,
  moves,
  owner,
  partner,
  partnerOffer,
  play,
} from './rivals.ts'
import { city, scale } from './catalog.ts'

export type UpgradeId = 'cpu' | 'ram' | 'network' | 'gpu' | 'decoder' | 'firewall' | 'cloak'
export type Op = 'breach' | 'download' | 'drain' | 'link' | 'erase' | 'shield'
export type Tone = 'info' | 'success' | 'warning' | 'danger'
export interface LogEntry {
  id: number
  time: number
  text: string
  tone: Tone
}
export type Specialty = 'Archiv' | 'Trezor' | 'Těžba' | 'Úkryt' | 'Prestiž' | 'Rozcestník'
export interface Target {
  lastVisit?: number
  witness?: string
  usedRecord?: Evidence
  invitedUntil?: number
  freeUntil?: number
  district?: string
  trait?: string
  specialty: Specialty
  visits: number
  downloads: number
  id: string
  name: string
  ip: string
  description: string
  level: number
  /** Absolute times in game seconds; access ends, vault restocks, passive income ends. */
  accessUntil: number
  refillAt: number
  linkUntil: number
  linkFactor?: number
  loot: number
  bot: boolean
  traced: boolean
  downloaded: boolean
}
export interface Bot {
  truceUntil?: number
  id: string
  name: string
  style: Style
  attack: number
  defense: number
  speed: number
  personality: string
  strategy: string
  rep: number
  money: number
  power: number
  nextAt: number
  grudge: number
  holding: string
  wins: number
  losses: number
  memory: Move[]
  defeated: boolean
  retryAt: number
}
export interface Threat {
  botId: string
  at: number
  power: number
}
export interface Task {
  auto?: boolean
  linkFactor?: number
  next?: Op[]
  id: number
  op: Op
  targetId: string
  title: string
  start: number
  end: number
  money: number
  rep: number
  trace: number
}
export interface Game {
  pulse?: Pulse
  memories?: Memories
  rushed?: number
  dawn?: { at: number; founder: string; final: string; votes: number[] }
  renewal?: Renewal
  echoes?: Echoes
  charter?: Charter
  backbone?: BackboneState
  role?: Role
  auction?: AuctionState
  dispatch?: DispatchState
  life?: CityLife
  deep?: Underground
  recentWork?: Receipt[]
  drive?: DriveState
  clans?: ClanState
  estate?: EstateState
  rig?: RigState
  lastPlan?: Op[]
  frequency?: number
  radioArchive?: {
    lastSlot: number
    recordings: { district: string; time: number }[]
    samples: Partial<Record<Specialty, number>>
  }
  soldSamples: Record<string, number>
  version: 3
  seed: number
  serial: number
  time: number
  name: string
  ip: string
  money: number
  bank: number
  rep: number
  trace: number
  upgrades: Record<UpgradeId, number>
  bots: Bot[]
  targets: Target[]
  tasks: Task[]
  logs: LogEntry[]
  breaches: number
  shieldUntil: number
  threat: Threat | null
  duel: Duel | null
  lastDuel: DuelResult | null
  ally: { botId: string; until: number } | null
  banking?: BankingState
  exchange?: ExchangeState
  lab?: LabState
  safeUntil: number
}
export interface Action {
  money: number
  rep: number
  op: Op
  targetId: string
  title: string
  description: string
  duration: number
  trace: number
  disabled: string | null
}
export interface Upgrade {
  id: UpgradeId
  kind: 'hardware' | 'software'
  title: string
  description: string
  level: number
  max: number
  cost: number
  current: string
  next: string
  disabled: string | null
}
export interface Rank {
  id: string
  name: string
  rep: number
  rank: number
}
export const ACCESS = 90
const REFILL = 120
export const LINK = 120
const SHIELD = 30
const PLAYER = 'player'
// The first twelve IDs and addresses are stable across save versions.
const SERVERS: [string, number, Specialty, string][] = [
  [
    'Nexus-01',
    1,
    'Rozcestník',
    'Místní ústředna dál vyplácí prémie za nová spojení. Poslední směna odešla před lety.',
  ],
  ['Lumen', 1, 'Archiv', 'Archiv nočních linek. Poslední vlak jede už jedenáct let.'],
  ['Bitforge', 1, 'Trezor', 'Malá směnárna schovaná mezi sklady v přístavu.'],
  [
    'Arclight',
    2,
    'Těžba',
    'V rozvodně pod tržištěm se každou noc sepne osvětlení všech čtyř tisíc prázdných stánků.',
  ],
  ['Silo-7', 2, 'Archiv', 'Záloha výzkumné divize, kterou před lety rozpustili.'],
  ['Mirage', 2, 'Úkryt', 'Pirátské studio. Tvoje stopy tu snadno splynou s vysíláním.'],
  ['Helix', 3, 'Archiv', 'Opuštěná laboratoř. Její výzkum někdo vymazal z registru.'],
  ['Monolith', 3, 'Těžba', 'Výpočetní centrum v hlubinách podzemní dráhy.'],
  ['Parallax', 4, 'Rozcestník', 'Řídicí uzel orbitálních reklamních panelů.'],
  ['Strata', 4, 'Trezor', 'Centrála obchodníků se syntetickými vzpomínkami.'],
  ['Oracle-9', 5, 'Archiv', 'Predikční síť, která každé ráno určuje ceny ve městě.'],
  [
    'Zenith',
    6,
    'Prestiž',
    'Z amplionů na prázdných kolejích se ozve jméno každého, kdo vstoupí do výzkumného parku.',
  ],
  [
    'Kilowatt',
    1,
    'Těžba',
    'Z prádelny zmizely všechny stroje. Elektroměr se od té doby točí dvakrát rychleji.',
  ],
  ['Fogbank', 1, 'Úkryt', 'Plovoucí síť za vlnolamem se na radaru tváří jako mlha.'],
  ['Rookie FM', 1, 'Prestiž', 'Opuštěné školní rádio předčítá jména z třídních knih.'],
  ['Switchyard', 2, 'Rozcestník', 'Překladiště dat mezi průmyslovými čtvrtěmi.'],
  ['Copper', 2, 'Trezor', 'Žetony z heren napříč městem končí v tomhle trezoru.'],
  ['Hattrick', 2, 'Prestiž', 'Na prázdném stadionu stále přibývají body na výsledkové tabuli.'],
  ['Junction', 3, 'Rozcestník', 'Dispečink dál posílá zásilky na střechy. Na té tvojí už došlo místo.'],
  ['Oyster', 3, 'Trezor', 'Malá burza perel ukrývá obrovskou hotovost.'],
  ['Farside', 3, 'Úkryt', 'Odvrácená strana satelitu poskytuje chvíli klidu.'],
  ['Arena-3', 3, 'Prestiž', 'Prázdné tribuny odpovídají na každý přenos potleskem.'],
  ['Foundry', 4, 'Těžba', 'Výkon celého bloku taví digitální mince místo oceli.'],
  ['Quartz', 4, 'Archiv', 'Skleněné disky uchovávají celé roky srážkových map.'],
  ['Lowpass', 4, 'Úkryt', 'Stanice na hřebeni hor zachytí jen nejsilnější signál.'],
  ['Hologram', 4, 'Prestiž', 'Obří projekce na radnici promítá dění v tomto uzlu.'],
  ['Firefly', 5, 'Rozcestník', 'Stovky drobných světel dál pročesávají neobydlené bloky.'],
  ['Bullion', 5, 'Trezor', 'Aukční dům prodává vzácné kovy z vysloužilých družic.'],
  ['Pulsar', 5, 'Těžba', 'Pravidelný tep výpočetních sálů rozechvívá chodník.'],
  ['Anemone', 5, 'Úkryt', 'Komunikační bóje zastrčená do podmořského kaňonu.'],
  ['Broadcast', 5, 'Prestiž', 'Poslední živé vysílání se už patnáct let vrací ve smyčce.'],
  ['Portico', 6, 'Rozcestník', 'Hraniční uzel spojuje obchodní čtvrť s volnou zónou.'],
  ['Aeon', 6, 'Archiv', 'Poslední úplná kopie města před velkým výpadkem.'],
  ['Dividend', 6, 'Trezor', 'Zúčtovací centrum vyplácí podíly akcionářům.'],
  ['Inferno', 6, 'Těžba', 'Geotermální elektrárna napájí tisíce grafických karet.'],
  ['Hush', 6, 'Úkryt', 'Pod hangárem starého letiště leží tichá místnost.'],
  ['Meridian', 7, 'Rozcestník', 'Hodiny zdejší observatoře seřizují čas napříč kontinenty.'],
  ['Palimpsest', 7, 'Archiv', 'Knihovna ukládá každou verzi každé napsané knihy.'],
  ['Crown', 7, 'Trezor', 'Zlatá rezerva původního městského konsorcia.'],
  ['Cryostat', 7, 'Těžba', 'Polární stanice chladí čipy přímo ledovou vodou.'],
  ['Undertow', 7, 'Úkryt', 'Pohyblivý uzel se nechává unášet hlubokým proudem.'],
  ['Pantheon', 7, 'Prestiž', 'Digitální síň slávy, do které se zapisují jen nejlepší.'],
  ['Starport', 8, 'Rozcestník', 'Poslední zastávka před přenosem na měsíční základnu.'],
  ['Mnemonic', 8, 'Archiv', 'Soukromá sbírka umělých snů zakladatelů města.'],
  ['Aureus', 8, 'Trezor', 'Centrální trezor osmi propojených burz.'],
  ['Dyson', 8, 'Těžba', 'Orbitální farma přeměňuje sluneční záření ve výpočetní výkon.'],
  ['Eventide', 8, 'Úkryt', 'V rádiovém stínu planety je snadné splynout s pozadím.'],
  ['Apex', 8, 'Prestiž', 'Vrchol celé sítě. Každý pohyb odsud sledují všechny kontinenty.'],
]

export const SERVER_COUNT = SERVERS.length + city.length

interface Profile {
  specialty: Specialty
  strategy: string
  attack: number
  defense: number
  speed: number
  // Propensity to act against the player or raid a rival on a turn.
  attention: number
  raid: number
}

const profiles = {
  Těžař: {
    specialty: 'Těžba',
    attack: -1,
    defense: 0,
    speed: -1,
    attention: 1,
    raid: 3,
    strategy: 'Čerpá vysoké výnosy z těžby a málokdy se pouští do sporů.',
  },
  Kurýr: {
    specialty: 'Rozcestník',
    attack: -1,
    defense: -1,
    speed: 2,
    attention: 2,
    raid: 8,
    strategy: 'Vysokou rychlost využívá k získávání reputace i k rychlým protiútokům.',
  },
  Lovec: {
    specialty: 'Prestiž',
    attack: 1,
    defense: -1,
    speed: 1,
    attention: 7,
    raid: 65,
    strategy: 'Pronásleduje hráče s vysokou stopou. Při zásahu vezme navíc 3 % hotovosti.',
  },
  Strážce: {
    specialty: 'Úkryt',
    attack: 0,
    defense: 2,
    speed: -1,
    attention: 0,
    raid: 5,
    strategy: 'Střeží vlastní uzel. Nikdy nezaútočí první a těžko se přes něj dostává.',
  },
  Makléř: {
    specialty: 'Trezor',
    attack: 0,
    defense: 1,
    speed: -1,
    attention: 3,
    raid: 38,
    strategy: 'Vybírá si movité soupeře. S prázdnou peněženkou ho nezajímáš.',
  },
  Stín: {
    specialty: 'Úkryt',
    attack: 0,
    defense: -1,
    speed: 2,
    attention: 4,
    raid: 22,
    strategy: 'Číhá na těžaře. Úspěšný útok zastaví i tvoji nejvýnosnější těžbu.',
  },
  Archivář: {
    specialty: 'Archiv',
    attack: -1,
    defense: 1,
    speed: 0,
    attention: 1,
    raid: 6,
    strategy: 'Vybírá si archivy. Spoléhá na pevnou obranu a trpělivě čeká na chybu.',
  },
  Duelant: {
    specialty: 'Prestiž',
    attack: 1,
    defense: 0,
    speed: 0,
    attention: 4,
    raid: 42,
    strategy: 'Pronásleduje lídry žebříčku a často volí přímý útok.',
  },
} satisfies Record<string, Profile>
export type Style = keyof typeof profiles

const RIVALS: [string, number, Style, number, string][] = [
  ['Koi', 1, 'Těžař', 60, 'Z podzemní prádelny už týdny chodí účty za svícení.'],
  ['Sparrow', 1, 'Kurýr', 165, 'Doručuje zprávy, které nikdo jiný nevezme.'],
  ['Blitz', 2, 'Lovec', 385, 'V síti se objevuje při prvním poklesu napětí.'],
  ['Echo', 2, 'Kurýr', 610, 'V paměti zůstaly hlasy všech, kdo kdy zavolali o pomoc.'],
  ['Drift', 3, 'Těžař', 1080, 'Ze součástek vyřazených nemocnic skládá nové stroje.'],
  ['Vanta', 3, 'Lovec', 1520, 'Po každém vítězství zhasne další okno v ulici.'],
  ['Rook', 4, 'Těžař', 2130, 'Na šachovnici má místo figurek půdorysy čtvrtí.'],
  ['Nyx', 4, 'Lovec', 2750, 'Přichází v krátké chvíli mezi zhasnutím lamp a úsvitem.'],
  ['Proxy', 5, 'Kurýr', 3480, 'Ani dlouholetí klienti neznají jeho pravé jméno.'],
  ['Hexborn', 5, 'Těžař', 4020, 'Pronajímá výpočetní čas za poslední rodinné snímky.'],
  ['Cipher', 6, 'Lovec', 5160, 'V cizích zprávách pozná jedinou chybějící slabiku.'],
  ['Spectre', 6, 'Kurýr', 6280, 'Poslední zakázku dokončil tenhle účet až po úředním zániku.'],
  ['Panther', 1, 'Lovec', 130, 'Z kamer na střechách zoufale hledá jedinou tvář.'],
  ['Ginger', 1, 'Makléř', 245, 'Obchoduje s nahrávkami zazděných bytů.'],
  ['Nautilus', 1, 'Strážce', 380, 'Snáší dobře tlak i dlouhé ticho.'],
  ['Nebula', 1, 'Archivář', 205, 'V šumu zachycuje odpovědi z opuštěných čtvrtí.'],
  ['Cobalt', 1, 'Duelant', 415, 'Pozvánku k souboji zanechává na zhasnutém monitoru.'],
  ['Bandit', 1, 'Stín', 270, 'Vybírá si stroje lidí, kteří se přestali vracet domů.'],
  ['Pixie', 2, 'Kurýr', 785, 'Podpis ukrývá v posledním snímku televizního vysílání.'],
  ['Lens', 2, 'Archivář', 815, 'Všímá si i těch nejmenších nesrovnalostí.'],
  ['Alba', 2, 'Strážce', 925, 'Na každé střeše nechává jedno relé bdít.'],
  ['OldRed', 2, 'Těžař', 715, 'Pod stolem pořád běží počítač s poslední zprávou před výpadkem.'],
  ['Jade', 2, 'Makléř', 990, 'Přijímá platby jen za okny se staženou roletou.'],
  ['Ruby', 2, 'Stín', 545, 'Nikdy se nedívá stejným směrem dvakrát.'],
  ['Gloop', 3, 'Stín', 1870, 'Dveře do místnosti bez oken se po připojení samy uzamknou.'],
  ['Riot', 3, 'Duelant', 1710, 'Výzvy přicházejí na stejném kmitočtu jako sirény.'],
  ['Regent', 3, 'Strážce', 1990, 'Na plánu sídliště vyznačuje každý neoprávněný vstup.'],
  ['Stripe', 3, 'Lovec', 1345, 'Do akce vyráží až po dlouhém pozorování.'],
  ['Halo', 3, 'Archivář', 1480, 'V záznamech chrámových varhan hledá důkaz o evakuaci.'],
  ['Hop', 4, 'Kurýr', 2860, 'Přenáší vzkazy mezi stanicemi zrušené linky.'],
  ['Cosmo', 4, 'Těžař', 2980, 'Celý výdělek mizí na účtu jednoho pasažéra bez zpáteční cesty.'],
  ['Lupus', 4, 'Lovec', 3190, 'Sleduje stále stejnou osamocenou trasu přes střechy.'],
  ['Morel', 4, 'Makléř', 2440, 'Odkupuje pohledávky po lidech ze ztracené čtvrti.'],
  ['Ember', 4, 'Duelant', 2680, 'Po prohře se na chvíli vrací signál do vypáleného domu.'],
  ['Bunny', 5, 'Kurýr', 4310, 'Zásilky míří do posledního osvětleného bytu v každém bloku.'],
  ['Orbit', 5, 'Stín', 4590, 'Dokáže celé hodiny kroužit kolem jediného cíle.'],
  ['Reel', 5, 'Archivář', 3830, 'Z městského archivu vystřihuje záběry neznámé postavy.'],
  ['Asp', 5, 'Lovec', 4780, 'Celé dny dokáže čekat na jediný chybný pohyb.'],
  ['Seer', 5, 'Strážce', 4130, 'Ví o návštěvách dřív, než zazvoní u dveří.'],
  ['Ursa', 6, 'Makléř', 6670, 'Uchovává ceny všech věcí, které spláchla velká voda.'],
  ['Marlowe', 6, 'Archivář', 5320, 'Nevyřešené případy skladuje na papíře.'],
  ['Kraken', 6, 'Těžař', 5850, 'Osm prázdných pracovišť dodnes vykazuje stejnou spotřebu.'],
  ['Torque', 6, 'Strážce', 6240, 'Slabinu hledá nejdřív na vlastním stroji.'],
  ['Wisp', 6, 'Stín', 5760, 'Při přiblížení pohasne v domě modré světlo.'],
  ['Pincer', 7, 'Makléř', 7230, 'Drží v zástavě celou ulici v zatopené čtvrti.'],
  ['Canary', 7, 'Kurýr', 8110, 'Doručuje zprávy ze šachty zavalené při prvním výpadku.'],
  ['Prism', 7, 'Strážce', 8290, 'Celou serverovnu obklopují zrcadla obrácená dovnitř.'],
  ['Rio', 7, 'Archivář', 7710, 'Chybějící úseky hovorů doplňuje jiným hlasem.'],
  ['Baron', 7, 'Duelant', 8730, 'Před každým soubojem si vyžádá potvrzení o příletu.'],
  ['Bamboo', 7, 'Těžař', 7560, 'Chladicí okruh mizí pod základy opuštěného sanatoria.'],
  ['Sylvan', 7, 'Stín', 7920, 'V opuštěných sklenících se při připojení zavřou žaluzie.'],
  ['Keeper', 7, 'Lovec', 8460, 'Trvá na dokončení posledního kola i po odpojení soupeře.'],
  ['Sonar', 8, 'Stín', 9360, 'Slyší i poslední ozvěnu běžící těžby.'],
  ['Platina', 8, 'Makléř', 10040, 'Platí jen stříbrem z prodeje starých snímků.'],
  ['Orb', 8, 'Strážce', 10200, 'Dozorčí stanoviště pokrývá přehled všech zapomenutých dveří.'],
  ['Mako', 8, 'Lovec', 11150, 'Cizí zaváhání vycítí na druhém konci sítě.'],
  ['Scarab', 8, 'Těžař', 9700, 'Z první vytěžené mince zbyl záznam o výkupném.'],
  ['Rune', 8, 'Archivář', 9260, 'Vrací čitelnost diskům vytaženým ze dna přehrady.'],
  ['Lynx', 8, 'Kurýr', 10650, 'Po každém doručení odesílá jedinou souřadnici.'],
  ['Aurum', 8, 'Duelant', 11750, 'Všechny trofeje nese na prodej do noční zastavárny.'],
  ['Pebble', 1, 'Těžař', 105, 'Pod oknem první farmy je pořád patrný otisk malého stolu.'],
  ['Lark', 1, 'Kurýr', 195, 'Přijetí zprávy ohlašuje stará znělka nočního rádia.'],
  ['Dew', 1, 'Archivář', 360, 'Každé ráno pořídí fotografii téhož okna v protějším bloku.'],
  ['Thistle', 1, 'Strážce', 440, 'Opatřuje branky domů zámky, které lze otevřít jen zevnitř.'],
  ['Copperhead', 1, 'Lovec', 295, 'V seznamu cílů zůstávají jen adresy bez známek života.'],
  ['Zip', 2, 'Stín', 475, 'Vypaří se dřív, než doprší.'],
  ['Clover', 2, 'Makléř', 805, 'Skupuje propadlé lístky na poslední evakuační vlak.'],
  ['Moxie', 2, 'Duelant', 680, 'Během souboje opakuje poslední slova předchozího protivníka.'],
  ['Postman', 2, 'Kurýr', 898, 'Doručuje i na adresy, které už neexistují.'],
  ['Boiler', 2, 'Těžař', 940, 'Teplem ze serverovny vytápí dům po vystěhování nájemníků.'],
  ['Chorus', 3, 'Archivář', 1160, 'V jediné nahrávce spojil tenhle účet zpěv všech nezvěstných.'],
  ['Picket', 3, 'Strážce', 1270, 'Na seznamu nočních hlídek se od výpadku střídají tři přezdívky.'],
  ['Dagger', 3, 'Lovec', 1410, 'Dává přednost krátkým výpravám za úsvitu.'],
  ['Porter', 3, 'Makléř', 1620, 'Zná ceny ve všech přístavních skladech.'],
  ['Umbra', 3, 'Stín', 1880, 'Setkání připouští jen během úplného zatmění.'],
  ['Tempo', 4, 'Duelant', 2360, 'Každé kolo začíná úderem metronomu.'],
  ['Yarrow', 4, 'Kurýr', 2590, 'Adresáti dostávají ve zprávách půdorysy již zaniklých domů.'],
  ['Magma', 4, 'Těžař', 2930, 'Pod chladicí věží leží stopy po nehlášené odstávce.'],
  ['Atlas', 4, 'Archivář', 3070, 'Ve sbírce map má i města, která nikdy nevznikla.'],
  ['Bastion', 4, 'Strážce', 3390, 'Celá léta čeká na jedinou ohlášenou návštěvu.'],
  ['Flint', 5, 'Lovec', 3660, 'Přidává si do záznamů každého, kdo se zdrží u okna.'],
  ['Silk', 5, 'Makléř', 3920, 'Při vyjednávání nikdy nezvyšuje hlas.'],
  ['Sable', 5, 'Stín', 4160, 'Po odchodu nechává puštěné prázdné vysílání.'],
  ['TempoX', 5, 'Duelant', 4300, 'O setinu sekundy předbíhá tep vlastního učitele.'],
  ['Vega', 5, 'Kurýr', 4650, 'Orientuje se podle světel na oběžné dráze.'],
  ['Tundra', 6, 'Těžař', 5220, 'Stroje pod zasněženým nádražím dosud nezamrzly.'],
  ['Libram', 6, 'Archivář', 5490, 'Zrekonstruoval se tu poslední den jedné zmizelé rodiny.'],
  ['Tower', 6, 'Strážce', 5980, 'Z nejvyššího patra vidí provoz celého města.'],
  ['Kestrel', 6, 'Lovec', 6320, 'Zaměřuje se na byty s jediným připojeným přístrojem.'],
  ['Velvet', 6, 'Makléř', 6790, 'Udržuje účty v měnách měst, která už nikdo nenajde.'],
  ['Smoke', 7, 'Stín', 7120, 'Příchod na obrazovce prozradí tenká stopa dýmu.'],
  ['Rally', 7, 'Duelant', 7830, 'Monitor obklopují vytištěné fotografie všech poražených.'],
  ['Jetstream', 7, 'Kurýr', 8170, 'Lety s jeho zásilkami už řadu let nemají časy příletů.'],
  ['Titan', 7, 'Těžař', 8520, 'Vlastní poslední funkční rozvodnu ve starém městě.'],
  ['NexusBook', 7, 'Archivář', 8970, 'Nejvzácnější soubory uchovává na děrných štítcích.'],
  ['Citadel', 8, 'Strážce', 9170, 'Ve zdi za strojem visí svazek klíčů od prázdných cel.'],
  ['Falcon', 8, 'Lovec', 9850, 'Nikdy nevyrazí dvakrát stejnou cestou.'],
  ['Sterling', 8, 'Makléř', 10090, 'Vykupuje noclehárny a ruší jim přívod světla.'],
  ['Eclipse', 8, 'Stín', 11240, 'Jeho příchod ohlašuje vteřina naprosté tmy.'],
  ['Champion', 8, 'Duelant', 11650, 'Z vrcholu žebříčku dál vyhlíží soupeře ze starého města.'],
]

const vault = (level: number, specialty: Specialty, bot: boolean) =>
  (bot ? 130 + level * 370 : 80 + level * 300) * (specialty === 'Trezor' ? 2 : 1)
const rating = (base: number, modifier: number) => Math.min(8, Math.max(1, base + modifier))

function node(
  id: string,
  name: string,
  level: number,
  ip: string,
  description: string,
  specialty: Specialty,
  bot = false,
): Target {
  return {
    id,
    name,
    ip,
    level,
    description,
    specialty,
    bot,
    visits: 0,
    downloads: 0,
    accessUntil: 0,
    refillAt: 0,
    linkUntil: 0,
    loot: Math.round(scale(id, 'vault', vault(level, specialty, bot))),
    traced: false,
    downloaded: false,
  }
}

export function newGame(seed = Date.now()): Game {
  const g: Game = {
    version: 3,
    seed: seed >>> 0,
    serial: 0,
    time: 0,
    name: 'Zero',
    ip: '10.0.0.42',
    money: 1250,
    bank: 0,
    rep: 0,
    trace: 0,
    upgrades: { cpu: 1, ram: 1, network: 1, gpu: 1, decoder: 1, firewall: 1, cloak: 1 },
    bots: [],
    targets: [],
    tasks: [],
    logs: [],
    soldSamples: {},
    breaches: 0,
    shieldUntil: 0,
    threat: null,
    duel: null,
    ally: null,
    lastDuel: null,
    safeUntil: 60,
  }
  SERVERS.forEach(([name, level, specialty, description], i) => {
    const ip = `10.24.${level}.${i < 12 ? 11 + i * 7 : 100 + i}`
    g.targets.push(node(`node-${i + 1}`, name, level, ip, description, specialty))
  })
  for (const { id, name, level, ip, description, specialty, district, trait } of city) {
    g.targets.push({ ...node(id, name, level, ip, description, specialty), district, trait })
  }
  RIVALS.forEach(([name, power, style, rep, personality], i) => {
    const id = `bot-${i + 1}`
    const ip = `10.${i < 12 ? 72 : 73}.${power}.${i < 12 ? 200 - i * 13 : 1 + i}`
    const p = profiles[style]
    // Rivals sharing an archetype still trade attack, speed and defense differently.
    const attack = rating(power, p.attack + (i % 3) - 1)
    const defense = rating(power, p.defense + (Math.floor(i / 3) % 3) - 1)
    const speed = rating(power, p.speed + (Math.floor(i / 9) % 3) - 1)
    const t = node(id, name, power, ip, personality, p.specialty, true)
    g.targets.push(t)
    g.bots.push({
      id,
      name,
      style,
      rep,
      power,
      attack,
      defense,
      speed,
      personality,
      strategy: p.strategy,
      money: t.loot * 3 + roll(g, 500),
      nextAt: 8 + roll(g, 90),
      grudge: 0,
      holding: i === 0 ? 'node-49' : '',
      wins: 0,
      losses: 0,
      memory: [],
      defeated: false,
      retryAt: 0,
    })
  })
  for (const b of g.bots) claim(g, b)
  g.pulse = newPulse(g)
  tickExchange(g)
  log(g, 'info', 'Připojeno k síti Ghostline.')
  log(g, 'success', 'Ochrana systému je aktivní.')
  log(g, 'info', `V síti je ${SERVER_COUNT} serverů a ${RIVALS.length} hackerů.`)
  return g
}

export function ranking(g: Game): Rank[] {
  return [...g.bots.map(({ id, name, rep }) => ({ id, name, rep })), { id: PLAYER, name: g.name, rep: g.rep }]
    .sort((a, b) => b.rep - a.rep)
    .map((r, i) => ({ ...r, rank: i + 1 }))
}

export function slots(g: Game): number {
  return g.upgrades.ram + 1
}

interface Component {
  id: UpgradeId
  kind: Upgrade['kind']
  title: string
  description: string
  costs: number[]
  value: (level: number) => string
}
const speed = (level: number) => 100 + (level - 1) * 25
const concealment = (level: number) => (level - 1) * 8
const gear: Component[] = [
  {
    id: 'cpu',
    kind: 'hardware',
    title: 'Procesor',
    description: 'Zrychlí průniky, výběr z trezoru a mazání stop.',
    costs: [750, 2300, 6500, 16000, 38000, 80000, 155000],
    value: (lv) =>
      [6, 8, 12, 16, 24, 32, 64, 96][lv - 1] +
      ' jader · ' +
      ['4,2', '4,6', '5,0', '5,4', '5,6', '5,4', '5,2', '5,1'][lv - 1] +
      ' GHz',
  },
  {
    id: 'ram',
    kind: 'hardware',
    title: 'Operační paměť',
    description: 'Každá úroveň přidá místo pro další souběžný proces.',
    costs: [1250, 3400, 8500, 20500, 44000, 88000, 160000],
    value: (lv) => [16, 24, 32, 48, 64, 96, 128, 256][lv - 1] + ' GB',
  },
  {
    id: 'network',
    kind: 'hardware',
    title: 'Síťová karta',
    description: 'Urychlí stahování dat a spuštění těžby.',
    costs: [650, 2000, 5600, 14500, 31000, 73000, 150000],
    value: (lv) => ['1', '2,5', '5', '10', '25', '100', '200', '400'][lv - 1] + ' Gbit/s',
  },
  {
    id: 'gpu',
    kind: 'hardware',
    title: 'Grafická karta',
    description: 'Každá úroveň zvýší výnos i u rozběhnuté těžby.',
    costs: [980, 2900, 7600, 18800, 46000, 93000, 190000],
    value: (lv) => [8, 12, 16, 24, 32, 48, 96, 192][lv - 1] + ' GB VRAM',
  },
  {
    id: 'decoder',
    kind: 'software',
    title: 'Dekodér',
    description: 'Zpřístupní servery vyšší úrovně a zpřesní odhad tahu v souboji.',
    costs: [1150, 4500, 12000, 27000, 56000, 115000, 225000],
    value: (lv) => 'Úroveň ' + lv,
  },
  {
    id: 'firewall',
    kind: 'software',
    title: 'Firewall',
    description: 'Zastaví útoky stejné nebo nižší síly i bez štítu.',
    costs: [700, 1800, 5000, 12000, 26000, 55000, 118000],
    value: (lv) => 'Úroveň ' + lv,
  },
  {
    id: 'cloak',
    kind: 'software',
    title: 'Maskování',
    description: 'Sníží nárůst stopy při všech operacích na síti.',
    costs: [680, 2100, 5800, 14500, 32500, 67000, 142000],
    value: (lv) => (lv === 1 ? '' : '−') + concealment(lv) + ' %',
  },
]
export function upgrades(g: Game): Upgrade[] {
  return gear.map(({ id, kind, title, description, value, costs }) => {
    const level = g.upgrades[id]
    const max = costs.length + 1
    const cost = costs[level - 1] ?? 0
    const disabled = level === max ? 'Nejvyšší úroveň' : cost > g.money ? `Chybí $${cost - g.money}` : null
    return {
      id,
      kind,
      title,
      description,
      level,
      max,
      cost,
      current: value(level),
      next: level < max ? value(level + 1) : '—',
      disabled,
    }
  })
}

export function buy(g: Game, id: UpgradeId): string | null {
  const upgrade = upgrades(g).find((u) => u.id === id)
  if (!upgrade) return 'Neznámé vylepšení.'
  if (upgrade.disabled) return upgrade.disabled
  g.money -= upgrade.cost
  g.upgrades[id]++
  log(g, 'success', `${upgrade.title} má nyní úroveň ${upgrade.level + 1} (−$${upgrade.cost}).`)
  return null
}

export function deposit(g: Game, amount: number): string | null {
  return moveFunds(g, 'money', 'bank', amount)
}
export function withdraw(g: Game, amount: number): string | null {
  return moveFunds(g, 'bank', 'money', amount)
}
export function rename(g: Game, name: string): string | null {
  const alias = name.trim().normalize('NFC')
  if (!/^[\p{L}\p{N}._-]{2,16}$/u.test(alias)) return 'Použij 2 až 16 písmen, číslic nebo znaků ._-'
  if (g.bots.some((b) => b.name.toLowerCase() === alias.toLowerCase()))
    return 'Tuto přezdívku už používá soupeř.'
  g.name = alias
  return null
}

export const titles: Record<Op, string> = {
  breach: 'Proniknout',
  download: 'Stáhnout data',
  drain: 'Vybrat trezor',
  link: 'Spustit těžbu',
  erase: 'Smazat otisk',
  shield: 'Aktivovat štít',
}
const baseMods = { money: 1, duration: 1, heat: 1, rep: 1 }
function additions(g: Game, t: Target, op: Op) {
  if (
    op === 'shield' ||
    op === 'erase' ||
    (!g.backbone &&
      !g.role &&
      !g.drive &&
      !g.clans &&
      !g.estate &&
      !g.auction &&
      g.life?.control === undefined)
  )
    return baseMods
  const a = driveMods(g, t, op),
    b = clanMods(g, t, op),
    c = estateMods(g, t, op),
    d = auctionMods(g, t, op),
    e = nightMods(g, op),
    f = roleMods(g, op),
    h = backboneMods(g, t, op)
  return {
    money: a.money * b.money * c.money * d.money * e.money * f.money * h.money,
    rep: a.rep * b.rep * c.rep * d.rep * e.rep * f.rep * h.rep,
    duration: a.duration * b.duration * c.duration * d.duration * e.duration * f.duration * h.duration,
    heat: a.heat * b.heat * c.heat * d.heat * e.heat * f.heat * h.heat,
  }
}
export function downloadValue(t: Target, g?: Game) {
  if (t.bot) return 0
  const base = scale(t.id, 'data', 200 * t.level * (t.specialty === 'Archiv' ? 2 : 1))
  const boost = ally(g)?.style === 'Archivář' ? 1.5 : 1
  const price =
    Math.round(base * boost * (g && activeModule(g) === 'echo' ? 1.5 : 1)) * modifiers(g, t, 'download').money
  return g ? Math.round(price * additions(g, t, 'download').money * demand(g, 'download')) : price
}
export function vaultValue(g: Game, t: Target) {
  return Math.round(
    t.loot *
      (ally(g)?.style === 'Makléř' ? 1.25 : 1) *
      modifiers(g, t, 'drain').money *
      additions(g, t, 'drain').money *
      demand(g, 'drain'),
  )
}
export const miningFactor = (g: Game) => demand(g, 'link') * (g.role === 'Mechanik' ? 1.2 : 1)
export function income(g: Game, t: Target, settling = false) {
  if (t.bot) return 0
  // The host and the GPU contribute independently. The pair still starts at $3/s.
  const base = Math.round(
    scale(t.id, 'mining', (g.upgrades.gpu + t.level + 1) * (t.specialty === 'Těžba' ? 2 : 1)),
  )
  const boost = ally(g)?.style === 'Těžař' ? 1.5 : 1
  const rate = settling || t.linkUntil > g.time ? (t.linkFactor ?? 1) : miningFactor(g)
  return Math.round(base * boost * rate * (activeModule(g) === 'pulse' ? 1.5 : 1) * rigModifiers(g).income)
}
const remaining = (g: Game, until: number) => Math.ceil(until - g.time) + ' s'
const full = (g: Game) => (g.tasks.length >= slots(g) ? 'Není místo pro další proces.' : null)

export function shield(g: Game): Action {
  const active = g.shieldUntil > (g.threat?.at ?? g.time)
  const disabled = active
    ? 'Štít je už aktivní.'
    : g.tasks.some((p) => p.op === 'shield')
      ? 'Štít se aktivuje.'
      : full(g)
  return {
    op: 'shield',
    title: titles.shield,
    targetId: PLAYER,
    duration: 4,
    trace: 0,
    disabled,
    money: 0,
    rep: 0,
    description: `Zablokuje útoky všech soupeřů na ${SHIELD} s.`,
  }
}

export const imprintDrop = (t: Target) => 30 + 2 * t.level
export function actions(g: Game, targetId: string): Action[] {
  const t = g.targets.find((t) => t.id === targetId)
  if (!t || t.bot) return []
  const lv = t.level
  const access = t.accessUntil > g.time
  const locked = g.upgrades.decoder < lv ? `Vyžaduje dekodér úrovně ${lv}.` : null
  const busy = g.tasks.some((p) => p.targetId === t.id) ? 'Na cíli už běží proces.' : full(g)
  const open = !access ? 'Nejprve získej přístup.' : null
  const guard = owner(g, t)
  const blocked =
    guard && g.ally?.botId !== guard.id && !residentPass(g, t)
      ? `Server hlídá ${guard.name}. Vyhraj souboj nebo uzavři dohodu.`
      : null
  const perk = ally(g)?.style
  const loot = vaultValue(g, t)
  const data = downloadValue(t, g)
  const accessMoney = Math.round(
    additions(g, t, 'breach').money *
      scale(t.id, 'breach', (t.visits ? 20 : 250) * lv * (t.specialty === 'Rozcestník' ? 2 : 1)),
  )
  const rig = rigModifiers(g)
  const heatFactor =
    ((activeModule(g) === 'veil' ? 0.7 : 1) *
      (perk === 'Stín' ? 0.6 : 1) *
      (100 - concealment(g.upgrades.cloak))) /
    (t.specialty === 'Úkryt' ? 200 : 100)
  const repFactor = (perk === 'Duelant' ? 1.4 : 1) * lv * (t.specialty === 'Prestiž' ? 2 : 1)

  function action(
    op: Op,
    description: string,
    seconds: number,
    heat: number,
    reason: string | null,
    money: number,
    rep: number,
  ): Action {
    const radio = modifiers(g, t!, op)
    const perks = additions(g, t!, op)
    const device = op === 'download' || op === 'link' ? 'network' : 'cpu'
    const transfer = device === 'network' && perk === 'Kurýr' ? 0.65 : 1
    const duration = Math.ceil(
      (scale(targetId, 'time', seconds * 100) *
        transfer *
        radio.duration *
        perks.duration *
        (op === 'erase' ? 1 : rig.duration)) /
        speed(g.upgrades[device]),
    )
    const trace =
      heat < 0
        ? heat
        : Math.ceil(scale(targetId, 'trace', heat * heatFactor * radio.heat * rig.heat * perks.heat)) +
          radio.extra
    return {
      op,
      targetId,
      title: titles[op],
      description,
      duration,
      trace,
      disabled: locked || busy || reason,
      money,
      rep: Math.round(scale(targetId, 'rep', repFactor * rep * perks.rep)) * radio.rep,
    }
  }
  return [
    action(
      'breach',
      `Přístup na ${accessSeconds(g)} s. ${t.visits ? 'Odměna' : 'První návštěva'} +$${accessMoney}.`,
      3 + lv * 3,
      8 + lv,
      access ? 'Přístup je aktivní.' : blocked,
      accessMoney,
      t.visits ? 6 : 32,
    ),
    action(
      'download',
      `Práce s daty +$${data}.`,
      5 + lv * 4,
      8 + lv,
      open || (t.downloaded ? 'Data už máš. Potřebuješ nový průnik.' : null),
      data,
      12,
    ),
    action(
      'drain',
      `Převedeš si $${loot} z trezoru.`,
      6 + lv * 3,
      13 + lv,
      t.refillAt > g.time
        ? `Trezor se doplní za ${remaining(g, t.refillAt)}.`
        : !loot
          ? 'Trezor je prázdný.'
          : open,
      loot,
      10,
    ),
    action(
      'link',
      `Těžba vynese $${income(g, t)}/s po dobu ${LINK} s.`,
      11 + lv * 4,
      15 + lv,
      t.linkUntil > g.time ? `Těžba skončí za ${remaining(g, t.linkUntil)}.` : open,
      0,
      8,
    ),
    action(
      'erase',
      'Smaže zdejší otisk a zavře jen tento přístup. Těžba pokračuje.',
      4 + lv,
      -imprintDrop(t),
      t.traced ? null : 'Na tomto serveru nemáš otisk.',
      0,
      0,
    ),
  ]
}

export function start(g: Game, op: Op, targetId = PLAYER): string | null {
  const action = op === 'shield' ? shield(g) : actions(g, targetId).find((a) => a.op === op)
  if (!action) return 'Neznámý cíl nebo operace.'
  if (action.disabled) return action.disabled
  g.tasks.push({
    id: ++g.serial,
    ...(op === 'link' ? { linkFactor: miningFactor(g) } : {}),
    op,
    targetId: action.targetId,
    title: action.title,
    start: g.time,
    end: timestamp(g.time + action.duration),
    // A pact ending mid-job cannot change the quote.
    money: action.money,
    rep: action.rep,
    trace: action.trace,
  })
  return null
}

export function cancel(g: Game, taskId: number): string | null {
  const i = g.tasks.findIndex((p) => p.id === taskId)
  if (i < 0) return 'Proces už neběží.'
  const [task] = g.tasks.splice(i, 1)
  log(g, 'info', `Proces „${task.title}“ byl zrušen.`)
  return null
}

function complete(g: Game, task: Task) {
  g.tasks.splice(g.tasks.indexOf(task), 1)
  finish(g, task)
  if (task.next?.length) continueChain(g, task)
}
export function rush(g: Game, taskId: number): string | null {
  const task = g.tasks.find((j) => j.id === taskId)
  if (!task || task.op === 'shield') return 'Proces už není dostupný.'
  g.rushed = taskId
  complete(g, task)
  return null
}
function finish(g: Game, task: Task) {
  if (task.op === 'shield') {
    g.shieldUntil = timestamp(g.time + SHIELD)
    log(g, 'success', `Štít je aktivní na ${SHIELD} s.`)
    return
  }
  const t = g.targets.find((t) => t.id === task.targetId)!
  const before = g.trace
  g.trace = Math.max(0, g.trace + task.trace)
  t.traced = task.op !== 'erase'
  receipt(g, task.op)
  traceVisit(g, t, task.op)
  lawJob(g, t, task.op)
  payoff(g, t, task)
  clanJob(g, t, task.op)
  g.money += task.money
  g.rep += task.rep
  const reward = [task.money ? '+$' + task.money : '', task.rep ? '+' + task.rep + ' REP' : '']
    .filter(Boolean)
    .join(', ')
  switch (task.op) {
    case 'breach':
      if (t.witness && !g.dispatch?.tickets.some((x) => x.id === t.id)) witness(g, t.witness, 'visit', t.name)
      g.breaches++
      if (!t.visits) admit(g)
      t.visits++
      t.accessUntil = timestamp(g.time + accessSeconds(g))
      t.downloaded = false
      log(g, 'success', `${t.name} · přístup získán na ${accessSeconds(g)} s. ${reward}.`)
      break
    case 'download':
      t.downloads++
      t.downloaded = true
      log(g, 'success', `${t.name} · práce s daty. ${reward}.`)
      break
    case 'drain':
      t.refillAt = timestamp(g.time + REFILL)
      log(g, 'success', `${t.name} · trezor vybrán. ${reward}.`)
      break
    case 'link':
      t.linkFactor = task.linkFactor ?? 1
      t.linkUntil = timestamp(g.time + LINK)
      log(g, 'success', `${t.name} · těžba +$${income(g, t)}/s na ${LINK} s. ${reward}.`)
      break
    case 'erase':
      t.accessUntil = 0
      log(g, 'success', `${t.name} · otisk smazán. Celková stopa ${before} → ${g.trace} %.`)
      break
  }
  if (g.trace >= 100) {
    const fine = Math.floor(g.money / 5)
    g.money -= fine
    g.trace = 0
    for (const target of g.targets) target.linkUntil = 0
    log(g, 'danger', `Stopa dosáhla 100 %. Těžba zastavena, pokuta −$${fine}.`)
  } else if (before < 75 && g.trace >= 75) {
    log(g, 'warning', 'Celková stopa je vysoká. Smaž některý otisk, jinak riskuješ ztrátu peněz a těžby.')
  }
}

function attackChance(g: Game, bot: Bot): number {
  if (
    g.threat ||
    (!g.breaches && !bot.grudge) ||
    g.safeUntil > g.time ||
    (bot.truceUntil ?? 0) > g.time ||
    sentiment(g, bot.id) >= 3 ||
    !!g.pulse?.debts[bot.id] ||
    g.echoes?.active?.agent === bot.id ||
    g.ally?.botId === bot.id ||
    g.duel?.botId === bot.id
  )
    return 0
  if (bot.style === 'Makléř' && g.money === 0) return 0
  if (!bot.grudge && sameClan(g, bot)) return 0
  const personal = bot.grudge * 25
  // One careful job may stay invisible. Concurrent sessions draw attention
  // even when a cleanup from another server has just reset the trace.
  const parallel = g.tasks.filter((task) => task.op !== 'shield').length
  const exposure = g.trace / 100 + Math.max(0, parallel - 1) * 0.1
  let chance: number = profiles[bot.style].attention
  if (bot.style === 'Makléř' && g.money >= bot.money) chance *= 2
  if (bot.style === 'Duelant' && g.rep <= bot.rep) chance = 0
  if (bot.style === 'Stín') {
    const mines = g.targets.filter((t) => t.linkUntil > g.time).length
    chance *= Math.min(3, mines)
  }
  return personal + exposure * chance
}

function raid(g: Game, bot: Bot) {
  // Reserve enough funds for a future duel.
  const a = g.bots[roll(g, g.bots.length)]
  const b = g.bots[roll(g, g.bots.length)]
  const victim =
    bot.style === 'Makléř' && b.money > a.money
      ? b
      : bot.style === 'Duelant' && b.rep > a.rep
        ? b
        : bot.style === 'Lovec' && b.defense < a.defense
          ? b
          : a
  if (victim === bot || bot.attack + roll(g, 4) < victim.defense) return
  const available = Math.max(0, victim.money - vault(victim.power, profiles[victim.style].specialty, true))
  const amount = Math.min(60 * bot.attack, Math.floor(available / 10))
  victim.money -= amount
  bot.money += amount
  if (amount && roll(g, 5) === 0) {
    log(g, 'info', `${bot.name} získává $${amount} z účtu hráče ${victim.name}.`)
  }
}

function act(g: Game, bot: Bot) {
  bot.nextAt = g.time + 100 - 6 * bot.speed + roll(g, 45)
  operateHolding(g, bot)
  share(g, bot)
  const profit = bot.style === 'Těžař' ? 320 : bot.style === 'Makléř' ? 250 : 155
  bot.money += (bot.power + 1) * profit
  const score = 9 + bot.power * 3 + roll(g, 20) + (bot.style === 'Kurýr' ? 14 : 0)
  bot.rep += score
  if (roll(g, 10000) < attackChance(g, bot) * 100) {
    const delay = 20 - bot.speed
    g.threat = { botId: bot.id, at: g.time + delay, power: bot.attack }
    bot.grudge = Math.max(0, bot.grudge - 1)
    log(g, 'warning', `${bot.name} chystá útok o síle ${bot.attack}. Do zásahu zbývá ${delay} s.`)
  } else if (roll(g, 100) < profiles[bot.style].raid) {
    raid(g, bot)
  }
}

function resolve(g: Game, threat: Threat) {
  const bot = g.bots.find((b) => b.id === threat.botId)!
  g.threat = null
  g.safeUntil = g.time + 25
  if (g.shieldUntil > g.time || defense(g) >= threat.power) {
    witness(g, bot.id, 'defend', '')
    const barrier =
      g.shieldUntil > g.time ? 'Štít' : g.upgrades.firewall >= threat.power ? 'Firewall' : 'Spojenec'
    log(g, 'success', `${barrier} odrazil útok od ${bot.name}.`)
  } else {
    const help = protect(g, bot)
    if (help) {
      log(g, 'success', help.name + ' splatil krytí. ' + bot.name + ' odchází bez tvých peněz.')
      return
    }
    const rate = 4 + threat.power - g.upgrades.firewall + (bot.style === 'Lovec' ? 3 : 0)
    witness(g, bot.id, 'raid', '')
    const stolen = Math.ceil((g.money * rate) / 100)
    g.money -= stolen
    bot.money += stolen
    bot.rep += 30
    if (bot.style === 'Stín') {
      const mine = g.targets
        .filter((t) => t.linkUntil > g.time)
        .sort((a, b) => income(g, b) - income(g, a))[0]
      if (mine) {
        mine.linkUntil = 0
        log(g, 'danger', `${bot.name} navíc zastavil těžbu na uzlu ${mine.name}.`)
      }
    }
    log(g, 'danger', `${bot.name} pronikl do systému a odnesl si $${stolen}. Bankovní účet zůstal v bezpečí.`)
  }
}

/** Times are measured in simulated seconds. Cross every event boundary in order so
 * equal elapsed time gives the same state at different rendering frame rates. */
export function advance(g: Game, deltaSeconds: number): void {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return
  const end = timestamp(g.time + deltaSeconds)
  while (g.time < end) {
    let next = Math.min(end, Math.floor(g.time) + 1)
    if (g.ally) next = Math.min(next, g.ally.until)
    if (g.duel) next = Math.min(next, g.duel.until)
    for (const task of g.tasks) next = Math.min(next, task.end)
    g.time = next
    const tick = Number.isInteger(next)
    if (tick) {
      if (next % 4 === 0 && g.trace > 0) g.trace--
      let links = 0
      for (const target of g.targets) {
        if (target.linkUntil < next) continue
        links++
        g.money += income(g, target, true)
      }
      tickRig(g, links)
    }
    for (const task of g.tasks.filter((task) => task.end <= g.time)) {
      complete(g, task)
    }
    if (g.duel && g.duel.until <= next) settle(g, 'timeout')
    expirePact(g)
    if (tick) {
      if (g.threat && g.threat.at <= next) resolve(g, g.threat)
      for (const bot of g.bots) {
        if (bot.nextAt <= next) act(g, bot)
      }
      tickBanking(g)
      tickExchange(g)
      tickLab(g)
      tickDrive(g)
      tickEstate(g)
      tickClans(g)
      tickLife(g)
      tickEcho(g)
      tickBackbone(g)
      tickAuction(g)
      tickPulse(g)
      tickDispatch(g)
    }
  }
}
