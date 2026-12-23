import { around, decoyAt, free, linkBetween, reach } from './dive.ts'
import { CARDS, ICE, TUNE } from './registry.ts'
import { pick, sample } from './rng.ts'
import type { Dive, Ice, IceDef, Intent } from './types.ts'

type Three = [number, number, number]
const by = (d: Dive, a: Three) => a[d.act - 1]
const hurts = (d: Dive, a: Three) => Math.round(by(d, a) * (d.boss ? TUNE.bossDmg : TUNE.dmg)[d.act - 1] * (d.grow ?? 1))
/** Fixed cycles keep every opponent learnable. */
function beat(i: Ice, n: number) {
  const k = i.mem.n ?? 0
  i.mem.n = (k + 1) % n
  return k
}
const hit = (d: Dive, r: number, a: Three, times?: number): Intent => ({ t: 'hit', r, dmg: hurts(d, a), times })
const chase = (d: Dive, steps: number, a: Three, times?: number): Intent => ({
  t: 'chase',
  steps,
  dmg: hurts(d, a),
  times,
})
const wait = (text: string): Intent => ({ t: 'charge', text })
const far = (d: Dive, i: Ice) => reach(d, i.node)[d.pos]
const zoneAround = (d: Dive, n: number) => [n, ...around(d, n)]
const say = (d: Dive, i: Ice, text: string) => d.out?.push({ e: 'say', uid: i.uid, text })

/** First link on the shortest way from the player to the core. */
function gate(d: Dive): number {
  const core = d.nodes.find((n) => n.k === 'jadro') ?? d.nodes[d.nodes.length - 1]
  const map = reach(d, core.id)
  const next = around(d, d.pos)
    .filter((n) => map[n] >= 0 && map[n] < map[d.pos])
    .sort((a, b) => map[a] - map[b] || a - b)[0]
  return next === undefined ? -1 : linkBetween(d, d.pos, next)
}
/** The next node on the way out, around the player where that is no longer. −1 while the way is blocked. */
export function route(d: Dive, i: Ice): number {
  const exit = d.nodes.find((n) => n.k === 'vychod')
  if (!exit) return -1
  const map = reach(d, exit.id)
  const near = around(d, d.pos)
  const spots = around(d, i.node)
    .filter((n) => map[n] >= 0 && map[n] < map[i.node] && free(d, n) && !decoyAt(d, n))
    .sort((a, b) => map[a] - map[b] || Number(near.includes(a)) - Number(near.includes(b)) || a - b)
  return spots[0] ?? -1
}
/** A free node beside the player, preferably on the far side. */
function beside(d: Dive, i: Ice): number {
  const map = reach(d, i.node)
  const spots = around(d, d.pos)
    .filter((n) => free(d, n) && !decoyAt(d, n))
    .sort((a, b) => map[b] - map[a] || a - b)
  return spots[0] ?? -1
}

const ice: Record<string, IceDef> = {
  hlidka: {
    name: 'Hlídka',
    desc: 'Jde po tobě uzel za uzlem. Každý třetí tah zůstane stát a vystřelí na dva uzly daleko.',
    hp: [20, 37, 64],
    icon: 'Shield',
    plan: (d, i) => (beat(i, 3) < 2 ? chase(d, 1, [12, 18, 28]) : hit(d, 2, [17, 25, 40])),
  },
  ohar: {
    name: 'Ohař',
    desc: 'Běží za tebou dva uzly za tah a kousne, když tě dohoní.',
    hp: [13, 26, 46],
    icon: 'Dog',
    plan: (d) => chase(d, 2, [8, 14, 24]),
  },
  sirena: {
    name: 'Siréna',
    desc: 'Spí, dokud se nepřiblížíš na dva uzly. Pak každý tah zvedá poplach.',
    hp: [10, 19, 34],
    icon: 'Siren',
    sleep: 2,
    plan: () => ({ t: 'alarm', n: 1 }),
  },
  zrcadlo: {
    name: 'Zrcadlo',
    desc: 'Pomalu se blíží. Každý útok ti zčásti vrátí jako stopu. Virus ani past neodrazí.',
    hp: [18, 33, 56],
    icon: 'FlipHorizontal2',
    thorns: (d) => hurts(d, [5, 7, 12]),
    plan: (d) => chase(d, 1, [8, 14, 22]),
  },
  ostrel: {
    name: 'Zaměřovač',
    desc: 'Zaměří uzel, na kterém stojíš. Na konci tahu do něj vypálí, ať jsi kdekoli. Po dvou ranách nabíjí.',
    hp: [11, 21, 37],
    icon: 'Crosshair',
    plan: (d, i) =>
      beat(i, 3) < 2 ? { t: 'mark', nodes: [d.pos], dmg: hurts(d, [17, 26, 44]) } : wait('Nabíjí'),
  },
  kat: {
    name: 'Kat',
    desc: 'Tah se napřahuje. Pak dopadne na tvůj uzel i na všechny sousední.',
    hp: [33, 59, 102],
    icon: 'Gavel',
    plan: (d, i) =>
      beat(i, 2) < 1
        ? wait('Napřahuje se')
        : { t: 'mark', nodes: zoneAround(d, d.pos), dmg: hurts(d, [21, 43, 68]) },
  },
  pavouk: {
    name: 'Pavouk',
    desc: 'Opřede linku před tebou. Skok přes pavučinu stojí o takt víc.',
    hp: [15, 30, 52],
    icon: 'Bug',
    plan: (d, i) => {
      const link = gate(d)
      if (beat(i, 2) === 0 && link >= 0 && !d.links[link].web)
        return { t: 'web', link, dmg: hurts(d, [8, 14, 22]) }
      return chase(d, 2, [9, 16, 24])
    },
  },
  mnozitel: {
    name: 'Množitel',
    desc: 'Každý druhý tah vypustí Úlomek. Nech ho být a zaplní ti síť.',
    hp: [22, 42, 72],
    icon: 'Copy',
    plan: (d, i) =>
      beat(i, 2) === 0 && d.ice.filter((x) => x.k === 'ulomek').length < 3
        ? { t: 'spawn', kind: 'ulomek', n: 1 }
        : hit(d, 1, [6, 10, 18]),
  },
  posel: {
    name: 'Posel',
    desc: 'O tebe se nestará. Každý tah popojde o uzel k východu. Když mu zastoupíš cestu, čeká. Když doběhne, poplach stoupne o 2 a vstupem přijde další.',
    hp: [22, 38, 62],
    icon: 'Package',
    plan: (d, i) => {
      const to = route(d, i)
      return to < 0 ? wait('Čeká, až se uvolní cesta') : { t: 'run', to }
    },
  },
  ulomek: {
    name: 'Úlomek',
    desc: 'Malý a otravný. Pleteš se mu do cesty.',
    hp: [6, 11, 19],
    icon: 'Shell',
    plan: (d) => chase(d, 1, [5, 9, 14]),
  },
  opravar: {
    name: 'Opravář',
    desc: 'Opravuje nejpoškozenější ICE. Když není co opravit, přidá pancíř.',
    hp: [13, 24, 43],
    icon: 'Wrench',
    plan: (d, i) => {
      const worst = d.ice
        .slice()
        .sort((a, b) => b.max - b.hp - (a.max - a.hp) || Number(a === i) - Number(b === i))[0]
      return { t: 'heal', amount: by(d, [6, 10, 15]), to: worst.uid }
    },
  },
  stitonos: {
    name: 'Štítonoš',
    desc: 'Střídá pancíř pro sebe i sousedy s krokem k tobě a úderem.',
    hp: [26, 50, 83],
    icon: 'ShieldHalf',
    plan: (d, i) => (beat(i, 2) === 0 ? { t: 'guard', armor: by(d, [5, 8, 12]), r: 1 } : chase(d, 1, [13, 22, 34])),
  },
  parazit: {
    name: 'Parazit',
    desc: 'Skoro nebolí, ale přimíchá ti do zásobníku Šum.',
    hp: [9, 18, 30],
    icon: 'Worm',
    plan: (d) => ({ t: 'chase', steps: 2, dmg: hurts(d, [3, 6, 10]), junk: 'sum' }),
  },
  stin: {
    name: 'Stín',
    desc: 'Objeví se hned vedle tebe. Další tah udeří, pokud neodejdeš.',
    hp: [14, 28, 47],
    icon: 'Ghost',
    plan: (d, i) => {
      if (beat(i, 2) === 0 || far(d, i) !== 1) {
        const node = far(d, i) === 1 ? -1 : beside(d, i)
        i.mem.n = 1
        if (node >= 0) return { t: 'blink', node }
      }
      i.mem.n = 0
      return hit(d, 1, [15, 25, 40])
    },
  },
  zamek: {
    name: 'Zámečník',
    desc: 'Zavírá linky, kterými chceš jít. Zavřená linka se po tahu zase otevře.',
    hp: [16, 31, 53],
    icon: 'Lock',
    plan: (d, i) => {
      const link = gate(d)
      return beat(i, 2) === 0 && link >= 0 ? { t: 'lock', link } : chase(d, 1, [9, 16, 24])
    },
  },
  beran: {
    name: 'Beran',
    desc: 'Dojde až k tobě a každým zásahem tě vytlačí o uzel zpátky ke vstupu.',
    hp: [29, 53, 91],
    icon: 'Tractor',
    plan: (d) => ({ t: 'chase', steps: 1, dmg: hurts(d, [13, 22, 34]), push: true }),
  },

  // ---------------------------------------------------------------- elita: jeden styl, jedno pravidlo
  tezar: {
    name: 'Těžař',
    desc: 'Těží přímo v tvé síti. Každý třetí tah mu trvale naroste Výkon.',
    hp: [62, 127, 232],
    icon: 'Pickaxe',
    rank: 'elita',
    plan: (d, i) => {
      const k = beat(i, 3)
      if (k === 0) return { t: 'buff', n: by(d, [2, 3, 5]), armor: by(d, [6, 9, 13]) }
      return k === 1 ? hit(d, 2, [15, 25, 40]) : chase(d, 2, [8, 16, 25], 2)
    },
  },
  kuryr: {
    name: 'Kurýr',
    desc: 'Závodí s tebou o data. Co sebere, vrátí, až když padne. Bez dat běží za tebou.',
    hp: [46, 97, 176],
    icon: 'Bike',
    rank: 'elita',
    plan: (d, i) => {
      const map = reach(d, i.node, false, true)
      const goal = d.nodes
        // What the player has come for stays where it is.
        .filter((n) => (n.k === 'data' || (n.k === 'zaznam' && d.goal.k !== 'vymaz')) && !n.done && n.need > 0 && map[n.id] >= 0)
        .filter((n) => free(d, n.id) || n.id === i.node)
        .sort((a, b) => map[a.id] - map[b.id])[0]
      if (goal && beat(i, 2) === 1) return { t: 'grab', node: goal.id, steps: 3 }
      return chase(d, 3, [8, 16, 25], 2)
    },
    die: (d, i) => {
      if (i.mem.kapsa) d.loot.money += i.mem.kapsa
      if (i.mem.pamet) d.loot.memories += i.mem.pamet
      for (const n of d.nodes) delete n.robbed
    },
  },
  lovec: {
    name: 'Lovec',
    desc: 'Zaměří tě, dohoní a kousne. Po každém kole je silnější.',
    hp: [53, 110, 202],
    icon: 'Target',
    rank: 'elita',
    plan: (d, i) => {
      const k = beat(i, 3)
      if (k === 0) return { t: 'mark', nodes: zoneAround(d, d.pos), dmg: hurts(d, [15, 28, 45]) }
      if (k === 1) return chase(d, 3, [13, 25, 40])
      i.st.vykon = (i.st.vykon ?? 0) + by(d, [1, 2, 3])
      return chase(d, 2, [9, 17, 29], 2)
    },
  },
  strazce: {
    name: 'Strážce',
    desc: 'Pancíř mu mezi tahy zůstává. Než ho prorazíš, zamyká ti cestu.',
    hp: [48, 101, 188],
    icon: 'Castle',
    rank: 'elita',
    solid: true,
    born: (d, i) => {
      i.armor = by(d, [14, 22, 32])
    },
    plan: (d, i) => {
      const k = beat(i, 3)
      if (k < 2) {
        const link = gate(d)
        const blow = chase(d, 1, [17, 31, 51])
        // He walks first, otherwise he would shut the door in front of himself.
        return k === 1 && link >= 0 ? [blow, { t: 'lock', link }] : blow
      }
      return { t: 'guard', armor: by(d, [8, 12, 18]), r: 1 }
    },
  },
  makler: {
    name: 'Makléř',
    desc: 'Každý jeho zásah ti vezme peníze z kořisti. A občas podstrčí reklamu.',
    hp: [53, 110, 205],
    icon: 'HandCoins',
    rank: 'elita',
    plan: (d, i) => {
      const k = beat(i, 3)
      if (k === 1) return { t: 'junk', card: 'reklama', n: 2, dmg: hurts(d, [8, 16, 25]), r: 3 }
      return k === 0 ? { t: 'hit', r: 3, dmg: hurts(d, [13, 23, 39]), steal: 8 } : chase(d, 2, [15, 25, 40])
    },
    die: (d) => {
      d.loot.money += by(d, [12, 18, 26])
    },
  },
  prizrak: {
    name: 'Stín',
    desc: 'Objeví se vedle tebe a hned udeří. Pak kolem sebe všechno zhasne.',
    hp: [54, 106, 196],
    icon: 'Moon',
    rank: 'elita',
    plan: (d, i) => {
      const k = beat(i, 3)
      if (k === 0) {
        const node = beside(d, i)
        const blow = hit(d, 1, [13, 24, 37])
        return node >= 0 ? [{ t: 'blink', node }, blow] : blow
      }
      if (k === 1) return chase(d, 2, [17, 31, 48])
      return { t: 'mark', nodes: zoneAround(d, i.node), dmg: hurts(d, [18, 34, 54]) }
    },
  },
  archivar: {
    name: 'Archivář',
    desc: 'Zapíše si tvůj poslední program v tahu. Po útoku udeří zdálky, po triku si přidá pancíř, po procesu zesílí.',
    hp: [55, 116, 211],
    icon: 'BookOpen',
    rank: 'elita',
    plan: (d) => {
      const last = d.last && CARDS[d.last[0]].type
      if (last === 'utok') return hit(d, 3, [15, 28, 45])
      if (last === 'trik') return [{ t: 'guard', armor: by(d, [8, 12, 18]), r: 1 }, chase(d, 1, [8, 16, 25])]
      if (last === 'proces') return { t: 'buff', n: by(d, [2, 3, 4]) }
      return chase(d, 2, [13, 23, 36])
    },
  },
  duelant: {
    name: 'Duelant',
    desc: 'Střídá výpad a kryt. Kdo do něj sekne, když se kryje, dostane ránu zpátky.',
    hp: [55, 112, 209],
    icon: 'Swords',
    rank: 'elita',
    thorns: (d, i) => (i.mem.kryt ? hurts(d, [8, 14, 22]) : 0),
    plan: (d, i) => {
      const k = beat(i, 2)
      i.mem.kryt = k
      if (k === 1) return { t: 'buff', n: by(d, [1, 2, 2]), armor: by(d, [5, 8, 12]) }
      return chase(d, 3, [9, 17, 29], 2)
    },
  },

  // ---------------------------------------------------------------- konečné
  panther: {
    name: 'Panther',
    desc: 'Kdo skončí tah tam, kde ho začal, toho si změří a příště ho zasáhne o polovinu víc. Pod polovinou integrity zuří.',
    hp: [128, 209, 260],
    icon: 'Cat',
    rank: 'boss',
    // Whoever stays on one roof is an easy mark, so this is the fight where the player has to run.
    plan: (d, i) => {
      const stood = i.mem.strecha === d.pos + 1
      i.mem.strecha = d.pos + 1
      if (stood && !i.mem.meri) say(d, i, 'Nehýbeš se. Děkuju.')
      i.mem.meri = Number(stood)
      const more = (a: Three) => a.map((x) => Math.round(x * (stood ? 1.5 : 1))) as Three
      const k = beat(i, 4)
      if (k === 0) return chase(d, 3, more([4, 10, 15]), 3)
      if (k === 1) return [{ t: 'mark', nodes: zoneAround(d, d.pos), dmg: hurts(d, more([14, 26, 48])) }, chase(d, 2, more([6, 11, 20]))]
      if (k === 2) return { t: 'buff', n: by(d, more([2, 3, 4])), armor: by(d, [10, 14, 18]) }
      return chase(d, 4, more([17, 34, 56]))
    },
    note: (d, i) => {
      const now = i.mem.meri && !i.st.zmraz ? 'Změřila si tě, její plán je teď o polovinu silnější.' : ''
      if (i.mem.strecha !== d.pos + 1) return now || undefined
      return now ? now + ' Skonči tah jinde.' : 'Když skončíš tah tady, příště udeří o polovinu víc.'
    },
    hit: (d, i) => {
      if (i.hp * 2 > i.max || i.mem.zuri) return
      i.mem.zuri = 1
      i.st.vykon = (i.st.vykon ?? 0) + 2
      say(d, i, 'Dost. Teď už běžím naplno.')
    },
  },
  regent: {
    name: 'Regent',
    desc: 'Na plánu si špendlí každý uzel, na který vkročíš. Špendlíky pak odpálí. Hledej nové cesty.',
    hp: [120, 198, 250],
    icon: 'MapPin',
    rank: 'boss',
    plan: (d, i) => {
      const k = beat(i, 4)
      if (k === 0) {
        for (const n of d.nodes) n.seen = n.id === d.pos
        return chase(d, 2, [9, 18, 31], 2)
      }
      const pins: Intent = {
        t: 'mark',
        nodes: d.nodes.filter((n) => n.seen).map((n) => n.id),
        dmg: hurts(d, [15, 29, 49]),
      }
      if (k === 1) return [pins, chase(d, 1, [7, 13, 22])]
      if (k === 2 && d.ice.length < 3) return [pins, { t: 'spawn', kind: 'hlidka', n: 1 }]
      return [pins, hit(d, 2, [8, 14, 27])]
    },
  },
  nyx: {
    name: 'Nyx',
    desc: 'Zhasíná uzly. Kdo zůstane ve tmě, toho najde. Světla jsou každý tah jinde.',
    hp: [130, 216, 270],
    icon: 'MoonStar',
    rank: 'boss',
    plan: (d, i) => {
      const k = beat(i, 3)
      const low = i.hp * 2 <= i.max
      if (k === 2) return chase(d, 3, [8, 14, 27], 2)
      // One neighbour always stays lit, so there is a way out of every blackout.
      const near = around(d, d.pos).filter((n) => free(d, n))
      const lit = near.length ? [pick(d.rng, near)] : []
      const rest = d.nodes.map((n) => n.id).filter((n) => !lit.includes(n) && n !== i.node)
      const count = Math.ceil(rest.length * (low ? 0.8 : 0.6))
      const night: Intent = {
        t: 'dark',
        nodes: [...new Set([d.pos, ...sample(d.rng, rest, count)])],
        dmg: hurts(d, [16, 30, 53]),
      }
      return k === 1 || low ? [night, chase(d, 2, [7, 13, 22])] : night
    },
  },
  rook: {
    name: 'Rook',
    desc: 'Hraje šachy půdorysy čtvrtí. Bije po celé řadě a posílá pěšce. Pěšec, který dojde na tvou stranu, se změní ve věž.',
    hp: [120, 176, 240],
    icon: 'ChessRook',
    rank: 'boss',
    plan: (d, i) => {
      const k = beat(i, 3)
      const mine = d.nodes[d.pos]
      const row: Intent = {
        t: 'mark',
        nodes: d.nodes.filter((n) => n.layer === mine.layer).map((n) => n.id),
        dmg: hurts(d, [15, 29, 49]),
      }
      const lane: Intent = {
        t: 'mark',
        nodes: d.nodes.filter((n) => Math.abs(n.y - mine.y) < 0.28).map((n) => n.id),
        dmg: hurts(d, [14, 25, 43]),
      }
      const pawns: Intent = { t: 'spawn', kind: 'pesec', n: 1 }
      if (k === 0) return d.ice.length < 5 ? [row, pawns] : [row, lane]
      if (k === 1) return [lane, hit(d, 2, [7, 13, 22])]
      return d.ice.length < 4 ? [{ t: 'spawn', kind: 'pesec', n: 2 }, hit(d, 3, [9, 18, 31])] : [row, lane]
    },
  },
  pesec: {
    name: 'Pěšec',
    desc: 'Postupuje ke vstupu. Když tam dojde, promění se ve věž.',
    hp: [9, 15, 21],
    icon: 'ChessPawn',
    plan: (d, i) => {
      if (far(d, i) <= 2) return chase(d, 1, [6, 12, 21])
      return { t: 'grab', node: 0, steps: 1 }
    },
    after: (d, i) => {
      if (i.node !== 0) return
      i.k = 'vez'
      i.max = i.hp = by(d, [20, 30, 44])
      i.mem.n = 0
      d.out?.push({ e: 'status', uid: i.uid, k: 'promena', n: 1 })
    },
  },
  vez: {
    name: 'Věž',
    desc: 'Proměněný pěšec. Bije po celé své řadě.',
    hp: [20, 33, 44],
    icon: 'ChessRook',
    plan: (d) => ({
      t: 'mark',
      nodes: d.nodes.filter((n) => n.layer === d.nodes[d.pos].layer).map((n) => n.id),
      dmg: hurts(d, [9, 18, 32]),
    }),
  },
  vypravci: {
    name: 'Výpravčí',
    desc: 'Řídí každý spoj v téhle síti. Ohlášený vlak projede celou řadou a smete v ní všechno, i jeho cestující. Když projede jeho vlastní řadou, polovinu schytá sám.',
    hp: [130, 180, 240],
    icon: 'TrainFront',
    rank: 'boss',
    plan: (d, i) => {
      const part = i.mem.faze ?? 0
      const last = Math.max(...d.nodes.map((n) => n.layer))
      const mine = d.nodes[d.pos].layer
      const k = beat(i, 3)
      const rows = [mine]
      if (part > 0) rows.push(mine === last ? mine - 1 : mine + 1)
      if (part > 1) rows.push(Math.max(0, mine - 1))
      const train: Intent = { t: 'train', rows: [...new Set(rows)], dmg: hurts(d, [21, 32, 46]) }
      const people: Intent = { t: 'spawn', kind: 'cestujici', n: 1 + Number(part > 0) }
      if (k === 0) return part ? [train, hit(d, 3, [7, 12, 18])] : train
      if (k === 1 && d.ice.length < 3 + part) return [people, hit(d, 3, [9, 15, 22])]
      if (part > 1 && k === 2) return [{ t: 'buff', n: by(d, [1, 2, 3]) }, train]
      return hit(d, 4, [7, 12, 19], 2)
    },
    hit: (d, i) => {
      const part = i.hp * 3 <= i.max ? 2 : i.hp * 3 <= i.max * 2 ? 1 : 0
      if (part <= (i.mem.faze ?? 0)) return
      i.mem.faze = part
      i.mem.n = 0
      i.mem.odolny = 0
      say(
        d,
        i,
        part === 1
          ? 'Zpoždění hlásím devět let. Nastupte si, prosím.'
          : 'Sečetl jsem je všechny. Jedno místo pořád chybí. Tvoje.',
      )
    },
  },
  cestujici: {
    name: 'Cestující',
    desc: 'Nechce ti ublížit. Jen se tě drží a nechce sedět sám.',
    hp: [10, 16, 22],
    icon: 'PersonStanding',
    plan: (d) => chase(d, 1, [4, 10, 17]),
  },
}
for (const [k, def] of Object.entries(ice)) ICE[k] = def

export const eliteByStyle: Record<string, string> = {
  Těžař: 'tezar',
  Kurýr: 'kuryr',
  Lovec: 'lovec',
  Strážce: 'strazce',
  Makléř: 'makler',
  Stín: 'prizrak',
  Archivář: 'archivar',
  Duelant: 'duelant',
}
