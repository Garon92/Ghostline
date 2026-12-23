import { around, cover, draw, free, gain, hurt, linkBetween, make, raise, reach, stands, status } from './dive.ts'
import { decoy } from './cards.ts'
import { RULES } from './registry.ts'
import { pick, roll } from './rng.ts'
import type { Dive, NodeKind, RuleDef } from './types.ts'

/** Turns plain nodes into something else. */
function convert(d: Dive, k: NodeKind, n: number) {
  const plain = d.nodes.filter((x) => x.k === 'uzel' && x.layer > 0)
  for (let i = 0; i < n && plain.length; i++) plain.splice(roll(d.rng, plain.length), 1)[0].k = k
}
function cache(d: Dive, k: 'data' | 'zaznam', value: number) {
  const spot = d.nodes.filter((x) => x.k === 'uzel' && x.layer > 1).sort((a, b) => b.layer - a.layer)[0]
  if (!spot) return
  spot.k = k
  spot.need = 1
  spot.value = value
}

// Every district plays by one rule of its own. It holds for the whole dive and shows in the header.
const rules: Record<string, RuleDef> = {
  smycka: {
    name: 'Obě větve vedou sem',
    text: 'Ze vstupu vede linka navíc až doprostřed sítě.',
    tone: 'dobre',
    setup: (d) => {
      const map = reach(d, 0)
      const top = Math.max(...map)
      const spots = d.nodes.filter((n) => free(d, n.id) && map[n.id] > 1 && map[n.id] < top)
      if (spots.length) d.links.push({ a: 0, b: pick(d.rng, spots).id, cut: 0, web: 0, made: true })
    },
  },
  okna: {
    name: 'Zhasnutá okna',
    text: 'V síti jsou o dva temné uzly víc.',
    tone: 'dobre',
    setup: (d) => convert(d, 'stin', 2),
  },
  mlha: {
    name: 'Mlha na nábřeží',
    text: 'V prvním tahu tě ICE nevidí.',
    tone: 'dobre',
    start: (d) => {
      d.p.neviditelnost = Math.max(1, d.p.neviditelnost)
    },
  },
  vyprodej: {
    name: 'Noční výprodej',
    text: 'Jeden datový sklad navíc. Poplach začíná na 1.',
    tone: 'oboji',
    setup: (d) => {
      cache(d, 'data', [18, 24, 30][d.act - 1])
      d.poplach = 1
    },
  },
  sestra: {
    name: 'Noční sestra',
    text: 'Po splnění ponoru −5 % stopy.',
    tone: 'dobre',
    win: (d) => {
      d.stopa = Math.max(0, d.stopa - 5)
    },
  },
  promitani: {
    name: 'Dvojí promítání',
    text: 'První program v ponoru se přehraje dvakrát.',
    tone: 'dobre',
    start: (d) => status(d, 'ozvena', 1),
  },
  dobirka: {
    name: 'Na dobírku',
    text: 'Každý třetí tah lízneš o 2 programy víc.',
    tone: 'dobre',
    turn: (d) => {
      if (d.turn % 3 === 0) draw(d, 2)
    },
  },
  zdymadla: {
    name: 'Zdymadla',
    text: 'Dvě linky se střídají. Když je jedna otevřená, druhá je zavřená.',
    tone: 'oboji',
    setup: (d) => {
      const list = d.links.map((_, i) => i).filter((i) => d.links[i].a !== 0 && d.links[i].b !== 0)
      const a = list.splice(roll(d.rng, list.length), 1)[0]
      const b = list.splice(roll(d.rng, list.length), 1)[0]
      if (a === undefined || b === undefined) return
      d.mem.zdymA = a
      d.mem.zdymB = b
      d.links[a].cut = 99
      // Never lock the way to the core for good.
      if (reach(d, 0).some((v) => v < 0)) d.links[a].cut = 0
    },
    after: (d) => {
      const { zdymA: a, zdymB: b } = d.mem
      if (a === undefined) return
      const open = d.links[a].cut >= 90
      d.links[a].cut = open ? 0 : 99
      d.links[b].cut = open ? 99 : 0
      d.out?.push({ e: 'link', i: a, k: open ? 'open' : 'cut' }, { e: 'link', i: b, k: open ? 'cut' : 'open' })
    },
  },
  vyhybky: {
    name: 'Zrezivělé výhybky',
    text: 'Za každý třetí skok v ponoru 4 krytí.',
    tone: 'dobre',
    jump: (d) => {
      if (d.sum.skoky % 3 === 0) cover(d, 4)
    },
  },
  pokoj307: {
    name: 'Klíč od 307',
    text: 'Ponor začínáš s kopií náhodného programu z balíčku. Zdarma.',
    tone: 'dobre',
    turn: (d) => {
      if (d.turn !== 1 || !d.draw.length) return
      const c = pick(d.rng, d.draw)
      make(d, c.k, 'hand', { up: c.up, cost: 0, eth: true })
    },
  },
  signal: {
    name: 'Silný signál',
    text: 'Všechny útoky dosáhnou o uzel dál. Tvoje i jejich.',
    tone: 'oboji',
  },
  poryvy: {
    name: 'Vítr v zádech',
    text: 'Každý lichý tah máš o 1 skok zdarma víc.',
    tone: 'dobre',
    turn: (d) => {
      if (d.turn % 2) d.skoky++
    },
  },
  prelet: {
    name: 'Přelet družice',
    text: 'Každý třetí tah máš o 1 takt víc.',
    tone: 'dobre',
    turn: (d) => {
      if (d.turn % 3 === 0) gain(d, 1)
    },
  },
  dochazka: {
    name: 'Docházkový systém',
    text: 'Od pátého tahu roste poplach dvakrát rychleji. O 40 % víc peněz.',
    tone: 'oboji',
    pay: 1.4,
    after: (d) => {
      if (d.turn >= 5 && !stands(d)) raise(d, 1)
    },
  },
  zavahani: {
    name: 'Zadrhnutý ciferník',
    text: 'Každý čtvrtý tah se hodiny zastaví a ICE nic neudělá.',
    tone: 'dobre',
    turn: (d) => {
      if (d.turn % 4 === 0)
        for (const i of d.ice)
          if (!i.asleep) {
            i.intent = { t: 'charge', text: 'Hodiny stojí' }
            delete i.also
          }
    },
  },
  koreny: {
    name: 'Prorostlé kořeny',
    text: 'Vir na ICE neslábne. Všechno ICE začíná s Virem 2.',
    tone: 'dobre',
    start: (d) => d.ice.forEach((i) => (i.st.vir = (i.st.vir ?? 0) + 2)),
  },
  prilety: {
    name: 'Příletová hala',
    text: 'Poplach začíná na 2. Za každé zničené ICE +5 $.',
    tone: 'oboji',
    setup: (d) => {
      d.poplach = 2
    },
    kill: (d) => {
      d.loot.money += 5
    },
  },
  eon: {
    name: 'Kilometr 89',
    text: 'První tah trvá déle: máš o 2 takty víc.',
    tone: 'dobre',
    turn: (d) => {
      if (d.turn === 1) gain(d, 2)
    },
  },
  kartoteka: {
    name: 'Otevřená kartotéka',
    text: 'V síti je jedna vzpomínka navíc.',
    tone: 'dobre',
    setup: (d) => cache(d, 'zaznam', 1),
  },
  sny: {
    name: 'Tiché oddělení',
    text: 'Všechno ICE spí. Probudí ho dotek, poplach 4, nebo když přijdeš až k němu.',
    tone: 'dobre',
    setup: (d) => d.ice.forEach((i) => (i.asleep = true)),
  },
  voda: {
    name: 'Stoupající voda',
    text: 'Od třetího tahu voda zaplavuje síť od vstupu. Skončit v ní tah stojí 6 % stopy.',
    tone: 'zle',
    after: (d) => {
      const level = d.turn - 2
      if (level < 0) return
      const last = Math.max(...d.nodes.map((n) => n.layer))
      for (const n of d.nodes)
        if (n.layer === level && n.layer < last - 1 && !n.flood) {
          n.flood = true
          d.out?.push({ e: 'node', id: n.id, k: 'flood' })
        }
    },
  },
  zar: {
    name: 'Žár z pecí',
    text: 'Na konci každého tahu +2 % stopy. Tvoje útoky mají zásah o 3 větší.',
    tone: 'oboji',
    dmg: (_d, _n, amount) => amount + 3,
    end: (d) => hurt(d, 2, undefined, true),
  },
  zaval: {
    name: 'Praská výztuž',
    text: 'Linka, po které skočíš, se za tebou na tah zavalí.',
    tone: 'oboji',
    jump: (d, _n, from, to, byDoor) => {
      const l = linkBetween(d, from, to)
      if (byDoor || l < 0) return
      d.links[l].cut = 2
      d.out?.push({ e: 'link', i: l, k: 'cut' })
    },
  },
  siren: {
    name: 'Trvalý poplach',
    text: 'Poplach začíná na 3. O 50 % víc peněz.',
    tone: 'zle',
    pay: 1.5,
    setup: (d) => {
      d.poplach = 3
    },
  },
  tlak: {
    name: 'Pod hladinou',
    text: 'Mezi tahy ti zůstane až 10 krytí.',
    tone: 'dobre',
  },
  stiny: {
    name: 'Sedm lamp',
    text: 'Začínáš s klamem na vedlejším uzlu. Vydrží 10.',
    tone: 'dobre',
    start: (d) => {
      const spot = around(d, d.pos).find((n) => free(d, n))
      if (spot !== undefined) decoy(d, spot, 10)
    },
  },
  dlazdice: {
    name: 'Stará dlažba',
    text: 'Za každé zničené ICE +4 $ a 4 krytí.',
    tone: 'dobre',
    kill: (d) => {
      d.loot.money += 4
      cover(d, 4)
    },
  },
  mury: {
    name: 'Noční můra',
    text: 'Každý druhý tah ti do ruky přibude Šum. O 60 % víc peněz.',
    tone: 'zle',
    pay: 1.6,
    turn: (d) => {
      if (d.turn % 2 === 0) make(d, 'sum', 'hand', { eth: true })
    },
  },
}
for (const [k, def] of Object.entries(rules)) RULES[k] = def
