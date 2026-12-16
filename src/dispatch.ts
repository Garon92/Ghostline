import { connection } from './pulse.ts'
import { broadcast } from './frequencies.ts'
import { siteBonus, waves, waveTime } from './clans.ts'
import { blueprints } from './lab.ts'
import { stock } from './exchange.ts'
import { formula, recipes, products, type Product } from './logistics.ts'
import { defense, LINK, slots, start, type Game, type Op, type Specialty, type Target } from './game.ts'
import { draftPlan, plannedSteps, startPlan } from './chain.ts'
import { moveFunds } from './banking.ts'
import { families, fileName, fileLock, findFile, size, capacity, used, takeFile } from './drive.ts'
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
export const objectives = {
  links: 'Moje spoje',
  invites: 'Pozvánky a signál',
  pressure: 'Boj o vedení',
  echo: 'Vzorky · Echo',
  veil: 'Vzorky · Závoj',
  pulse: 'Vzorky · Pulz',
  bridge: 'Program · Spojka',
  accord: 'Program · Dohoda',
  archive: 'Program · Zásilka',
}
export type Objective = keyof typeof objectives
export const isObjective = (id: string): id is Objective => Object.hasOwn(objectives, id)
export const priorities = {
  ...objectives,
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
// Presets are drafts. Visiting a deep link never switches the active rule.
export function objectiveRule(g: Game, id: string, base: Rule = g.dispatch?.rule ?? defaults): Rule {
  if (!isObjective(id)) return base
  const product = products.includes(id as Product)
  const radio = broadcast(g)
  const route =
    product || id === 'pressure'
      ? 'survey'
      : id === 'links'
        ? base.route
        : id === 'invites' && radio.tuned && radio.id === 'vault'
          ? 'vault'
          : 'data'
  return { ...base, priority: id, route, collect: product || base.collect }
}

export function objectiveState(g: Game, r: Rule) {
  const b = blueprints.find((b) => b.id === r.priority)
  const product = products.find((id) => id === r.priority)
  const missing = b?.materials.filter((id) => !stock(g, id)) ?? []
  const found = product
    ? g.drive?.files
        .filter((f) => formula[f.family] === product)
        .sort(
          (a, b) => Number(b.installed) - Number(a.installed) || Number(a.archived) - Number(b.archived),
        )[0]
    : undefined
  let complete = ''
  let issue = ''
  if (b) {
    if (g.lab?.unlocked.includes(b.id)) complete = b.title + ' už máš vyzkoumaný.'
    else if (g.lab?.project?.id === b.id) complete = 'Výzkum ' + b.title + ' už běží.'
    else if (!missing.length) complete = b.title + ' · oba vzorky máš. Výzkum spusť v laboratoři.'
    else if (!(routes[r.route].next as Op[]).includes('download')) issue = 'Vyber plán se stažením dat.'
  }
  if (product) {
    if (found)
      complete =
        fileName(found) +
        (found.installed
          ? ' · zapojeno.'
          : found.archived
            ? ' · přesuň z archivu na disk a zapoj.'
            : ' · zapoj na disku.')
    else if (!r.collect) issue = 'Zapni ukládání programů v doplňkových akcích.'
  }
  if (r.priority === 'pressure' && !g.clans) issue = 'Nejdřív vstup do klanu.'
  return { b, product, missing, found, complete, issue }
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

type Pick = {
  why?: string
  target: Target
  money: number
  rep: number
  peak: number
  seconds: number
  file: boolean
}
type Preview = { done?: boolean; reason: string; pick?: Pick }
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
  const focused = isObjective(r.priority)
  const aim = focused ? objectiveState(g, r) : null
  if (aim?.complete) return { done: true, reason: aim.complete }
  if (aim?.issue) return { reason: aim.issue }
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
  const radio = broadcast(g)
  const clan = g.clans
  const limit = clan ? clan.next + (waves - clan.wave) * waveTime : Infinity
  const pending = new Set<Specialty>()
  if (aim?.b) {
    for (const job of g.tasks) {
      if (job.op !== 'download' && !job.next?.includes('download')) continue
      const t = g.targets.find((t) => t.id === job.targetId)
      if (t) pending.add(t.specialty)
    }
    if (aim.missing.every((id) => pending.has(id)))
      return { reason: 'Stahování už běží · ' + aim.missing.join(' + ') + '.' }
  }
  if (
    aim?.product &&
    g.dispatch?.tickets.some((x) =>
      g.targets.some((t) => t.id === x.id && formula[t.specialty] === aim.product),
    )
  )
    return { reason: 'Kopie pro dílnu čeká na dokončení průniku.' }
  // Keep the most specific blocker. A filtered or expired opportunity
  // must never silently become an unrelated plan.
  let blocked = '',
    stage = 0
  function block(n: number, text: string) {
    if (n > stage) {
      stage = n
      blocked = text
    }
  }
  const candidates: { t: Target; score: number; file: boolean; why?: string; radioOnly: boolean }[] = []
  for (const t of g.targets) {
    if (t.bot) continue
    let score = 0,
      why = '',
      radioOnly = false
    if (aim) {
      const link = connection(g, t)
      const invited = (t.invitedUntil ?? 0) > g.time
      const live = radio.tuned && radio.district === t.district
      const front = clan?.fronts.find((f) => f.district === t.district)
      if (r.priority === 'links' && !link) continue
      if (r.priority === 'invites') {
        if (!invited && !live) continue
        if (!invited) {
          radioOnly = true
          const needed = radio.id === 'vault' ? 'drain' : radio.id === 'archive' ? 'download' : null
          if (needed && !steps.includes(needed)) {
            block(1, 'Vysílání zvýhodňuje ' + (needed === 'drain' ? 'trezory' : 'data') + '. Změň plán.')
            continue
          }
        }
      }
      if (r.priority === 'pressure' && !front) continue
      if (aim.b && (!aim.missing.includes(t.specialty) || pending.has(t.specialty))) continue
      if (aim.product && formula[t.specialty] !== aim.product) continue
      const notes: string[] = []
      if (aim.b) notes.push(aim.b.title + ' · chybí ' + t.specialty)
      if (aim.product) notes.push('Recept pro dílnu · ' + recipes[aim.product].name)
      if (invited) {
        notes.push(
          (g.life?.destination === t.id ? 'Pozvánka z vysílání' : 'Pozvánka') +
            ' · ' +
            Math.ceil(t.invitedUntil! - g.time) +
            ' s',
        )
        score += 200 + 100 / (1 + t.invitedUntil! - g.time)
      }
      if (link) {
        notes.push('Tvůj spoj')
        if (r.priority !== 'invites') score += 80
      }
      if (front && clan) {
        const delta = front.score[clan.side] - Math.max(...front.score.filter((_, i) => i !== clan.side))
        if (r.priority === 'pressure') score = (delta <= 0 ? 2 : 0) + 1 / (1 + Math.abs(delta))
        if (r.priority === 'pressure' || limit - g.time >= 1)
          notes.push('Klan ' + (delta > 0 ? '+' : '') + delta + ' b.')
      }
      if (live) {
        notes.push(radio.name + ' · ' + Math.ceil(radio.until - g.time) + ' s')
        if (r.priority !== 'invites' && r.priority !== 'pressure') score += 30
      }
      why = notes.join(' · ')
    }
    if (t.level < r.from || t.level > r.to || (r.types.length && !r.types.includes(t.specialty))) {
      block(2, 'Cíl je mimo zvolené úrovně nebo typy. Zkontroluj filtry.')
      continue
    }
    if (t.level > g.upgrades.decoder) {
      block(3, 'Na vhodný server nestačí dekodér.')
      continue
    }
    if (guarded.has(t.id) && !residentPass(g, t)) {
      block(4, t.name + ' je hlídaný. Získej pozvánku nebo vlastní spoj.')
      continue
    }
    if (busy.has(t.id) || t.accessUntil > g.time) {
      block(5, t.name + (busy.has(t.id) ? ' · už běží proces.' : ' · přístup už máš. Čekám na jeho konec.'))
      continue
    }
    if (steps.includes('drain') && t.refillAt > g.time) {
      block(6, t.name + ' · trezor se doplňuje.')
      continue
    }
    if (steps.includes('link') && t.linkUntil > g.time) {
      block(6, t.name + ' · těžba už běží.')
      continue
    }
    const f = findFile(t)
    const file = room >= size(f) && !local.some((x) => x.id === t.id)
    if (aim?.product) {
      if (!file) {
        block(7, 'Na disku je volno jen ' + room + ' bl. Přesuň program do archivu.')
        continue
      }
      score += f.version - size(f)
    }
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
    candidates.push({ t, score, file, why: why || undefined, radioOnly })
  }
  if (!candidates.length) {
    if (focused)
      return {
        reason:
          blocked ||
          (r.priority === 'links'
            ? 'V této čtvrti nemáš spoj. Získej ho na mapě.'
            : r.priority === 'invites'
              ? 'Bez pozvánky. Odpověz na vysílání nebo nalaď signál.'
              : 'Chybí vhodný server.'),
      }
    return { reason: 'Žádný volný server pro zvolený plán. Čekám na obnovu nebo změnu filtrů.' }
  }
  candidates.sort((a, b) => b.score - a.score || a.t.visits - b.t.visits)
  // Compare actual plan quotes so equipment, room, street and clan effects
  // are included without maintaining a parallel reward formula.
  const metric = r.priority === 'profit' ? 'money' : r.priority === 'prestige' ? 'rep' : null
  let best: Pick | undefined
  let min = Infinity
  for (const { t, file, why, radioOnly } of candidates) {
    const { task, issue, forecast } = draftPlan(g, t.id, steps)
    if (!task || issue || !forecast) {
      if (issue) block(8, t.name + ' · ' + issue)
      continue
    }
    if (r.priority === 'pressure' && task.end > limit) {
      block(9, 'Do konce kola už průnik nestihnu. Čekám na nové fronty.')
      continue
    }
    if (radioOnly && (radio.id === 'archive' || radio.id === 'vault')) {
      let start = task.end
      for (const op of forecast.steps) {
        if (op.op === (radio.id === 'archive' ? 'download' : 'drain')) break
        start += op.duration
      }
      if (start >= radio.until) {
        block(9, 'Bonus vysílání vyprší dřív, než začne zvýhodněný krok.')
        continue
      }
    }
    const peak =
      reserved + Math.max(0, task.trace) + forecast.steps.reduce((n, x) => n + Math.max(0, x.trace), 0)
    min = Math.min(min, peak)
    if (peak > r.ceiling) continue
    const current: Pick = {
      target: t,
      why: (why ?? '') + (r.priority === 'pressure' ? ' → +' + siteBonus + ' b. za průnik' : '') || undefined,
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
      : (focused && blocked) || 'Žádný celý plán teď není bezpečný.',
  }
}

function copyReady(g: Game, d: DispatchState) {
  d.tickets = d.tickets.filter((ticket) => {
    if (
      g.time < ticket.end &&
      g.tasks.some((j) => j.op === 'breach' && j.targetId === ticket.id && j.end === ticket.end)
    )
      return true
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
  if (isObjective(r.priority)) {
    const { complete } = objectiveState(g, r)
    if (complete) {
      d.enabled = false
      d.tickets = []
      record(g, d, 'Cíl splněn · ' + complete)
      log(g, 'success', 'Automatika zastavena · ' + complete)
      return
    }
  }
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
  record(g, d, t.name + ' · ' + (pick.why ?? routes[r.route].title) + ' · stopa do ' + pick.peak + ' %')
}
