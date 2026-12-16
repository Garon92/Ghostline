import { challenge, readMove, play } from '../src/rivals.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance } from '../src/game.ts'
import { accept, board, playSignal, proposal, control, witness } from '../src/pulse.ts'
import { sentiment, latest } from '../src/memories.ts'
import { crews, dive, direct, routePartner, walk, leave, split, prize, scout } from '../src/depth.ts'
import { barter, swaps, joinAuction } from '../src/auctions.ts'
import { directQuote, signAgreement, shortcut, deliverAgreement, stock } from '../src/exchange.ts'
import { listen } from '../src/street.ts'
import { inviteEcho, back } from '../src/circle.ts'
const koi = 'bot-1',
  panther = 'bot-13'
function opening(mode: 'take' | 'rescue' = 'rescue') {
  const g = newGame(42),
    p = g.pulse!,
    b = board(p)
  assert.equal(playSignal(g, p.serial, 0, mode), null)
  return { g, p, b }
}
test('a rival can be turned but only at the advertised cost. The feud follows into the back room and the next map plan', () => {
  const { g, p, b } = opening('take')
  const q = proposal(g, p)!
  assert.equal(q.kind, 'switch')
  assert.equal(q.id, panther)
  const serial = p.serial
  const frozen = JSON.stringify(g)
  assert.ok(accept(g, serial, koi, panther, q.to))
  assert.equal(JSON.stringify(g), frozen)
  assert.equal(accept(g, serial, q.id, q.foe, q.to), null)
  assert.ok(accept(g, serial, q.id, q.foe, q.to))
  assert.equal(b.links[0].partner, panther)
  assert.equal(p.rifts[koi], panther)
  assert.equal(sentiment(g, koi), -3)
  assert.equal(latest(g, panther)?.act, 'switch')
  assert.equal(listen(g, 0, 1), null)
  assert.equal(inviteEcho(g), null)
  const pair = g.echoes!.ticket!
  assert.deepEqual([pair.a, pair.b], [koi, panther])
  assert.equal(back(g, pair.id, koi), null)
  assert.equal(playSignal(g, p.serial, b.plan.to, 'pass'), null)
  assert.equal(b.plan.actor, koi)
  assert.equal(b.plan.reason, 'follow')
  assert.equal(g.echoes?.active?.agent, koi)
})
test('using the rooftop favor preempts both other uses. Waiting for an emergency defense saves the wallet exactly once', () => {
  const { g, p, b } = opening()
  const deal = proposal(g, p)!
  assert.equal(deal.id, koi)
  assert.equal(deal.kind, 'return')
  const saved = structuredClone(g)
  assert.equal(accept(g, p.serial, deal.id, deal.foe, deal.to), null)
  assert.equal(control(p), 2)
  assert.equal(b.links[deal.to].partner, koi)
  assert.equal(p.debts[koi], 0)
  assert.equal(p.rifts[panther], koi)
  const money = saved.money
  saved.threat = { at: 1, power: 8, botId: panther }
  advance(saved, 1)
  assert.equal(saved.money, money)
  assert.equal(saved.pulse!.debts[koi], 0)
  assert.equal(latest(saved, koi)?.act, 'guard')
  saved.threat = { at: 2, power: 8, botId: panther }
  advance(saved, 1)
  assert.ok(saved.money < money)
  assert.equal(latest(saved, panther)?.act, 'raid')
})
test('Endstop → coordinated expedition → immediate private sale to the same contact after reload', () => {
  const { g } = opening()
  const c = crews(g)[0]
  assert.equal(c.id, koi)
  assert.ok(dive(g, 'jump', 'unknown'))
  assert.equal(dive(g, 'hold', c.site), null)
  const d = g.deep!.current!,
    e = d.escort!,
    f = d.floor
  assert.notEqual(f.foe, koi)
  assert.ok(direct(g, 29))
  const next = e.at + 1
  f.tiles[next] = 'cache'
  f.tiles[13] = 'cash'
  assert.equal(direct(g, next), null)
  assert.equal(routePartner(g, d), next)
  assert.equal(walk(g, 13, true), null)
  assert.equal(f.loot, 6)
  assert.equal(e.samples, 1)
  assert.equal(stock(g, c.type), 0)
  assert.equal(e.order, undefined)
  f.tiles[next + 1] = 'cache'
  assert.equal(direct(g, next + 1), null)
  assert.equal(walk(g, 14), null)
  assert.equal(e.samples, 1)
  for (const i of [15, 16, 17]) assert.equal(walk(g, i), null)
  const pay = prize(d),
    share = split(d)
  const coins = g.money,
    koiMoney = g.bots[0].money
  const nextFloor = scout(g)!
  const deeper = structuredClone(g)
  assert.equal(leave(deeper, 'lower'), null)
  assert.equal(deeper.deep!.current!.floor.foe, nextFloor.foe)
  assert.equal(deeper.deep!.current!.escort!.samples, 1)
  assert.equal(deeper.deep!.current!.escort!.path.length, 1)
  assert.equal(leave(g, 'cash'), null)
  assert.equal(g.money, coins + pay.money)
  assert.equal(g.bots[0].money, koiMoney + share)
  assert.equal(pay.money + share, d.unit * f.loot)
  assert.equal(latest(g, koi)?.act, 'dive')
  assert.equal(stock(g, c.type), 1)
  const offer = { dealer: koi, kind: 'sell', category: c.type, account: 'money', amount: 1 } as const
  const q = directQuote(g, offer)
  assert.equal(q.blocked, null)
  assert.equal(signAgreement(g, offer, q.signature), null)
  assert.equal(stock(g, c.type), 0)
  const copy = JSON.parse(JSON.stringify(g))
  const contract = copy.exchange.agreements[0]
  const via = shortcut(copy, contract)
  assert.equal(via, 'friend')
  assert.equal(deliverAgreement(copy, contract.id, via), null)
  assert.ok(deliverAgreement(copy, contract.id, via))
  assert.equal(stock(copy, c.type), 0)
  assert.equal(copy.money, g.money + contract.cash)
  assert.equal(latest(copy, koi)?.act, 'trade')
})
test('lab loadout is frozen when the expedition starts, orders cannot cross a wall without Veil, an abandoned run yields nothing', () => {
  const { g } = opening()
  const c = crews(g)[0]
  for (const installed of [null, 'veil'] as const) {
    const copy = structuredClone(g)
    copy.lab = { installed, unlocked: ['veil'] }
    dive(copy, 'hold', c.site)
    const d = copy.deep!.current!,
      e = d.escort!
    copy.lab.installed = null
    d.floor.tiles[e.at + 1] = 'wall'
    assert.equal(!direct(copy, e.at + 1), installed === 'veil')
    e.samples = 3
    leave(copy, 'quit')
    assert.equal(stock(copy, c.type), 0)
    assert.equal(copy.money, g.money)
  }
})
test('a rare cabinet swap requires provenance or trust, debits both collections, honors active display and rejects old terms', () => {
  const g = newGame(81)
  joinAuction(g)
  const a = g.auction!
  a.owned[0] = 1
  a.cabinets[0] = 1 << 1
  assert.equal(swaps(g, 0).length, 0)
  g.radioArchive = { lastSlot: 1, recordings: [{ district: 'Dolní smyčka', time: 1 }], samples: {} }
  const old = swaps(g, 0)[0]!
  assert.equal(old.why, 'nahrávka z místa')
  assert.equal(playSignal(g, 0, 0, 'rescue'), null)
  assert.ok(barter(g, koi, 0, 1, old.price))
  const live = swaps(g, 0)[0]!
  assert.ok(live.price < old.price)
  a.equipped = 0
  assert.ok(barter(g, koi, 0, 1, live.price))
  a.equipped = -1
  const coins = g.money + g.bots[0].money
  assert.equal(barter(g, koi, 0, 1, live.price), null)
  assert.equal(coins, g.money + g.bots[0].money)
  assert.deepEqual(a.owned.slice(0, 2), [0, 1])
  assert.equal(a.cabinets[0], 1)
  assert.equal(latest(g, koi)?.act, 'swap')
  assert.ok(barter(g, koi, 0, 1, live.price))
})
test('a personal adversary follows the player below ground instead of a random anonymous opponent', () => {
  const { g } = opening('take')
  witness(g, koi, 'outbid', 'Mýto Eon')
  assert.equal(dive(g, 'jump'), null)
  assert.equal(g.deep!.current!.floor.foe, koi)
})

test('a contact can recognize their specific rival’s next move once, at the cost of the same cover needed for the map', () => {
  const { g, p } = opening()
  assert.equal(challenge(g, panther), null)
  const d = g.duel!,
    next = d.pending
  assert.ok(readMove(g, 'bot-2', 0))
  assert.equal(readMove(g, koi, 0), null)
  assert.match(d.hint, /Koi.*100 %/)
  assert.equal(d.pending, next)
  assert.equal(p.debts[koi], 0)
  assert.equal(proposal(g, p), undefined)
  assert.equal(play(g, 'guard'), null)
  p.debts[koi] = 1
  assert.ok(readMove(g, koi, 1))
  assert.equal(p.debts[koi], 1)
})

test('sharing transfers the unclaimed half of the first payment and a continuing share to that specific dealer', () => {
  const g = newGame(42),
    balance = g.exchange!.dealers[0].cash
  const before = g.money
  assert.equal(playSignal(g, 0, 0, 'rescue'), null)
  assert.equal(g.exchange!.dealers[0].cash, balance + 127)
  assert.equal(g.money, before + 128)
  advance(g, 5)
  assert.equal(g.exchange!.dealers[0].cash, balance + 132)
  assert.equal(g.money, before + 133)
})
