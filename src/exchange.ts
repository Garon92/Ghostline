import type { Game } from './game'

export const categories = [
  { id: 'Archiv', title: 'Zvukové stopy', base: 110, hint: 'Dvojnásobný příjem z dat' },
  { id: 'Trezor', title: 'Historie transakcí', base: 125, hint: 'Dvojnásobný obsah trezoru' },
  { id: 'Těžba', title: 'Výpočetní modely', base: 105, hint: 'Dvojnásobný příjem z těžby' },
  { id: 'Úkryt', title: 'Stínové profily', base: 130, hint: 'Poloviční digitální stopa' },
  { id: 'Prestiž', title: 'Digitální podpisy', base: 145, hint: 'Dvojnásobek reputace' },
  { id: 'Rozcestník', title: 'Mapy spojení', base: 90, hint: 'Dvojnásobek peněz za průnik' },
] as const
export type Category = (typeof categories)[number]
export const marketMinute = (g: Game) => Math.floor(g.time / 60)
export function stock(g: Game, category?: string) {
  const collected = g.targets.reduce(
    (n, t) => n + (!category || t.specialty === category ? t.downloads : 0),
    0,
  )
  const sold = category
    ? g.soldSamples[category] || 0
    : Object.values(g.soldSamples).reduce((a, b) => a + b, 0)
  return collected - sold
}
// The quote is derived from game time so reloading cannot reroll the price.
export function price(g: Game, category: Category, offset = 0) {
  const minute = marketMinute(g) + offset
  const i = categories.indexOf(category) + 1
  const variation =
    0.29 * Math.sin(minute * 1.41 + i * 7.7) +
    0.21 * Math.sin(minute * 0.6 + i * 2.9) +
    0.14 * Math.sin(minute * 2.42 + i)
  return Math.round(category.base * (1 + variation))
}
export function sell(g: Game, category: Category, amount: number, quote: number) {
  if (
    !categories.includes(category) ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > stock(g, category.id)
  )
    return 'Nemáš dost vzorků.'
  const current = price(g, category)
  if (current !== quote) return 'Cena se změnila. Zkontroluj novou nabídku.'
  const total = current * amount
  g.soldSamples[category.id] = (g.soldSamples[category.id] || 0) + amount
  g.money += total
  g.logs.unshift({
    id: ++g.serial,
    time: g.time,
    tone: 'success',
    text: 'Burza · ' + category.title + ' × ' + amount + ' · +$' + total,
  })
  if (g.logs.length > 120) g.logs.pop()
  return null
}
