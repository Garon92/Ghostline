import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance, actions, type Game } from '../src/game.ts'
import {
  artifacts,
  auctionMods,
  benefit,
  bid,
  equip,
  groups,
  joinAuction,
  minimum,
  pieces,
  resale,
  sellCopy,
  standings,
  stopWatch,
  tickAuction,
  watch,
} from '../src/auctions.ts'

function room() {
  const g = newGame(42)
  assert.equal(joinAuction(g), null)
  return g
}
function run(g: Game, seconds: number) {
  for (let i = 0; i < seconds; i++) {
    g.time++
    tickAuction(g)
  }
}

test('the saleroom is optional, uses a dedicated random stream and preserves auction commitments on reload', () => {
  const g = newGame(42)
  const untouched = structuredClone(g)
  tickAuction(g)
  assert.ok(bid(g, 1, 123))
  assert.ok(watch(g, -1, 50, 1000))
  assert.ok(equip(g, 0))
  assert.ok(sellCopy(g, 0))
  assert.deepEqual(g, untouched)
  assert.equal(joinAuction(g), null)
  assert.equal(g.seed, untouched.seed)
  assert.ok(joinAuction(g))
  const first = g.auction!.lots[0]
  assert.equal(bid(g, first.id, 1000), null)
  advance(g, 10.5)
  const loaded = JSON.parse(JSON.stringify(g))
  advance(g, 15)
  for (let i = 0; i < 60; i++) advance(loaded, 0.25)
  assert.deepEqual(g.auction, loaded.auction)
  assert.equal(g.money, loaded.money)
  assert.equal(g.auction!.owned[first.item], 1)
  assert.equal(g.auction!.archive[0].winner, 'player')
})

test('proxy escrow debits only the raise, earlier bidder wins a tie, settlement refunds unused funds exactly once', () => {
  const g = room()
  const l = g.auction!.lots[0]
  const initial = g.money
  l.invites = [
    { at: 4, buyer: 1, limit: 450 },
    { at: 5, buyer: 2, limit: 500 },
  ]
  assert.equal(bid(g, l.id, 500), null)
  assert.equal(g.money, initial - 500)
  run(g, 4)
  assert.equal(l.price, 475)
  run(g, 1)
  assert.equal(l.price, 500)
  assert.equal(l.leader, 'player')
  assert.equal(minimum(l), 525)
  assert.equal(bid(g, l.id, 800), null)
  assert.equal(g.money, initial - 800)
  assert.equal(l.price, 500)
  run(g, 20)
  assert.equal(g.money, initial - 500)
  assert.equal(g.auction!.owned[l.item], 1)
  assert.ok(bid(g, l.id, 500))
  tickAuction(g)
  assert.equal(g.money, initial - 500)
  assert.equal(g.auction!.owned[l.item], 1)
})

test('outbid money returns instantly, underbids raise the clearing price, no rival can bid below reserve', () => {
  const g = room()
  const l = g.auction!.lots[0]
  const initial = g.money
  l.invites = [
    { at: 1, buyer: 1, limit: 300 },
    { at: 3, buyer: 2, limit: 750 },
  ]
  run(g, 1)
  assert.equal(l.leader, '')
  assert.equal(bid(g, l.id, 500), null)
  run(g, 2)
  assert.equal(g.money, initial)
  assert.equal(l.price, 525)
  assert.equal(l.proxy, 0)
  assert.equal(bid(g, l.id, 700), null)
  assert.equal(l.price, 725)
  assert.equal(g.money, initial)
  run(g, 22)
  const champion = standings(g)[0]
  assert.equal(champion.id, g.bots[2].id)
  assert.equal(champion.points, artifacts[l.item].points)
  assert.equal(standings(g).length, 101)
  assert.equal(g.auction!.owned[l.item], 0)
})

test('insufficient funds, stale lots, non-integer values and invalid collection commands do not change state', () => {
  const g = room()
  const l = g.auction!.lots[0]
  const before = structuredClone(g)
  for (const n of [NaN, Infinity, -5, 0, 349, 420.5, 1251, Number.MAX_SAFE_INTEGER + 1]) {
    assert.ok(bid(g, l.id, n))
  }
  assert.ok(bid(g, 0, 500))
  assert.ok(watch(g, 6, 10, 20))
  assert.ok(watch(g, 0, 100, 0))
  assert.ok(watch(g, 0, -1, 100))
  assert.ok(equip(g, 2))
  assert.ok(sellCopy(g, 3))
  assert.deepEqual(g, before)
  g.time = l.end
  assert.ok(bid(g, l.id, 500))
})

test('automatic collecting reserves against the authorized total, releases unused budget, and never cancels a commitment', () => {
  const g = room()
  const a = g.auction!
  g.money = 5000
  a.deck = [0]
  assert.equal(watch(g, -1, 1000, 1500), null)
  run(g, 25)
  const l = a.lots[0]
  assert.equal(l.item, 0)
  assert.equal(l.proxy, 1000)
  assert.equal(a.watch!.remaining, 500)
  l.invites = []
  a.owned[1] = 1
  a.deck = [1]
  run(g, 15)
  assert.equal(a.lots[1].proxy, 0)
  a.deck = [4]
  run(g, 15)
  assert.equal(a.lots[2].proxy, 500)
  assert.equal(a.watch!.remaining, 0)
  a.lots[2].invites = []
  a.deck = [14]
  run(g, 15)
  assert.equal(a.watch!.remaining, 650)
  assert.equal(g.money, 5000 - 350 - 500)
  assert.equal(stopWatch(g), null)
  assert.equal(watch(g, 1, 800, 600), null)
  run(g, 30)
  assert.equal(a.owned[4], 1)
  assert.equal(a.watch!.remaining, 600)
  assert.equal(g.money, 5000 - 350 - 350)
})

test('collection bonuses use unique pieces, equipped district and server operation, never duels or concealment', () => {
  const g = room()
  const a = g.auction!
  const t = g.targets.find((t) => t.district === artifacts[3].district)!
  const base = actions(g, t.id)[0]
  a.owned[3] = 3
  assert.equal(pieces(a, 0), 1)
  assert.equal(benefit(a, 0), 0)
  assert.equal(equip(g, 3), null)
  assert.equal(auctionMods(g, t, 'download').money, 1.2)
  assert.equal(auctionMods(g, g.targets[0], 'download').money, 1)
  assert.ok(actions(g, t.id)[0].money > base.money)
  a.owned[11] = 1
  assert.equal(benefit(a, 0), 6)
  assert.equal(auctionMods(g, t, 'download').money, 1.26)
  groups.flat().forEach((x) => (a.owned[x.id] = 1))
  assert.deepEqual(auctionMods(g, t, 'download'), { money: 1.35, duration: 0.88, heat: 0.88, rep: 1.23 })
  assert.equal(auctionMods(g, t, 'link').money, 1)
  const neutral = { money: 1, duration: 1, heat: 1, rep: 1 }
  assert.deepEqual(auctionMods(g, t, 'erase'), neutral)
  assert.deepEqual(auctionMods(g, t, 'shield'), neutral)
  assert.deepEqual(
    auctionMods(
      g,
      g.targets.find((t) => t.bot)!,
      'download',
    ),
    neutral,
  )
  const champion = standings(g)[0]
  assert.equal(champion.complete, 6)
  assert.equal(champion.count, 29)
  assert.equal(
    champion.points,
    artifacts.reduce((sum, x) => sum + x.points, 300),
  )
})

test('duplicate disposal cannot create profits or remove the displayed piece', () => {
  const g = room()
  const cash = g.money
  g.auction!.owned[28] = 2
  assert.equal(equip(g, 28), null)
  assert.equal(sellCopy(g, 28), null)
  assert.ok(sellCopy(g, 28))
  assert.equal(g.money, cash + resale(28))
  assert.equal(g.auction!.owned[28], 1)
  assert.equal(g.auction!.equipped, 28)
  assert.ok(artifacts.every((x) => resale(x.id) < x.opening))
})

test('repeated catalogue cycles cover all districts and rivals, with bounded history and no passive side effects', () => {
  const g = room()
  const a = g.auction!
  const { money, seed } = g
  const logs = structuredClone(g.logs)
  const seen = new Set<number>()
  const bidders = new Set<number>()
  for (let i = 0; i < 1000; i++) {
    const lots = a.lots
    assert.equal(new Set(lots.map((l) => l.item)).size, 3)
    for (const l of lots) {
      seen.add(l.item)
      l.invites.forEach((b) => bidders.add(b.buyer))
    }
    run(g, 15)
    if (i === 27) assert.equal(seen.size, 29)
  }
  assert.equal(new Set(artifacts.map((x) => x.district)).size, 29)
  assert.equal(bidders.size, 100)
  assert.equal(g.money, money)
  assert.equal(g.seed, seed)
  assert.deepEqual(g.logs, logs)
  assert.equal(a.archive.length, 29)
  assert.ok(Math.max(...a.cabinets) > 0)
})
