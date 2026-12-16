import type { Bot, Game, Target } from './game.ts'
import { streets } from './renewal.ts'
import { latest, remember, sentiment, type Recall } from './memories.ts'

// A signal is a claim on local traffic. The machine and its actual guard stay
// in the normal world. No second clock or RNG is advanced by a map click.
export const you = 'player'
export type Choice = 'pass' | 'take' | 'share' | 'rescue' | 'side' | 'decoy' | 'keep'
export type Link = { site: string; holder: string; partner?: string }
type Plan = {
  actor: string
  from: number
  to: number
  reason: 'expand' | 'revenge' | 'specialist' | 'ally' | 'ambush' | 'follow' | 'feud'
  accomplice?: string
  due: number
}
type Board = { links: Link[]; crew: string[]; plan: Plan; step: number; remaining?: number }
type Note = {
  actor: string
  site: string
  text: string
  at: number
  kind: 'voice' | 'move' | 'win' | 'save' | 'arrival'
}
export type Pulse = {
  zone: number
  boards: Record<number, Board>
  serial: number
  held: string[]
  notes: Note[]
  debts: Record<string, number>
  rifts: Record<string, string>
  last?: { act: Choice; at: number; id: string; site: string; money: number; rep: number; text: string }
  victories: number
  won: number[]
  moves: number
  visitors: string[]
  banked: number
}
export const points = [
  { x: 48, y: 48 },
  { x: 19, y: 27 },
  { x: 53, y: 15 },
  { x: 82, y: 32 },
  { x: 77, y: 69 },
  { x: 45, y: 80 },
  { x: 16, y: 65 },
]
export const edges = points.slice(1).flatMap((_, i) => [
  [0, i + 1],
  [i + 1, i === 5 ? 1 : i + 2],
])
export const neighbors = (i: number) =>
  edges.filter((e) => e.includes(i)).map((e) => (e[0] === i ? e[1] : e[0]))
export const actorOf = (g: Game, id: string) => g.bots.find((b) => b.id === id)!
export const siteOf = (g: Game, l: Link) => g.targets.find((t) => t.id === l.site)!
export const nightLength = 32
export const board = (p: Pulse) => p.boards[p.zone]
export const control = (p: Pulse) => board(p).links.filter((s) => s.holder === you).length
export const personal = (g: Game, id: string) =>
  g.ally?.botId === id ||
  (actorOf(g, id)?.truceUntil ?? 0) > g.time ||
  g.echoes?.active?.agent === id ||
  sentiment(g, id) >= 3
export function connection(g: Game, t: Target) {
  const p = g.pulse
  if (!p || !p.moves || t.district !== streets[p.zone]) return false
  return board(p).links.some((l) => l.site === t.id && l.holder === you)
}
function starting(g: Game, zone: number): Board {
  const all = g.targets.filter((t) => t.district === streets[zone])
  const local = g.bots.filter((b) => all.some((t) => t.id === b.holding)).sort((a, b) => a.power - b.power)
  const crew =
    zone === 0
      ? ['bot-1', 'bot-13', 'bot-2']
      : [
          ...new Set([
            ...local.map((b) => b.id),
            ...[0, 1, 2].map((i) => g.bots[(zone * 17 + i * 31) % g.bots.length].id),
          ]),
        ].slice(0, 3)
  const links = [0, 2, 4, 1, 3, 6, 5].map((k, i) => ({
    site: all[k].id,
    holder: i === 0 ? crew[0] : i === 3 ? crew[1] : i === 5 ? crew[2] : '',
  }))
  return {
    links,
    crew,
    step: 0,
    plan: { actor: crew[1], from: 3, to: 0, due: Math.floor(g.time) + nightLength, reason: 'expand' },
  }
}
export function newPulse(g: Game): Pulse {
  return {
    zone: 0,
    boards: { 0: starting(g, 0) },
    serial: 0,
    held: [],
    notes: [],
    debts: {},
    rifts: {},
    moves: 0,
    victories: 0,
    won: [],
    visitors: [],
    banked: 0,
  }
}
export const current = (g: Game) => g.pulse ?? newPulse(g)
function note(g: Game, p: Pulse, actor: string, site: string, text: string, kind: Note['kind']) {
  p.notes.unshift({ actor, site, text, kind, at: g.time })
  p.notes.length = Math.min(24, p.notes.length)
}
export function tune(g: Game, zone: number) {
  if (!Number.isInteger(zone) || !streets[zone]) return 'Čtvrť neexistuje.'
  const p = (g.pulse ??= newPulse(g))
  if (zone === p.zone) return null
  const previous = board(p)
  previous.remaining = Math.max(1, previous.plan.due - Math.floor(g.time))
  p.zone = zone
  p.boards[zone] ??= starting(g, zone)
  const b = board(p)
  b.plan.due = Math.floor(g.time) + (b.remaining ?? nightLength)
  delete b.remaining
  p.serial++
  delete p.last
  return null
}
// Real activity outside the map changes the cast. Prioritize a specific
// person over an anonymous queue; routine visits never drown out a conflict.
export function witness(g: Game, id: string, act: Recall, subject: string) {
  if (!id || !g.bots.some((b) => b.id === id)) return
  remember(g, id, act, subject)
  const p = (g.pulse ??= newPulse(g))
  const b = board(p)
  if (act === 'visit' && p.visitors.length) return
  if (
    (act === 'trade' || act === 'visit') &&
    p.visitors.some((w) => !['visit', 'trade'].includes(latest(g, w)?.act ?? ''))
  )
    return
  if (act !== 'visit' || !b.crew.includes(id))
    p.visitors = [id, ...p.visitors.filter((i) => i !== id)].slice(0, 4)
}
const match: Record<Bot['style'], Target['specialty']> = {
  Těžař: 'Těžba',
  Archivář: 'Archiv',
  Makléř: 'Trezor',
  Stín: 'Úkryt',
  Kurýr: 'Rozcestník',
  Strážce: 'Úkryt',
  Duelant: 'Prestiž',
  Lovec: 'Trezor',
}
function plan(g: Game, p: Pulse, avoid: number, angry?: string): Plan {
  const b = board(p),
    crew = b.crew
  const due = Math.floor(g.time) + nightLength
  // A displaced hacker can recruit a second enemy. Their joint play beats
  // one automatic cover, but the player can still intervene immediately.
  if (angry && crew.includes(angry) && !personal(g, angry) && b.step % 4 !== 0) {
    const accomplice = crew.find(
      (id) =>
        id !== angry && !personal(g, id) && !p.debts[id] && p.rifts[angry] !== id && p.rifts[id] !== angry,
    )
    const pair = !!accomplice
    const other = b.links.findIndex((l, i) => i !== avoid && l.holder === you)
    const to = other < 0 ? avoid : other
    const from = b.links.findIndex((l, i) => i !== to && (l.holder === accomplice || l.holder === angry))
    const source = from >= 0 ? from : neighbors(to)[b.step % neighbors(to).length]
    return {
      actor: angry,
      from: source,
      to,
      reason: pair ? 'ambush' : 'revenge',
      ...(pair ? { accomplice } : {}),
      due,
    }
  }
  // A crew with nothing left to fight over attracts a new challenger.
  const change =
    crew.every((id) => personal(g, id) || p.debts[id]) ||
    (control(p) >= 5 && b.step % 3 === 0) ||
    b.step % 8 === 0
  const outsider = change
    ? g.bots
        .slice((b.step * 13 + p.zone * 31) % g.bots.length)
        .concat(g.bots)
        .find((x) => !crew.includes(x.id) && !personal(g, x.id) && !p.debts[x.id])
    : undefined
  const caller = p.visitors.shift()
  const visitor = caller ?? outsider?.id
  const id = visitor ?? crew[(b.step + 1) % crew.length]
  if (visitor && !crew.includes(visitor)) {
    const replace = crew.findIndex((x) => !p.debts[x] && !b.links.some((l) => l.holder === x))
    const k = replace < 0 ? (b.step + 1) % crew.length : replace
    const prev = crew[k]
    crew[k] = visitor
    for (const l of b.links) if (l.holder === prev) l.holder = visitor
    const trigger = latest(g, id)
    note(
      g,
      p,
      id,
      '',
      actorOf(g, id).name +
        (caller
          ? ' přichází za tebou' + (trigger?.subject ? ' · ' + trigger.subject : '')
          : ' vstupuje do čtvrti a hledá volný spoj') +
        '.',
      'arrival',
    )
  }
  const a = actorOf(g, id)
  const friend = personal(g, id) || !!p.debts[id]
  const sources = b.links.flatMap((l, i) => (l.holder === id || l.partner === id ? [i] : []))
  const choices = b.links
    .map((l, i) => {
      const t = siteOf(g, l)
      const near = sources.find((k) => neighbors(k).includes(i))
      const home = l.holder === you
      const opponent = l.holder && l.holder !== you
      const specialty = t.specialty === match[a.style]
      let score =
        ((i * 17 + b.step * 7 + a.speed * 3 + p.zone) % 11) +
        (near === undefined ? 0 : 8) +
        (specialty ? 13 : 0)
      if (i === avoid) score -= 18
      if (home) score += friend ? -140 : sentiment(g, id) < 0 ? 36 : a.style === 'Lovec' ? 23 : 6
      if (opponent && p.rifts[id] === l.holder) score += 27
      if (opponent && p.rifts[l.holder] === id) score += 11
      if (home && l.partner === p.rifts[id] && l.partner) score += 23
      if (!l.holder) score += a.style === 'Kurýr' ? 14 : 4
      if (opponent && friend) score += 13
      if (id === l.holder || id === l.partner) score -= 220
      const from = near ?? sources.find((k) => k !== i) ?? neighbors(i)[0]
      return { i, score, specialty, from }
    })
    .sort((a, b) => b.score - a.score)
  const pick = choices[0]
  const victim = b.links[pick.i]
  const feud = p.rifts[id] && [victim.holder, victim.partner].includes(p.rifts[id])
  const reason = caller
    ? 'follow'
    : feud
      ? 'feud'
      : friend
        ? 'ally'
        : sentiment(g, id) < 0 && b.links[pick.i].holder === you
          ? 'revenge'
          : pick.specialty
            ? 'specialist'
            : 'expand'
  return { actor: id, from: pick.from, to: pick.i, reason, due }
}
const support = (p: Pulse, exclude: string) =>
  Object.keys(p.debts).find((id) => id !== exclude && p.debts[id] > 0)
function arrival(g: Game, p: Pulse) {
  const b = board(p),
    a = b.plan,
    here = b.links[a.to],
    who = actorOf(g, a.actor),
    target = siteOf(g, here)
  const was = here.holder
  if (was === you) {
    if (personal(g, who.id) || p.debts[who.id]) {
      note(
        g,
        p,
        who.id,
        here.site,
        who.name + ' poznává tvoji značku na ' + target.name + ' a nechává ti spoj.',
        'save',
      )
      return
    }
    const friend = support(p, who.id)
    if (friend && !a.accomplice) {
      p.debts[friend]--
      p.rifts[who.id] = friend
      remember(g, friend, 'return', target.name)
      note(
        g,
        p,
        friend,
        here.site,
        actorOf(g, friend).name + ' splácí dluh. ' + who.name + ' se z ' + target.name + ' stáhl.',
        'save',
      )
      return
    }
  } else if (was === a.actor) return
  if (p.debts[who.id] && p.moves && was !== you) {
    p.debts[who.id]--
    here.holder = you
    here.partner = who.id
    remember(g, who.id, 'return', target.name)
    if (was) p.rifts[was] = who.id
    note(g, p, who.id, here.site, who.name + ' ti otevírá ' + target.name + ' jako společný spoj.', 'save')
  } else {
    here.holder = who.id
    delete here.partner
    const former = was === you ? 'Tvůj spoj' : was ? actorOf(g, was).name : 'Volný spoj'
    const extra = a.accomplice ? ' s pomocí ' + actorOf(g, a.accomplice).name : ''
    note(g, p, who.id, here.site, former + ' → ' + who.name + ' přebírá ' + target.name + extra + '.', 'move')
    if (was && was !== you) p.rifts[was] = who.id
    if (was === you) remember(g, who.id, 'seize', target.name)
  }
}
// District control lets you call in local guards without changing their holdings.
// A signal jackpot is paid once per real site. Previously won sites keep producing.
export function award(g: Game, p: Pulse, i: number) {
  const l = board(p).links[i]
  if (!l || p.held.includes(l.site)) return 0
  return Math.round((190 + siteOf(g, l).level * 65) * (1 + (g.upgrades.decoder - 1) * 0.25))
}
export function yieldRate(p: Pulse) {
  return board(p).links.reduce((n, l) => n + (l.holder === you ? (l.partner ? 1 : 2) : 0), 0)
}
export type Option = { kind: Choice; title: string; reason: string; cash: number; rep: number; actor: string }
export function options(g: Game, p: Pulse, i: number): Option[] {
  const b = board(p),
    l = b.links[i]
  if (!l) return []
  const incoming = b.plan.to === i,
    a = b.plan.actor
  const prize = award(g, p, i)
  const owner = l.holder,
    other = owner && owner !== you ? owner : incoming ? a : ''
  const name = other ? actorOf(g, other).name : ''
  const opts: Option[] = []
  const add = (kind: Choice, title: string, reason: string, actor: string, cash = 0, rep = 0) =>
    opts.push({ kind, title, reason, actor, cash, rep })
  if (owner === you) {
    if (incoming && !personal(g, a) && !p.debts[a]) {
      add('keep', 'Udržet spoj', 'Odrazíš výpad a udržíš příjem.', a)
      if (!l.partner) add('share', 'Nabídnout půlku', 'Dohoda s ' + name + ' · každý $1/s', a)
    } else if (!l.partner) {
      const foe = b.crew.find((id) => id !== l.partner && id !== a) ?? a
      add('share', 'Přizvat ' + actorOf(g, foe).name, 'Získáš krytí výměnou za část příjmu.', foe)
    }
  } else {
    if (other) {
      const save = !!owner && incoming && owner !== a
      add(
        save ? 'rescue' : 'share',
        save ? 'Bránit spoj s ' + name : 'Sdílet s ' + name,
        'Pro tebe $1/s · ' + name + ' tě může ochránit.',
        other,
        Math.ceil(prize / 2),
        prize ? 12 : 0,
      )
    }
    add(
      'take',
      owner ? 'Přebrat spoj' : incoming ? 'Předběhnout ' + name : 'Obsadit spoj',
      other ? 'Pro tebe $2/s · ' + name + ' může chtít odvetu.' : 'Tvůj vlastní příjem · $2/s',
      other,
      prize,
      prize ? 6 : 0,
    )
    if (owner && incoming && owner !== a)
      add(
        'side',
        'Pomoci útočníkovi · ' + actorOf(g, a).name,
        'Celý spoj získá ' + actorOf(g, a).name + '. Dluží ti ochranu.',
        a,
      )
  }
  if (!incoming && i !== b.plan.from && owner !== a && owner !== you && !personal(g, a))
    add(
      'decoy',
      'Odklonit výpad',
      'Přesuneš sem pozornost ' + actorOf(g, a).name + ' a zachráníš původní cíl.',
      a,
    )
  return opts
}

// A running dispute can cross both district lines and game modes. The offer
// only lasts for this board position and is checked again on acceptance.
export function proposal(g: Game, p: Pulse) {
  const b = board(p),
    q = b.plan,
    here = b.links[q.to]
  if (
    q.accomplice &&
    here.holder === you &&
    !here.partner &&
    sentiment(g, q.accomplice) >= 0 &&
    !personal(g, q.actor)
  ) {
    const speaker = actorOf(g, q.accomplice),
      enemy = actorOf(g, q.actor)
    return {
      kind: 'switch' as const,
      id: speaker.id,
      foe: enemy.id,
      to: q.to,
      text: enemy.name + ' chce všechno pro sebe. Dej mi půlku a já ho odpojím.',
      action: 'Rozdělit dvojici · $1/s',
    }
  }
  const helpers = b.crew.filter((id) => p.debts[id] && id !== q.actor)
  for (const id of helpers) {
    const to = b.links.findIndex(
      (l, i) =>
        i !== q.to &&
        l.holder &&
        l.holder !== you &&
        l.holder !== id &&
        !personal(g, l.holder) &&
        !p.debts[l.holder] &&
        (p.rifts[l.holder] === id || p.rifts[id] === l.holder),
    )
    if (to < 0) continue
    const target = b.links[to],
      enemy = actorOf(g, target.holder)
    return {
      kind: 'return' as const,
      id,
      foe: enemy.id,
      to,
      text:
        enemy.name +
        ' drží ' +
        siteOf(g, target).name +
        '. Místo krytí nám můžu získat i tenhle spoj. Mám jít?',
      action: 'Dát signál · −1 krytí',
    }
  }
}
export function accept(g: Game, serial: number, id: string, foe: string, to: number) {
  const p = g.pulse
  if (!p || p.serial !== serial) return 'Spojení už se změnilo.'
  const o = proposal(g, p)
  if (!o || o.id !== id || o.foe !== foe || o.to !== to) return 'Nabídka už neplatí.'
  const b = board(p),
    link = b.links[to],
    site = siteOf(g, link)
  const who = actorOf(g, id).name,
    other = actorOf(g, foe).name
  const switchSides = o.kind === 'switch'
  if (!switchSides) {
    p.debts[id]--
    arrival(g, p)
  }
  link.holder = you
  link.partner = id
  p.rifts[foe] = id
  remember(g, foe, 'rival', site.name)
  remember(g, id, o.kind, site.name)
  const text =
    who +
    (switchSides ? ' mění strany. ' : ' splácí dluh. ') +
    site.name +
    ' držíte spolu. ' +
    other +
    ' si to zapamatuje.'
  note(g, p, id, link.site, text, 'voice')
  p.moves++
  p.serial++
  b.step++
  const money = milestone(g, p)
  p.last = { act: 'share', at: g.time, id, site: link.site, money, rep: 0, text }
  b.plan = plan(g, p, to)
  return null
}

export function coverFor(g: Game, except: string) {
  const p = g.pulse
  if (!p) return
  const id = support(p, except)
  return id ? actorOf(g, id) : undefined
}
export function protect(g: Game, enemy: Bot) {
  const contact = coverFor(g, enemy.id),
    p = g.pulse
  if (!contact || !p) return
  p.debts[contact.id]--
  p.rifts[enemy.id] = contact.id
  remember(g, contact.id, 'guard', enemy.name)
  note(
    g,
    p,
    contact.id,
    '',
    contact.name + ' zachránil tvou peněženku. ' + enemy.name + ' se stahuje.',
    'save',
  )
  return contact
}

function owe(p: Pulse, id: string) {
  p.debts[id] = Math.min(2, (p.debts[id] ?? 0) + 1)
}
export function milestone(g: Game, p: Pulse) {
  if (control(p) < 4 || p.won.includes(p.zone)) return 0
  p.won.push(p.zone)
  p.victories++
  const value = 600 * g.upgrades.decoder
  g.money += value
  note(g, p, you, '', streets[p.zone] + ' · čtyři spoje pod kontrolou. +$' + value + '.', 'win')
  return value
}
export function playSignal(g: Game, serial: number, i: number, kind: Choice) {
  const p = g.pulse ?? newPulse(g),
    b = board(p),
    link = b.links[i]
  if (kind === 'pass' && p.serial === serial && link) {
    g.pulse = p
    const before = b.plan.to
    arrival(g, p)
    b.step++
    p.serial++
    milestone(g, p)
    delete p.last
    b.plan = plan(g, p, before)
    return null
  }
  const action = options(g, p, i).find((o) => o.kind === kind)
  if (!action || !link || serial !== p.serial) return 'Situace se mezitím změnila. Vyber znovu.'
  g.pulse = p
  const { cash, rep, actor } = action
  const t = siteOf(g, link)
  const hit = b.plan.to === i
  const old = b.plan.to
  const tag = actor ? actorOf(g, actor).name : ''
  let text = '',
    angry = ''
  // Resolving a different site advances the advertised move first. Newly earned
  // debts cannot retroactively cancel that move.
  if (!hit && kind !== 'decoy') arrival(g, p)
  else if (kind === 'decoy') {
    const saved = b.links[old].holder
    if (saved && saved !== you && saved !== b.plan.actor) {
      remember(g, saved, 'rescue', siteOf(g, b.links[old]).name)
      owe(p, saved)
    }
    b.plan.to = i
    arrival(g, p)
    text = 'Výpad míří na ' + t.name + ' místo ' + siteOf(g, b.links[old]).name + '.'
  }
  if (kind === 'share' || kind === 'rescue' || kind === 'side') {
    const previous = link.holder
    if (kind === 'side' && previous && previous !== actor && previous !== you) {
      remember(g, previous, 'decline', t.name)
    }
    link.holder = kind === 'side' ? actor : you
    if (kind === 'side') delete link.partner
    else link.partner = actor
    remember(g, actor, kind === 'rescue' ? 'rescue' : 'share', t.name)
    owe(p, actor)
    if (kind === 'side' && previous) p.rifts[previous] = actor
    if (kind === 'rescue') p.rifts[b.plan.actor] = actor
    if (hit && kind === 'rescue' && b.plan.actor !== actor) remember(g, b.plan.actor, 'decline', t.name)
    text =
      kind === 'side'
        ? tag + ' má ' + t.name + '. Dluží ti krytí.'
        : t.name + ' držíte s ' + tag + ' napůl. Krytí ×' + p.debts[actor] + '.'
  } else if (kind === 'take' || kind === 'keep') {
    if (actor) {
      remember(g, actor, kind === 'keep' ? 'decline' : 'steal', t.name)
      if (kind === 'take') {
        angry = actor
        delete p.debts[actor]
      }
    }
    if (kind === 'take') {
      link.holder = you
      delete link.partner
    }
    text =
      kind === 'keep'
        ? tag + ' se stahuje. ' + t.name + ' zůstává tvůj.'
        : t.name + ' je tvůj. ' + (actor ? tag + ' teď zná tvou značku.' : 'Spoj vydělává $2/s.')
  }
  if (cash) {
    if (link.partner) finance(g, link.partner, award(g, p, i) - cash)
    p.held.push(t.id)
    g.money += cash
    g.rep += rep
  }
  p.moves++
  p.serial++
  b.step++
  const windfall = milestone(g, p)
  p.last = { act: kind, at: g.time, id: actor, site: t.id, money: cash + windfall, rep, text }
  note(g, p, actor || you, t.id, text, 'voice')
  b.plan = plan(g, p, i, angry)
  return null
}
// A shared signal funds the contact's buying power at their exchange desk.
// Credits and visible balance changes happen on the very same five-second tick.
function finance(g: Game, id: string, amount: number) {
  const b = actorOf(g, id)
  const desk = g.exchange?.dealers[g.bots.indexOf(b)]
  if (desk) desk.cash += amount
  else b.money += amount
}
export function tickPulse(g: Game) {
  const p = g.pulse
  if (!p) return
  const b = board(p)
  if (p.moves && g.time % 5 === 0) {
    const profit = yieldRate(p) * 5
    g.money += profit
    p.banked += profit
    for (const l of b.links) {
      if (l.holder === you && l.partner) finance(g, l.partner, 5)
      else if (l.holder && l.holder !== you) finance(g, l.holder, 10)
    }
  }
  if (g.time < b.plan.due) return
  const i = b.plan.to
  arrival(g, p)
  b.step++
  p.serial++
  milestone(g, p)
  b.plan = plan(g, p, i)
}
