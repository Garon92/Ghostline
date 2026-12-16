import { artifacts, groups, joinAuction, pieces, series } from './auctions.ts'
import { distance, east } from './depth.ts'
import type { Game } from './game.ts'
import { letters, type Bloc } from './letters.ts'
import { sentiment } from './memories.ts'
import { board, you } from './pulse.ts'
import { projects } from './renewal.ts'

export type Recovery = { item: number; cell?: number; packed?: boolean }
export type SearchCost = 'key' | 'steps' | 'charge'
const help = ['dosáhneš i ze sousedního pole', 'stačí 1 tah místo 2', 'můžeš použít výbavu'] as const

// Before departure only the active district can provide a companion. A launched
// expedition keeps its actual origin, even after a retune or a lost signal.
export function salvageLead(g: Game, site: string) {
  const d = g.deep?.current
  const contracted = d?.escort?.site === site ? d.escort : undefined
  const id =
    contracted?.id ??
    (g.pulse && board(g.pulse).links.find((l) => l.site === site && l.holder === you)?.partner)
  const bot = g.bots.find((b) => b.id === id)
  if (!bot || (!contracted && sentiment(g, bot.id) < 0)) return null
  const district = g.targets.find((t) => t.id === site && !t.bot)?.district
  const art = artifacts.find((x) => x.district === district)
  if (!art || !district) return null
  const story = g.life?.archive.find((a) => letters[a.story]?.place === district)
  const letter = story && letters[story.story]
  const project = g.renewal?.[district]
  const active = (type: Bloc) => story?.ending === type || project === type
  const caller = story?.caller === bot.id
  const friend = sentiment(g, bot.id) >= 3
  const missing = !g.auction?.owned[art.id]
  const recovered = !!g.deep?.recovered?.includes(art.id)
  const set = series[art.set]
  const count = g.auction ? pieces(g.auction, art.set) : 0
  return {
    item: art.id,
    name: art.name,
    district,
    set: set.name,
    depth: art.grade + 1,
    partner: bot.name,
    site,
    available: missing && !recovered,
    recovered,
    missing,
    lore: art.lore,
    count,
    size: groups[art.set].length,
    effect: set.effect,
    partial: set.partial,
    full: set.full,
    color: set.color,
    story:
      story && letter
        ? {
            title: letter.name,
            choice: letter.choices[story.ending],
            text: letter.endings[story.ending],
            effect: help[story.ending],
          }
        : undefined,
    building: project === undefined ? undefined : { name: projects[project].name, effect: help[project] },
    caller,
    friend,
    relay: caller || friend,
    radius: active(0) ? 1 : 0,
    steps: active(1) ? 1 : 2,
    charge: active(2),
  }
}
export type SalvageLead = NonNullable<ReturnType<typeof salvageLead>>

export function canReach(g: Game) {
  const d = g.deep?.current,
    e = d?.escort,
    find = d?.recovery
  if (!d || !e || !find || find.packed || find.cell === undefined || !d.floor.steps || east(d.floor.player))
    return false
  const lead = salvageLead(g, e.site)
  if (!lead?.available || lead.item !== find.item || lead.depth !== d.floor.depth) return false
  return (
    distance(d.floor.player, find.cell) <= lead.radius ||
    (lead.relay && distance(e.at, find.cell) <= lead.radius)
  )
}

// The cache is a second layer over one tile. It can coexist with a pickup;
// automatic moves and rival looting never silently consume a recovery choice.
export function recover(g: Game, cost: SearchCost, run: number, stamp: number) {
  const s = g.deep,
    d = s?.current,
    e = d?.escort,
    find = d?.recovery,
    f = d?.floor
  if (
    !s ||
    !d ||
    !e ||
    !f ||
    !find ||
    find.packed ||
    find.cell === undefined ||
    run !== s.runs ||
    stamp !== f.turn
  )
    return 'Tato nabídka už neplatí.'
  const lead = salvageLead(g, e.site)
  if (!lead?.available || lead.item !== find.item || lead.depth !== f.depth)
    return 'Tento kus už nemůžeš vyzvednout.'
  if (!canReach(g)) return 'Nejdřív se dostaň k předmětu.'
  if (cost === 'key') {
    if (f.keys < 1) return 'Nemáš klíč.'
    f.keys--
  } else if (cost === 'steps') {
    if (f.steps <= lead.steps) return 'Na cestu k východu potřebuješ ještě aspoň jeden tah.'
    f.steps -= lead.steps
  } else if (cost === 'charge') {
    if (!lead.charge || !f.charges) return 'Výbavu tu nemůžeš použít.'
    f.charges--
  } else return 'Neznámý způsob vyzvednutí.'
  find.packed = true
  f.memo = lead.name + ' je v nákladu. Ke sbírce se přidá až po návratu.'
  return null
}

// Called only on a successful cash-out. A second check excludes an item won at
// auction during the dive. Keep a separate history so bartering never resets it.
export function bankFind(g: Game) {
  const s = g.deep,
    d = s?.current,
    find = d?.recovery,
    e = d?.escort
  if (!s || !d || !find?.packed || !e || !east(d.floor.player)) return
  const lead = salvageLead(g, e.site)
  if (!lead?.available || lead.item !== find.item || lead.depth > d.floor.depth) return
  if (!g.auction) joinAuction(g)
  g.auction!.owned[find.item] = 1
  ;(s.recovered ??= []).push(find.item)
  return find.item
}
