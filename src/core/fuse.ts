import { afflict, cool, cover, draw, gain, iceBy, near, raise, status, targets } from './dive.ts'
import { CARDS, welder } from './registry.ts'
import type { Card, CardDef, PlayCtx, Rarity, Status } from './types.ts'

// Splynutí: two programs become one. It does everything the first one does and then everything the
// second one does, for one takt less than both of them together. Some pairs hide something extra.

export interface Half {
  k: string
  up: boolean
}
/** "krok^+kryt": the caret marks a half which was improved before the weld. */
export const halves = (k: string): Half[] =>
  k.split('+').map((x) => (x.endsWith('^') ? { k: x.slice(0, -1), up: true } : { k: x, up: false }))
export const isFused = (k: string) => k.includes('+')
/** The same pair in either order, without the improvements. It names a recipe and a line in the book. */
export const pairOf = (k: string) =>
  halves(k)
    .map((h) => h.k)
    .sort()
    .join('+')

/** Whose number it is: a program from the press keeps the numbers of both halves in one row. */
export function halfAt(k: string, i: number): string {
  if (!isFused(k)) return k
  const [a, b] = halves(k)
  return i < (CARDS[a.k].n?.length ?? 0) ? a.k : b.k
}

type Two = [number, number]
const price = (a: number, b: number) => (a < 0 || b < 0 ? -1 : Math.min(3, Math.max(a, b, a + b - 1)))

/** Why these two cannot become one, or null when they can. */
export function misfit(a: Card, b: Card): string | null {
  const [x, y] = [CARDS[a.k], CARDS[b.k]]
  if (x.type === 'smeti' || y.type === 'smeti') return 'Smetí nesplyne s ničím.'
  if (isFused(a.k) || isFused(b.k)) return 'Splynutý program už dál splynout nejde.'
  if ((x.type === 'proces') !== (y.type === 'proces')) return 'Proces splyne jenom s procesem.'
  if (x.target && y.target && x.target !== y.target) return 'Každý míří na něco jiného.'
  if (VAIN.has(pairOf(a.k + '+' + b.k))) return 'Druhá půlka by už neměla co dělat.'
  return null
}
/** Pairs where the first half takes the work away from the second one. */
const VAIN = new Set(
  'krok+krok krok+navrat navrat+navrat strih+strih bomba+bomba most+most klam+most dalka+dalka vratka+vratka tezak+tezak prodluzka+prodluzka stopovani+stopovani vykup+vykup vsude+vsude prizrak+prizrak retez+retez instinkt+instinkt kanal+kanal smycka8+smycka8'.split(' '),
)
/** A leap goes first and a step goes last, otherwise the other half would lose its target. */
const LEAPS = ['vypad', 'smrtiskok']
const STEPS = ['krok', 'navrat']
/** The door here has to come first, the far one opens both ends. */
const ORDER = 'vratka+dalka'
/** What can be left on the node where the player stands. */
const PLACED = ['klam', 'hlasovka', 'bomba', 'prodluzka']
export const swaps = (a: Card, b: Card) => {
  if (pairOf(a.k + '+' + b.k) === pairOf(ORDER)) return false
  const same = CARDS[a.k].target && CARDS[a.k].target === CARDS[b.k].target
  return !(same && [a, b].some((c) => LEAPS.includes(c.k) || STEPS.includes(c.k)))
}
/** The first chosen program plays first, unless one of them has to. */
export function weld(a: Card, b: Card): { k: string; up: number } {
  if (b.k + '+' + a.k === ORDER) [a, b] = [b, a]
  else if (!swaps(a, b) && ((LEAPS.includes(b.k) && !LEAPS.includes(a.k)) || (STEPS.includes(a.k) && !STEPS.includes(b.k)))) [a, b] = [b, a]
  const both = a.up && b.up
  const key = (c: Card) => c.k + (c.up && !both ? '^' : '')
  return { k: key(a) + '+' + key(b), up: both ? 1 : 0 }
}

const TAIL = /\s*\*Smaže se\.\*$/
/** Numbers of the second half move behind the numbers of the first one. */
const shift = (text: string, n: number) => text.replace(/\{([zk]?)(\d)/g, (_, kind, i) => `{${kind}${Number(i) + n}`)

function make(key: string): CardDef | undefined {
  const [p, q, more] = halves(key)
  if (!p || !q || more || isFused(p.k) || isFused(q.k)) return
  const [a, b] = [CARDS[p.k], CARDS[q.k]]
  if (!a || !b) return
  const recipe = RECIPES[pairOf(key)]
  const na = a.n?.length ?? 0
  const level = (h: Half, up: number) => (h.up || up ? 1 : 0)
  const from = (list: Two[] | undefined, h: Half) => (list ?? []).map((v): Two => [v[level(h, 0)], v[1]])
  const text = (up: number) => {
    const one = (d: CardDef, h: Half) => (level(h, up) && d.textUp ? d.textUp : d.text)
    const parts = [one(a, p), shift(one(b, q), na)]
    const gone = parts.some((t) => TAIL.test(t))
    return parts.map((t) => t.replace(TAIL, '')).join(' ') + (recipe ? ' ' + recipe.text : '') + (gone ? ' *Smaže se.*' : '')
  }
  const both = (x: Two | undefined, y: Two | undefined, pick: (a: number, b: number) => number): Two => [
    pick((x ?? [9, 9])[level(p, 0)], (y ?? [9, 9])[level(q, 0)]),
    pick((x ?? [9, 9])[1], (y ?? [9, 9])[1]),
  ]
  const target = a.target ?? b.target
  const reachOf = (d: CardDef) => (d.target ? (d.r ?? [1, 1]) : undefined)
  const half = (x: PlayCtx, def: CardDef, h: Half, first: number) => {
    const { d, t } = x
    if (d.result || !def.play) return
    const c: Card = { ...x.c, k: h.k, up: level(h, x.c.up) }
    let aim = t
    // The first half may have finished the target off. The second one then takes whoever is left.
    if (def.target === 'ice' && !iceBy(d, t)) {
      const other = targets(d, c)[0]
      if (other === undefined) return
      aim = other
    } else if (def.target === 'uzel' && t === d.pos) {
      if (!PLACED.includes(h.k)) return
    } else if (def.target && def.target !== 'ice' && !targets(d, c).includes(t)) return
    if (def.ok && !def.ok(d, def.target ? aim : -1, c)) return
    def.play({ d, c, t: aim, n: (i) => x.n(i + first) })
  }
  const cost = (up: number) => price(a.cost[level(p, up)], b.cost[level(q, up)])
  return {
    name: recipe?.name ?? nameOf(p.k, q.k),
    who: a.who === '*' ? b.who : a.who,
    type: a.type === 'proces' ? 'proces' : a.type === 'utok' || b.type === 'utok' ? 'utok' : 'trik',
    rare: Math.max(a.rare, b.rare, recipe ? 3 : 0) as Rarity,
    cost: [cost(0), cost(1)],
    n: [...from(a.n, p), ...from(b.n, q)],
    target,
    // After a leap the target is next door, so only the leap has to reach it.
    r: target ? (LEAPS.includes(p.k) ? both(reachOf(a), undefined, (x) => x) : both(reachOf(a), reachOf(b), Math.min)) : undefined,
    text: text(0),
    textUp: text(1),
    ex: [0, 1].map((u) => !!(a.ex?.[level(p, u)] || b.ex?.[level(q, u)])) as [boolean, boolean],
    keep: a.keep || b.keep,
    start: a.start || b.start,
    icon: a.icon,
    // One half with something to do is enough. The other one just stays quiet. Only a leap has to land,
    // because the second half counts with standing next to the target.
    ok: (d, t, c) =>
      [a, b].some((def, i) => !def.ok || def.ok(d, def.target ? t : -1, { ...c, k: [p, q][i].k })) &&
      !(LEAPS.includes(p.k) && b.target && !a.ok!(d, t, { ...c, k: p.k })),
    play: (x) => {
      half(x, a, p, 0)
      half(x, b, q, na)
      if (!x.d.result) recipe?.play?.(x)
    },
  }
}
welder.make = make

// ---------------------------------------------------------------- names

/** The first half gives the beginning of the name, the second one its end. */
const words: Record<string, [string, string]> = {
  step: ['Štěpo', 'štěp'],
  kryt: ['Kryto', 'kryt'],
  sonda: ['Sondo', 'sonda'],
  exploit: ['Exploito', 'exploit'],
  ping: ['Pingo', 'ping'],
  firewall: ['Firo', 'firewall'],
  rusicka: ['Rušičko', 'rušička'],
  navrat: ['Návrato', 'návrat'],
  zahlceni: ['Zahlco', 'zahlcení'],
  hrubasila: ['Silo', 'síla'],
  zaplata: ['Záplato', 'záplata'],
  pretakt: ['Takto', 'takt'],
  tisen: ['Poplacho', 'poplach'],
  bomba: ['Bombo', 'bomba'],
  pajka: ['Pájko', 'pájka'],
  kalibrace: ['Kalibro', 'kalibr'],
  chladic: ['Štíto', 'démon'],
  odposlech: ['Poslecho', 'odposlech'],
  emp: ['Pulzo', 'pulz'],
  zkratky: ['Zkratko', 'zkratka'],
  koren: ['Kořeno', 'kořen'],
  vratka: ['Vrátko', 'vrátka'],
  klam: ['Klamo', 'klam'],
  zezadu: ['Zado', 'dýka'],
  ukrok: ['Úkroko', 'úkrok'],
  prusak: ['Průsako', 'průsak'],
  krok: ['Kroko', 'krok'],
  strih: ['Střiho', 'střih'],
  vabnicka: ['Vábo', 'vábnička'],
  bilysum: ['Šumo', 'šum'],
  otisk: ['Otisko', 'otisk'],
  plast: ['Plášťo', 'plášť'],
  most: ['Mosto', 'most'],
  dvojnik: ['Dvojniko', 'dvojník'],
  vyhybka: ['Výhybko', 'výhybka'],
  dalka: ['Dálko', 'dálka'],
  zmatek: ['Masko', 'maska'],
  fantom: ['Fantomo', 'fantom'],
  pruvan: ['Průvano', 'průvan'],
  stinkrok: ['Stíno', 'stín'],
  prazdna: ['Schránko', 'schránka'],
  nebyl: ['Prázdno', 'prázdno'],
  vsude: ['Všudo', 'všudybyl'],
  prizrak: ['Přízrako', 'přízrak'],
  kabat: ['Kabáto', 'kabát'],
  nakaza: ['Nákazo', 'nákaza'],
  tezak: ['Těžko', 'těžák'],
  jehla: ['Jehlo', 'jehla'],
  spory: ['Sporo', 'spory'],
  smycka: ['Smyčko', 'smyčka'],
  forsaz: ['Forsážo', 'forsáž'],
  prodluzka: ['Prodlužko', 'prodlužka'],
  odber: ['Odběro', 'odběr'],
  zkrat: ['Zkrato', 'zkrat'],
  popel: ['Popelo', 'popel'],
  mutace: ['Muto', 'mutace'],
  vyvrelina: ['Vyvřelo', 'vyvřelina'],
  farma: ['Farmo', 'farma'],
  odpad: ['Teplo', 'teplo'],
  retez: ['Řetězo', 'řetěz'],
  ventil: ['Ventilo', 'ventil'],
  karantena: ['Karanténo', 'karanténa'],
  vykup: ['Výkupo', 'výkup'],
  podhoubi: ['Houbo', 'podhoubí'],
  epidemie: ['Epidemo', 'epidemie'],
  reaktor: ['Reaktoro', 'reaktor'],
  jistic: ['Jističo', 'jistič'],
  roztaveni: ['Tavo', 'tavba'],
  vypad: ['Výpado', 'výpad'],
  drap: ['Drápo', 'dráp'],
  dvojsek: ['Dvojseko', 'dvojsek'],
  odraz: ['Odrazo', 'odraz'],
  stopovani: ['Stopo', 'stopař'],
  smyk: ['Smyko', 'smyk'],
  roztrhat: ['Trho', 'trhák'],
  svih: ['Šviho', 'švih'],
  odkop: ['Kopo', 'odkop'],
  vrh: ['Vrho', 'vrh'],
  zurivost: ['Zuřo', 'zuřivost'],
  smrst: ['Smršťo', 'smršť'],
  hon: ['Hono', 'hon'],
  instinkt: ['Instinkto', 'instinkt'],
  zahryznout: ['Hryzo', 'hryz'],
  pach: ['Pacho', 'pach'],
  smecka: ['Smečko', 'smečka'],
  brouseni: ['Bruso', 'brus'],
  odveta: ['Odveto', 'odveta'],
  smrtiskok: ['Smrto', 'skok'],
  hlad: ['Hlado', 'hlad'],
  bezzastaveni: ['Expreso', 'expres'],
  dorazka: ['Dorážko', 'dorážka'],
  ozvena: ['Ozvěno', 'ozvěna'],
  nahravka: ['Nahrávko', 'nahrávka'],
  refren: ['Refréno', 'refrén'],
  vazba: ['Vazbo', 'vazba'],
  doznivani: ['Dozno', 'doznívání'],
  predehra: ['Předehro', 'předehra'],
  stopa: ['Zvuko', 'stopa'],
  pretocit: ['Přetočko', 'přetočka'],
  hlasovka: ['Hlasovko', 'hlasovka'],
  rezonance: ['Rezo', 'rezonance'],
  dvojrychlost: ['Rychlo', 'rychlost'],
  kanal: ['Kanálo', 'kanál'],
  sbor: ['Sboro', 'sbor'],
  dozvuk: ['Dozvuko', 'dozvuk'],
  paska: ['Pásko', 'páska'],
  umlcet: ['Ticho', 'ticho'],
  zpozdeni: ['Zpozdo', 'zpoždění'],
  vystrih: ['Výstřižko', 'výstřižek'],
  archiv: ['Archivo', 'archiv'],
  smycka8: ['Nekonečno', 'nekonečno'],
  tisnove: ['Tísňo', 'volání'],
  stereo: ['Stereo', 'stereo'],
  minuta: ['Minuto', 'minuta'],
}
/** A soft hyphen marks the seam, so a long name breaks exactly there. */
export const nameOf = (a: string, b: string) =>
  (words[a]?.[0] ?? CARDS[a].name + ' ') + '\u00ad' + (words[b]?.[1] ?? CARDS[b].name.toLowerCase())
export const hasName = (k: string) => k in words

// ---------------------------------------------------------------- recipes

export interface Recipe {
  name: string
  /** What the pair does on top of both halves. */
  text: string
  /** A rumour: scratched into the wall of the depot, told on the platform. */
  hint: string
  play: (x: PlayCtx) => void
}
const lick: Recipe['play'] = ({ d }) => draw(d, 1)
const tick: Recipe['play'] = ({ d }) => gain(d, 1)
const hop: Recipe['play'] = ({ d }) => {
  d.skoky++
}
const each = (r: number, k: Status, n: number): Recipe['play'] => ({ d }) => {
  for (const i of near(d, r)) afflict(d, i, k, n)
}
const recipe = (name: string, text: string, play: Recipe['play'], hint: string): Recipe => ({ name, text, hint, play })

/** Keys are pairs in the alphabetical order, as {@link pairOf} gives them. */
export const RECIPES: Record<string, Recipe> = {
  // Anyone
  'kryt+step': recipe('Obouručák', 'Lízni 1.', lick, 'Čepel do jedné ruky, štít do druhé.'),
  'ping+sonda': recipe('Sonar', '*Trhlina* 1.', ({ d, t }) => iceBy(d, t) && afflict(d, iceBy(d, t)!, 'trhlina', 1), 'Zeptej se sítě a pak poslouchej, co se vrátí.'),
  'emp+tisen': recipe('Výpadek', 'Lízni 1.', lick, 'Před devíti lety stačil pulz a falešný poplach.'),
  'firewall+zaplata': recipe('Bunkr', '−3 % stopy.', ({ d }) => cool(d, 3), 'Hořící zeď drží nejlíp, když se zalátá.'),
  'koren+zkratky': recipe('Ghostline', 'Lízni 2.', ({ d }) => draw(d, 2), 'Kdo má kořeny i zkratky, tomu patří celá trať.'),
  'chladic+kalibrace': recipe('Strážný démon', '6 *krytí*.', ({ d }) => cover(d, 6), 'Démon se štítem neumí střílet, dokud ho někdo nesrovná.'),
  'exploit+rusicka': recipe('Hluchá linka', 'Lízni 1.', lick, 'Najdi chybu a pak ji přehluš.'),
  'ping+zahlceni': recipe('Lavina', '*Trhlina* 1 všemu ICE do vzdálenosti 2.', each(2, 'trhlina', 1), 'Před potopou stačí jediné ťuknutí.'),

  // Zero
  'klam+vratka': recipe('Dvojí dno', '+1 skok zdarma.', hop, 'Panák u zadních dveří hlídá líp než zámek.'),
  'klam+vabnicka': recipe('Rozbuška', 'Lízni 1.', lick, 'Návnada na háčku, a za ní ještě jedna.'),
  'plast+zezadu': recipe('Čistá práce', '−3 % stopy.', ({ d }) => cool(d, 3), 'Dýku nikdo nehledá pod pláštěm, který není vidět.'),
  'kabat+plast': recipe('Nikdo', '+1 takt.', tick, 'Dva kabáty přes sebe a uvnitř prázdno.'),
  'dalka+krok': recipe('Teleport', 'Lízni 1.', lick, 'Tichý krok může být dlouhý přes půl města.'),
  'bilysum+ukrok': recipe('Kouřová clona', '*Rušení* 1 všemu ICE do vzdálenosti 2.', each(2, 'ruseni', 1), 'Ustup stranou a nech za sebou jen šum.'),
  'pruvan+vsude': recipe('Severák', 'Lízni 1.', lick, 'Když jsou dveře všude, vždycky odněkud táhne.'),

  // Koi
  'mutace+nakaza': recipe('Pandemie', '*Vir* 2 všemu ICE do vzdálenosti 2.', each(2, 'vir', 2), 'Nákaza je neškodná, dokud se nezmění.'),
  'tezak+vykup': recipe('Bublina', '6 *krytí*.', ({ d }) => cover(d, 6), 'Nafouknout a prodat. Trh tomu říká podnikání.'),
  'forsaz+smycka': recipe('Perpetuum', 'Lízni 1.', lick, 'Co se přehřívá, má se točit v chladicí smyčce.'),
  'jehla+popel': recipe('Kremace', 'Lízni 1.', lick, 'Po jehle zbude jen popel.'),
  'epidemie+farma': recipe('Skleník', 'Lízni 2.', ({ d }) => draw(d, 2), 'Farma, kde se pěstuje epidemie.'),
  'chladic+reaktor': recipe('Uzavřený okruh', '+1 takt.', tick, 'K reaktoru patří démon, který drží štít.'),
  'karantena+vyvrelina': recipe('Biopsie', '*Trhlina* 1.', ({ d, t }) => iceBy(d, t) && afflict(d, iceBy(d, t)!, 'trhlina', 1), 'Nejdřív karanténa. Teprve potom řež.'),

  // Panther
  'roztrhat+vypad': recipe('Po krku', '5 *krytí*.', ({ d }) => cover(d, 5), 'Skočit a neroztrhat je plýtvání.'),
  'odraz+smyk': recipe('Římsa', '+1 skok zdarma.', hop, 'Odraz se a zbytek dojeď smykem.'),
  'dorazka+stopovani': recipe('Poprava', 'Lízni 1.', lick, 'Koho vystopuješ, toho taky doraz.'),
  'smrst+svih': recipe('Vichřice', '*Trhlina* 1 všemu sousednímu ICE.', each(1, 'trhlina', 1), 'Jeden švih nic není. Smršť švihů je počasí.'),
  'hon+pach': recipe('Lovecká noc', '+1 takt.', tick, 'Hon začíná pachem.'),
  'hlad+zurivost': recipe('Berserk', '*Výkon* +1.', ({ d }) => status(d, 'vykon', 1), 'Zuřivost z hladu je ta nejhorší.'),
  'drap+drap': recipe('Pařát', '*Trhlina* 1.', ({ d, t }) => iceBy(d, t) && afflict(d, iceBy(d, t)!, 'trhlina', 1), 'Dva drápy vedle sebe už jsou tlapa.'),

  // Echo
  'nahravka+ozvena': recipe('Playback', 'Lízni 1.', lick, 'Nahraj si vlastní ozvěnu.'),
  'doznivani+refren': recipe('Sloka', 'Lízni 1.', lick, 'Refrén má nejdřív doznít.'),
  'stopa+vazba': recipe('Remix', '5 *krytí*.', ({ d }) => cover(d, 5), 'Zvuková stopa, puštěná sama do sebe.'),
  'umlcet+zpozdeni': recipe('Dlouhé ticho', '*Poplach* klesne o 1.', ({ d }) => raise(d, -1), 'Umlčet je málo. Musí se ještě opozdit.'),
  'rezonance+sbor': recipe('Requiem', '−4 % stopy.', ({ d }) => cool(d, 4), 'Až bude sbor rezonovat, bude to pro někoho naposledy.'),
  'dozvuk+paska': recipe('Vinyl', 'Lízni 2.', ({ d }) => draw(d, 2), 'Původní páska má nejdelší dozvuk.'),
}
