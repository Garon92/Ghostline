import type { Game, LogEntry, Tone } from './game.ts'
import { book, buySamples, instantQuote } from './exchange.ts'
import { blueprints, resources } from './lab.ts'
import { log } from './rivals.ts'

export const partners = ['kobalt', 'bastion', 'mlha', 'rift', 'most', 'kvant', 'index'] as const
export type Partner = (typeof partners)[number]
export type Account = Partner | 'bank'
export type Purse = Account | 'money'
type Service = Exclude<Partner, 'kobalt'>

export const names: Record<Purse, string> = {
  money: 'Peněženka',
  bank: 'Centrál',
  kobalt: 'Kobalt',
  bastion: 'Bastion',
  mlha: 'Mlha',
  rift: 'Rift',
  most: 'Most',
  kvant: 'Kvant',
  index: 'Index',
}
export const services = {
  bastion: { title: 'Okamžitý štít', cost: 150, duration: 45, cooldown: 90 },
  mlha: { title: 'Útlum stopy', cost: 90, duration: 40, cooldown: 90 },
  rift: { title: 'Delší těžba', cost: 165, duration: 35, cooldown: 150 },
  most: { title: 'Delší přístup', cost: 80, duration: 45, cooldown: 140 },
  kvant: { title: 'Rychlý výzkum', cost: 180, duration: 20, cooldown: 90 },
  index: { title: 'Dvojice vzorků', cost: 0, duration: 0, cooldown: 120 },
}
export const savings = { min: 200, max: 5000, duration: 120, bonus: 10, penalty: 5 }
export const interest = (amount: number) => Math.floor((amount * savings.bonus) / 100)
export const exitFee = (amount: number) => Math.ceil((amount * savings.penalty) / 100)

export interface BankingState {
  // A missing entry is an unopened account. Only available money is held here.
  accounts: Partial<Record<Partner, number>>
  term?: { amount: number; end: number }
  used: Partial<Record<Service, number>>
  history: LogEntry[]
}

export function ledger(g: Game) {
  return g.banking?.history ?? g.logs.filter((l) => /^(Vklad do banky|Výběr z banky) ·/.test(l.text))
}

function initialize(g: Game): BankingState {
  return (g.banking ??= { accounts: {}, used: {}, history: ledger(g).slice(0, 40) })
}

function record(g: Game, text: string, tone: Tone = 'info') {
  const history = initialize(g).history
  log(g, tone, text)
  history.unshift(g.logs[0])
  if (history.length > 40) history.pop()
}

export function isOpen(g: Game, id: Purse) {
  return id === 'money' || id === 'bank' || (partners.includes(id) && g.banking?.accounts[id] !== undefined)
}

export function balance(g: Game, id: Purse) {
  if (id === 'money' || id === 'bank') return g[id]
  return g.banking?.accounts[id] ?? 0
}

export function bankTotal(g: Game) {
  return partners.reduce((sum, id) => sum + balance(g, id), g.bank) + (g.banking?.term?.amount ?? 0)
}

function writeBalance(g: Game, id: Purse, amount: number) {
  if (id === 'money' || id === 'bank') g[id] = amount
  else initialize(g).accounts[id] = amount
}

export function openAccount(g: Game, id: Partner) {
  if (!partners.includes(id)) return 'Neznámá banka.'
  if (isOpen(g, id)) return 'Účet už máš otevřený.'
  initialize(g).accounts[id] = 0
  record(g, names[id] + ' · účet otevřen zdarma.')
  return null
}

export function moveFunds(g: Game, from: Purse, to: Purse, amount: number) {
  if (from === to) return 'Zvol dva různé účty.'
  if (!isOpen(g, from) || !isOpen(g, to)) return 'Nejdřív si otevři účet.'
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'Zadej kladnou celou částku.'
  if (balance(g, from) < amount) return 'Nedostatek peněz.'
  const next = balance(g, to) + amount
  if (!Number.isSafeInteger(next)) return 'Převod přesahuje limit účtu.'
  writeBalance(g, from, balance(g, from) - amount)
  writeBalance(g, to, next)
  const title =
    from === 'money' && to === 'bank'
      ? 'Vklad do banky'
      : from === 'bank' && to === 'money'
        ? 'Výběr z banky'
        : names[from] + ' → ' + names[to]
  record(g, title + ' · $' + amount)
  return null
}

export function lockFunds(g: Game, amount: number) {
  if (!isOpen(g, 'kobalt')) return 'Nejdřív si otevři účet u Kobaltu.'
  if (g.banking?.term) return 'Jeden vklad už běží.'
  if (!Number.isSafeInteger(amount) || amount < savings.min || amount > savings.max)
    return `Ulož $${savings.min} až $${savings.max} v celých dolarech.`
  const current = balance(g, 'kobalt')
  if (amount > current) return 'Nedostatek peněz u Kobaltu.'
  if (!Number.isSafeInteger(current + interest(amount))) return 'Výnos přesahuje limit účtu.'
  const b = initialize(g)
  b.accounts.kobalt = current - amount
  // Pay once after the next 120 whole-second ticks, even across a save/reload.
  b.term = { amount, end: Math.floor(g.time) + savings.duration }
  record(g, `Kobalt · uzamčeno $${amount} na ${savings.duration} s.`)
  return null
}

function release(g: Game, b: BankingState, early: boolean) {
  if (!b.term) return
  const { amount } = b.term
  const change = early ? -exitFee(amount) : interest(amount)
  b.accounts.kobalt = balance(g, 'kobalt') + amount + change
  delete b.term
  record(
    g,
    early
      ? `Kobalt · předčasně vráceno $${amount + change}, poplatek −$${-change}.`
      : `Kobalt · vklad $${amount} uvolněn, výnos +$${change}.`,
    early ? 'warning' : 'success',
  )
}

export function cancelTerm(g: Game) {
  const b = g.banking
  if (!b?.term || b.term.end <= g.time) return 'Žádný vklad už neběží.'
  release(g, b, true)
  return null
}

export function serviceEnd(g: Game, id: Service) {
  const used = g.banking?.used[id]
  return used === undefined || (id !== 'bastion' && id !== 'mlha') ? 0 : used + services[id].duration
}

export function serviceReady(g: Game, id: Service) {
  const used = g.banking?.used[id]
  return used === undefined ? 0 : used + services[id].cooldown
}

// Index subsidizes half the spread, so immediate resale always loses money.
// Both legs must be available at the same time and use the normal exchange ledger.
export function sampleQuote(g: Game, target: string) {
  const recipe = blueprints.find((b) => b.id === target)
  if (!recipe) return null
  const legs = resources(recipe).map((category) => {
    const desk = book(g, category)
    const ask = instantQuote(desk, category, 'buy', 1).amount
    const bid = instantQuote(desk, category, 'sell', 1).amount
    const discount = Math.floor((ask - bid) / 2)
    return { category, ask, discount, askSize: desk.askSize }
  })
  const discount = legs.reduce((sum, item) => sum + item.discount, 0)
  const total = legs.reduce((sum, item) => sum + item.ask, 0)
  return { legs, total, discount, cost: total - discount, title: recipe.title }
}

export function requirement(g: Game, id: Service, target = ''): string | null {
  if (id === 'bastion') {
    if (g.shieldUntil > (g.threat?.at ?? g.time)) return 'Štít už je aktivní.'
    if (g.tasks.some((t) => t.op === 'shield')) return 'Štít se aktivuje.'
  }
  if (id === 'rift' || id === 'most') {
    const server = g.targets.find((t) => t.id === target && !t.bot)
    if (id === 'rift' && (!server || server.linkUntil <= g.time)) return 'Vyber server s běžící těžbou.'
    if (id === 'most') {
      if (!server || server.accessUntil <= g.time) return 'Vyber server s aktivním přístupem.'
      if (g.tasks.some((t) => t.targetId === server.id && t.op === 'erase'))
        return 'Mazání stop ukončí přístup. Vyber jiný server.'
    }
  }
  if (id === 'kvant') {
    const project = g.lab?.project
    if (!project) return 'Nejdřív spusť výzkum v softwaru.'
    if (target && project.id !== target) return 'Výzkum se změnil. Zkontroluj nový projekt.'
    if (project.until - g.time <= services.kvant.duration) return 'Do konce výzkumu musí zbývat přes 20 s.'
  }
  if (id === 'index') {
    const quote = sampleQuote(g, target)
    if (!quote) return 'Vyber modul.'
  }
  return null
}

export function blocked(g: Game, id: Service, target = '', price?: number): string | null {
  if (!Object.hasOwn(services, id)) return 'Neznámá služba.'
  if (!isOpen(g, id)) return 'Nejdřív si otevři účet.'
  if (serviceReady(g, id) > g.time) return 'Služba zatím není k dispozici.'
  const reason = requirement(g, id, target)
  if (reason) return reason
  const cost = id === 'index' ? sampleQuote(g, target)!.cost : services[id].cost
  if (id === 'index' && price !== cost) return 'Cena se změnila. Zkontroluj nabídku.'
  if (balance(g, id) < cost) return 'Na účtu chybí $' + (cost - balance(g, id)) + '.'
  return null
}

export function activate(g: Game, id: Service, target = '', price?: number) {
  const problem = blocked(g, id, target, price)
  if (problem) return problem
  const b = initialize(g)
  const { title, duration } = services[id]
  let cost = services[id].cost
  let detail = title + ' na ' + duration + ' s'
  if (id === 'index') {
    const quote = sampleQuote(g, target)!
    cost = quote.cost
    // Settle both purchases off the wallet and publish them together,
    // so even a rejection of the second order leaves both ledgers untouched.
    const draft = { ...g, money: quote.total, logs: [...g.logs], exchange: structuredClone(g.exchange) }
    for (const { category } of quote.legs) {
      const error = buySamples(draft, category, 1, book(draft, category).ask)
      if (error) return error
    }
    g.exchange = draft.exchange
    g.logs = draft.logs
    g.serial = draft.serial
    detail = title + ' pro ' + quote.title + ' · příspěvek banky $' + quote.discount
  } else if (id === 'rift' || id === 'most') {
    const server = g.targets.find((t) => t.id === target)!
    const field = id === 'rift' ? 'linkUntil' : 'accessUntil'
    server[field] += duration
    detail = title + ' · ' + server.name + ' +' + duration + ' s'
  } else if (id === 'kvant') {
    g.lab!.project!.until -= duration
    detail = title + ' · zkráceno o ' + duration + ' s'
  }
  b.accounts[id] = balance(g, id) - cost
  b.used[id] = g.time
  if (id === 'bastion') g.shieldUntil = serviceEnd(g, id)
  record(g, names[id] + ' · ' + detail + ', −$' + cost + '.')
  return null
}

// Called once at each integer game second. No real-world clock or passive renewal.
export function tickBanking(g: Game) {
  const b = g.banking
  if (!b) return
  if (b.term && b.term.end <= g.time) release(g, b, false)
  if (b.used.mlha !== undefined && g.time > b.used.mlha && g.time <= serviceEnd(g, 'mlha'))
    g.trace = Math.max(0, g.trace - 1)
}
