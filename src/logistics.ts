import type { Game, Specialty, Style } from './game.ts'
import { districts, network, services } from './backbone.ts'
import { runningService } from './estate.ts'
import { fileLock, fileName, findFile, takeFile } from './drive.ts'
import { remember } from './memories.ts'
import { actorOf, board, milestone, neighbors, siteOf, you } from './pulse.ts'

export const recipes = {
  bridge: { name: 'Spojka', service: 'relay', effect: 'Zabere volný uzel vedle tvého spoje.' },
  accord: { name: 'Dohoda', service: 'rent', effect: 'Připojí tě k cizímu spoji napůl, bez odvety.' },
  archive: {
    name: 'Zásilka',
    service: 'mine',
    effect: 'Doručí program ze zvoleného uzlu na disk i bez přístupu.',
  },
} as const
export type Product = keyof typeof recipes
export const products = Object.keys(recipes) as Product[]
export const formula: Record<Specialty, Product> = {
  Rozcestník: 'bridge',
  Úkryt: 'bridge',
  Prestiž: 'accord',
  Trezor: 'accord',
  Archiv: 'archive',
  Těžba: 'archive',
}
const specialty: Record<Style, Product> = {
  Kurýr: 'bridge',
  Strážce: 'bridge',
  Lovec: 'bridge',
  Makléř: 'accord',
  Duelant: 'accord',
  Archivář: 'archive',
  Těžař: 'archive',
  Stín: 'archive',
}
export const outletProduct: Product[] = ['bridge', 'accord', 'bridge', 'archive']
export type Line = { site: string; to: number; kind: Product }
export type Batch = { from: number; to: number; kind: Product; quantity: number; progress: number }
export type WorkshopState = { line?: Line; bins: Batch[] }
export const work = 90
export const rushCost = { cash: 460, btc: 9000 }

// Only a reciprocal powered edge may carry a batch. Routing survives a layout
// change if the same two districts still touch, regardless of board position.
export function outlets(g: Game, from: number) {
  const tiles = g.backbone?.tiles
  if (!tiles) return []
  const i = tiles.findIndex((t) => t?.id === from)
  const grid = network(tiles)
  if (!grid.lit[i]) return []
  return [-3, 1, 3, -1].flatMap((step, j) => (grid.lines[i] & (1 << j) ? [tiles[i + step]!.id] : []))
}
export function sources(g: Game) {
  return districts.flatMap((d) =>
    (g.pulse?.boards[d.id]?.links ?? [])
      .filter((l) => l.holder === you)
      .map((link) => ({
        from: d.id,
        target: siteOf(g, link),
        partner: link.partner ? actorOf(g, link.partner) : undefined,
        exits: outlets(g, d.id),
      })),
  )
}
export function batchFor(g: Game, from: number, to: number, kind: Product) {
  return g.backbone?.workshop?.bins.find((b) => b.from === from && b.to === to && b.kind === kind)
}
export function production(g: Game, line: Line) {
  const a = g.backbone
  const t = g.targets.find((t) => t.id === line.site)
  const from = districts.findIndex((d) => d.name === t?.district)
  const l = g.pulse?.boards[from]?.links.find((l) => l.site === line.site)
  const to = districts[line.to]
  if (!a || !t || !l || l.holder !== you)
    return { error: 'Zdrojový spoj už nedržíš. Vyber jiný nebo ho získej zpět.' } as const
  if (!to || !outlets(g, from).includes(line.to))
    return { error: 'Propoj obě čtvrti přímo a přiveď k nim proud ze středu.' } as const
  if (!products.includes(line.kind)) return { error: 'Neznámý výrobek.' } as const
  const partner = l.partner ? actorOf(g, l.partner) : undefined
  const skilled = !!partner && specialty[partner.style] === line.kind
  const program = g.drive?.files.find((f) => f.installed && formula[f.family] === line.kind)
  const base = outletProduct[to.role] === line.kind
  if (!base && !skilled && !program)
    return { error: 'Chybí recept. Změň rozvodnu, vyber partnera nebo zapoj program.' } as const
  const pair = services[a.service].pair
  const src = districts[from].role
  const loop =
    network(a.tiles).loops > 0 && pair[0] === Math.min(src, to.role) && pair[1] === Math.max(src, to.role)
  const global = runningService(g, recipes[line.kind].service)
  const match = formula[t.specialty] === line.kind
  const speed = 1 + Number(match) + Number(skilled) + Number(global) + (loop ? 2 : 0)
  return {
    error: null,
    from,
    to: line.to,
    kind: line.kind,
    speed,
    skilled,
    match,
    global,
    loop,
    program,
    base,
  } as const
}
export const partnerProduct = (style: Style) => specialty[style]
export function configure(g: Game, line?: Line) {
  const a = g.backbone
  if (!a) return 'Zapni Páteř.'
  if (!line) {
    if (a.workshop) delete a.workshop.line
    return null
  }
  const q = production(g, line)
  if (q.error !== null) return q.error
  const w = (a.workshop ??= { bins: [] })
  w.line = { ...line }
  return null
}
// One durable bin per ordered route and recipe. Changing a worker or pausing
// the line never destroys unfinished progress or finished goods.
function bin(g: Game, from: number, to: number, kind: Product) {
  const w = (g.backbone!.workshop ??= { bins: [] })
  const existing = batchFor(g, from, to, kind)
  if (existing) return existing
  const created = { from, to, kind, progress: 0, quantity: 0 }
  w.bins.push(created)
  return created
}
export function tickWorkshop(g: Game) {
  const line = g.backbone?.workshop?.line
  if (!line) return
  const q = production(g, line)
  if (q.error !== null) return
  const b = bin(g, q.from, q.to, q.kind)
  b.progress += q.speed
  if (b.progress >= work) {
    b.progress -= work
    b.quantity++
  }
}
export function express(g: Game, line: Line, via: keyof typeof rushCost) {
  const q = production(g, line)
  if (q.error !== null) return q.error
  if (via === 'cash') {
    if (g.money < rushCost.cash) return 'V peněžence chybí dolary.'
    g.money -= rushCost.cash
  } else if (via === 'btc') {
    if (!g.estate || g.estate.wallet < rushCost.btc) return 'V ústředně chybí herní BTC.'
    g.estate.wallet -= rushCost.btc
  } else return 'Neznámá platba.'
  bin(g, q.from, q.to, q.kind).quantity++
  return null
}

export function stock(g: Game, kind: Product) {
  const zone = g.pulse?.zone
  const all = g.backbone?.workshop?.bins.filter((b) => b.kind === kind && b.quantity > 0) ?? []
  const local = all.filter((b) => b.from === zone || b.to === zone)
  const global = runningService(g, recipes[kind].service)
  const total = all.reduce((n, b) => n + b.quantity, 0)
  const ready = global ? total : local.reduce((n, b) => n + b.quantity, 0)
  return { global, total, ready, next: local[0] ?? (global ? all[0] : undefined) }
}
export function supplyAction(g: Game, i: number, kind: Product) {
  const p = g.pulse
  const l = p && board(p).links[i]
  if (!l || !p || !products.includes(kind)) return { error: 'Vyber bod na mapě.' } as const
  const target = siteOf(g, l)
  if (kind === 'bridge') {
    if (l.holder) return { error: 'Vyber volný uzel vedle svého.' } as const
    if (!neighbors(i).some((n) => board(p).links[n].holder === you))
      return { error: 'Volný uzel musí sousedit s tvým spojem.' } as const
    return { error: null, label: 'Obsadit · ' + target.name } as const
  }
  if (kind === 'accord') {
    if (!l.holder || l.holder === you) return { error: 'Vyber uzel jiného hackera.' } as const
    return { error: null, label: 'Sdílet s ' + actorOf(g, l.holder).name } as const
  }
  const error = fileLock(g, target, 'parcel')
  if (error) return { error } as const
  return { error: null, label: 'Na disk · ' + fileName(findFile(target)) } as const
}
// A supply is an extra action. Existing rival plans, deadlines and earned
// cover still stand. Mark the first claim paid to avoid a second cash reward.
export function useSupply(g: Game, serial: number, i: number, kind: Product) {
  const p = g.pulse
  if (!p || p.serial !== serial) return 'Spojení už se změnilo.'
  const q = supplyAction(g, i, kind)
  if (q.error !== null) return q.error
  const b = stock(g, kind).next
  if (!b) return 'Zásilka do téhle čtvrti nedorazí.'
  const l = board(p).links[i]
  const t = siteOf(g, l)
  let text: string
  let actor = ''
  if (kind === 'archive') {
    const error = takeFile(g, l.site, 'parcel')
    if (error) return error
    text = t.name + ' · ' + fileName(findFile(t)) + ' je na disku.'
  } else {
    if (kind === 'accord') {
      actor = l.holder
      l.partner = actor
      remember(g, actor, 'share', t.name)
      text =
        t.name +
        ' držíte s ' +
        actorOf(g, actor).name +
        ' napůl. Společný recept · ' +
        recipes[specialty[actorOf(g, actor).style]].name +
        '.'
    } else {
      delete l.partner
      text = 'Spojka připojila ' + t.name + ' k tvé síti.'
    }
    l.holder = you
    if (!p.held.includes(l.site)) p.held.push(l.site)
  }
  b.quantity--
  p.serial++
  p.moves++
  const money = kind === 'archive' ? 0 : milestone(g, p)
  p.last = {
    act: kind === 'accord' ? 'share' : kind === 'archive' ? 'pass' : 'take',
    at: g.time,
    id: actor,
    site: l.site,
    money,
    rep: 0,
    text,
  }
  p.notes.unshift({ actor: actor || you, site: l.site, text, at: g.time, kind: 'voice' })
  p.notes.length = Math.min(24, p.notes.length)
  return null
}
