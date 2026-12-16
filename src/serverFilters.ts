import type { Game, Target } from './game.ts'
import { downloadValue, income, vaultValue } from './game.ts'
import { residentPass } from './street.ts'
import { broadcast } from './frequencies.ts'

export const facets = {
  free: 'Volné',
  access: 'Přístup',
  busy: 'Běží',
  trace: 'Otisky',
  mining: 'Těžba',
  fav: 'Oblíbené',
  guarded: 'Hlídané',
  signal: 'Frekvence',
  fresh: 'Nové',
  full: 'Plný trezor',
  selected: 'Vybrané',
}
export type Facet = keyof typeof facets
export const keys = Object.keys(facets) as Facet[]
export const sorting = {
  level: 'Podle úrovně',
  fresh: 'Neprozkoumané',
  name: 'Podle názvu',
  vault: 'Stav trezoru',
  mining: 'Výnos těžby',
  data: 'Cena dat',
  deadline: 'Končící přístupy',
  expires: 'Končící těžby',
}
export type Sort = keyof typeof sorting
export interface Filters {
  tags: Facet[]
  category: string
  tier: string
  district: string
  query: string
  sort: Sort
  page: number
}
export const empty: Filters = {
  tags: [],
  category: '',
  tier: '',
  district: '',
  query: '',
  sort: 'level',
  page: 0,
}
export function initial(value: unknown, shortcut?: string): Filters {
  if (shortcut && Object.hasOwn(facets, shortcut))
    return {
      ...empty,
      tags: [shortcut as Facet],
      sort: shortcut === 'access' ? 'deadline' : shortcut === 'mining' ? 'expires' : 'level',
    }
  if (!value || typeof value !== 'object') return empty
  const f = value as Filters
  if (
    !Array.isArray(f.tags) ||
    !f.tags.every((tag) => keys.includes(tag)) ||
    !Object.hasOwn(sorting, f.sort) ||
    ![f.query, f.category, f.tier, f.district].every((v) => typeof v === 'string') ||
    !Number.isSafeInteger(f.page) ||
    f.page < 0
  )
    return empty
  return { ...f, tags: [...new Set(f.tags)] }
}

export function searchDirectory(
  g: Game,
  filters: Filters,
  favorites: string[],
  selected: string[],
  matches: (t: Target, guardName?: string) => boolean,
) {
  const guards = new Map(g.bots.filter((b) => b.holding).map((b) => [b.holding, b]))
  const jobs = new Map(g.tasks.map((t) => [t.targetId, t]))
  const district = broadcast(g).district
  const star = new Set(favorites),
    check = new Set(selected)
  const counts = Object.fromEntries(keys.map((k) => [k, 0])) as Record<Facet, number>
  let total = 0
  const list = []
  const { tier, category, tags, sort } = filters
  for (const t of g.targets) {
    if (t.bot) continue
    const guard = guards.get(t.id)
    const job = jobs.get(t.id)
    if (
      (tier && t.level !== Number(tier)) ||
      (category && category !== t.specialty) ||
      (filters.district && t.district !== filters.district) ||
      !matches(t, guard?.name)
    )
      continue
    total++
    const allowed = !guard || guard.id === g.ally?.botId || residentPass(g, t)
    const access = t.accessUntil > g.time
    const flags: Record<Facet, boolean> = {
      free: t.level <= g.upgrades.decoder && (access || allowed) && !job,
      access,
      busy: !!job,
      guarded: !!guard,
      trace: t.traced,
      mining: t.linkUntil > g.time,
      fav: star.has(t.id),
      selected: check.has(t.id),
      signal: t.district === district,
      fresh: !t.visits,
      full: t.refillAt <= g.time && t.loot > 0,
    }
    const missing = tags.filter((tag) => !flags[tag])
    // Each count is the size of the intersection, replacing incompatible states.
    for (const k of keys) if (flags[k] && missing.every((m) => opposites[k] === m)) counts[k]++
    if (missing.length) continue
    const metric =
      sort === 'data'
        ? 'download'
        : sort === 'mining' || sort === 'expires' || (tags.includes('mining') && sort !== 'vault')
          ? 'link'
          : 'drain'
    const amount =
      metric === 'link'
        ? income(g, t)
        : metric === 'download'
          ? downloadValue(t, g)
          : flags.full
            ? vaultValue(g, t)
            : 0
    list.push({ t, flags, job, guard, allowed, metric, amount })
  }
  list.sort(({ t: a, amount: x }, { t: b, amount: y }) => {
    switch (sort) {
      case 'vault':
      case 'mining':
      case 'data':
        return y - x
      case 'name':
        return a.name.localeCompare(b.name, 'cs')
      case 'fresh':
        return a.visits - b.visits || a.level - b.level
      case 'deadline':
        return (
          (a.accessUntil > g.time ? a.accessUntil : Infinity) -
          (b.accessUntil > g.time ? b.accessUntil : Infinity)
        )
      case 'expires':
        return (
          (a.linkUntil > g.time ? a.linkUntil : Infinity) - (b.linkUntil > g.time ? b.linkUntil : Infinity)
        )
      default:
        return a.level - b.level
    }
  })
  return { list, total, counts }
}
export const opposites: Partial<Record<Facet, Facet>> = { busy: 'free', free: 'busy' }
export function toggleFilter(f: Filters, k: Facet): Filters {
  const added = !f.tags.includes(k)
  const tags = f.tags.filter((t) => t !== k && t !== opposites[k])
  if (added) tags.push(k)
  let sort = f.sort
  if (sort === 'level' && added) sort = k === 'access' ? 'deadline' : k === 'mining' ? 'expires' : sort
  if (!added && ((k === 'access' && sort === 'deadline') || (k === 'mining' && sort === 'expires')))
    sort = 'level'
  return { ...f, sort, page: 0, tags }
}
