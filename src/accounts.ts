import type { Game, LogEntry, Tone } from './game.ts'
import { log } from './rivals.ts'

export const partners = ['kobalt', 'bastion', 'mlha', 'rift', 'most', 'kvant', 'index'] as const
export type Partner = (typeof partners)[number]
export type Account = Partner | 'bank'
export type Purse = Account | 'money'
export type Service = Exclude<Partner, 'kobalt'>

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

export function initialize(g: Game): BankingState {
  return (g.banking ??= { accounts: {}, used: {}, history: ledger(g).slice(0, 40) })
}

export function record(g: Game, text: string, tone: Tone = 'info') {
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

export function writeBalance(g: Game, id: Purse, amount: number) {
  if (id === 'money' || id === 'bank') g[id] = amount
  else initialize(g).accounts[id] = amount
}
