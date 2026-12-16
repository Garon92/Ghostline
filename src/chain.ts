import { accessSeconds } from './street.ts'
import { receipt } from './demand.ts'
import {
  LINK,
  miningFactor,
  income,
  actions,
  shield,
  start,
  type Action,
  type Game,
  type Op,
  type Target,
  type Task,
} from './game.ts'
import { tickRig } from './rig.ts'
import { expirePact, log, timestamp } from './rivals.ts'

const limit = 3
const missing = 'Proces už neběží.'
const invalid = 'Tuto operaci nelze zařadit do plánu.'
const followups: Op[] = ['download', 'drain', 'link', 'erase']

function orderError(done: Op[], op: Op) {
  if (done.length > limit) return 'Plán může obsahovat nejvýš tři další kroky.'
  if (done.includes('shield') || !followups.includes(op)) return invalid
  if (done.includes('erase')) return 'Smazáním otisku přístup končí.'
  if (done.includes(op)) return 'Stejnou operaci nelze v plánu opakovat.'
  return null
}

// Reserve trace for all operations already in flight, even parallel ones. Never
// rely on passive decay or a scheduled cleanup that the player could cancel.
function blocked(g: Game, t: Target, action: Action, preview = true) {
  if (t.accessUntil <= g.time)
    return preview ? 'Přístup k serveru vyprší před zahájením kroku.' : 'Přístup k serveru vypršel.'
  if (action.disabled) return action.disabled
  const projected = g.tasks.reduce((trace, job) => trace + Math.max(0, job.trace), g.trace + action.trace)
  if (action.trace > 0 && projected >= 100)
    return 'Stopa by mohla dosáhnout 100 %. Nejdřív smaž některý otisk.'
  return null
}

interface PlanForecast {
  steps: Action[]
  options: Action[]
  tripAt?: number
  resumeAt?: number
  linkRate?: number
}

// The default and quiet profiles cannot change modifiers on their own.
// For Turbo and cooldown, replay the small thermal model on isolated state.
// Keep reservations on view.tasks untouched, even as parallel jobs finish.
function projectRig(g: Game, view: Game, forecast: PlanForecast) {
  if (!g.rig || (g.rig.profile !== 'boost' && !g.rig.throttled)) return
  const rig = { ...g.rig }
  view.rig = rig
  const sim: Game = { ...view, tasks: [], logs: [] }
  // An installation and the mine it starts each contribute one unit of
  // load, with no gap between them. Other queues' future steps are unknown.
  const ends = view.tasks.map((p) => p.end + (p.op === 'link' ? LINK : 0))
  for (const t of g.targets) if (t.linkUntil > g.time) ends.push(t.linkUntil)
  ends.sort((a, b) => b - a)
  function run(end: number, active: boolean) {
    for (let second = Math.floor(sim.time) + 1; second <= end; second++) {
      if (rig.profile !== 'boost' && !rig.throttled) break
      while (ends.length && ends[ends.length - 1] < second) ends.pop()
      const cooling = !!rig.throttled
      sim.time = second
      // Updates occur before job completion. The last second of mining counts.
      tickRig(sim, ends.length + Number(active))
      if (!cooling && rig.throttled) forecast.tripAt = second
      if (cooling && !rig.throttled) forecast.resumeAt = second
    }
  }
  return {
    finish(op: Op, end: number) {
      run(end, true)
      if (op === 'link') {
        ends.push(timestamp(end + LINK))
        ends.sort((a, b) => b - a)
      }
    },
    tail() {
      // The final operation may leave a running mine. Continue to expiry,
      // including any cooldown that extends beyond the end of the load.
      run(ends[0] ?? sim.time, false)
      if (rig.throttled) run(sim.time + 60, false)
    },
  }
}

// Only the selected server and the quoted time/trace change between previews.
// Cooldowns on a completed drain or link cannot affect a different operation.
function project(g: Game, t: Target, op: Op, end: number, trace: number) {
  g.time = end
  g.trace = Math.max(0, g.trace + trace)
  if (g.ally && g.ally.until <= end) g.ally = null
  t.traced = op !== 'erase'
  if (op === 'breach') {
    t.accessUntil = timestamp(end + accessSeconds(g))
    t.downloaded = false
  }
  if (op === 'download') t.downloaded = true
  if (op === 'erase') t.accessUntil = 0
}

export function planForecast(g: Game, task: Task, includeTail = true): PlanForecast {
  const result: PlanForecast = { steps: [], options: [] }
  const running = g.tasks.find((p) => p.id === task.id)
  if (!running || running.op === 'shield') return result
  const target = g.targets.find((t) => t.id === running.targetId)
  if (!target || target.bot) return result
  const t = { ...target }
  const view: Game = { ...g, targets: [t], tasks: g.tasks.filter((p) => p !== running) }
  const model = projectRig(g, view, result)
  function finish(op: Op, end: number, trace: number) {
    if (op === 'link') t.linkFactor = running!.op === 'link' ? (running!.linkFactor ?? 1) : miningFactor(view)
    model?.finish(op, end)
    project(view, t, op, end, trace)
    if (op === 'link') result.linkRate = income(view, t, true)
    receipt(view, op)
  }
  finish(running.op, running.end, running.trace)
  const done: Op[] = [running.op]
  let reason: string | null = null
  let options = actions(view, t.id)
  for (const op of running.next ?? []) {
    const step = op === 'shield' ? shield(view) : options.find((a) => a.op === op)
    reason = orderError(done, op) || (step ? blocked(view, t, step) : invalid)
    if (!step) break
    result.steps.push({ ...step, disabled: reason })
    if (reason) break
    finish(op, timestamp(view.time + step.duration), step.trace)
    done.push(op)
    options = actions(view, t.id)
  }
  result.options = options
    .filter((a) => followups.includes(a.op))
    .map((a) => ({
      ...a,
      disabled: reason || orderError(done, a.op) || blocked(view, t, a),
    }))
  if (includeTail) {
    result.linkRate ??= income(view, t)
    model?.tail()
  }
  return result
}

/** Current quotes through the first blocked step, excluding the running job. */
export function plannedSteps(g: Game, task: Task): Action[] {
  return planForecast(g, task, false).steps
}

export function planOptions(g: Game, task: Task): Action[] {
  return planForecast(g, task, false).options
}

export function enqueue(g: Game, taskId: number, op: Op): string | null {
  const task = g.tasks.find((p) => p.id === taskId)
  if (!task) return missing
  const choice = planOptions(g, task).find((a) => a.op === op)
  if (!choice) return invalid
  if (choice.disabled) return choice.disabled
  task.next = [...(task.next ?? []), op]
  if (task.op === 'breach') g.lastPlan = [...task.next]
  return null
}

export function truncate(g: Game, taskId: number, index: number): string | null {
  const task = g.tasks.find((p) => p.id === taskId)
  if (!task) return missing
  if (!task.next || !Number.isInteger(index) || index < 0 || index >= task.next.length)
    return 'Tento krok v plánu není.'
  if (index === 0) delete task.next
  else task.next.length = index
  if (task.op === 'breach' && task.next) g.lastPlan = [...task.next]
  return null
}

/** Called after finish has applied rewards and released the process slot. */
export function continueChain(g: Game, task: Task): void {
  if (!task.next?.length) return
  // Mining for the preceding second has already settled. A pact ending now
  // cannot improve the price or duration of a newly launched job.
  expirePact(g)
  const t = g.targets.find((t) => t.id === task.targetId)
  const [op, ...remaining] = task.next
  const choice = actions(g, task.targetId).find((a) => a.op === op)
  let reason = orderError([task.op], op)
  if (!t || !choice || task.next.length > limit) reason = invalid
  else if (!reason) reason = blocked(g, t, choice, false) || start(g, op, t.id)
  if (reason) {
    log(g, 'warning', `Plán zastaven · ${t?.name ?? task.title}. ${reason}`)
    return
  }
  if (task.auto) g.tasks[g.tasks.length - 1].auto = true
  if (remaining.length) g.tasks[g.tasks.length - 1].next = remaining
}

// Quote a complete sequence before the clock on the first step starts. Only
// start() modifies tasks and serial, so both can be staged without copying the city.
export function draftPlan(g: Game, id: string, next: Op[]) {
  const view: Game = { ...g, tasks: [...g.tasks] }
  if (next.length > limit || next.some((op) => !followups.includes(op)))
    return { issue: invalid, view, task: null }
  const issue = start(view, 'breach', id)
  if (issue) return { issue, view, task: null }
  const task = view.tasks.at(-1)!
  if (next.length) task.next = [...next]
  const total = view.tasks.reduce((n, job) => n + Math.max(0, job.trace), g.trace)
  if (total >= 100) return { issue: 'Hrozí 100 % stopy. Před plánováním počkej na pokles.', view, task }
  const forecast = planForecast(view, task)
  const blockedStep = forecast.steps.find((s) => s.disabled)
  return { issue: blockedStep?.disabled ?? null, view, task, forecast }
}

export function startPlan(g: Game, id: string, next: Op[]): string | null {
  const { issue, view, task } = draftPlan(g, id, next)
  if (issue || !task) return issue || missing
  g.tasks.push(task)
  g.serial = view.serial
  if (next.length) g.lastPlan = [...next]
  return null
}
