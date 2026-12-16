import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, newGame, type Game } from '../src/game.ts'
import { latest, remember } from '../src/memories.ts'
import { listen, residentPass } from '../src/street.ts'
import { balance, ledger, moveFunds, openAccount } from '../src/banking.ts'
import {
  categories,
  exchange,
  book,
  stock,
  portfolio,
  marketTrade,
  placeOrder,
  consumeSamples,
  preferredCategory,
  directQuote,
  signAgreement,
  shortcut,
  cancelAgreement,
  deliverAgreement,
  type Proposal,
} from '../src/exchange.ts'
const c = categories[0],
  other = categories[1]
const contact = 'bot-1'
function setup() {
  const g = newGame(42)
  g.money = 50000
  const s = exchange(g)
  s.dealers[0] = { cash: 15000, units: categories.map(() => 20) }
  Object.assign(book(g, c), { bid: 400, ask: 440 })
  Object.assign(book(g, other), { bid: 300, ask: 330 })
  return g
}
function proposal(over: Partial<Proposal> = {}): Proposal {
  return { kind: 'buy', dealer: contact, account: 'money', category: c.id, amount: 2, ...over }
}
function terms(g: Game, over: Partial<Proposal> = {}) {
  const q = directQuote(g, proposal(over))
  assert.equal(q.error, null)
  return q
}
function sign(g: Game, over: Partial<Proposal> = {}) {
  const q = terms(g, over)
  assert.equal(q.blocked, null)
  assert.equal(signAgreement(g, proposal(over), q.signature), null)
  return exchange(g).agreements!.at(-1)!
}
function buy(g: Game, n = 4) {
  assert.equal(marketTrade(g, c, 'buy', n, book(g, c).ask), null)
}

test('private quotes respond to actual inventory, trust, quantity, territory, banking and time for price', () => {
  const g = setup()
  const initial = structuredClone(g)
  const q = terms(g)
  assert.deepEqual(g, initial)
  assert.equal(preferredCategory(g, contact).id, 'Těžba')
  const offered = terms(g, { request: 1 })
  assert.equal(offered.terms.extra, 35)
  assert.equal(offered.terms.unit, offered.best)
  assert.ok(offered.terms.unit < q.start)
  const partial = terms(g, { request: q.start - 1 })
  assert.ok(partial.terms.extra > 0 && partial.terms.extra < 35)
  assert.ok(terms(g, { amount: 5 }).start < q.start)
  assert.ok(terms(g, { account: 'kobalt' }).start < q.start)
  assert.ok(terms(g, { account: 'kvant' }).start < q.start)
  g.exchange!.dealers[0].units[0] = 1
  assert.ok(terms(g).blocked)
  assert.ok(terms(g).start > q.start)
  g.exchange!.dealers[0].units[0] = 20
  remember(g, contact, 'share', 'Endstop')
  remember(g, contact, 'rescue', 'Nexus-01')
  assert.ok(terms(g).start < q.start)
  const snapshot = structuredClone(g)
  assert.ok(signAgreement(g, proposal(), q.signature))
  assert.deepEqual(g, snapshot)
})

test('personal buy reserves real desk units and bank money, survives reload and delivers exactly once', () => {
  const g = setup()
  openAccount(g, 'kobalt')
  moveFunds(g, 'money', 'kobalt', 3000)
  const s = exchange(g),
    cash = s.dealers[0].cash
  const a = sign(g, { account: 'kobalt' })
  assert.equal(balance(g, 'kobalt'), 3000 - a.cash)
  assert.equal(stock(g, c.id), 0)
  assert.equal(s.dealers[0].units[0], 18)
  assert.ok(deliverAgreement(g, a.id))
  assert.ok(deliverAgreement(g, a.id, 'friend'))
  const copy = JSON.parse(JSON.stringify(g))
  g.time = copy.time = a.due
  for (const x of [g, copy]) {
    assert.equal(deliverAgreement(x, a.id), null)
    assert.equal(stock(x, c.id), 2)
    assert.equal(x.exchange!.dealers[0].cash, cash + a.cash)
    assert.equal(portfolio(x, c).cost, a.cash)
    assert.equal(x.exchange!.books[c.id].playerFlow, 2)
    assert.equal(x.exchange!.tape[0].actor, 'Koi')
    assert.equal(x.exchange!.trades[0].peer, 'Koi')
    assert.equal(latest(x, contact)?.act, 'trade')
    assert.ok(x.pulse!.visitors.includes(contact))
    assert.ok(ledger(x)[0].text.includes('Kobalt'))
    assert.ok(deliverAgreement(x, a.id))
    assert.ok(cancelAgreement(x, a.id))
  }
  assert.deepEqual(g.exchange?.agreements, copy.exchange.agreements)
  assert.deepEqual(g.exchange?.receipts, copy.exchange.receipts)
})

test('sell escrow locks units against reuse and cancellation restores both parties without changing demand', () => {
  const g = setup()
  buy(g)
  const initial = portfolio(g, c)
  const dealer = structuredClone(exchange(g).dealers[0])
  const a = sign(g, { kind: 'sell', amount: 3, account: 'bank' })
  assert.equal(stock(g, c.id), 1)
  assert.equal(exchange(g).dealers[0].cash, dealer.cash - a.cash)
  assert.ok(placeOrder(g, c, 'sell', 2, 800))
  assert.ok(consumeSamples(g, c, 2))
  assert.ok(terms(g, { kind: 'sell', amount: 2 }).blocked)
  assert.equal(cancelAgreement(g, a.id), null)
  assert.ok(cancelAgreement(g, a.id))
  assert.deepEqual(exchange(g).dealers[0], dealer)
  assert.deepEqual(portfolio(g, c), initial)
  const again = sign(g, { kind: 'sell', amount: 4, account: 'bank' })
  g.time = again.due
  deliverAgreement(g, again.id)
  assert.equal(g.bank, again.cash)
  assert.equal(portfolio(g, c).cost, 0)
  assert.equal(portfolio(g, c).realized, again.cash - initial.cost)
  assert.equal(exchange(g).dealers[0].units[0], 24)
  assert.equal(book(g, c).playerFlow, 0)
})

test('barter reserves the second leg, conserves cash and capitalizes the actual value at delivery', () => {
  const g = setup()
  buy(g)
  const d = exchange(g).dealers[0]
  const original = structuredClone(d)
  const cost = portfolio(g, c).cost
  const q = { kind: 'swap', wanted: other.id, account: 'bank', amount: 4 } as const
  const first = sign(g, q)
  assert.ok(first.receive > 0)
  assert.equal(d.units[1], 20 - first.receive)
  assert.equal(d.cash, 15000 - first.cash)
  assert.equal(stock(g, other.id), 0)
  assert.equal(cancelAgreement(g, first.id), null)
  assert.deepEqual(d, original)
  const a = sign(g, q)
  g.time = a.due
  assert.equal(deliverAgreement(g, a.id), null)
  assert.equal(stock(g, c.id), 0)
  assert.equal(stock(g, other.id), a.receive)
  assert.equal(portfolio(g, other).cost, a.receive * a.otherUnit)
  assert.equal(portfolio(g, c).realized, a.unit * a.amount - cost)
  assert.equal(d.cash + g.bank, original.cash)
  assert.equal(d.units[0], 24)
  assert.equal(d.units[1] + a.receive, 20)
  assert.equal(book(g, other).playerFlow, a.receive)
})

test('map control, friendship or a single favor can expedite after a negotiated delay without a free second use', () => {
  const g = setup()
  const a = sign(g, { request: 1 })
  const p = g.pulse!
  const route = p.boards[p.zone].links[1]
  route.holder = 'player'
  route.partner = contact
  assert.equal(shortcut(g, a), null)
  g.time += a.extra
  assert.equal(shortcut(g, a), 'map')
  assert.equal(deliverAgreement(g, a.id, 'map'), null)
  delete route.partner
  listen(g, 0, 1)
  g.life!.favors[contact] = 1
  const b = sign(g)
  assert.equal(shortcut(g, b), 'favor')
  assert.equal(deliverAgreement(g, b.id, 'favor'), null)
  assert.equal(g.life!.favors[contact], 0)
  assert.ok(deliverAgreement(g, b.id, 'favor'))
  remember(g, contact, 'share', 'Endstop')
  const next = sign(g)
  assert.equal(shortcut(g, next), 'friend')
  assert.equal(deliverAgreement(g, next.id, 'friend'), null)
})

test('a guest pass trades one sample for a real invitation and cannot be sold twice', () => {
  const g = setup()
  buy(g, 2)
  const cash = g.money
  const a = sign(g, { kind: 'pass', amount: 1 })
  const site = g.targets.find((t) => t.id === a.server)!
  assert.equal(site.id, g.bots[0].holding)
  assert.equal(a.cash, 0)
  assert.ok(terms(g, { kind: 'pass', amount: 1 }).blocked)
  assert.ok(!residentPass(g, site))
  g.time = a.due
  deliverAgreement(g, a.id)
  assert.equal(g.money, cash)
  assert.equal(site.invitedUntil, g.time + 120)
  assert.ok(residentPass(g, site))
  assert.equal(stock(g, c.id), 1)
  assert.equal(exchange(g).dealers[0].units[0], 21)
})

test('crossing the next public fixing removes the option to cancel and does not change delivery price', () => {
  const g = setup()
  advance(g, 55)
  const a = sign(g, { request: 1 })
  assert.equal(a.cancelUntil, 60)
  const copy = JSON.parse(JSON.stringify(g))
  advance(g, 5)
  assert.ok(cancelAgreement(g, a.id))
  advance(g, a.due - 60)
  for (let i = 0; i < 4 * (a.due - 55); i++) advance(copy, 0.25)
  assert.equal(stock(g, c.id), a.amount)
  assert.equal(portfolio(g, c).cost, a.cash)
  assert.equal(g.exchange!.receipts![0].id, a.id)
  assert.equal(g.money, copy.money)
  assert.deepEqual(g.exchange!.receipts, copy.exchange.receipts)
})

test('no instant spread arbitrage, opening inert for invalid or stale offers', () => {
  const g = setup()
  const initial = structuredClone(g)
  for (const over of [
    { amount: 0 },
    { amount: -1 },
    { amount: 0.2 },
    { request: NaN },
    { dealer: 'missing' },
    { kind: 'bad' },
    { category: 'bad' },
    { account: 'bad' },
    { amount: Number.MAX_SAFE_INTEGER },
  ]) {
    assert.ok(signAgreement(g, proposal(over as Partial<Proposal>), 'stale'))
  }
  assert.deepEqual(g, initial)
  for (const x of categories) {
    const bid = terms(g, { kind: 'sell', category: x.id, request: 9999 }).terms.unit
    const ask = terms(g, { kind: 'buy', category: x.id, request: 1 }).terms.unit
    assert.ok(ask > bid && bid >= book(g, x).bid && ask <= book(g, x).ask)
  }
})

test('one negotiated review cannot be signed twice even when the remaining inventory gets the same rate', () => {
  const g = setup()
  const q = terms(g)
  assert.equal(signAgreement(g, proposal(), q.signature), null)
  const before = structuredClone(g)
  assert.ok(signAgreement(g, proposal(), q.signature))
  assert.deepEqual(g, before)
})
