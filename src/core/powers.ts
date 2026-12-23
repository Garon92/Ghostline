import { afflict, cover, draw, gain, make, near, reach, status, wound } from './dive.ts'
import { door } from './cards.ts'
import { CARDS, POWERS } from './registry.ts'
import type { PowerDef } from './types.ts'

const takty = (n: number) => (n === 1 ? 'takt' : n < 5 ? 'takty' : 'taktů')

// Processes stay switched on for the whole dive. Several of them are read directly by the engine
// (instinkt, vsude, farma, kanal, dozvuk), which is why they carry only a name and a text here.
const powers: Record<string, PowerDef> = {
  stitdemon: {
    name: 'Štítový démon',
    text: (n) => `Na začátku tahu ${n} krytí.`,
    turn: (d, n) => cover(d, n),
  },
  odposlech: {
    name: 'Odposlech',
    text: (n) => `Za každý stažený uzel +${n} ${takty(n)} a lízni ${n}.`,
    loot: (d, n) => {
      gain(d, n)
      draw(d, n)
    },
  },
  pruvan: {
    name: 'Průvan',
    text: (n) => `Po průchodu vrátky zásah ${n} všemu sousednímu ICE.`,
    jump: (d, n, _from, _to, byDoor) => {
      if (byDoor) for (const i of near(d, 1)) wound(d, i, n, 'pruvan')
    },
  },
  stinkrok: {
    name: 'Ve stínu',
    text: (n) => `Za každý skok ${n} krytí.`,
    jump: (d, n) => cover(d, n),
  },
  prazdna: {
    name: 'Prázdná schránka',
    text: (n) => `Zničený klam: příští tah +${n} ${takty(n)} a lízni o ${n} víc.`,
    decoy: (d, n) => {
      d.p.takty += n
      d.p.lizni += n
    },
  },
  vsude: {
    name: 'Všudypřítomnost',
    text: () => 'Kde skončíš tah, zůstanou vrátka. První průchod vrátky v tahu je zdarma.',
    end: (d) => door(d, d.pos),
  },
  prizrak: {
    name: 'Přízrak',
    text: () => 'Když stojíš na uzlu s vrátky, první zásah v každém tahu tě mine.',
  },
  farma: { name: 'Serverová farma', text: (n) => `Těžáky šíří o ${n} víc Viru.` },
  retez: {
    name: 'Řetězová nákaza',
    text: () => 'Vir zničeného ICE přejde na nejbližší další.',
    kill: (d, _n, i) => {
      const vir = i.st.vir ?? 0
      if (!vir) return
      const map = reach(d, i.node)
      const next = d.ice
        .filter((x) => map[x.node] >= 0)
        .sort((a, b) => map[a.node] - map[b.node] || a.uid - b.uid)[0]
      if (next) afflict(d, next, 'vir', vir)
    },
  },
  epidemie: {
    name: 'Epidemie',
    text: (n) => `Na začátku tahu dostane všechno ICE Vir ${n}.`,
    turn: (d, n) => {
      for (const i of d.ice.slice()) afflict(d, i, 'vir', n)
    },
  },
  reaktor: {
    name: 'Reaktor',
    text: (n) => `Na začátku tahu +${n} ${takty(n)} a Teplo +${n}.`,
    turn: (d, n) => {
      gain(d, n)
      status(d, 'teplo', n)
    },
  },
  zurivost: {
    name: 'Zuřivost',
    text: (n) => `Za každé zničené ICE Výkon +${n}.`,
    kill: (d, n) => status(d, 'vykon', n),
  },
  instinkt: { name: 'Instinkt', text: () => 'První útok v tahu stojí o 1 takt méně.' },
  drapy: {
    name: 'Broušení',
    text: (n) => `Drápy mají zásah o ${n} větší.`,
    dmg: (_d, n, amount, _i, _far, c) => (c?.k === 'drap' ? amount + n : amount),
  },
  odveta: {
    name: 'Odveta',
    text: (n) => `ICE, které tě zasáhne, dostane zásah ${n}.`,
    took: (d, n, _amount, by) => {
      if (by) wound(d, by, n, 'odveta')
    },
  },
  hlad: {
    name: 'Hlad',
    text: (n) => `Za každé zničené ICE +${n} ${takty(n)} a lízni ${n}.`,
    kill: (d, n) => {
      gain(d, n)
      draw(d, n)
    },
  },
  kanal: { name: 'Druhý kanál', text: () => 'První trik v tahu se přehraje dvakrát.' },
  dozvuk: { name: 'Dozvuk', text: (n) => `Za každé druhé přehrání ${n} krytí.` },
  paska: {
    name: 'Původní páska',
    text: (n) => `Na začátku tahu ${n}× prchavý Šepot.`,
    turn: (d, n) => {
      for (let i = 0; i < n; i++) make(d, 'sepot', 'hand', { eth: true })
    },
  },
  smycka8: {
    name: 'Nekonečná smyčka',
    text: () => 'Poslední program tahu (kromě procesů) se nahraje. Příští tah je zdarma.',
    end: (d) => {
      if (d.last && CARDS[d.last[0]].type !== 'proces') d.tape.push(d.last)
    },
  },
}
for (const [k, def] of Object.entries(powers)) POWERS[k] = def
