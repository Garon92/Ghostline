import { board, connection, witness, you } from './pulse.ts'
import { neighborhood, streets } from './renewal.ts'
import type { Bot, Game, Op, Target } from './game.ts'
import { letters, factions, type Bloc } from './letters.ts'
import { log, owner } from './rivals.ts'
export const election = 480
export const sides = [0, 1, 2] as const
export const sideFor = (b: Bot): Bloc =>
  b.style === 'Makléř' || b.style === 'Těžař'
    ? 2
    : b.style === 'Stín' || b.style === 'Strážce' || b.style === 'Kurýr'
      ? 1
      : 0
type Season = {
  id: number
  side: Bloc
  points: number[]
  rep: number
  contribution: number
  top: string
  rank: number
}
type StoryEntry = { story: number; caller: string; path: Bloc; ending: Bloc }
export type CityLife = {
  momentum: Bloc
  ledger: number[]
  round: number
  start: number
  next: number
  votes: number[]
  player: number[]
  baseline: number[]
  wins: number[]
  control?: Bloc
  history: Season[]
  caller: string
  story: number
  path?: Bloc
  archive: StoryEntry[]
  until: number
  serial: number
  favors: Record<string, number>
  used: number
  visits: number
  jobCount: number
  destination?: string
  sender?: string
  support?: Bloc
  returned: number
}
function blank(g: Game): CityLife {
  const start = Math.floor(g.time)
  return {
    momentum: ((g.seed >>> 4) % 3) as Bloc,
    ledger: [0, 0, 0],
    round: 1,
    start,
    next: start + election,
    votes: [0, 0, 0],
    player: [0, 0, 0],
    wins: [0, 0, 0],
    baseline: [g.rep, ...g.bots.map((b) => b.rep)],
    history: [],
    story: 0,
    caller: g.bots[0].id,
    archive: [],
    until: 0,
    serial: 0,
    favors: {},
    used: 0,
    returned: 0,
    jobCount: 0,
    visits: 0,
  }
}
export const contact = (g: Game) => g.bots.find((b) => b.id === g.life?.caller) ?? g.bots[0]
export const trust = (g: Game, id: string) => g.life?.favors[id] ?? 0
export const mailReady = (g: Game) => !g.life || (g.life.returned < letters.length && g.life.until <= g.time)
function influence(l: CityLife, side: Bloc, n: number) {
  // Count a broad coalition, not clicks. Each additional block of support
  // needs more activity. This changes only political weight, never income.
  const old = l.ledger[side]
  l.ledger[side] += n
  const seats = Math.floor(Math.sqrt(22 * l.ledger[side])) - Math.floor(Math.sqrt(22 * old))
  l.votes[side] += seats
  l.player[side] += seats
}
function favor(l: CityLife, id: string, n: number) {
  l.favors[id] = Math.min(5, (l.favors[id] ?? 0) + n)
}
export const invitationLength = (g: Game) => (g.role === 'Vyjednavač' ? 480 : 240)
// A shared link lets its actual contact put their district on air. It never
// displaces a pending answer or reopens one of the 29 completed stories.
export function localBroadcast(g: Game, site?: string) {
  const p = g.pulse
  if (!p || !mailReady(g) || g.life?.path !== undefined) return
  const story = letters.findIndex((s) => s.place === streets[p.zone])
  if (story < 0 || g.life?.archive.some((s) => s.story === story)) return
  const b = board(p)
  const shared = b.links.find((l) => l.partner && l.holder === you && (!site || l.site === site))
  const recording = g.radioArchive?.recordings.some((r) => r.district === streets[p.zone])
  if (!shared && (!recording || (site && site !== 'radio'))) return
  const caller = g.bots.find((c) => c.id === (shared?.partner ?? b.crew[0]))
  if (!caller || ((g.life?.story ?? 0) === story && caller.id === contact(g).id)) return
  return { story, caller, site: shared?.site ?? 'radio' }
}
export function quickReply(g: Game, t: Target) {
  const l = g.life
  return (
    !!l &&
    l.path !== undefined &&
    l.until > g.time &&
    l.caller === t.witness &&
    letters[l.story].place === t.district
  )
}
export function listen(
  g: Game,
  serial: number,
  side: Bloc,
  local?: { story: number; caller: string; site: string },
) {
  if (g.life && g.life.returned >= letters.length) return 'Všechny linky jsou uzavřené.'
  if (!sides.includes(side) || serial !== (g.life?.serial ?? 0) || !mailReady(g))
    return 'Tahle zpráva už není otevřená.'
  const alternate = local && localBroadcast(g, local.site)
  if (
    local &&
    (!alternate ||
      alternate.story !== local.story ||
      alternate.caller.id !== local.caller ||
      alternate.site !== local.site)
  )
    return 'Místní spoj se změnil. Zkontroluj vysílání.'
  const life = (g.life ??= blank(g))
  if (alternate) {
    life.story = alternate.story
    life.caller = alternate.caller.id
  }
  const b = contact(g)
  const letter = letters[life.story]
  const returning = life.path !== undefined
  witness(g, b.id, 'air', letter.name)
  const bonus = returning ? 2 : 1
  influence(life, side, bonus * 12)
  favor(life, b.id, 1)
  // The district featured in a story becomes a real place to explore, even if its owner changes.
  const field = g.targets.filter((t) => t.district === letter.place && t.level <= g.upgrades.decoder)
  const share = g.pulse?.boards[streets.indexOf(letter.place)]?.links.find((l) => l.partner === b.id)
  const destination =
    field.find((t) => t.id === share?.site && !t.visits) ?? field.find((t) => !t.visits) ?? field[0]
  if (side === 0) g.rep += 25 * bonus * g.upgrades.decoder
  if (side === 1) {
    g.shieldUntil = Math.max(g.shieldUntil, g.time) + 45 * bonus
    g.trace = Math.max(0, g.trace - 20 * bonus)
  }
  if (side === 2) g.money += 250 * bonus * g.upgrades.decoder
  life.destination = destination?.id
  life.sender = b.id
  if (destination)
    destination.invitedUntil = Math.max(g.time + invitationLength(g), destination.invitedUntil ?? 0)
  life.serial++
  life.jobCount = 0
  life.until = g.time + (returning ? 90 : 45)
  if (life.path !== undefined) {
    life.archive.unshift({ story: life.story, path: life.path, ending: side, caller: b.id })
    life.archive.length = Math.min(letters.length, life.archive.length)
    life.returned++
    // The chosen response branches to another district without repeating an episode in a volume.
    const seen = new Set(life.archive.slice(0, life.returned % letters.length).map((x) => x.story))
    let next = (life.story + 1 + side + life.path * 2) % letters.length
    while (seen.has(next) || next === life.story) next = (next + 1) % letters.length
    const residents = g.bots.filter((r) => sideFor(r) === side && r.id !== b.id)
    const known = residents.filter((r) => trust(g, r.id) > 0)
    life.caller = (
      known.length && life.returned % 3 === 0
        ? known[life.returned % known.length]
        : residents[(life.returned * 7 + next) % residents.length]
    ).id
    life.story = next
    delete life.path
  } else life.path = side
  log(
    g,
    'success',
    b.name +
      ' · ' +
      letter.name +
      ' · ' +
      (returning ? letter.choices : letter.lines)[side] +
      '. Podpora pro ' +
      factions[side].name +
      '.',
  )
  return null
}
export function residentPass(g: Game, t: Target) {
  return (
    connection(g, t) ||
    neighborhood(g, t) === 1 ||
    (t.invitedUntil ?? 0) > g.time ||
    (g.charter?.[2] === 1 && trust(g, owner(g, t)?.id ?? '') > 0)
  )
}
export function traceVisit(g: Game, t: Target, op: Op) {
  const l = g.life
  if (op === 'breach') {
    t.lastVisit = g.time
    if (!t.witness) {
      // Evidence names a real contact. It can be exchanged once per server.
      const holding = g.bots.find((b) => b.holding === t.id)
      const partner =
        g.pulse && connection(g, t) ? board(g.pulse).links.find((l) => l.site === t.id)?.partner : undefined
      const sender = l?.destination === t.id && (t.invitedUntil ?? 0) > g.time ? l?.sender : undefined
      t.witness =
        sender ?? partner ?? holding?.id ?? g.bots[(Number(t.id.split('-')[1]) * 37 + 17) % g.bots.length].id
    }
    if (l) l.visits++
  }
  if (!l) return
  if (op === 'download' || op === 'link' || op === 'drain' || op === 'erase') {
    const side = op === 'download' ? 0 : op === 'erase' ? 1 : 2
    influence(l, side, (t.level >= 5 ? 2 : 1) * (g.role === 'Sběrač hlasů' ? 2 : 1))
    l.jobCount++
    if (l.jobCount === 3) l.until = Math.min(l.until, g.time)
  }
}
export type Evidence = 'tip' | 'credit' | 'print'
export function useRecord(g: Game, id: string, choice: Evidence) {
  const t = g.targets.find((t) => !t.bot && t.id === id)
  const b = g.bots.find((b) => b.id === t?.witness)
  if (!t || !t.visits || !b || t.usedRecord || !['tip', 'credit', 'print'].includes(choice))
    return 'Tenhle záznam není dostupný.'
  const l = (g.life ??= blank(g))
  t.usedRecord = choice
  witness(g, b.id, choice === 'tip' ? 'cover' : 'expose', t.name)
  if (choice === 'credit') g.money += 140 * t.level
  if (choice === 'print') g.rep += 30 * t.level
  if (choice === 'tip') {
    if (quickReply(g, t)) l.until = g.time
    favor(l, b.id, 2)
    b.grudge = Math.max(0, b.grudge - 2)
  }
  influence(l, choice === 'print' ? 0 : choice === 'tip' ? 1 : 2, 6)
  log(
    g,
    'success',
    t.name +
      ' · ' +
      (choice === 'tip'
        ? 'Kontakt ' + b.name + ' ti dluží laskavost.'
        : choice === 'credit'
          ? 'Prodej záznamu za $' + 140 * t.level + '.'
          : 'Veřejné svědectví · +' + 30 * t.level + ' REP.'),
  )
  return null
}
export function callFavor(g: Game, id: string, option: 'access' | 'shelter' | 'truce') {
  const b = g.bots.find((b) => b.id === id)
  if (!g.life || !b || trust(g, id) < 1) return 'Chybí laskavost.'
  if (option === 'access') {
    const t = g.targets.find((t) => t.id === b.holding && !t.bot)
    if (!t) return 'Kontakt už nedrží server.'
    t.invitedUntil = Math.max(t.invitedUntil ?? 0, g.time) + invitationLength(g)
  } else if (option === 'shelter') g.shieldUntil = Math.max(g.time, g.shieldUntil) + 75
  else if (option === 'truce') {
    b.grudge = 0
    b.truceUntil = Math.max(g.time, b.truceUntil ?? 0) + 600
    if (g.threat?.botId === b.id) g.threat = null
  } else return 'Neznámá volba.'
  g.life.favors[id]--
  g.life.used++
  log(
    g,
    'success',
    b.name +
      ' · ' +
      (option === 'access'
        ? 'Pozvánka na server na ' + invitationLength(g) / 60 + ' min.'
        : option === 'shelter'
          ? 'Krytí na 75 sekund.'
          : 'Příměří na 10 minut.'),
  )
  return null
}
export function sponsor(g: Game, side: Bloc) {
  const l = g.life
  if (!l || l.support !== undefined || !sides.includes(side)) return 'Hlas už byl odevzdaný.'
  l.support = side
  l.player[side] += 30
  l.votes[side] += 30
  log(g, 'info', 'Veřejně podporuješ ' + factions[side].name + '.')
  return null
}
export function league(g: Game, l: CityLife) {
  return [
    { id: 'player', name: g.name, rep: g.rep - l.baseline[0] },
    ...g.bots.map((b, i) => ({ id: b.id, name: b.name, rep: b.rep - l.baseline[i + 1] })),
  ].sort((a, b) => b.rep - a.rep)
}
export function tickLife(g: Game) {
  const l = g.life
  if (!l) return
  const elapsed = g.time - l.start
  if (elapsed > 0 && elapsed % 30 === 0) {
    // Which of the hundred residents have a say changes as their holdings and loyalties change.
    const turn = elapsed / 30
    l.votes[l.momentum] += 4
    for (let i = 0; i < 6; i++) {
      const b = g.bots[(turn * 7 + i * 13 + l.round * 23) % g.bots.length]
      l.votes[sideFor(b)] += 1 + Number(!!b.holding) + Number(trust(g, b.id) > 0)
    }
  }
  if (g.time < l.next) return
  const side = [...sides].sort((a, b) => l.votes[b] - l.votes[a] || l.player[b] - l.player[a])[0]
  const ranking = league(g, l)
  l.history.unshift({
    id: l.round,
    side,
    points: [...l.votes],
    rep: g.rep - l.baseline[0],
    contribution: l.player[side],
    top: ranking[0].name,
    rank: ranking.findIndex((x) => x.id === 'player') + 1,
  })
  l.history.length = Math.min(20, l.history.length)
  l.control = side
  l.wins[side]++
  l.round++
  l.start = l.next
  l.next += election
  delete l.support
  l.momentum = ((l.momentum + 1 + (g.seed % 2)) % 3) as Bloc
  l.ledger = [0, 0, 0]
  l.player = [0, 0, 0]
  l.votes = [0, 0, 0]
  l.baseline = [g.rep, ...g.bots.map((b) => b.rep)]
  log(
    g,
    'info',
    'Začala noc ' + l.round + '. Vliv získává ' + factions[side].name + ' · ' + factions[side].text,
  )
}
export function nightMods(g: Game, op: Op) {
  const c = g.life?.control
  return {
    money: c === 0 && op === 'download' ? 1.3 : c === 2 && op === 'drain' ? 1.25 : 1,
    heat: c === 1 ? 0.7 : 1,
    duration: c === 2 ? 0.85 : 1,
    rep: c === 0 ? 1.2 : 1,
  }
}
export const accessSeconds = (g: Game) => (g.life?.control === 1 ? 150 : 90)
