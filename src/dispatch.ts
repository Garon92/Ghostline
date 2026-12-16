import { defense, LINK, slots, start, type Game, type Op, type Specialty, type Target } from './game.ts'
import { draftPlan, plannedSteps, startPlan } from './chain.ts'
import { moveFunds } from './banking.ts'
import { families, fileLock, findFile, size, capacity, used, takeFile } from './drive.ts'
import { log } from './rivals.ts'
import { residentPass } from './street.ts'

export const routes = {
  data: { title: 'Data', next: ['download', 'erase'] },
  vault: { title: 'Trezor', next: ['drain', 'erase'] },
  mining: { title: 'Těžba', next: ['link', 'erase'] },
  business: { title: 'Data a trezor', next: ['download', 'drain', 'erase'] },
  mineData: { title: 'Data a těžba', next: ['download', 'link', 'erase'] },
  mineVault: { title: 'Trezor a těžba', next: ['drain', 'link', 'erase'] },
  survey: { title: 'Pouze průzkum', next: ['erase'] },
} satisfies Record<string, { title: string; next: Op[] }>
export const priorities = {
  fresh: 'Nejméně návštěv',
  profit: 'Nejvyšší výnos',
  prestige: 'Reputace',
  files: 'Chybějící programy',
  fronts: 'Čtvrti v boji',
}
export type Rule = {
  route: keyof typeof routes
  priority: keyof typeof priorities
  types: Specialty[]
  from: number
  to: number
  ceiling: number
  lanes: number
  manual: boolean
  collect: boolean
  shield: boolean
  bank: boolean
  reserve: number
}
export const defaults: Rule = {
  route: 'data',
  priority: 'fresh',
  types: [],
  from: 1,
  to: 8,
  ceiling: 65,
  lanes: 1,
  manual: true,
  collect: false,
  shield: true,
  bank: false,
  reserve: 1500,
}
type Ticket = { id: string; visits: number; end: number }
export type DispatchState = {
  enabled: boolean
  rule: Rule
  tickets: Ticket[]
  started: number
  copied: number
  saved: number
  shields: number
  lastDeposit?: number
  history: { time: number; text: string }[]
}

function record(g: Game, d: DispatchState, text: string) {
  d.history.unshift({ time: g.time, text })
  if (d.history.length > 16) d.history.pop()
}
export function ruleIssue(r: Rule) {
  if (
    !Object.hasOwn(routes, r.route) ||
    !Object.hasOwn(priorities, r.priority) ||
    !Array.isArray(r.types) ||
    r.types.some((t) => !families.includes(t))
  )
    return 'Neznámý plán nebo typ serveru.'
  if (![r.manual, r.bank, r.collect, r.shield].every((x) => typeof x === 'boolean'))
    return 'Neplatný přepínač.'
  if (
    ![r.from, r.to, r.ceiling, r.lanes, r.reserve].every(Number.isSafeInteger) ||
    r.from < 1 ||
    r.to > 8 ||
    r.from > r.to
  )
    return 'Zkontroluj rozsah úrovní a celá čísla.'
  if (r.lanes < 1 || r.lanes > 9) return 'Zvol 1 až 9 procesů.'
  if (r.ceiling < 1 || r.ceiling > 99) return 'Zvol hranici stopy od 1 do 99 %.'
  if (r.reserve < 0) return 'Rezerva nesmí být záporná.'
  return null
}
export function configure(g: Game, rule: Rule, enabled: boolean) {
  const issue = ruleIssue(rule)
  if (issue) return issue
  const d: DispatchState = g.dispatch ?? {
    rule,
    enabled: false,
    tickets: [],
    started: 0,
    copied: 0,
    saved: 0,
    shields: 0,
    history: [],
  }
  const text = !enabled
    ? d.enabled
      ? 'Vypnuto. Spuštěné plány doběhnou.'
      : 'Pravidla uložena. Automatika zůstává vypnutá.'
    : (d.enabled ? 'Pravidla uložena · ' : 'Zapnuto · ') + routes[rule.route].title
  d.enabled = enabled
  d.rule = { ...rule, types: [...rule.types] }
  if (!enabled || !rule.collect) d.tickets = []
  g.dispatch = d
  record(g, d, text)
  log(g, 'info', 'Automatizace · ' + text)
  return null
}

type Pick = { target: Target; money: number; rep: number; peak: number; seconds: number; file: boolean }
type Preview = { reason: string; pick?: Pick }
export function exposure(g: Game) {
  // Do not assume manual cleanups will complete or that trace will fade in time.
  let risk = g.trace
  for (const task of g.tasks) {
    risk += Math.max(0, task.trace)
    if (task.next) for (const step of plannedSteps(g, task)) risk += Math.max(0, step.trace)
  }
  return risk
}
export const capacityLimit = (g: Game, r: Rule) => Math.min(r.lanes, slots(g) - Number(r.manual))

export function previewDispatch(g: Game, r: Rule): Preview {
  const issue = ruleIssue(r)
  if (issue) return { reason: issue }
  if (g.duel) return { reason: 'Probíhá souboj. Nové plány počkají.' }
  if (g.threat && g.shieldUntil <= g.threat.at && defense(g) < g.threat.power)
    return { reason: 'Nejdřív musí pominout hrozba.' }
  if (g.tasks.length >= capacityLimit(g, r)) return { reason: 'Dosažen limit procesů. Čekám na volné místo.' }
  if (g.upgrades.decoder < r.from) return { reason: 'Vybrané úrovně vyžadují lepší dekodér.' }
  const reserved = exposure(g)
  if (reserved >= r.ceiling) return { reason: 'Čekám na pokles stopy. Počítám i rozběhnuté plány.' }
  const steps: Op[] = routes[r.route].next
  const busy = new Set(g.tasks.map((t) => t.targetId))
  const guarded = new Set(g.bots.filter((b) => b.holding && b.id !== g.ally?.botId).map((b) => b.holding))
  const room = capacity(g) - used(g)
  const local = g.drive?.files ?? []
  const eligible = g.targets.filter(
    (t) =>
      !t.bot &&
      t.level >= r.from &&
      t.level <= Math.min(r.to, g.upgrades.decoder) &&
      (!r.types.length || r.types.includes(t.specialty)) &&
      (!guarded.has(t.id) || residentPass(g, t)) &&
      !busy.has(t.id) &&
      t.accessUntil <= g.time &&
      (!steps.includes('drain') || t.refillAt <= g.time) &&
      (!steps.includes('link') || t.linkUntil <= g.time),
  )
  if (!eligible.length)
    return { reason: 'Žádný volný server pro zvolený plán. Čekám na obnovu nebo změnu filtrů.' }
  const candidates = eligible.map((t) => {
    let score = 0
    const f = findFile(t)
    const file = room >= size(f) && !local.some((x) => x.id === t.id)
    switch (r.priority) {
      case 'files':
        if (file) {
          const seen = local.filter((x) => x.family === f.family)
          score =
            (!seen.length
              ? 40
              : !seen.some((x) => x.version >= f.version)
                ? 20
                : !seen.some((x) => x.edition === f.edition)
                  ? 10
                  : 0) + f.version
        }
        break
      case 'fronts':
        score = g.clans?.fronts.some((front) => front.district === t.district) ? 1 : 0
        break
    }
    return { t, score, file }
  })
  candidates.sort((a, b) => b.score - a.score || a.t.visits - b.t.visits)
  // Compare actual plan quotes so equipment, room, street and clan effects
  // are included without maintaining a parallel reward formula.
  const metric = r.priority === 'profit' ? 'money' : r.priority === 'prestige' ? 'rep' : null
  let best: Pick | undefined
  let min = Infinity
  for (const { t, file } of candidates) {
    const { task, issue, forecast } = draftPlan(g, t.id, steps)
    if (!task || issue || !forecast) continue
    const peak =
      reserved + Math.max(0, task.trace) + forecast.steps.reduce((n, x) => n + Math.max(0, x.trace), 0)
    min = Math.min(min, peak)
    if (peak > r.ceiling) continue
    const current: Pick = {
      target: t,
      peak,
      file,
      money:
        task.money +
        forecast.steps.reduce((n, x) => n + x.money, 0) +
        (steps.includes('link') ? (forecast.linkRate ?? 0) * LINK : 0),
      seconds: Math.ceil(task.end - g.time + forecast.steps.reduce((n, x) => n + x.duration, 0)),
      rep: task.rep + forecast.steps.reduce((n, x) => n + x.rep, 0),
    }
    if (!metric) return { reason: 'Připraveno', pick: current }
    if (!best || current[metric] > best[metric]) best = current
  }
  if (best) return { reason: 'Připraveno', pick: best }
  return {
    reason: Number.isFinite(min)
      ? 'Nejnižší odhad stopy je ' + min + ' %. Limit je ' + r.ceiling + ' %.'
      : 'Žádný celý plán teď není bezpečný.',
  }
}

function copyReady(g: Game, d: DispatchState) {
  d.tickets = d.tickets.filter((ticket) => {
    if (g.time < ticket.end) return true
    const t = g.targets.find((t) => t.id === ticket.id)
    if (!t || t.visits <= ticket.visits || t.accessUntil <= g.time) return false
    const reason = fileLock(g, t)
    if (!reason && !takeFile(g, t.id)) {
      d.copied++
      record(g, d, 'Na disku · ' + t.name)
    } else if (reason) record(g, d, t.name + ' · ' + reason)
    return false
  })
}

// Called after the normal simulation tick. No clock, queue, loot or income
// bypasses: every change uses the same game functions as a manual click.
export function tickDispatch(g: Game) {
  const d = g.dispatch
  if (!d?.enabled) return
  const r = d.rule
  if (r.collect && d.tickets.length) copyReady(g, d)
  const extra = g.money - r.reserve
  if (r.bank && extra > 0 && (g.threat || d.lastDeposit === undefined || g.time - d.lastDeposit >= 15)) {
    if (!moveFunds(g, 'money', 'bank', extra)) {
      d.saved += extra
      d.lastDeposit = g.time
      record(g, d, 'Centrál · +$' + extra)
    }
  }
  if (
    r.shield &&
    g.threat &&
    g.threat.at - g.time >= 4 &&
    defense(g) < g.threat.power &&
    g.shieldUntil <= g.threat.at &&
    !start(g, 'shield')
  ) {
    d.shields++
    record(g, d, 'Aktivace štítu · 4 s')
  }
  const { pick } = previewDispatch(g, r)
  if (!pick) return
  const { target: t } = pick
  // Only commit the queued job, never replace the player's manual template.
  const view = { ...g, tasks: [...g.tasks] }
  if (startPlan(view, t.id, routes[r.route].next)) return
  const job = view.tasks.at(-1)!
  g.tasks.push(job)
  g.serial = view.serial
  if (r.collect && pick.file) d.tickets.push({ id: t.id, end: job.end, visits: t.visits })
  d.started++
  record(g, d, t.name + ' · ' + routes[r.route].title + ' · stopa do ' + pick.peak + ' %')
}
