export interface District {
  id: string
  name: string
  act: 1 | 2 | 3
  /** The rule of every dive in the district. */
  rule: string
  /** What the light brings back: a module and programs. */
  mod: string
  cards: string[]
  /** Price of the light in memories. */
  cost: number
  note: string
}
const list: [string, string, 1 | 2 | 3, string, string, string, number, string][] = [
  ['smycka', 'Dolní smyčka', 1, 'smycka', 'zeton', 'zkratky', 2, 'Poslední tramvaje tu krouží, i když v nich nikdo nesedí.'],
  ['jasan', 'Sídliště Jasan', 1, 'okna', 'klic404', 'vykup', 2, 'Dvanáct pater. Výtah jezdí do třináctého.'],
  ['prehrada', 'Černá přehrada', 3, 'voda', 'vinuti', 'retez', 6, 'Pod hladinou se ráno rozsvěcejí okna.'],
  ['veze', 'Věž vysílačů', 2, 'signal', 'hlas', 'umlcet', 4, 'Odsud mluvilo rádio. Některé hlasy nepřestaly.'],
  ['doky', 'Šedé doky', 1, 'mlha', 'celnik', 'dalka', 2, 'Mlha tu chodí na směny. Přesněji než lidi.'],
  ['nemocnice', 'Nemocnice U trati', 1, 'sestra', 'sluzbab', 'karantena', 3, 'Každé lůžko je ustlané. Každé je teplé.'],
  ['pasaz', 'Obchodní pasáž', 1, 'vyprodej', 'roleta', 'smecka', 3, 'Rolety dole, pokladny běží.'],
  ['eon', 'Dálnice Eon', 2, 'eon', 'myto', 'zpozdeni', 4, 'Jeden kilometr tu spotřebuje celý den.'],
  ['hute', 'Popelavé hutě', 3, 'zar', 'hutni', 'reaktor', 6, 'Pece nikdy nevychladly. Kdo přikládá, se neví.'],
  ['archiv', 'Archiv občanů', 2, 'kartoteka', 'matrika', 'zmatek', 5, 'Celé město v zásuvkách. Jedna je pořád teplá.'],
  ['hreben', 'Větrný hřeben', 2, 'poryvy', 'rotor', 'pach', 4, 'Nahoře fouká ze včerejška.'],
  ['hotel', 'Hotel po půlnoci', 1, 'pokoj307', 'pokoj31', 'prazdna', 3, 'Recepce má klíč od pokoje, ve kterém právě sedíš.'],
  ['linka', 'Slepá linka', 1, 'vyhybky', 'cernajizda', 'bezzastaveni', 3, 'Výhybky, které vedou vždycky zpátky.'],
  ['skleniky', 'Opuštěné skleníky', 2, 'koreny', 'oko', 'epidemie', 4, 'Sklo popraskalo zevnitř.'],
  ['pole', 'Satelitní pole', 2, 'prelet', 'polova', 'fantom', 5, 'Antény poslouchají posádku, která už nepřistane.'],
  ['kino', 'Kino Zmar', 1, 'promitani', 'scena', 'archiv', 3, 'Film běží. Diváci jsou na plátně.'],
  ['sachta', 'Šachta pod městem', 3, 'zaval', 'klec', 'bomba', 7, 'Sedmnáct mužů pořád fárá.'],
  ['poplach', 'Zóna poplachu', 3, 'siren', 'dozor', 'tisen', 6, 'Siréna tu zní tak dlouho, až ji přestaneš slyšet.'],
  ['sutura', 'Mrakodrap Sutura', 2, 'dochazka', 'pruzor', 'hrubasila', 4, 'Šedesát pater přesčasů.'],
  ['potopa', 'Město pod vodou', 3, 'tlak', 'srdce', 'vsude', 7, 'Na přestávku se zvoní i pod hladinou.'],
  ['klinika', 'Spánková klinika', 2, 'sny', 'polysom', 'minuta', 4, 'Nikdo tu nespí sám za sebe.'],
  ['kotel', 'Průplav Kotel', 1, 'zdymadla', 'prevoznik', 'pajka', 3, 'Průplav dýchá páru a občas vydechne něčí jméno.'],
  ['stiny', 'Obvod stínů', 3, 'stiny', 'cocka', 'nebyl stinkrok', 7, 'Lamp je sedm. Stínů víc.'],
  ['posta', 'Pošta bez adres', 1, 'dobirka', 'schranka13', 'sbor', 2, 'Dopisy dojdou. Jen adresáti ne.'],
  ['katedrala', 'Katedrála hodin', 2, 'zavahani', 'rubin', 'smycka8', 5, 'Tady umí čas zaváhat.'],
  ['letiste', 'Letiště Osika', 2, 'prilety', 'dispecer', 'smrtiskok', 4, 'Na tabuli svítí jen přílety.'],
  ['namesti', 'Pohřbené náměstí', 3, 'dlazdice', 'klicnam', 'odveta brouseni', 7, 'Pod dlažbou se pořád hraje na čáru.'],
  ['mury', 'Pásmo nočních můr', 3, 'mury', 'rem', 'stereo', 8, 'Všem se tu zdá stejná kuchyň.'],
  ['konec', 'Konec signálu', 3, '', 'horizont', 'koren', 8, 'Poslední lampa. Za ní už jen hlas.'],
]
export const districts: District[] = list.map(([id, name, act, rule, mod, cards, cost, note]) => ({
  id,
  name,
  act,
  rule,
  mod,
  cards: cards.split(' '),
  cost,
  note,
}))
export const districtBy = (id: string) => districts.find((d) => d.id === id)!
/** Tables have three columns. Past the last lamp everything stays at the third one and only grows. */
export const zoneOf = (act: number) => Math.min(3, act)
export const lineOf = (act: number) =>
  act < 4 ? lines[act - 1] : { ...lines[2], act: 3, code: String.fromCharCode(64 + Math.min(act, 26)), name: 'Za poslední lampou', color: '#e9d9a8', art: ['neon', 'shelter', 'alarm'][act % 3] }
export const lines = [
  { act: 1, code: 'A', name: 'Dolní město', color: '#35d6c3', end: 'linka', art: 'neon' },
  { act: 2, code: 'B', name: 'Nad mlhou', color: '#7fd96b', end: 'katedrala', art: 'shelter' },
  { act: 3, code: 'C', name: 'Červená zóna', color: '#ff5a4f', end: 'konec', art: 'alarm' },
] as const
export const factions = [
  { id: 0, name: 'Paměť', color: '#8cc8ff', icon: 'Library' },
  { id: 1, name: 'Azyl', color: '#80ebbb', icon: 'House' },
  { id: 2, name: 'Trh', color: '#ffad72', icon: 'HandCoins' },
] as const
