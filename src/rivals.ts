import { remember } from './memories.ts'
import { witness } from './pulse.ts'
import type { Bot, Game, Style, Target, Tone } from './game.ts'

export const timestamp = (seconds: number) => Math.round(seconds * 1e6) / 1e6

/** Only this seed drives the simulation. Saving the state also saves all future rolls. */
export function roll(g: Game, n: number): number {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0
  return Math.floor((g.seed / 4294967296) * n)
}

export function log(g: Game, tone: Tone, text: string) {
  g.logs.unshift({ id: ++g.serial, time: g.time, text, tone })
  if (g.logs.length > 120) g.logs.pop()
}

export type Move = 'strike' | 'guard' | 'feint'
export interface DuelOffer {
  money: number
  rep: number
  stake: number
  duration: number
  disabled: string | null
}
export interface Duel extends Omit<DuelOffer, 'disabled'> {
  botId: string
  holding: string
  until: number
  rounds: { you: Move; rival: Move; point: 1 | 0 | -1 }[]
  yours: number
  theirs: number
  hint: string
  reader?: string
  // The prediction and the hidden move are committed together before the player's choice.
  pending: Move
}
export type DuelResult = Duel & { result: 'win' | 'loss' | 'draw' | 'timeout' }
export type PactTerm = 120 | 300
export interface PartnerOffer {
  cost: number
  duration: PactTerm
  benefit: string
  disabled: string | null
}

export const moves: { id: Move; title: string; beats: Move; description: string }[] = [
  { id: 'strike', title: 'Útok', beats: 'feint', description: 'Porazí klam, zastaví ho kryt.' },
  { id: 'guard', title: 'Kryt', beats: 'strike', description: 'Odrazí útok, podlehne klamu.' },
  { id: 'feint', title: 'Klam', beats: 'guard', description: 'Oklame kryt, nestačí na útok.' },
]

const perks: Record<Style, string> = {
  Těžař: 'Těžba na všech serverech vynese o 50 % víc.',
  Kurýr: 'Doba stažení dat a spuštění těžby se zkrátí o 35 %.',
  Lovec: 'Za vyhraný souboj dostaneš o 50 % víc peněz.',
  Strážce: 'Po dobu dohody odrazí všechny příchozí útoky.',
  Makléř: 'Každý výběr z trezoru vynese o 25 % víc.',
  Stín: 'Při práci na serverech ti stopa roste o 40 % pomaleji.',
  Archivář: 'Za stažená data dostaneš o 50 % víc peněz.',
  Duelant: 'Operace na serverech ti přinesou o 40 % víc reputace.',
}

export function ally(g: Game | undefined): Bot | undefined {
  // Mining settles the preceding second before the pact expires on that tick.
  const id = g?.ally?.botId
  return id ? g?.bots.find((b) => b.id === id) : undefined
}

export function defense(g: Game): number {
  return ally(g)?.style === 'Strážce' ? 8 : g.upgrades.firewall
}

export function owner(g: Game, target: Target): Bot | undefined {
  return target.bot ? undefined : g.bots.find((b) => b.holding === target.id)
}

export function partnerOffer(g: Game, id: string, duration: PactTerm = 120): PartnerOffer {
  const b = g.bots.find((x) => x.id === id)
  if (!b) return { cost: 0, duration, benefit: '', disabled: 'Neznámý soupeř.' }
  // A pact covers every unlocked tier, even when the partner is a novice.
  const coverage = 40 * (g.upgrades.decoder - 1) ** 2
  const cost = (90 + 75 * b.power + 50 * b.grudge + coverage) * (duration === 300 ? 2 : 1)
  const disabled =
    duration !== 120 && duration !== 300
      ? 'Neplatná délka dohody.'
      : g.ally
        ? 'Do konce stávající dohody musíš počkat.'
        : g.duel?.botId === id
          ? 'Nejprve dokonči vzájemný souboj.'
          : g.money < cost
            ? `Chybí $${cost - g.money} v peněžence.`
            : null
  return { cost, duration, benefit: perks[b.style], disabled }
}

export function partner(g: Game, id: string, duration: PactTerm = 120): string | null {
  const offer = partnerOffer(g, id, duration)
  if (offer.disabled) return offer.disabled
  const b = g.bots.find((x) => x.id === id)!
  g.money -= offer.cost
  b.money += offer.cost
  b.grudge = 0
  witness(g, b.id, 'pact', g.targets.find((t) => t.id === b.holding)?.name ?? '')
  g.ally = { botId: id, until: timestamp(g.time + duration) }
  if (g.threat?.botId === id) g.threat = null
  log(g, 'success', `${b.name} přijal dohodu na ${duration} s (−$${offer.cost}). ${offer.benefit}`)
  return null
}

export function expirePact(g: Game) {
  if (!g.ally || g.ally.until > g.time) return
  const b = g.bots.find((x) => x.id === g.ally!.botId)!
  g.ally = null
  log(g, 'info', `Dohoda s hráčem ${b.name} skončila.`)
}

// Defended sites are a shifting minority of the network. The original 48 hubs
// remain neutral. A live session, ongoing job or mine protects the player's access.
export function claim(g: Game, bot: Bot) {
  if (bot.holding) return
  const held = new Set(g.bots.map((b) => b.holding))
  const candidates = g.targets.filter(
    (t) =>
      t.district &&
      t.level === bot.power &&
      !held.has(t.id) &&
      t.accessUntil <= g.time &&
      t.linkUntil <= g.time &&
      (t.freeUntil ?? 0) <= g.time &&
      !g.tasks.some((task) => task.targetId === t.id),
  )
  const specialty = g.targets.find((s) => s.id === bot.id)?.specialty
  const preferred = candidates.filter((t) => t.specialty === specialty)
  const pool = preferred.length ? preferred : candidates
  if (pool.length) bot.holding = pool[roll(g, pool.length)].id
}

export function operateHolding(g: Game, bot: Bot) {
  const committed = g.duel?.botId === bot.id || g.ally?.botId === bot.id
  if (!bot.holding) {
    if (!committed && bot.retryAt <= g.time) claim(g, bot)
    return
  }
  const t = g.targets.find((t) => t.id === bot.holding)!
  bot.money += Math.floor(t.loot / 8)
  // Mirror a successful operation on a held site each turn. Specialists
  // receive the same base REP as the player's extraction, plus repeat access.
  const work = bot.style === 'Archivář' ? 12 : bot.style === 'Těžař' ? 8 : 10
  bot.rep += t.level * (work + 6) * (t.specialty === 'Prestiž' ? 2 : 1)
  // Freeze the staked site during negotiations and duels.
  if (committed || g.time < 180) return
  if (roll(g, 6) === 0) {
    bot.holding = ''
    claim(g, bot)
  }
}

export function duelOffer(g: Game, id: string): DuelOffer {
  const b = g.bots.find((x) => x.id === id)
  if (!b) return { money: 0, rep: 0, stake: 0, duration: 0, disabled: 'Neznámý soupeř.' }
  const stake = 80 + 120 * b.power
  const money = Math.min(b.money, Math.round(stake * (ally(g)?.style === 'Lovec' ? 2.25 : 1.5)))
  const rep = Math.min(b.rep, b.power * (b.defeated ? 30 : 60))
  const disabled = g.duel
    ? 'Už probíhá souboj.'
    : g.ally?.botId === id
      ? 'Během dohody se spojencem bojovat nemůžeš.'
      : b.retryAt > g.time
        ? `Další pokus za ${Math.ceil(b.retryAt - g.time)} s.`
        : g.money < stake
          ? `Na sázku chybí $${stake - g.money}.`
          : null
  return { money, rep, stake, duration: 81 - 3 * b.speed, disabled }
}

const counter = (move: Move) => moves.find((m) => m.beats === move)!.id
const title = (move: Move) => moves.find((m) => m.id === move)!.title

// Give each rival a distinct opening preference. Recurring player habits become
// predictable, including across rematches. The rival never sees the current choice.
function prepare(g: Game, d: Duel, b: Bot) {
  const weights = [3 + b.attack, 3 + b.defense, 3 + b.speed]
  const favorite = ['Lovec', 'Duelant', 'Makléř'].includes(b.style)
    ? 0
    : ['Strážce', 'Archivář', 'Těžař'].includes(b.style)
      ? 1
      : 2
  weights[favorite] += 7
  for (const previous of b.memory) {
    const index = moves.findIndex((m) => m.beats === previous)
    weights[index] += 5 + b.power
  }
  let ticket = roll(
    g,
    weights.reduce((sum, n) => sum + n, 0),
  )
  d.pending = moves.find((_, i) => (ticket -= weights[i]) < 0)!.id
  // Hint accuracy is an explicit probability of accurately revealing that move.
  const accuracy = Math.max(
    38,
    Math.min(75, 64 - b.power * 3 - b.defense + g.upgrades.cpu + g.upgrades.decoder),
  )
  const prediction =
    roll(g, 100) < accuracy ? d.pending : roll(g, 2) ? counter(d.pending) : counter(counter(d.pending))
  d.hint = `Odhad tahu soupeře · ${title(prediction)} (přesnost ${accuracy}\u00a0%)`
}

export function challenge(g: Game, id: string): string | null {
  const { disabled, ...offer } = duelOffer(g, id)
  if (disabled) return disabled
  const b = g.bots.find((x) => x.id === id)!
  g.money -= offer.stake
  // Escrow both sides so a concurrent transaction cannot change the promised pot.
  b.money -= offer.money
  const d: Duel = {
    ...offer,
    botId: id,
    holding: b.holding,
    until: timestamp(g.time + offer.duration),
    yours: 0,
    theirs: 0,
    rounds: [],
    hint: '',
    pending: 'guard',
  }
  g.duel = d
  g.lastDuel = null
  prepare(g, d, b)
  log(g, 'info', `Souboj s hráčem ${b.name} · sázka $${d.stake}, limit ${d.duration} s.`)
  return null
}

export function settle(g: Game, result: DuelResult['result']) {
  const d = g.duel!
  const b = g.bots.find((x) => x.id === d.botId)!
  g.duel = null
  g.lastDuel = { ...d, result }
  if (result !== 'draw')
    witness(
      g,
      b.id,
      result === 'win' ? 'beat' : 'lost',
      g.targets.find((t) => t.id === b.holding)?.name ?? '',
    )
  b.retryAt = timestamp(g.time + (result === 'win' ? 120 : result === 'draw' ? 30 : 60))
  if (result === 'win') {
    g.money += d.stake + d.money
    g.rep += d.rep
    b.rep -= d.rep
    b.defeated = true
    b.wins++
    b.grudge = Math.min(4, b.grudge + 2)
    const target = g.targets.find((t) => t.id === b.holding)
    if (target) {
      target.freeUntil = timestamp(g.time + 180)
      b.holding = ''
    }
    log(
      g,
      'success',
      `Výhra nad ${b.name} · +$${d.money}, +${d.rep} REP.` +
        (target ? ` Server ${target.name} je volný.` : ''),
    )
  } else {
    b.money += d.money
    if (result === 'draw') {
      g.money += d.stake
      log(g, 'info', `Remíza s hráčem ${b.name}. Sázka $${d.stake} se vrací.`)
    } else {
      b.money += d.stake
      b.rep += b.power * 20
      b.losses++
      b.grudge = Math.min(4, b.grudge + 1)
      log(
        g,
        'warning',
        `${result === 'timeout' ? 'Čas vypršel. ' : ''}Souboj vyhrává ${b.name}. Ztrácíš $${d.stake}.`,
      )
    }
  }
}

// A feud is actionable intel once per duel. Neither contact nor player
// can change the pending move after a prediction has been committed.
export function insider(g: Game, id: string) {
  const p = g.pulse
  if (!p || g.duel?.reader) return
  return g.bots.find(
    (b) => b.id !== id && p.debts[b.id] > 0 && (p.rifts[id] === b.id || p.rifts[b.id] === id),
  )
}
export function readMove(g: Game, id: string, round: number) {
  const d = g.duel,
    p = g.pulse
  if (!d || !p || d.rounds.length !== round) return 'Kolo už skončilo.'
  const partner = insider(g, d.botId)
  if (!partner || partner.id !== id) return 'Tenhle kontakt už nemůže zasáhnout.'
  p.debts[id]--
  d.reader = id
  d.hint = partner.name + ' poznává tah · ' + title(d.pending) + ' (jistota 100 %)'
  remember(g, id, 'read', g.bots.find((b) => b.id === d.botId)!.name)
  return null
}

export function play(g: Game, you: Move): string | null {
  const d = g.duel
  if (!d) return 'Žádný souboj neprobíhá.'
  if (!moves.some((m) => m.id === you)) return 'Neplatný tah.'
  const b = g.bots.find((x) => x.id === d.botId)!
  const rival = d.pending
  const point = you === rival ? 0 : counter(rival) === you ? 1 : -1
  d.rounds.push({ you, rival, point })
  b.memory.push(you)
  if (b.memory.length > 4) b.memory.shift()
  if (point === 1) d.yours++
  if (point === -1) d.theirs++
  if (d.yours >= 3 || d.theirs >= 3 || d.rounds.length >= 7) {
    settle(g, d.yours > d.theirs ? 'win' : d.yours < d.theirs ? 'loss' : 'draw')
  } else prepare(g, d, b)
  return null
}
