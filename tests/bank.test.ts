import { book, stock, sell } from '../src/exchange.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, deposit, newGame, start, withdraw } from '../src/game.ts'
import {
  activate,
  balance,
  bankTotal,
  cancelTerm,
  ledger,
  lockFunds,
  moveFunds,
  openAccount,
  partners,
  serviceReady,
  services,
  sampleQuote,
  type Partner,
} from '../src/banking.ts'

function funded(id: Partner, amount: number) {
  const g = newGame(91)
  assert.equal(openAccount(g, id), null)
  assert.equal(moveFunds(g, 'money', id, amount), null)
  return g
}

test('the free account works in old saves, transfers conserve funds and leave an independent history', () => {
  const g = newGame(91)
  const cash = g.money
  const old = { id: ++g.serial, time: 0, text: 'Vklad do banky · $10', tone: 'info' as const }
  g.logs.unshift(old)
  assert.equal(ledger(g)[0], old)
  assert.equal(deposit(g, cash), null)
  assert.equal(ledger(g)[1], old)
  assert.equal(g.money, 0)
  assert.equal(bankTotal(g), cash)
  assert.ok(moveFunds(g, 'bank', 'kobalt', cash))
  assert.ok(moveFunds(g, 'bank', 'bank', 1))
  assert.ok(openAccount(g, 'money' as Partner))
  for (const id of partners) {
    assert.equal(openAccount(g, id), null)
    assert.equal(moveFunds(g, 'bank', id, cash), null)
    assert.ok(openAccount(g, id))
    for (const n of [-1, 0, 0.3, cash + 1, NaN, Infinity]) assert.ok(moveFunds(g, id, 'money', n))
    assert.equal(balance(g, id), cash)
    assert.equal(moveFunds(g, id, 'bank', cash), null)
  }
  assert.equal(moveFunds(g, 'bank', 'bastion', 50), null)
  assert.equal(moveFunds(g, 'bastion', 'mlha', 50), null)
  assert.equal(moveFunds(g, 'mlha', 'money', 50), null)
  assert.equal(withdraw(g, cash - 50), null)
  assert.equal(g.money, cash)
  assert.equal(bankTotal(g), 0)
  for (let i = 0; i < 65; i++) {
    deposit(g, 1)
    withdraw(g, 1)
  }
  assert.equal(g.logs.length, 120)
  g.logs = []
  assert.equal(ledger(g).length, 40)
  assert.ok(ledger(g)[0].text.includes('Výběr z banky'))
})

test('Kobalt locks principal separately, pays the rounded-down bonus once after 120 game ticks', () => {
  const g = funded('kobalt', 999)
  for (const n of [1, 199, 200.3, 1000, 5001, NaN]) assert.ok(lockFunds(g, n))
  assert.equal(lockFunds(g, 911), null)
  assert.equal(bankTotal(g), 999)
  assert.equal(balance(g, 'kobalt'), 88)
  assert.ok(moveFunds(g, 'kobalt', 'money', 89))
  assert.equal(moveFunds(g, 'money', 'kobalt', 200), null)
  assert.ok(lockFunds(g, 200))
  advance(g, 119.99)
  assert.equal(balance(g, 'kobalt'), 288)
  const copy = JSON.parse(JSON.stringify(g))
  advance(copy, 0.01)
  assert.equal(balance(copy, 'kobalt'), 1290)
  assert.equal(copy.banking.term, undefined)
  assert.ok(cancelTerm(copy))
  advance(copy, 360)
  assert.equal(bankTotal(copy), 1290)
  assert.equal(ledger(copy).filter((l) => l.tone === 'success').length, 1)
})

test('early release charges the displayed fee, with no pending interest or duplicate refunds', () => {
  const g = funded('kobalt', 201)
  assert.equal(lockFunds(g, 201), null)
  advance(g, 30)
  assert.equal(cancelTerm(g), null)
  assert.equal(balance(g, 'kobalt'), 190)
  assert.equal(moveFunds(g, 'kobalt', 'money', 190), null)
  assert.ok(cancelTerm(g))
  advance(g, 120)
  assert.equal(bankTotal(g), 0)
  assert.ok(ledger(g).some((l) => l.text.includes('−$11')))
})

test('Bastion blocks pending attacks without a task and cannot stack with an existing shield', () => {
  const g = funded('bastion', 400)
  const cash = g.money
  g.threat = { botId: g.bots[0].id, at: 1, power: 8 }
  assert.equal(activate(g, 'bastion'), null)
  assert.equal(g.shieldUntil, 45)
  assert.equal(g.tasks.length, 0)
  assert.ok(activate(g, 'bastion'))
  advance(g, 1)
  assert.equal(g.money, cash)
  assert.equal(g.threat, null)
  advance(g, 44)
  assert.ok(activate(g, 'bastion'))
  advance(g, 45)
  assert.equal(activate(g, 'bastion'), null)
  assert.equal(balance(g, 'bastion'), 100)
  advance(g, 90)
  assert.ok(activate(g, 'bastion'))
  assert.equal(g.money, cash)
  assert.equal(moveFunds(g, 'money', 'bastion', 50), null)
  assert.equal(start(g, 'shield', 'player'), null)
  assert.ok(activate(g, 'bastion'))
  advance(g, 4)
  assert.ok(activate(g, 'bastion'))
  assert.equal(balance(g, 'bastion'), 150)
})

test('Mlha only grants the next 40 single-point ticks, respects cooldown and clamps at zero', () => {
  const g = funded('mlha', 180)
  g.trace = 90
  advance(g, 0.5)
  assert.equal(activate(g, 'mlha'), null)
  assert.equal(serviceReady(g, 'mlha'), 90.5)
  assert.equal(balance(g, 'mlha'), 90)
  advance(g, 40)
  assert.equal(g.trace, 40)
  advance(g, 4)
  assert.equal(g.trace, 39)
  assert.ok(activate(g, 'mlha'))
  advance(g, 46)
  assert.equal(activate(g, 'mlha'), null)
  advance(g, 40)
  assert.equal(g.trace, 0)
  assert.equal(balance(g, 'mlha'), 0)
})

test('Rift and Most extend only the selected live server, never a finished session or a hacker', () => {
  for (const [id, field, duration] of [
    ['rift', 'linkUntil', 35],
    ['most', 'accessUntil', 45],
  ] as const) {
    const g = funded(id, 500)
    const [a, b] = g.targets
    const hacker = g.targets.find((t) => t.bot)!
    a[field] = 100
    hacker[field] = 90
    assert.ok(activate(g, id, hacker.id))
    assert.ok(activate(g, id, b.id))
    assert.ok(activate(g, id))
    assert.equal(balance(g, id), 500)
    b[field] = 80
    assert.equal(activate(g, id, b.id), null)
    assert.equal(a[field], 100)
    assert.equal(b[field], 80 + duration)
    assert.ok(activate(g, id, a.id))
    assert.equal(balance(g, id), 500 - services[id].cost)
    const copy = JSON.parse(JSON.stringify(g))
    advance(copy, services[id].cooldown)
    assert.ok(activate(copy, id, b.id))
    copy.targets[1][field] = copy.time + 30
    assert.equal(activate(copy, id, b.id), null)
  }
})

test('Kvant only accelerates a running project, respects its finish boundary and saves', () => {
  const g = funded('kvant', 360)
  assert.ok(activate(g, 'kvant'))
  g.lab = { installed: null, unlocked: [], project: { id: 'echo', until: 20 } }
  assert.ok(activate(g, 'kvant'))
  g.lab.project!.until = 40
  assert.ok(activate(g, 'kvant', 'pulse'))
  assert.equal(activate(g, 'kvant', 'echo'), null)
  assert.equal(g.lab.project!.until, 20)
  assert.equal(balance(g, 'kvant'), 180)
  const copy = JSON.parse(JSON.stringify(g))
  advance(copy, 20)
  assert.deepEqual(copy.lab.unlocked, ['echo'])
  assert.ok(activate(copy, 'kvant'))
})

test('Index settles two live orders together, with no cash leak, stale price or instant resale profit', () => {
  const g = newGame(91)
  openAccount(g, 'index')
  const q = sampleQuote(g, 'veil')!
  const [a, b] = q.legs
  const desk = book(g, b.category)
  const askSize = desk.askSize
  assert.ok(activate(g, 'index', 'veil', q.cost))
  g.money = q.cost * 2
  moveFunds(g, 'money', 'index', g.money)
  assert.ok(activate(g, 'index', 'veil', q.cost - 1))
  assert.ok(activate(g, 'index', 'bad', q.cost))
  desk.askSize = 0
  assert.ok(activate(g, 'index', 'veil', q.cost))
  assert.equal(stock(g), 0)
  assert.equal(balance(g, 'index'), q.cost * 2)
  desk.askSize = askSize
  assert.equal(activate(g, 'index', 'veil', q.cost), null)
  assert.ok(activate(g, 'index', 'veil', q.cost))
  assert.equal(balance(g, 'index'), q.cost)
  assert.equal(g.money, 0)
  assert.equal(stock(g), 2)
  assert.equal(book(g, b.category).askSize, askSize - 1)
  for (const item of [a, b]) {
    assert.equal(stock(g, item.category.id), 1)
    assert.equal(sell(g, item.category, 1, book(g, item.category).bid), null)
  }
  assert.ok(g.money < q.cost)
})

test('Index also fills from standing offers after the two primary quotes sell out', () => {
  const g = newGame(42)
  openAccount(g, 'index')
  const original = sampleQuote(g, 'veil')!
  for (const leg of original.legs) book(g, leg.category).askSize = 0
  const quote = sampleQuote(g, 'veil')!
  assert.ok(quote.cost > original.cost)
  g.money = quote.cost
  assert.equal(moveFunds(g, 'money', 'index', quote.cost), null)
  assert.ok(activate(g, 'index', 'veil', original.cost))
  assert.equal(activate(g, 'index', 'veil', quote.cost), null)
  assert.equal(stock(g), 2)
  assert.equal(balance(g, 'index'), 0)
  for (const leg of quote.legs) {
    const b = book(g, leg.category)
    assert.equal(b.askSize, 0)
    assert.equal(b.extraBuys, 1)
    assert.equal(sell(g, leg.category, 1, b.bid), null)
  }
  assert.ok(g.money < quote.cost)
})
