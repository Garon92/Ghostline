import { CARDS } from './registry.ts'
import { coins, damage, iceBy, reach, spare } from './dive.ts'
import { halfAt } from './fuse.ts'
import type { Card, Dive, NodeKind } from './types.ts'

// Card texts carry small tokens: {z0} is a strike, {k0} a cover, {0} any other number,
// {0:takt|takty|taktů} the Czech plural for it and *word* a term from the glossary.
export type Bit =
  | { t: 'text'; v: string }
  | { t: 'num'; v: string; mood?: 'up' | 'down'; as?: 'z' | 'k' }
  | { t: 'key'; v: string; k: string }

/** 1 takt, 2 takty, 5 taktů. */
export const plural = (n: number, one: string, few: string, many: string) =>
  n === 1 ? one : n > 1 && n < 5 ? few : many
export const count = (n: number, one: string, few: string, many: string) => `${n} ${plural(n, one, few, many)}`

export interface Term {
  name: string
  text: string
  stem: RegExp
}
export const glossary: Record<string, Term> = {
  kryti: {
    name: 'Krytí',
    text: 'Pohltí přesně tolik stopy, kolik ho máš. Na začátku tvého dalšího tahu zmizí.',
    stem: /^krytí/i,
  },
  trhlina: {
    name: 'Trhlina',
    text: 'Cíl dostává o polovinu větší zásahy. Každý tah o 1 slábne.',
    stem: /^trhlin/i,
  },
  ruseni: {
    name: 'Rušení',
    text: 'Útoky ICE jsou o 30 % slabší. Každý tah o 1 slábne.',
    stem: /^rušení/i,
  },
  vir: {
    name: 'Vir',
    text: 'Než se ICE pohne, ztratí tolik integrity, kolik má Viru. Pancíř ho nezastaví. Pak Vir klesne o 1.',
    stem: /^vir/i,
  },
  zmraz: {
    name: 'Zmrazení',
    text: 'ICE vynechá svoji příští akci. Hackery a bosse zmrazíš jen jednou za ponor, dál už mráz jen zeslabí jejich útok.',
    stem: /^zmraz/i,
  },
  vykon: {
    name: 'Výkon',
    text: 'O tolik větší je každý zásah, který dáš. Vydrží do konce ponoru.',
    stem: /^výkon/i,
  },
  klam: {
    name: 'Klam',
    text: 'Návnada. ICE jde po tom, co má blíž, a při stejné vzdálenosti si vybere klam. Zásahy mu berou integritu. Hacker a boss dosáhnou i za něj: co klam nevydrží, dostaneš ty.',
    stem: /^klam/i,
  },
  vratka: {
    name: 'Vrátka',
    text: 'Mezi libovolnými dvěma vrátky skočíš, jako by spolu sousedila. ICE jimi neprojde.',
    stem: /^vrátk/i,
  },
  tezak: {
    name: 'Těžák',
    text: 'Na konci tahu dá Vir 2 všemu ICE na svém uzlu a na uzlech vedle něj.',
    stem: /^těžá/i,
  },
  teplo: {
    name: 'Teplo',
    text: 'Na konci tahu přidá tolik stopy, kolik ho máš. Krytí ho nezastaví. Pak klesne o 1.',
    stem: /^tepl/i,
  },
  poplach: {
    name: 'Poplach',
    text: 'Každý tah roste o 1. Na stupni 3, 6, 9 a 12 síť ohlásí posilu a tah nato dorazí. Od červené čáry tě hledá: na konci tahu přidá stopu, kterou krytí nezastaví. Co ti do červené zbývá, když skončíš, odneseš si v minutách.',
    stem: /^poplach/i,
  },
  neviditelnost: {
    name: 'Neviditelnost',
    text: 'ICE tě nevidí, takže na tebe nezaútočí. Uzly, které už zaměřilo, ale stejně zasáhne.',
    stem: /^neviditeln/i,
  },
  past: { name: 'Past', text: 'Zraní první ICE, které na uzel vejde.', stem: /^past/i },
  korist: {
    name: 'Kořist',
    text: 'Když označené ICE zničíš, dostaneš 1 takt a lízneš 2 programy.',
    stem: /^kořist/i,
  },
  zmateni: { name: 'Zmatení', text: 'ICE zaútočí na nejbližší jiné ICE místo na tebe.', stem: /^zmaten/i },
  prchavy: {
    name: 'Prchavý',
    text: 'Když ti program zůstane na konci tahu v ruce, zmizí.',
    stem: /^prchav/i,
  },
  smaze: { name: 'Smaže se', text: 'Po použití zmizí až do konce ponoru.', stem: /^smaže/i },
}
export const termOf = (word: string) => Object.keys(glossary).find((k) => glossary[k].stem.test(word.trim()))
/** Terms mentioned in a text, in the order in which they appear. */
export function terms(text: string): string[] {
  const out: string[] = []
  for (const m of text.matchAll(/\*([^*]+)\*/g)) {
    const k = termOf(m[1])
    if (k && !out.includes(k)) out.push(k)
  }
  return out
}

/** Terms which a plain sentence mentions without any marking. */
export function mentioned(text: string): string[] {
  const out: string[] = []
  for (const w of text.split(/[\s.,;:()„“]+/)) {
    const k = w.length > 2 ? termOf(w) : undefined
    if (k && !out.includes(k)) out.push(k)
  }
  return out
}

const TOKEN = /\{([zk]?)(\d)(?::([^|}]+)\|([^|}]+)\|([^}]+))?\}|\*([^*]+)\*/g
/** Splits any text with tokens. `num` resolves a number, strikes and covers can change it. */
export function bits(text: string, num: (i: number, kind: string) => [number, number] = () => [0, 0]): Bit[] {
  const out: Bit[] = []
  let at = 0
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > at) out.push({ t: 'text', v: text.slice(at, m.index) })
    at = m.index + m[0].length
    if (m[6]) {
      const k = termOf(m[6])
      out.push(k ? { t: 'key', v: m[6], k } : { t: 'text', v: m[6] })
      continue
    }
    const [now, printed] = num(Number(m[2]), m[1])
    if (m[3]) out.push({ t: 'text', v: plural(now, m[3], m[4], m[5]) })
    else out.push({ t: 'num', v: String(now), mood: now > printed ? 'up' : now < printed ? 'down' : undefined, ...(m[1] ? { as: m[1] as 'z' } : {}) })
  }
  if (at < text.length) out.push({ t: 'text', v: text.slice(at) })
  return out
}
/** Card text with current numbers. In a dive the strikes already include every bonus. */
export function cardBits(c: { k: string; up: number }, d?: Dive, target?: number): Bit[] {
  const def = CARDS[c.k]
  const up = c.up ? 1 : 0
  const i = d && target !== undefined && target >= 0 && def.target === 'ice' ? iceBy(d, target) : undefined
  const far = d && i ? Math.max(1, reach(d, d.pos, true)[i.node]) : 1
  return bits(up && def.textUp ? def.textUp : def.text, (n, kind) => {
    const printed = def.n?.[n]?.[up] ?? 0
    if (kind !== 'z' || !d) return [printed, printed]
    // The run-up is spent on the first strike only, so the printed preview may count with it.
    const run = def.type === 'utok' ? d.p.rozbeh : 0
    return [damage(d, printed + run, i, { ...c, k: halfAt(c.k, n) } as Card, far), printed]
  })
}
export const plain = (list: Bit[]) => list.map((b) => b.v).join('')
export const cardText = (c: { k: string; up: number }) => plain(cardBits(c))
/** Terms explained beside a card: the ones from its text and from its markings. */
export function cardTerms(k: string): string[] {
  const def = CARDS[k]
  const out = terms(def.text)
  if (def.eth && !out.includes('prchavy')) out.push('prchavy')
  return out
}

export const typeName = { utok: 'Útok', trik: 'Trik', proces: 'Proces', smeti: 'Smetí' } as const
export const rareName = ['Základní', 'Běžný', 'Neobvyklý', 'Vzácný'] as const
export const statusName: Record<string, string> = {
  vir: 'Vir',
  zmraz: 'Zmrazení',
  trhlina: 'Trhlina',
  ruseni: 'Rušení',
  vykon: 'Výkon',
  korist: 'Kořist',
  zmateni: 'Zmatení',
  neviditelnost: 'Neviditelnost',
  rozbeh: 'Rozběh',
  teplo: 'Teplo',
  ozvena: 'Ozvěna',
  minuti: 'Úhyb',
  takty: 'Takty příště',
  lizni: 'Líznutí příště',
  skoky: 'Skoky příště',
}
export const nodeName = {
  vstup: 'Vstup',
  uzel: 'Uzel',
  data: 'Datový sklad',
  rele: 'Relé',
  stin: 'Temný uzel',
  senzor: 'Senzor',
  jadro: 'Jádro',
  zaznam: 'Záznam',
  cistic: 'Čistič stop',
  spac: 'Uložený člověk',
  klic: 'Klíč',
  vychod: 'Východ',
} as const
export const nodeText = {
  vstup: 'Tudy se do sítě vchází. Nic zvláštního tu není.',
  uzel: 'Obyčejný uzel. Projdeš a jdeš dál.',
  data: 'Stáhni ho za 1 takt a po ponoru dostaneš peníze.',
  rele: 'Když tu začneš tah, máš o 1 takt víc.',
  stin: 'Zásahy ti tu přidají jen polovinu stopy.',
  senzor: 'Každý skok sem zvedne poplach o 1.',
  jadro: 'Cíl ponoru. Za každý takt z něj stáhneš jednu část.',
  zaznam: 'Stáhni ho za 1 takt. Drží vzpomínku.',
  cistic: 'Stáhni ho za 1 takt a stopa ti klesne.',
  spac: 'Někdo tu leží jako záznam. Za 1 takt ho probudíš a půjde za tebou.',
  klic: 'Seber ho za 1 takt. Bez obou klíčů se jádro neotevře.',
  vychod: 'Sem míří posel. Když doběhne, poplach stoupne o 2 a vstupem přijde další.',
} as const
/** What a cleaner is worth to somebody with this trace. */
export const washed = (stopa: number, n: number) => [Math.min(stopa, n) && `−${Math.min(stopa, n)} %`, spare(stopa, n) && `${stopa ? '+' : ''}${spare(stopa, n)} $`].filter(Boolean).join(' ')
/** Things picked up in an empty network, in a few words. */
export function haulText(d: Dive, to: number[]): string {
  const all = (k: NodeKind) => to.map((id) => d.nodes[id]).filter((n) => n.k === k)
  const money = all('data').reduce((s, n) => s + coins(d, n), 0)
  const wash = all('cistic').reduce((s, n) => s + n.value, 0)
  const some = (k: NodeKind, one: string, few: string, many: string) => all(k).length && count(all(k).length, one, few, many)
  return [some('klic', 'klíč', 'klíče', 'klíčů'), some('jadro', 'část jádra', 'části jádra', 'částí jádra'), some('spac', 'cestující', 'cestující', 'cestujících'), some('zaznam', 'záznam', 'záznamy', 'záznamů'), money && `${money} $`, wash && washed(d.stopa, wash)].filter(Boolean).join(', ')
}
export const goalText = {
  jadro: { name: 'Vytěž jádro', text: 'Dostaň se k jádru a stáhni z něj všechny části. Každá stojí takt.' },
  klice: { name: 'Odemkni jádro', text: 'Jádro je zamčené. Seber v síti dva klíče, pak z něj stáhni všechny části. Každý kousek stojí takt.' },
  vymaz: { name: 'Seber záznamy', text: 'Tři záznamy jsou rozházené po síti. Stáhni je všechny.' },
  prenos: { name: 'Udrž přenos', text: 'Skonči tři tahy na jádře nebo hned vedle něj. Po každém si síť zavolá posilu.' },
  pasazer: { name: 'Vyveď cestujícího', text: 'Na konci sítě leží uložený člověk. Probuď ho za 1 takt a doveď ke vstupu. Jde vždycky o uzel za tebou a ICE po něm půjde taky.' },
  posel: { name: 'Zadrž posly', text: 'Dva poslové nesou balík k východu, druhý vyrazí až po prvním. Znič oba. Vždycky vidíš, kam posel popojde, takže mu můžeš zastoupit cestu nebo nastražit past. Když doběhne, poplach stoupne o 2 a přijde další.' },
  boss: { name: 'Konečná', text: 'Odsud se nedá odpojit. Zbývá jen porazit toho, komu linka patří.' },
} as const
