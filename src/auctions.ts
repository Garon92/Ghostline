import { letters } from './letters.ts'
import { sentiment } from './memories.ts'
import { witness } from './pulse.ts'
import { city } from './catalog.ts'
import type { Game, Op, Target } from './game.ts'
import { log } from './rivals.ts'

export const series = [
  { name: 'Poslední pásky', color: '#5ddec8', effect: 'Cena dat', partial: 6, full: 15 },
  { name: 'Klíče radnice', color: '#edb569', effect: 'Výběr z trezoru', partial: 6, full: 15 },
  { name: 'Noční hlídky', color: '#a6bcff', effect: 'Reputace', partial: 6, full: 15 },
  { name: 'Cívky sítě', color: '#f6897c', effect: 'Zisk za průnik', partial: 6, full: 15 },
  { name: 'Oči města', color: '#c6a4ff', effect: 'Nárůst stopy', partial: -5, full: -12 },
  { name: 'Jízdné', color: '#5bc8ff', effect: 'Čas operace', partial: -5, full: -12 },
] as const
const reserve = [350, 900, 2600, 6200, 14000]
export const grades = ['Obecný', 'Neobvyklý', 'Vzácný', 'Unikátní', 'Legendární']

// The district index is the stable item ID. One bit per item fits all 29 districts.
const catalog: [number, number, string, string][] = [
  [5, 0, 'Žeton na konečnou', 'Vhoď ho do automatu. Zazní jméno řidiče.'],
  [1, 1, 'Domovní klíč 404', 'Na patře vedou všechny dveře na totéž schodiště.'],
  [3, 0, 'Budicí vinutí', 'Na mědi je vidět, kam při povodni dosáhla voda.'],
  [0, 0, 'Hlas z věže', 'Po půlnoci někdo čte pořadí zmizelých ulic.'],
  [2, 0, 'Odznak celníka', 'Na rubu je vyrytý čas příštího přílivu.'],
  [2, 1, 'Služba B', 'Zdravotníků bylo dvanáct. Odznaků třináct.'],
  [1, 0, 'Roleta č. 7', 'Poslední obchod v pasáži prodával déšť.'],
  [5, 1, 'Mýto Eon', 'Skener účtuje jen za průjezd směrem z města.'],
  [2, 2, 'Hutní stráž', 'Páté písmeno na štítku shořelo i s pecí.'],
  [1, 3, 'Matrika nula', 'Otevírá zásuvku se jmény nenarozených.'],
  [3, 2, 'Větrný rotor', 'Při západním větru se pod lakem objeví čísla.'],
  [0, 1, 'Pokoj 31', 'Na druhé straně pásku běží rozhovor pozpátku.'],
  [5, 2, 'Černá jízda', 'Cvaknutí kleští tu znělo ještě rok po výluce.'],
  [4, 0, 'Rostlinné oko', 'Na vnitřní straně skla stále klíčí semínko.'],
  [3, 1, 'Pólová smyčka', 'Přivedla k zemi poslední družici.'],
  [0, 2, 'Vyřazená scéna', 'Pod hudbou z titulků jsou slyšet kroky v sále.'],
  [3, 3, 'Motor klece', 'Na samém dně čeká druhý výtah.'],
  [2, 3, 'Požární dozor', 'Hlídka se vrátila bez stínů.'],
  [4, 1, 'Průzor Sutura', 'V odlesku jsou dvě věže. Jedna ještě stojí.'],
  [3, 4, 'Srdce čerpadla', 'Čerpalo tři dny poté, co hladina pohltila střechu.'],
  [0, 3, 'Polysomnografie', 'Dvacet sedm spáčů promluvilo jediným hlasem.'],
  [5, 4, 'Převozník', 'Vydán za jednu cestu přes vyschlé zdymadlo.'],
  [4, 2, 'Slepá čočka', 'V hlubokém stínu začne kreslit mapu ulic.'],
  [1, 2, 'Schránka 13', 'Uvnitř na tebe čeká dopis s dnešním razítkem.'],
  [4, 3, 'Rubín ciferníku', 'Při úderu půlnoci na okamžik zmodrá.'],
  [2, 4, 'Letový dispečer', 'Nepřesměroval jediné letadlo. Nebylo kam.'],
  [1, 4, 'Klíč k náměstí', 'Ze zřícené radnice se vrátil jen tenhle klíč.'],
  [0, 4, 'Pásmo REM', 'Na konci je třicet vteřin tvého vlastního dechu.'],
  [4, 4, 'Horizont', 'Úplně poslední záběr z okraje pokrytí.'],
]
export const artifacts = catalog.map(([set, grade, name, lore], id) => ({
  id,
  set,
  grade,
  name,
  lore,
  district: city[id * 16].district,
  opening: reserve[grade],
  step: [25, 50, 100, 200, 500][grade],
  points: (grade + 1) * 10,
}))
export const groups = series.map((_, s) =>
  artifacts.filter((x) => x.set === s).sort((a, b) => a.grade - b.grade),
)
export type Lot = {
  id: number
  item: number
  start: number
  end: number
  price: number
  leader: string
  proxy: number
  ceiling: number
  bids: number
  invites: { at: number; buyer: number; limit: number }[]
  auto?: { order: number; amount: number }
}
type Sale = { id: number; item: number; price: number; winner: string; at: number }
type Watch = { id: number; set: number; limit: number; remaining: number }
export type AuctionState = {
  seed: number
  serial: number
  deck: number[]
  lots: Lot[]
  owned: number[]
  equipped: number
  cabinets: number[]
  archive: Sale[]
  watch?: Watch
}
function draw(a: AuctionState, range: number) {
  a.seed = (Math.imul(a.seed, 1664525) + 1013904223) >>> 0
  return Math.floor((a.seed / 4294967296) * range)
}

function nextLot(g: Game, a: AuctionState, seconds: number) {
  if (!a.deck.length) a.deck = artifacts.map((x) => x.id)
  // Never run the same piece in parallel, even across a catalogue rollover.
  const available = a.deck.filter((i) => !a.lots.some((l) => l.item === i))
  const item = available[draw(a, available.length)]
  a.deck.splice(a.deck.indexOf(item), 1)
  const art = artifacts[item]
  const start = Math.floor(g.time)
  const lot: Lot = {
    id: ++a.serial,
    item,
    start,
    end: start + seconds,
    price: art.opening,
    leader: '',
    proxy: 0,
    ceiling: 0,
    bids: 0,
    invites: [],
  }
  const guests = 3 + draw(a, 4)
  const first = draw(a, g.bots.length)
  for (let i = 0; i < guests; i++) {
    // Distinct rivals, with tastes and a separate collecting budget from their raid cash.
    const buyer = (first + i * 17) % g.bots.length
    const b = g.bots[buyer]
    const owns = a.cabinets[buyer] & (1 << item)
    const affinity =
      (buyer % series.length === art.set ? 25 : 0) +
      (b.holding && city.find((t) => t.id === b.holding)?.district === art.district ? 30 : 0)
    const demand = (owns ? 0.65 : 1) * (83 + draw(a, 79) + affinity + Math.min(16, b.power * 2))
    const limit = Math.floor((art.opening * demand) / 100 / art.step) * art.step
    const at = start + 3 + draw(a, seconds - 3)
    lot.invites.push({ at, buyer, limit })
  }
  lot.invites.sort((x, y) => x.at - y.at)
  return lot
}

export function joinAuction(g: Game) {
  if (g.auction) return 'Už jsi v sále.'
  const a: AuctionState = {
    seed: (g.seed ^ 0x8715de2a) >>> 0,
    serial: 0,
    deck: [],
    lots: [],
    owned: artifacts.map(() => 0),
    equipped: -1,
    cabinets: g.bots.map(() => 0),
    archive: [],
  }
  g.auction = a
  // Three pieces at different price points, then one shuffled tour of every remaining district.
  for (const [item, seconds] of [
    [3, 25],
    [7, 40],
    [8, 55],
  ]) {
    a.deck = [item]
    a.lots.push(nextLot(g, a, seconds))
  }
  a.deck = artifacts.map((x) => x.id).filter((i) => !a.lots.some((l) => l.item === i))
  return null
}

const positive = (n: number) => Number.isSafeInteger(n) && n > 0
export function minimum(lot: Lot) {
  if (!lot.leader) return lot.price
  return (lot.proxy || lot.price) + artifacts[lot.item].step
}
function refund(g: Game, a: AuctionState, l: Lot, cost: number) {
  g.money += l.proxy - cost
  if (l.auto && a.watch?.id === l.auto.order) a.watch.remaining += Math.max(0, l.auto.amount - cost)
  delete l.auto
  l.proxy = 0
}

// One ascending proxy rule for humans and rivals. A tie stays with the earlier bidder.
function offer(g: Game, a: AuctionState, l: Lot, who: string, amount: number) {
  const step = artifacts[l.item].step
  if (amount < l.price + (l.leader ? step : 0)) return false
  l.bids++
  if (l.leader === who) {
    l.ceiling = amount
    return true
  }
  if (amount <= l.ceiling) {
    l.price = Math.min(l.ceiling, amount + step)
    return false
  }
  if (l.proxy) {
    log(g, 'warning', artifacts[l.item].name + ' · Nabídka překonána. Vrací se $' + l.proxy + '.')
    refund(g, a, l, 0)
  }
  if (l.leader) l.price = Math.min(amount, l.ceiling + step)
  if (who === 'player' && l.leader) witness(g, l.leader, 'outbid', artifacts[l.item].name)
  l.leader = who
  l.ceiling = amount
  return true
}

export function bid(g: Game, id: number, amount: number) {
  const a = g.auction
  const l = a?.lots.find((x) => x.id === id)
  if (!a || !l || g.time >= l.end) return 'Tahle dražba už skončila.'
  if (!positive(amount) || amount < minimum(l)) return 'Zadej celé dolary alespoň ve výši minima.'
  if (amount - l.proxy > g.money) return 'Na tento strop nestačí hotovost.'
  if (offer(g, a, l, 'player', amount)) {
    g.money -= amount - l.proxy
    l.proxy = amount
  }
  return null
}

export function watch(g: Game, set: number, limit: number, budget: number) {
  const a = g.auction
  if (!a || !(set === -1 || (Number.isInteger(set) && series[set])) || !positive(limit) || !positive(budget))
    return 'Vyber sérii a zadej celé kladné částky.'
  a.watch = { id: ++a.serial, set, limit, remaining: budget }
  return null
}
export function stopWatch(g: Game) {
  if (!g.auction?.watch) return 'Automat není aktivní.'
  delete g.auction.watch
  return null
}

export function tickAuction(g: Game) {
  const a = g.auction
  if (!a) return
  for (let i = 0; i < a.lots.length; i++) {
    const l = a.lots[i]
    while (l.invites.length && l.invites[0].at <= g.time) {
      const { buyer, limit } = l.invites.shift()!
      offer(g, a, l, g.bots[buyer].id, limit)
    }
    if (g.time < l.end) continue
    if (l.proxy) {
      refund(g, a, l, l.price)
      a.owned[l.item]++
      log(g, 'success', 'Vydraženo · ' + artifacts[l.item].name + ' za $' + l.price + '.')
    } else if (l.leader) {
      const winner = g.bots.findIndex((b) => b.id === l.leader)
      if (winner >= 0) a.cabinets[winner] |= 1 << l.item
    }
    a.archive.unshift({ id: l.id, item: l.item, winner: l.leader, price: l.price, at: l.end })
    if (a.archive.length > 29) a.archive.pop()
    const next = nextLot(g, a, 45)
    a.lots[i] = next
    const w = a.watch
    if (!w || a.owned[next.item] || (w.set !== -1 && artifacts[next.item].set !== w.set)) continue
    const amount = Math.min(w.limit, w.remaining, g.money)
    if (amount < next.price) continue
    if (bid(g, next.id, amount) === null && next.proxy) {
      w.remaining -= amount
      next.auto = { order: w.id, amount }
    }
  }
}

export function equip(g: Game, item: number) {
  const a = g.auction
  if (!a || !Number.isInteger(item) || !a.owned[item]) return 'Tento předmět nemáš.'
  a.equipped = item
  return null
}
export function resale(item: number) {
  return Math.floor(artifacts[item].opening * 0.6)
}
export function sellCopy(g: Game, item: number) {
  const a = g.auction
  if (!a || !Number.isInteger(item) || !(a.owned[item] > 1)) return 'Prodat lze jen duplikát.'
  a.owned[item]--
  g.money += resale(item)
  return null
}

export function pieces(a: AuctionState, set: number) {
  return groups[set].filter((x) => a.owned[x.id]).length
}
export function benefit(a: AuctionState, set: number) {
  const count = pieces(a, set)
  return count === groups[set].length ? series[set].full : count >= 2 ? series[set].partial : 0
}

export function auctionMods(g: Game, t: Target, op: Op) {
  const a = g.auction
  const mods = { money: 1, duration: 1, heat: 1, rep: 1 }
  if (!a || t.bot || op === 'erase' || op === 'shield') return mods
  const active = artifacts[a.equipped]
  const set = op === 'download' ? 0 : op === 'drain' ? 1 : op === 'breach' ? 3 : -1
  if (set !== -1) mods.money += (benefit(a, set) + (active && active.district === t.district ? 20 : 0)) / 100
  mods.rep += (benefit(a, 2) + (active ? 8 : 0)) / 100
  mods.heat += benefit(a, 4) / 100
  mods.duration += benefit(a, 5) / 100
  return mods
}

export function standings(g: Game) {
  const a = g.auction!
  const row = (id: string, name: string, mask: number) => {
    const items = artifacts.filter((x) => mask & (1 << x.id))
    const complete = groups.filter((s) => s.every((x) => mask & (1 << x.id))).length
    return {
      id,
      name,
      count: items.length,
      complete,
      points: items.reduce((sum, x) => sum + x.points, 0) + complete * 50,
    }
  }
  const playerMask = a.owned.reduce((mask, count, i) => (count ? mask | (1 << i) : mask), 0)
  return [row('player', g.name, playerMask), ...g.bots.map((b, i) => row(b.id, b.name, a.cabinets[i]))].sort(
    (a, b) => b.points - a.points || b.count - a.count,
  )
}

// A collector exchanges a real item from the same cabinet used for bidding
// and ranking. No duplicate copies are minted, even after a price change.
export function swaps(g: Game, offer: number) {
  const a = g.auction,
    own = artifacts[offer]
  if (
    !a ||
    !Number.isInteger(offer) ||
    !own ||
    !a.owned[offer] ||
    (a.equipped === offer && a.owned[offer] < 2)
  )
    return []
  const local = g.pulse?.boards[offer]?.links
  const archive = g.radioArchive?.recordings.some((r) => r.district === own.district)
  const history = g.life?.archive.some((h) => letters[h.story].place === own.district)
  const offers = []
  const missing = artifacts.filter((w) => !a.owned[w.id])
  for (const [idx, mask] of a.cabinets.entries()) {
    if (!mask || mask & (1 << offer)) continue
    const b = g.bots[idx],
      trust = sentiment(g, b.id)
    const route = local?.some((l) => l.partner === b.id && l.holder === 'player')
    const preferred = own.set === idx % series.length
    const reason = route
      ? 'společný spoj'
      : trust >= 3
        ? 'přátelství'
        : preferred
          ? 'oblíbená série'
          : archive
            ? 'nahrávka z místa'
            : history
              ? 'uzavřený příběh'
              : trust > 0
                ? 'důvěra'
                : ''
    if (trust < 0 && !route) continue
    for (const item of missing) {
      if (!(mask & (1 << item.id))) continue
      const difference = item.opening - own.opening
      if (difference > 0 && !reason) continue
      const price = Math.max(0, Math.ceil(difference * (route || trust >= 3 ? 0.75 : reason ? 0.9 : 1)))
      offers.push({ id: b.id, name: b.name, offer, item: item.id, price, why: reason || 'rovná směna' })
    }
  }
  return offers.sort((a, b) => a.price - b.price || artifacts[b.item].grade - artifacts[a.item].grade)
}
export function barter(g: Game, id: string, offer: number, item: number, price: number) {
  const a = g.auction
  const deal = swaps(g, offer).find((q) => q.id === id && q.item === item && q.price === price)
  if (!a || !deal) return 'Mezitím se změnila sbírka nebo podmínky výměny.'
  if (g.money < price) return 'Nemáš na doplatek.'
  const i = g.bots.findIndex((b) => b.id === id)
  a.cabinets[i] = (a.cabinets[i] & ~(1 << item)) | (1 << offer)
  a.owned[item]++
  a.owned[offer]--
  g.money -= price
  g.bots[i].money += price
  witness(g, id, 'swap', artifacts[item].name)
  log(g, 'info', deal.name + ' vyměnil ' + artifacts[item].name + ' za ' + artifacts[offer].name + '.')
  return null
}
