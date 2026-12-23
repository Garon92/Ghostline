import {
  HAND,
  afflict,
  around,
  ask,
  cool,
  cover,
  decoyAt,
  draw,
  free,
  gain,
  iceAt,
  iceBy,
  land,
  linkBetween,
  make,
  near,
  power,
  raise,
  range,
  reach,
  shove,
  status,
  strike,
  unaware,
  volley,
  wound,
} from './dive.ts'
import { CARDS, ICE } from './registry.ts'
import { roll } from './rng.ts'
import type { CardDef, Dive, Ice } from './types.ts'

// Text tokens: {z0} attack value, {k0} cover, {0} plain number, {0:a|b|c} Czech plural.
// *stars* mark a keyword which has its own explanation.

export function decoy(d: Dive, node: number, hp: number) {
  const known = decoyAt(d, node)
  if (known) known.hp += hp
  else d.decoys.push({ uid: ++d.uid, node, hp })
  d.out?.push({ e: 'node', id: node, k: 'decoy' })
}
export function door(d: Dive, node: number) {
  if (d.nodes[node].door) return
  d.nodes[node].door = true
  d.out?.push({ e: 'node', id: node, k: 'door' })
}
export function miner(d: Dive, node: number) {
  if (d.nodes[node].miner) return
  d.nodes[node].miner = true
  d.out?.push({ e: 'node', id: node, k: 'miner' })
}
/** Free neighbour of the ICE which is closest to the player: the landing spot of a leap. */
function landing(d: Dive, i: Ice): number {
  const map = reach(d, d.pos, true, true)
  if (around(d, d.pos, true).includes(i.node)) return d.pos
  const spots = around(d, i.node)
    .filter((n) => free(d, n) && map[n] >= 0)
    .sort((a, b) => map[a] - map[b] || a - b)
  return spots[0] ?? -1
}
const ice = (d: Dive, t: number) => iceBy(d, t)!

const cards: Record<string, CardDef> = {
  // ---------------------------------------------------------------- shared starters
  step: {
    name: 'Štěp',
    who: '*',
    type: 'utok',
    rare: 0,
    cost: [1, 1],
    n: [[6, 9]],
    target: 'ice',
    text: 'Zásah {z0}.',
    icon: 'Slice',
    play: ({ d, t, n, c }) => void strike(d, ice(d, t), n(0), c),
  },
  kryt: {
    name: 'Krytí',
    who: '*',
    type: 'trik',
    rare: 0,
    cost: [1, 1],
    n: [[5, 8]],
    text: '{k0} *krytí*.',
    icon: 'Shield',
    play: ({ d, n }) => cover(d, n(0)),
  },

  // ---------------------------------------------------------------- anyone
  sonda: {
    name: 'Sonda',
    who: '*',
    type: 'trik',
    rare: 1,
    cost: [0, 0],
    n: [[1, 2]],
    text: 'Lízni {0}.',
    icon: 'Radar',
    play: ({ d, n }) => draw(d, n(0)),
  },
  exploit: {
    name: 'Exploit',
    who: '*',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [[2, 3]],
    target: 'ice',
    r: [2, 3],
    text: '*Trhlina* {0}. Lízni 1.',
    icon: 'Bug',
    play: ({ d, t, n }) => {
      afflict(d, ice(d, t), 'trhlina', n(0))
      draw(d, 1)
    },
  },
  ping: {
    name: 'Ping',
    who: '*',
    type: 'utok',
    rare: 1,
    cost: [0, 0],
    n: [[3, 5]],
    target: 'ice',
    r: [3, 3],
    text: 'Zásah {z0}.',
    icon: 'Crosshair',
    play: ({ d, t, n, c }) => void strike(d, ice(d, t), n(0), c),
  },
  firewall: {
    name: 'Firewall',
    who: '*',
    type: 'trik',
    rare: 1,
    cost: [2, 2],
    n: [[12, 16]],
    text: '{k0} *krytí*.',
    icon: 'BrickWallFire',
    play: ({ d, n }) => cover(d, n(0)),
  },
  rusicka: {
    name: 'Rušička',
    who: '*',
    type: 'trik',
    rare: 1,
    cost: [1, 0],
    n: [[2, 2]],
    target: 'ice',
    r: [3, 3],
    text: '*Rušení* {0}.',
    icon: 'WifiOff',
    play: ({ d, t, n }) => afflict(d, ice(d, t), 'ruseni', n(0)),
  },
  navrat: {
    name: 'Návrat',
    who: '*',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [[4, 7]],
    target: 'uzel',
    r: [99, 99],
    text: 'Skoč na uzel, kudy už vedla tvoje cesta. {k0} *krytí*.',
    icon: 'Undo2',
    ok: (d, t) => !!d.nodes[t].seen && free(d, t),
    play: ({ d, t, n }) => {
      land(d, t, 'krok')
      cover(d, n(0))
    },
  },
  zahlceni: {
    name: 'Zahlcení',
    who: '*',
    type: 'utok',
    rare: 2,
    cost: [2, 2],
    n: [[9, 13]],
    r: [2, 2],
    text: 'Zásah {z0} všemu ICE do vzdálenosti 2.',
    icon: 'Waves',
    ok: (d, _, c) => near(d, range(d, c)).length > 0,
    play: ({ d, n, c }) => volley(d, range(d, c), n(0), c),
  },
  hrubasila: {
    name: 'Hrubá síla',
    who: '*',
    type: 'utok',
    rare: 2,
    cost: [-1, -1],
    n: [[6, 9]],
    target: 'ice',
    text: 'Zásah {z0} za každý takt, který ti zbývá.',
    icon: 'Hammer',
    play: ({ d, t, n, c }) => {
      for (let i = 0; i < d.x; i++) strike(d, iceBy(d, t), n(0), c)
    },
  },
  zaplata: {
    name: 'Záplata',
    who: '*',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [[5, 8]],
    text: '−{0} % stopy. *Smaže se.*',
    icon: 'Bandage',
    ex: [true, true],
    ok: (d) => d.stopa > 0,
    play: ({ d, n }) => cool(d, n(0)),
  },
  pretakt: {
    name: 'Přetaktování',
    who: '*',
    type: 'trik',
    rare: 2,
    cost: [0, 0],
    n: [[2, 3]],
    text: '+{0} {0:takt|takty|taktů}. *Smaže se.*',
    icon: 'Gauge',
    ex: [true, true],
    play: ({ d, n }) => gain(d, n(0)),
  },
  tisen: {
    name: 'Falešný poplach',
    who: '*',
    type: 'trik',
    rare: 2,
    cost: [1, 0],
    n: [[2, 2]],
    text: '*Poplach* klesne o {0}. Lízni 1. *Smaže se.*',
    icon: 'BellOff',
    ex: [true, true],
    play: ({ d, n }) => {
      raise(d, -n(0))
      draw(d, 1)
    },
  },
  bomba: {
    name: 'Logická bomba',
    who: '*',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [[16, 23]],
    target: 'uzel',
    r: [2, 3],
    text: 'Nastraž *past* na volný uzel. První ICE, které na něj vejde, dostane zásah {0}.',
    icon: 'Bomb',
    ok: (d, t) => !iceAt(d, t) && !d.nodes[t].trap,
    play: ({ d, t, n }) => {
      d.nodes[t].trap = n(0)
      d.out?.push({ e: 'node', id: t, k: 'trap' })
    },
  },
  pajka: {
    name: 'Pájka',
    who: '*',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [[5, 8]],
    text: '{k0} *krytí*. Vylepši program v ruce do konce ponoru.',
    icon: 'Wrench',
    play: ({ d, n }) => {
      cover(d, n(0))
      if (d.hand.some((c) => !c.up && !CARDS[c.k].dead))
        ask(d, { from: 'hand', act: 'vylepsit', n: 1, text: 'Který program vylepšíš?' })
    },
  },
  kalibrace: {
    name: 'Kalibrace',
    who: '*',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[2, 3]],
    text: '*Výkon* +{0}.',
    icon: 'SlidersHorizontal',
    play: ({ d, n }) => status(d, 'vykon', n(0)),
  },
  chladic: {
    name: 'Štítový démon',
    who: '*',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[3, 4]],
    text: 'Na začátku každého tahu {0} *krytí*.',
    icon: 'ShieldPlus',
    play: ({ d, n }) => power(d, 'stitdemon', n(0)),
  },
  odposlech: {
    name: 'Odposlech',
    who: '*',
    type: 'proces',
    rare: 2,
    cost: [1, 0],
    n: [[1, 1]],
    text: 'Kdykoli stáhneš uzel, +1 takt a lízni 1.',
    icon: 'Headphones',
    play: ({ d, n }) => power(d, 'odposlech', n(0)),
  },
  emp: {
    name: 'EMP',
    who: '*',
    type: 'trik',
    rare: 3,
    cost: [2, 1],
    r: [2, 2],
    text: '*Zmrazí* všechno ICE do vzdálenosti 2. *Smaže se.*',
    icon: 'ZapOff',
    ex: [true, true],
    ok: (d, _, c) => near(d, range(d, c)).length > 0,
    play: ({ d, c }) => near(d, range(d, c)).forEach((i) => afflict(d, i, 'zmraz', 1)),
  },
  zkratky: {
    name: 'Zkratky',
    who: '*',
    type: 'proces',
    rare: 3,
    cost: [2, 1],
    n: [[1, 1]],
    text: 'Každý tah máš o 1 skok zdarma víc.',
    icon: 'Route',
    play: ({ d }) => {
      d.skokyMax++
      d.skoky++
    },
  },
  koren: {
    name: 'Kořenový přístup',
    who: '*',
    type: 'proces',
    rare: 3,
    cost: [3, 2],
    n: [[1, 1]],
    text: 'Každý tah máš o 1 takt víc.',
    icon: 'KeyRound',
    play: ({ d }) => void d.taktyMax++,
  },

  // ---------------------------------------------------------------- ZERO · vrátka, klam, neviditelnost
  vratka: {
    name: 'Vrátka',
    who: 'zero',
    type: 'trik',
    rare: 0,
    cost: [1, 0],
    text: 'Nastav na tomhle uzlu *vrátka*. Lízni 1.',
    icon: 'DoorOpen',
    ok: (d) => !d.nodes[d.pos].door,
    play: ({ d }) => {
      door(d, d.pos)
      draw(d, 1)
    },
  },
  klam: {
    name: 'Klam',
    who: 'zero',
    type: 'trik',
    rare: 0,
    cost: [1, 1],
    n: [[6, 10]],
    target: 'uzel',
    r: [1, 2],
    text: 'Postav na uzel *klam* s integritou {0}.',
    icon: 'Ghost',
    ok: (d, t) => !iceAt(d, t),
    play: ({ d, t, n }) => decoy(d, t, n(0)),
  },
  zezadu: {
    name: 'Zezadu',
    who: 'zero',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[7, 9]],
    target: 'ice',
    text: 'Zásah {z0}. Když tě ICE teď neohrožuje, udeř dvakrát.',
    icon: 'EyeOff',
    play: ({ d, t, n, c }) => {
      const twice = unaware(d, ice(d, t))
      strike(d, ice(d, t), n(0), c)
      if (twice) strike(d, iceBy(d, t), n(0), c)
    },
  },
  ukrok: {
    name: 'Úkrok',
    who: 'zero',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [[6, 9]],
    text: '{k0} *krytí*. +1 skok zdarma.',
    icon: 'MoveUpRight',
    play: ({ d, n }) => {
      cover(d, n(0))
      d.skoky++
    },
  },
  prusak: {
    name: 'Průsak',
    who: 'zero',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[7, 10]],
    target: 'ice',
    r: [3, 3],
    text: 'Zásah {z0}.',
    icon: 'Droplet',
    play: ({ d, t, n, c }) => void strike(d, ice(d, t), n(0), c),
  },
  krok: {
    name: 'Tichý krok',
    who: 'zero',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [[4, 6]],
    target: 'uzel',
    r: [2, 3],
    text: 'Skoč na volný uzel, klidně i přes ICE. {k0} *krytí*.',
    icon: 'Footprints',
    ok: (d, t) => free(d, t),
    play: ({ d, t, n }) => {
      land(d, t, 'krok')
      cover(d, n(0))
    },
  },
  strih: {
    name: 'Přestřižení',
    who: 'zero',
    type: 'trik',
    rare: 1,
    cost: [0, 0],
    n: [[2, 3]],
    target: 'linka',
    r: [1, 2],
    text: 'Přeruš linku na {0} {0:tah|tahy|tahů}. Lízni 1. *Smaže se.*',
    icon: 'Scissors',
    ex: [true, true],
    play: ({ d, t, n }) => {
      d.links[t].cut = n(0)
      d.out?.push({ e: 'link', i: t, k: 'cut' })
      draw(d, 1)
    },
  },
  vabnicka: {
    name: 'Vábnička',
    who: 'zero',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[8, 11]],
    text: 'Každý *klam* v síti dá zásah {z0} všemu ICE, se kterým sousedí.',
    icon: 'Sparkles',
    ok: (d) => d.decoys.some((x) => !x.guest && near(d, 1, x.node).length > 0),
    play: ({ d, n, c }) => d.decoys.filter((x) => !x.guest).forEach((x) => volley(d, 1, n(0), c, x.node)),
  },
  bilysum: {
    name: 'Bílý šum',
    who: 'zero',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [
      [4, 5],
      [3, 4],
    ],
    text: '{k0} *krytí* a {1} navíc za každé ICE do vzdálenosti 2.',
    icon: 'AudioLines',
    play: ({ d, n }) => cover(d, n(0) + n(1) * near(d, 2).length),
  },
  otisk: {
    name: 'Otisk',
    who: 'zero',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[8, 11]],
    target: 'ice',
    text: 'Zásah {z0}. Když ICE zničíš, nech na jeho uzlu *vrátka*.',
    icon: 'FingerprintPattern',
    play: ({ d, t, n, c }) => {
      const at = ice(d, t).node
      if (strike(d, ice(d, t), n(0), c)) door(d, at)
    },
  },
  plast: {
    name: 'Plášť',
    who: 'zero',
    type: 'trik',
    rare: 2,
    cost: [1, 0],
    text: '*Neviditelnost* do příštího tahu. *Smaže se.*',
    icon: 'VenetianMask',
    ex: [true, true],
    play: ({ d }) => status(d, 'neviditelnost', 1),
  },
  most: {
    name: 'Přemostění',
    who: 'zero',
    type: 'trik',
    rare: 2,
    cost: [1, 0],
    target: 'uzel',
    r: [4, 4],
    text: 'Natrvalo propoj svůj uzel s jiným. Lízni 1.',
    icon: 'Cable',
    ok: (d, t) => {
      const l = linkBetween(d, d.pos, t)
      return l < 0 || d.links[l].cut > 0
    },
    play: ({ d, t }) => {
      const known = linkBetween(d, d.pos, t)
      if (known >= 0) d.links[known].cut = 0
      else d.links.push({ a: d.pos, b: t, cut: 0, web: 0, made: true })
      d.out?.push({ e: 'link', i: known >= 0 ? known : d.links.length - 1, k: 'made' })
      draw(d, 1)
    },
  },
  dvojnik: {
    name: 'Dvojník',
    who: 'zero',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [[8, 12]],
    text: 'Nech tu po sobě *klam* s integritou {0}. +1 skok zdarma.',
    icon: 'Users',
    play: ({ d, n }) => {
      decoy(d, d.pos, n(0))
      d.skoky++
    },
  },
  vyhybka: {
    name: 'Výhybka',
    who: 'zero',
    type: 'utok',
    rare: 2,
    cost: [1, 1],
    n: [[8, 12]],
    target: 'ice',
    r: [3, 3],
    text: 'Zásah {z0}. Pak si s ICE prohoď místo.',
    icon: 'ArrowLeftRight',
    play: ({ d, t, n, c }) => {
      const i = ice(d, t)
      const to = i.node
      const from = d.pos
      if (!strike(d, i, n(0), c)) {
        i.node = from
        d.out?.push({ e: 'move', uid: i.uid, path: [to, from] })
      }
      if (!d.result) land(d, to, 'krok')
    },
  },
  dalka: {
    name: 'Vzdálený přístup',
    who: 'zero',
    type: 'trik',
    rare: 2,
    cost: [1, 0],
    target: 'uzel',
    r: [3, 4],
    text: 'Nastav *vrátka* na jiném uzlu i na tom svém.',
    icon: 'ScanLine',
    ok: (d, t) => !d.nodes[t].door,
    play: ({ d, t }) => {
      door(d, t)
      door(d, d.pos)
    },
  },
  zmatek: {
    name: 'Cizí totožnost',
    who: 'zero',
    type: 'trik',
    rare: 2,
    cost: [1, 0],
    target: 'ice',
    r: [3, 3],
    text: '*Zmatení* 1: ICE příště zaútočí na nejbližší jiné ICE.',
    icon: 'Shuffle',
    ok: (d) => d.ice.length > 1,
    play: ({ d, t }) => afflict(d, ice(d, t), 'zmateni', 1),
  },
  fantom: {
    name: 'Fantom',
    who: 'zero',
    type: 'utok',
    rare: 2,
    cost: [2, 2],
    n: [
      [13, 17],
      [4, 5],
    ],
    target: 'ice',
    r: [2, 2],
    text: 'Zásah {z0} a {1} navíc za každá *vrátka* v síti.',
    icon: 'Swords',
    play: ({ d, t, n, c }) =>
      void strike(d, ice(d, t), n(0) + n(1) * d.nodes.filter((x) => x.door).length, c),
  },
  pruvan: {
    name: 'Průvan',
    who: 'zero',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[6, 9]],
    text: 'Kdykoli projdeš *vrátky*, zásah {0} všemu sousednímu ICE.',
    icon: 'Wind',
    play: ({ d, n }) => power(d, 'pruvan', n(0)),
  },
  stinkrok: {
    name: 'Ve stínu',
    who: 'zero',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[3, 4]],
    text: 'Kdykoli skočíš, {0} *krytí*.',
    icon: 'CloudMoon',
    play: ({ d, n }) => power(d, 'stinkrok', n(0)),
  },
  prazdna: {
    name: 'Prázdná schránka',
    who: 'zero',
    type: 'proces',
    rare: 2,
    cost: [1, 0],
    n: [[1, 1]],
    text: 'Když ICE zničí tvůj *klam*, příští tah +1 takt a lízni o 1 víc.',
    icon: 'PackageOpen',
    play: ({ d }) => power(d, 'prazdna', 1),
  },
  nebyl: {
    name: 'Nikdy tu nebyl',
    who: 'zero',
    type: 'trik',
    rare: 3,
    cost: [2, 1],
    n: [[8, 10]],
    text: '−{0} % stopy. *Neviditelnost* do příštího tahu. *Smaže se.*',
    icon: 'Eraser',
    ex: [true, true],
    play: ({ d, n }) => {
      cool(d, n(0))
      status(d, 'neviditelnost', 1)
    },
  },
  vsude: {
    name: 'Všudypřítomnost',
    who: 'zero',
    type: 'proces',
    rare: 3,
    cost: [2, 1],
    text: 'Kde skončíš tah, zůstanou *vrátka*. První průchod vrátky v tahu je zdarma.',
    icon: 'Orbit',
    play: ({ d }) => power(d, 'vsude', 1),
  },
  prizrak: {
    name: 'Přízrak',
    who: 'zero',
    type: 'proces',
    rare: 3,
    cost: [3, 2],
    text: 'Když stojíš na uzlu s *vrátky*, první zásah v každém tahu tě mine.',
    icon: 'Ghost',
    play: ({ d }) => power(d, 'prizrak', 1),
  },
  kabat: {
    name: 'Černý kabát',
    who: 'zero',
    type: 'utok',
    rare: 3,
    cost: [3, 2],
    n: [[20, 23]],
    target: 'ice',
    text: 'Zásah {z0}. Když tě ICE teď neohrožuje, udeř dvakrát.',
    icon: 'Moon',
    play: ({ d, t, n, c }) => {
      const twice = unaware(d, ice(d, t))
      strike(d, ice(d, t), n(0), c)
      if (twice) strike(d, iceBy(d, t), n(0), c)
    },
  },

  // ---------------------------------------------------------------- KOI · vir, těžáky, teplo
  nakaza: {
    name: 'Nákaza',
    who: 'koi',
    type: 'trik',
    rare: 0,
    cost: [1, 1],
    n: [[6, 8]],
    target: 'ice',
    r: [2, 2],
    text: '*Vir* {0}.',
    icon: 'Biohazard',
    play: ({ d, t, n }) => afflict(d, ice(d, t), 'vir', n(0)),
  },
  tezak: {
    name: 'Těžák',
    who: 'koi',
    type: 'trik',
    rare: 0,
    cost: [1, 0],
    text: 'Postav na tomhle uzlu *těžák*. Lízni 1.',
    icon: 'Cpu',
    ok: (d) => !d.nodes[d.pos].miner,
    play: ({ d }) => {
      miner(d, d.pos)
      draw(d, 1)
    },
  },
  jehla: {
    name: 'Jehla',
    who: 'koi',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [
      [6, 7],
      [3, 5],
    ],
    target: 'ice',
    text: 'Zásah {z0}. *Vir* {1}.',
    icon: 'Syringe',
    play: ({ d, t, n, c }) => {
      if (!strike(d, ice(d, t), n(0), c) && iceBy(d, t)) afflict(d, ice(d, t), 'vir', n(1))
    },
  },
  spory: {
    name: 'Spory',
    who: 'koi',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [[4, 5]],
    r: [2, 2],
    text: '*Vir* {0} všemu ICE do vzdálenosti 2.',
    icon: 'Sprout',
    ok: (d, _, c) => near(d, range(d, c)).length > 0,
    play: ({ d, n, c }) => near(d, range(d, c)).forEach((i) => afflict(d, i, 'vir', n(0))),
  },
  smycka: {
    name: 'Chladicí smyčka',
    who: 'koi',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [
      [7, 10],
      [2, 3],
    ],
    text: '{k0} *krytí*. *Teplo* klesne o {1}.',
    icon: 'Fan',
    play: ({ d, n }) => {
      cover(d, n(0))
      if (d.p.teplo) status(d, 'teplo', -Math.min(d.p.teplo, n(1)))
    },
  },
  forsaz: {
    name: 'Forsáž',
    who: 'koi',
    type: 'trik',
    rare: 1,
    cost: [0, 0],
    n: [[1, 2]],
    text: '+1 takt, lízni {0}. *Teplo* +2.',
    icon: 'Flame',
    play: ({ d, n }) => {
      gain(d, 1)
      status(d, 'teplo', 2)
      draw(d, n(0))
    },
  },
  prodluzka: {
    name: 'Prodlužka',
    who: 'koi',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [[1, 2]],
    target: 'uzel',
    r: [2, 3],
    text: 'Postav *těžák* na jiný uzel. Lízni {0}.',
    icon: 'PlugZap',
    ok: (d, t) => !d.nodes[t].miner && !iceAt(d, t),
    play: ({ d, t, n }) => {
      miner(d, t)
      draw(d, n(0))
    },
  },
  odber: {
    name: 'Odběr',
    who: 'koi',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [
      [4, 6],
      [3, 4],
    ],
    text: '{k0} *krytí* a {1} navíc za každý *těžák* v síti.',
    icon: 'BatteryCharging',
    play: ({ d, n }) => cover(d, n(0) + n(1) * d.nodes.filter((x) => x.miner).length),
  },
  zkrat: {
    name: 'Zkrat',
    who: 'koi',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[5, 8]],
    target: 'ice',
    r: [2, 2],
    text: 'Zásah {z0} cíli a všemu ICE, se kterým sousedí.',
    icon: 'Zap',
    play: ({ d, t, n, c }) => {
      const list = near(d, 1, ice(d, t).node)
      for (const i of list) strike(d, i, n(0), c)
    },
  },
  popel: {
    name: 'Popel',
    who: 'koi',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [
      [7, 10],
      [4, 6],
    ],
    target: 'ice',
    text: 'Zásah {z0}. Když má ICE *Vir*, {1} *krytí*.',
    icon: 'FlameKindling',
    play: ({ d, t, n, c }) => {
      const sick = !!ice(d, t).st.vir
      strike(d, ice(d, t), n(0), c)
      if (sick) cover(d, n(1))
    },
  },
  mutace: {
    name: 'Mutace',
    who: 'koi',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [[2, 3], [12, 18]],
    target: 'ice',
    r: [3, 3],
    text: 'Vynásob *Vir* cíle {0}×, hackerům a bossům přidá nejvýš {1}. *Smaže se.*',
    icon: 'Dna',
    ex: [true, true],
    ok: (d, t) => !!iceBy(d, t)?.st.vir,
    play: ({ d, t, n }) => {
      const i = ice(d, t)
      const more = (i.st.vir ?? 0) * (n(0) - 1)
      afflict(d, i, 'vir', ICE[i.k].rank ? Math.min(n(1), more) : more)
    },
  },
  vyvrelina: {
    name: 'Vyvřelina',
    who: 'koi',
    type: 'utok',
    rare: 2,
    cost: [1, 1],
    n: [[4, 8]],
    target: 'ice',
    r: [2, 2],
    text: 'Zásah {z0} a k tomu tolik, kolik má cíl *Viru*.',
    icon: 'Volcano',
    play: ({ d, t, n, c }) => void strike(d, ice(d, t), n(0) + (ice(d, t).st.vir ?? 0), c),
  },
  farma: {
    name: 'Serverová farma',
    who: 'koi',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[1, 2]],
    text: '*Těžáky* šíří o {0} víc *Viru*. Postav jeden tady.',
    icon: 'Server',
    play: ({ d, n }) => {
      power(d, 'farma', n(0))
      miner(d, d.pos)
    },
  },
  odpad: {
    name: 'Odpadní teplo',
    who: 'koi',
    type: 'utok',
    rare: 2,
    cost: [1, 1],
    n: [
      [6, 8],
      [4, 5],
    ],
    r: [2, 2],
    text: 'Zásah {z0} všemu ICE do vzdálenosti 2, za každý bod *Tepla* o {1} víc. Teplo klesne na 0.',
    icon: 'Heater',
    ok: (d, _, c) => near(d, range(d, c)).length > 0,
    play: ({ d, n, c }) => {
      const heat = d.p.teplo
      status(d, 'teplo', -heat)
      volley(d, range(d, c), n(0) + heat * n(1), c)
    },
  },
  retez: {
    name: 'Řetězová nákaza',
    who: 'koi',
    type: 'proces',
    rare: 2,
    cost: [1, 0],
    text: 'Když padne ICE s *Virem*, jeho Vir přejde na nejbližší další ICE.',
    icon: 'Link',
    play: ({ d }) => power(d, 'retez', 1),
  },
  ventil: {
    name: 'Přetlakový ventil',
    who: 'koi',
    type: 'utok',
    rare: 2,
    cost: [2, 2],
    n: [
      [14, 18],
      [3, 4],
    ],
    target: 'ice',
    r: [2, 2],
    text: 'Zásah {z0} a {1} navíc za každý bod *Tepla*.',
    icon: 'CircleGauge',
    play: ({ d, t, n, c }) => void strike(d, ice(d, t), n(0) + n(1) * d.p.teplo, c),
  },
  karantena: {
    name: 'Karanténa',
    who: 'koi',
    type: 'trik',
    rare: 2,
    cost: [1, 0],
    target: 'ice',
    r: [3, 3],
    text: '*Zmrazí* ICE, které má *Vir*. *Smaže se.*',
    icon: 'Snowflake',
    ex: [true, true],
    ok: (d, t) => !!iceBy(d, t)?.st.vir,
    play: ({ d, t }) => afflict(d, ice(d, t), 'zmraz', 1),
  },
  vykup: {
    name: 'Výkup',
    who: 'koi',
    type: 'trik',
    rare: 2,
    cost: [0, 0],
    n: [[1, 2]],
    text: 'Odpoj všechny *těžáky*. Za každý +1 takt a lízni {0}.',
    icon: 'HandCoins',
    ok: (d) => d.nodes.some((n) => n.miner),
    play: ({ d, n }) => {
      const list = d.nodes.filter((x) => x.miner)
      for (const x of list) x.miner = false
      gain(d, list.length)
      draw(d, list.length * n(0))
    },
  },
  podhoubi: {
    name: 'Podhoubí',
    who: 'koi',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [
      [2, 3],
      [1, 1],
    ],
    text: 'Všechno ICE v síti dostane *Vir* {0} a *Rušení* {1}.',
    icon: 'Trees',
    ok: (d) => d.ice.length > 0,
    play: ({ d, n }) => {
      for (const i of d.ice.slice()) {
        afflict(d, i, 'vir', n(0))
        afflict(d, i, 'ruseni', n(1))
      }
    },
  },
  epidemie: {
    name: 'Epidemie',
    who: 'koi',
    type: 'proces',
    rare: 3,
    cost: [2, 2],
    n: [[2, 3]],
    text: 'Na začátku každého tahu dostane všechno ICE v síti *Vir* {0}.',
    icon: 'Biohazard',
    play: ({ d, n }) => power(d, 'epidemie', n(0)),
  },
  reaktor: {
    name: 'Reaktor',
    who: 'koi',
    type: 'proces',
    rare: 3,
    cost: [2, 1],
    text: 'Na začátku každého tahu +1 takt a *Teplo* +1.',
    icon: 'Atom',
    play: ({ d }) => power(d, 'reaktor', 1),
  },
  jistic: {
    name: 'Hlavní jistič',
    who: 'koi',
    type: 'trik',
    rare: 3,
    cost: [2, 1],
    text: '*Zmrazí* všechno ICE s *Virem* v celé síti. *Smaže se.*',
    icon: 'ToggleLeft',
    ex: [true, true],
    ok: (d) => d.ice.some((i) => i.st.vir),
    play: ({ d }) => d.ice.filter((i) => i.st.vir).forEach((i) => afflict(d, i, 'zmraz', 1)),
  },
  roztaveni: {
    name: 'Roztavení',
    who: 'koi',
    type: 'utok',
    rare: 3,
    cost: [-1, -1],
    n: [[7, 10]],
    r: [2, 2],
    text: 'Všemu ICE do vzdálenosti 2 zásah {z0} za každý zbývající takt. *Teplo* +2.',
    icon: 'Radiation',
    ok: (d, _, c) => near(d, range(d, c)).length > 0,
    play: ({ d, n, c }) => {
      for (let i = 0; i < d.x; i++) volley(d, range(d, c), n(0), c)
      status(d, 'teplo', 2)
    },
  },

  // ---------------------------------------------------------------- PANTHER · rozběh, kořist, drápy
  vypad: {
    name: 'Výpad',
    who: 'panther',
    type: 'utok',
    rare: 0,
    cost: [1, 1],
    n: [[7, 10]],
    target: 'ice',
    r: [3, 4],
    text: 'Přiskoč k ICE a dej mu zásah {z0}.',
    icon: 'Rabbit',
    ok: (d, t) => landing(d, iceBy(d, t)!) >= 0,
    play: ({ d, t, n, c }) => {
      const i = ice(d, t)
      const to = landing(d, i)
      if (to !== d.pos && to >= 0) land(d, to, 'krok')
      d.bonus += d.p.rozbeh
      d.p.rozbeh = 0
      strike(d, iceBy(d, t), n(0), c)
    },
  },
  drap: {
    name: 'Dráp',
    who: 'panther',
    type: 'utok',
    rare: 0,
    cost: [0, 0],
    n: [[4, 6]],
    target: 'ice',
    text: 'Zásah {z0}.',
    icon: 'PawPrint',
    play: ({ d, t, n, c }) => void strike(d, ice(d, t), n(0), c),
  },
  dvojsek: {
    name: 'Dvojsek',
    who: 'panther',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[5, 7]],
    target: 'ice',
    text: 'Dvakrát zásah {z0}.',
    icon: 'Swords',
    play: ({ d, t, n, c }) => {
      strike(d, ice(d, t), n(0), c)
      d.bonus = 0
      strike(d, iceBy(d, t), n(0), c)
    },
  },
  odraz: {
    name: 'Odraz',
    who: 'panther',
    type: 'trik',
    rare: 1,
    cost: [0, 0],
    n: [
      [1, 2],
      [3, 4],
    ],
    text: '+{0} {0:skok|skoky|skoků} zdarma. {k1} *krytí*.',
    icon: 'ChevronsUp',
    play: ({ d, n }) => {
      d.skoky += n(0)
      cover(d, n(1))
    },
  },
  stopovani: {
    name: 'Stopování',
    who: 'panther',
    type: 'trik',
    rare: 1,
    cost: [0, 0],
    n: [[1, 2]],
    target: 'ice',
    r: [3, 4],
    text: 'Označ *kořist*. *Trhlina* {0}.',
    icon: 'Focus',
    ok: (d, t) => !iceBy(d, t)?.st.korist,
    play: ({ d, t, n }) => {
      afflict(d, ice(d, t), 'korist', 1)
      afflict(d, ice(d, t), 'trhlina', n(0))
    },
  },
  smyk: {
    name: 'Smyk',
    who: 'panther',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [
      [5, 7],
      [3, 4],
    ],
    text: '{k0} *krytí* a {1} navíc za každý skok v tomhle tahu.',
    icon: 'Tornado',
    play: ({ d, n }) => cover(d, n(0) + n(1) * d.now.skoky),
  },
  roztrhat: {
    name: 'Roztrhat',
    who: 'panther',
    type: 'utok',
    rare: 1,
    cost: [2, 2],
    n: [[14, 19]],
    target: 'ice',
    text: 'Zásah {z0}. Je-li cíl *kořist*, vrátí se ti 1 takt.',
    icon: 'Axe',
    play: ({ d, t, n, c }) => {
      const prey = !!ice(d, t).st.korist
      strike(d, ice(d, t), n(0), c)
      if (prey) gain(d, 1)
    },
  },
  svih: {
    name: 'Švih',
    who: 'panther',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[7, 10]],
    text: 'Zásah {z0} všemu sousednímu ICE.',
    icon: 'RotateCw',
    ok: (d, _, c) => near(d, range(d, c)).length > 0,
    play: ({ d, n, c }) => volley(d, range(d, c), n(0), c),
  },
  odkop: {
    name: 'Odkop',
    who: 'panther',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [
      [7, 10],
      [6, 8],
    ],
    target: 'ice',
    text: 'Zásah {z0} a odsuň ICE o uzel dál. Když není kam, zásah {1} navíc.',
    icon: 'ArrowUpFromLine',
    play: ({ d, t, n, c }) => {
      if (strike(d, ice(d, t), n(0), c)) return
      const i = iceBy(d, t)
      if (i && !shove(d, i)) wound(d, i, n(1), 'odkop')
    },
  },
  vrh: {
    name: 'Vrh',
    who: 'panther',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[5, 8]],
    target: 'ice',
    r: [3, 3],
    text: 'Zásah {z0}. Lízni 1.',
    icon: 'Send',
    play: ({ d, t, n, c }) => {
      strike(d, ice(d, t), n(0), c)
      draw(d, 1)
    },
  },
  zurivost: {
    name: 'Zuřivost',
    who: 'panther',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[1, 2]],
    text: '*Výkon* +{0}. Za každé zničené ICE *Výkon* +1.',
    icon: 'Flame',
    play: ({ d, n }) => {
      status(d, 'vykon', n(0))
      power(d, 'zurivost', 1)
    },
  },
  smrst: {
    name: 'Smršť',
    who: 'panther',
    type: 'utok',
    rare: 2,
    cost: [1, 1],
    n: [[4, 5]],
    target: 'ice',
    text: 'Zásah {z0} a znovu za každý skok v tomhle tahu.',
    icon: 'Wind',
    play: ({ d, t, n, c }) => {
      const times = 1 + d.now.skoky
      for (let i = 0; i < times; i++) {
        strike(d, iceBy(d, t), n(0), c)
        d.bonus = 0
      }
    },
  },
  hon: {
    name: 'Hon',
    who: 'panther',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [
      [2, 3],
      [1, 2],
    ],
    text: '+{0} {0:skok|skoky|skoků} zdarma. Lízni {1}.',
    icon: 'Footprints',
    play: ({ d, n }) => {
      d.skoky += n(0)
      draw(d, n(1))
    },
  },
  instinkt: {
    name: 'Instinkt',
    who: 'panther',
    type: 'proces',
    rare: 2,
    cost: [2, 1],
    text: 'První útok každého tahu stojí o 1 takt méně.',
    icon: 'Brain',
    play: ({ d }) => power(d, 'instinkt', 1),
  },
  zahryznout: {
    name: 'Zahryznout',
    who: 'panther',
    type: 'utok',
    rare: 2,
    cost: [1, 1],
    n: [
      [10, 13],
      [4, 6],
    ],
    target: 'ice',
    text: 'Zásah {z0}. Když ICE zničíš, −{1} % stopy. *Smaže se.*',
    icon: 'Bone',
    ex: [true, true],
    play: ({ d, t, n, c }) => {
      if (strike(d, ice(d, t), n(0), c)) cool(d, n(1))
    },
  },
  pach: {
    name: 'Pach',
    who: 'panther',
    type: 'trik',
    rare: 2,
    cost: [0, 0],
    n: [[1, 2]],
    r: [2, 3],
    text: '*Trhlina* {0} všemu ICE v okolí. Lízni 1.',
    icon: 'Scan',
    ok: (d, _, c) => near(d, range(d, c)).length > 0,
    play: ({ d, n, c }) => {
      near(d, range(d, c)).forEach((i) => afflict(d, i, 'trhlina', n(0)))
      draw(d, 1)
    },
  },
  smecka: {
    name: 'Smečka',
    who: 'panther',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [[3, 4]],
    text: 'Vezmi do ruky {0} *prchavé* Drápy.',
    icon: 'PawPrint',
    play: ({ d, n }) => {
      for (let i = 0; i < n(0) && d.hand.length < HAND; i++) make(d, 'drap', 'hand', { eth: true })
    },
  },
  brouseni: {
    name: 'Broušení',
    who: 'panther',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[3, 5]],
    text: 'Drápy mají zásah o {0} větší. Vezmi do ruky jeden *prchavý*.',
    icon: 'Sparkle',
    play: ({ d, n }) => {
      power(d, 'drapy', n(0))
      make(d, 'drap', 'hand', { eth: true })
    },
  },
  odveta: {
    name: 'Odveta',
    who: 'panther',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[5, 8]],
    text: 'Kdykoli tě ICE zasáhne, dostane zásah {0} zpátky.',
    icon: 'Repeat2',
    play: ({ d, n }) => power(d, 'odveta', n(0)),
  },
  smrtiskok: {
    name: 'Smrtící skok',
    who: 'panther',
    type: 'utok',
    rare: 3,
    cost: [2, 2],
    n: [
      [12, 15],
      [6, 9],
    ],
    target: 'ice',
    r: [4, 5],
    text: 'Přiskoč k ICE. Zásah {z0} a {1} navíc za každý skok v tomhle tahu.',
    icon: 'Rocket',
    ok: (d, t) => landing(d, iceBy(d, t)!) >= 0,
    play: ({ d, t, n, c }) => {
      const to = landing(d, ice(d, t))
      if (to !== d.pos && to >= 0) land(d, to, 'krok')
      d.bonus += d.p.rozbeh
      d.p.rozbeh = 0
      strike(d, iceBy(d, t), n(0) + n(1) * d.now.skoky, c)
    },
  },
  hlad: {
    name: 'Hlad',
    who: 'panther',
    type: 'proces',
    rare: 3,
    cost: [2, 1],
    text: 'Když zničíš ICE, +1 takt a lízni 1.',
    icon: 'Drumstick',
    play: ({ d }) => power(d, 'hlad', 1),
  },
  bezzastaveni: {
    name: 'Bez zastavení',
    who: 'panther',
    type: 'proces',
    rare: 3,
    cost: [2, 1],
    text: 'Každý tah máš o 2 skoky zdarma víc.',
    icon: 'FastForward',
    play: ({ d }) => {
      d.skokyMax += 2
      d.skoky += 2
    },
  },
  dorazka: {
    name: 'Dorážka',
    who: 'panther',
    type: 'utok',
    rare: 3,
    cost: [1, 1],
    n: [[10, 14]],
    target: 'ice',
    text: 'Zásah {z0}. ICE pod polovinou integrity ho dostane dvakrát.',
    icon: 'Skull',
    play: ({ d, t, n, c }) => {
      const weak = ice(d, t).hp * 2 <= ice(d, t).max
      strike(d, ice(d, t), n(0), c)
      if (weak) strike(d, iceBy(d, t), n(0), c)
    },
  },

  // ---------------------------------------------------------------- ECHO · ozvěna, nahrávky
  ozvena: {
    name: 'Ozvěna',
    who: 'echo',
    type: 'trik',
    rare: 0,
    cost: [1, 0],
    text: 'Příští program se přehraje dvakrát.',
    icon: 'Repeat',
    play: ({ d }) => status(d, 'ozvena', 1),
  },
  nahravka: {
    name: 'Nahrávka',
    who: 'echo',
    type: 'trik',
    rare: 0,
    cost: [1, 0],
    text: 'Vyber program v ruce. Příští tah dostaneš jeho kopii zdarma.',
    icon: 'CassetteTape',
    ok: (d) => d.hand.length > 0,
    play: ({ d }) => ask(d, { from: 'hand', act: 'nahrat', n: 1, text: 'Co se má nahrát?' }),
  },
  refren: {
    name: 'Refrén',
    who: 'echo',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[6, 8]],
    target: 'ice',
    text: 'Zásah {z0}. Příští tah se jednou vrátí zdarma.',
    icon: 'Music',
    play: ({ d, t, n, c }) => {
      strike(d, ice(d, t), n(0), c)
      if (!c.temp) d.tape.push(['refren', c.up])
    },
  },
  vazba: {
    name: 'Zpětná vazba',
    who: 'echo',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [
      [5, 7],
      [2, 3],
    ],
    target: 'ice',
    r: [2, 2],
    text: 'Zásah {z0} a {1} navíc za každý program v tomhle tahu.',
    icon: 'Mic',
    play: ({ d, t, n, c }) => void strike(d, ice(d, t), n(0) + n(1) * d.now.programy, c),
  },
  doznivani: {
    name: 'Doznívání',
    who: 'echo',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [[5, 7]],
    text: '{k0} *krytí*. Příští tah se jednou vrátí zdarma.',
    icon: 'Volume1',
    play: ({ d, n, c }) => {
      cover(d, n(0))
      if (!c.temp) d.tape.push(['doznivani', c.up])
    },
  },
  predehra: {
    name: 'Předehra',
    who: 'echo',
    type: 'trik',
    rare: 1,
    cost: [0, 0],
    n: [[2, 3]],
    text: 'Lízni {0}. Pak vrať 1 program z ruky na vrch zásobníku.',
    icon: 'ListMusic',
    play: ({ d, n }) => {
      draw(d, n(0))
      ask(d, { from: 'hand', act: 'nahoru', n: 1, text: 'Co se vrátí na vrch zásobníku?' })
    },
  },
  stopa: {
    name: 'Zvuková stopa',
    who: 'echo',
    type: 'utok',
    rare: 1,
    cost: [1, 1],
    n: [[6, 9]],
    target: 'ice',
    r: [3, 3],
    text: 'Zásah {z0}. Lízni 1.',
    icon: 'AudioWaveform',
    play: ({ d, t, n, c }) => {
      strike(d, ice(d, t), n(0), c)
      draw(d, 1)
    },
  },
  pretocit: {
    name: 'Přetočit',
    who: 'echo',
    type: 'trik',
    rare: 1,
    cost: [1, 0],
    text: 'Vrať do ruky 1 použitý program.',
    icon: 'Rewind',
    ok: (d) => d.used.length > 0,
    play: ({ d }) => ask(d, { from: 'used', act: 'vratit', n: 1, text: 'Který program se vrátí?' }),
  },
  hlasovka: {
    name: 'Hlasovka',
    who: 'echo',
    type: 'trik',
    rare: 1,
    cost: [1, 1],
    n: [[6, 10]],
    target: 'uzel',
    r: [2, 2],
    text: 'Postav na uzel *klam* s integritou {0}. Lízni 1.',
    icon: 'Voicemail',
    ok: (d, t) => !iceAt(d, t),
    play: ({ d, t, n }) => {
      decoy(d, t, n(0))
      draw(d, 1)
    },
  },
  rezonance: {
    name: 'Rezonance',
    who: 'echo',
    type: 'utok',
    rare: 1,
    cost: [2, 2],
    n: [[7, 10]],
    r: [1, 1],
    text: 'Dvakrát zásah {z0} všemu sousednímu ICE.',
    icon: 'Bell',
    ok: (d, _, c) => near(d, range(d, c)).length > 0,
    play: ({ d, n, c }) => {
      volley(d, range(d, c), n(0), c)
      volley(d, range(d, c), n(0), c)
    },
  },
  dvojrychlost: {
    name: 'Dvojitá rychlost',
    who: 'echo',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [[2, 3]],
    text: 'Lízni {0}. Náhodný program v ruce je tenhle tah zdarma.',
    icon: 'FastForward',
    play: ({ d, n }) => {
      draw(d, n(0))
      const list = d.hand.filter((c) => !CARDS[c.k].dead && CARDS[c.k].cost[c.up ? 1 : 0] > 0)
      if (list.length) list[roll(d.rng, list.length)].cost = 0
    },
  },
  kanal: {
    name: 'Druhý kanál',
    who: 'echo',
    type: 'proces',
    rare: 3,
    cost: [2, 1],
    text: 'První trik v každém tahu se přehraje dvakrát.',
    icon: 'Split',
    play: ({ d }) => power(d, 'kanal', 1),
  },
  sbor: {
    name: 'Sbor',
    who: 'echo',
    type: 'utok',
    rare: 2,
    cost: [2, 2],
    n: [
      [6, 8],
      [25, 34],
    ],
    target: 'ice',
    r: [2, 2],
    text: 'Zásah {z0} a 1 navíc za každý program v tomhle ponoru, nejvýš {1}.',
    icon: 'Users',
    play: ({ d, t, n, c }) => void strike(d, ice(d, t), n(0) + Math.min(n(1), d.sum.programy), c),
  },
  dozvuk: {
    name: 'Dozvuk',
    who: 'echo',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[5, 7]],
    text: 'Kdykoli se program přehraje podruhé, {0} *krytí*.',
    icon: 'Radio',
    play: ({ d, n }) => power(d, 'dozvuk', n(0)),
  },
  paska: {
    name: 'Původní páska',
    who: 'echo',
    type: 'proces',
    rare: 2,
    cost: [1, 1],
    n: [[1, 2]],
    text: 'Na začátku každého tahu dostaneš {0}× *prchavý* Šepot.',
    icon: 'Disc3',
    play: ({ d, n }) => power(d, 'paska', n(0)),
  },
  sepot: {
    name: 'Šepot',
    who: 'echo',
    type: 'utok',
    rare: 0,
    cost: [0, 0],
    n: [[5, 7]],
    target: 'ice',
    r: [3, 3],
    text: 'Zásah {z0}. *Smaže se.*',
    icon: 'Ear',
    ex: [true, true],
    play: ({ d, t, n, c }) => void strike(d, ice(d, t), n(0), c),
  },
  umlcet: {
    name: 'Umlčet',
    who: 'echo',
    type: 'trik',
    rare: 2,
    cost: [1, 0],
    n: [
      [2, 2],
      [2, 2],
    ],
    target: 'ice',
    r: [3, 3],
    text: '*Rušení* {0} a *Trhlina* {1}.',
    icon: 'MicOff',
    play: ({ d, t, n }) => {
      afflict(d, ice(d, t), 'ruseni', n(0))
      afflict(d, ice(d, t), 'trhlina', n(1))
    },
  },
  zpozdeni: {
    name: 'Zpoždění',
    who: 'echo',
    type: 'trik',
    rare: 2,
    cost: [1, 0],
    target: 'ice',
    r: [2, 3],
    text: '*Zmrazí* ICE. *Smaže se.*',
    icon: 'Hourglass',
    ex: [true, true],
    play: ({ d, t }) => afflict(d, ice(d, t), 'zmraz', 1),
  },
  vystrih: {
    name: 'Výstřižek',
    who: 'echo',
    type: 'trik',
    rare: 2,
    cost: [1, 1],
    n: [[8, 12]],
    text: '{k0} *krytí*. Smaž 1 program z ruky a lízni 1.',
    icon: 'Scissors',
    play: ({ d, n }) => {
      cover(d, n(0))
      draw(d, 1)
      ask(d, { from: 'hand', act: 'smazat', n: 1, text: 'Který program smažeš do konce ponoru?' })
    },
  },
  archiv: {
    name: 'Hlas z archivu',
    who: 'echo',
    type: 'trik',
    rare: 2,
    cost: [1, 0],
    text: 'Vezmi do ruky *prchavou* kopii použitého programu. *Smaže se.*',
    icon: 'Archive',
    ex: [true, true],
    ok: (d) => d.used.length > 0,
    play: ({ d }) => ask(d, { from: 'used', act: 'kopie', n: 1, text: 'Čí kopii chceš?' }),
  },
  smycka8: {
    name: 'Nekonečná smyčka',
    who: 'echo',
    type: 'proces',
    rare: 3,
    cost: [3, 2],
    text: 'Na konci tahu se nahraje poslední program, který v něm spustíš. Příští tah ho máš zdarma.',
    icon: 'Infinity',
    play: ({ d }) => power(d, 'smycka8', 1),
  },
  tisnove: {
    name: 'Tísňové volání',
    who: 'echo',
    type: 'utok',
    rare: 3,
    cost: [2, 2],
    n: [[8, 11]],
    target: 'ice',
    r: [2, 2],
    text: 'Třikrát zásah {z0}.',
    icon: 'PhoneCall',
    play: ({ d, t, n, c }) => {
      for (let i = 0; i < 3; i++) strike(d, iceBy(d, t), n(0), c)
    },
  },
  stereo: {
    name: 'Stereo',
    who: 'echo',
    type: 'trik',
    rare: 3,
    cost: [1, 0],
    text: 'Příští dva programy se přehrají dvakrát. *Smaže se.*',
    icon: 'Speaker',
    ex: [true, true],
    play: ({ d }) => status(d, 'ozvena', 2),
  },
  minuta: {
    name: 'Minuta ticha',
    who: 'echo',
    type: 'trik',
    rare: 3,
    cost: [2, 1],
    n: [[7, 9]],
    text: '−{0} % stopy. *Zmrazí* sousední ICE. *Smaže se.*',
    icon: 'VolumeX',
    ex: [true, true],
    play: ({ d, n }) => {
      cool(d, n(0))
      near(d, 1).forEach((i) => afflict(d, i, 'zmraz', 1))
    },
  },

  // ---------------------------------------------------------------- junk
  sum: {
    name: 'Šum',
    who: '*',
    type: 'smeti',
    rare: 0,
    cost: [0, 0],
    text: 'Nejde spustit. *Prchavý.*',
    icon: 'Tv',
    dead: true,
    eth: true,
  },
  prehrati: {
    name: 'Přehřátí',
    who: '*',
    type: 'smeti',
    rare: 0,
    cost: [0, 0],
    text: 'Nejde spustit. Když ti zůstane v ruce na konci tahu, +2 % stopy.',
    icon: 'ThermometerSun',
    dead: true,
  },
  reklama: {
    name: 'Reklama',
    who: '*',
    type: 'smeti',
    rare: 0,
    cost: [1, 1],
    text: 'Zavři ji. *Smaže se.*',
    icon: 'Megaphone',
    play: () => {},
  },
  dluh: {
    name: 'Dluh',
    who: '*',
    type: 'smeti',
    rare: 0,
    cost: [0, 0],
    text: 'Nejde spustit. Zmizí, jen když ho v útočišti nebo na trhu smažeš.',
    icon: 'Receipt',
    dead: true,
  },
}
for (const [k, def] of Object.entries(cards)) CARDS[k] = def

export const starters: Record<string, string[]> = {
  zero: ['step', 'step', 'step', 'step', 'kryt', 'kryt', 'kryt', 'kryt', 'vratka', 'klam'],
  koi: ['step', 'step', 'step', 'step', 'kryt', 'kryt', 'kryt', 'kryt', 'nakaza', 'tezak'],
  panther: ['step', 'step', 'step', 'step', 'kryt', 'kryt', 'kryt', 'kryt', 'vypad', 'drap'],
  echo: ['step', 'step', 'step', 'step', 'kryt', 'kryt', 'kryt', 'kryt', 'ozvena', 'nahravka'],
}
