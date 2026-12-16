import { receipt } from './demand.ts'
import { tickRig } from './rig.ts'
import { timestamp } from './rivals.ts'
import { accessSeconds } from './street.ts'
import { exposure, routes } from './dispatch.ts'
import { income, LINK, slots, start, type Game, type Op } from './game.ts'

export type BatchMode = 'breach' | 'data' | 'vault' | 'mining' | 'business' | 'erase'
export const batchNames: Record<BatchMode, string> = {
  breach: 'Průnik',
  data: routes.data.title,
  vault: routes.vault.title,
  mining: routes.mining.title,
  business: routes.business.title,
  erase: 'Smazat otisk',
}

type Row = {
  id: string
  issue: string | null
  ops: Op[]
  seconds: number
  trace: number
  money: number
  rate: number
}
type Batch = { rows: Row[]; peak: number }
const unsafe = 'Celková stopa by mohla dosáhnout 100 %. Smaž některý otisk nebo zmenši výběr.'

function sequence(mode: BatchMode, cleanup: boolean, open: boolean): Op[] {
  if (mode === 'breach' || mode === 'erase') return [mode]
  const ops: Op[] = routes[mode].next.filter((op) => cleanup || op !== 'erase')
  if (!open) ops.unshift('breach')
  return ops
}

// A batch knows the complete queues of *all* selected servers. Run their
// transitions in finish order: another queue may keep Turbo hot after its
// first step, affect demand, or start a mine during somebody else's cleanup.
// The shadow only needs pricing state. No rewards, world ticks or RNG.
function quote(view: Game, pending: number, reserved: number): Batch {
  const rows: Row[] = view.tasks.map((job) => ({
    id: job.targetId,
    ops: [job.op, ...(job.next ?? [])],
    issue: null,
    money: 0,
    trace: 0,
    seconds: 0,
    rate: 0,
  }))
  const records = new Map(rows.map((r) => [r.id, r]))
  const sim: Game = {
    ...view,
    tasks: view.tasks.slice(),
    logs: [],
    rig: view.rig && { ...view.rig },
    targets: view.targets.filter((t) => records.has(t.id) || t.linkUntil > view.time).map((t) => ({ ...t })),
  }
  while (sim.tasks.length) {
    const end = Math.min(...sim.tasks.map((t) => t.end))
    if (sim.rig?.profile === 'boost' || sim.rig?.throttled) {
      for (let second = Math.floor(sim.time) + 1; second <= end; second++) {
        sim.time = second
        tickRig(
          sim,
          sim.targets.reduce((n, t) => n + Number(t.linkUntil >= second), 0),
        )
      }
    }
    sim.time = end
    if (sim.ally && sim.ally.until <= end) sim.ally = null
    for (const job of sim.tasks.filter((t) => t.end === end)) {
      sim.tasks.splice(sim.tasks.indexOf(job), 1)
      if (job.op === 'shield') continue
      const t = sim.targets.find((t) => t.id === job.targetId)
      if (!t) continue
      const row = records.get(job.targetId)!
      row.seconds = Math.round(end - view.time)
      row.money += job.money
      row.trace += Math.max(0, job.trace)
      receipt(sim, job.op)
      t.traced = job.op !== 'erase'
      if (job.op === 'breach') {
        t.accessUntil = timestamp(end + accessSeconds(sim))
        t.downloaded = false
      } else if (job.op === 'download') {
        t.downloaded = true
      } else if (job.op === 'erase') {
        t.accessUntil = 0
      } else if (job.op === 'link') {
        t.linkUntil = timestamp(end + LINK)
        t.linkFactor = job.linkFactor ?? 1
        row.rate = income(sim, t, true)
      }
      if (job.next?.length) {
        // Every queued step, including the final cleanup, needs a live
        // session at launch. A standalone cleanup only needs an imprint.
        const [op, ...rest] = job.next
        row.issue = t.accessUntil <= end ? 'Přístup vyprší před dalším krokem.' : start(sim, op, t.id)
        if (!row.issue && rest.length) sim.tasks.at(-1)!.next = rest
        if (row.issue && op === 'drain' && t.refillAt > end && t.accessUntil > end)
          row.issue = 'Trezor se doplní až za ' + Math.ceil(t.refillAt - view.time) + ' s.'
        if (row.issue && op === 'link' && t.linkUntil > end && t.accessUntil > end)
          row.issue = 'Těžba skončí až za ' + Math.ceil(t.linkUntil - view.time) + ' s.'
      }
    }
  }
  // Existing reservations cannot be spent twice even if the added load
  // would reduce some later quotes. Never bank passive decay or cleanup.
  const prior = rows.slice(0, pending).reduce((n, r) => n + r.trace, view.trace)
  const added = rows.slice(pending)
  const sum = added.reduce((n, r) => n + r.trace, Math.max(reserved, prior))
  // The dispatcher prices each queue separately. When parallel load could
  // shorten Turbo, reserve the higher figure so we never depend on a trip.
  const hot = view.rig?.profile === 'boost' || view.rig?.throttled
  const peak = hot && rows.length > 1 ? Math.max(sum, exposure(view)) : sum
  return { rows: added, peak }
}

function stage(g: Game, ids: string[], mode: BatchMode, cleanup: boolean) {
  const rows: Row[] = []
  const accepted: number[] = []
  const seen = new Set<string>()
  const targets = new Map(g.targets.map((t) => [t.id, t]))
  const reserved = exposure(g)
  const capacity = slots(g)
  let peak = reserved
  let view: Game = { ...g, tasks: [...g.tasks] }

  // Priority follows the selection. Only a wholly valid plan can reserve a
  // slot, a serial number or trace. Never spend the same cleanup twice.
  for (const id of ids) {
    const t = targets.get(id)
    const row: Row = { id, issue: null, ops: [], seconds: 0, money: 0, trace: 0, rate: 0 }
    const index = rows.push(row) - 1
    if (!Object.hasOwn(batchNames, mode) || typeof cleanup !== 'boolean') row.issue = 'Neplatný plán.'
    else if (!t || t.bot) row.issue = 'Tento server už není dostupný.'
    else {
      row.ops = sequence(mode, cleanup, t.accessUntil > g.time)
      if (seen.has(id)) row.issue = 'Server už je ve výběru.'
      else if (view.tasks.some((job) => job.targetId === id)) row.issue = 'Na cíli už běží proces.'
      else if (mode === 'erase' && !t.traced) row.issue = 'Na tomto serveru nemáš otisk.'
      else if (view.tasks.length >= capacity)
        row.issue = 'Není místo pro další proces. Uvolni slot nebo rozšiř RAM.'
    }
    seen.add(id)
    if (row.issue) continue

    // start only writes tasks and serial. Isolating those also makes failed
    // launches and repeated previews harmless without cloning the city.
    const trial = { ...view, tasks: [...view.tasks] }
    row.issue = start(trial, row.ops[0], id)
    if (row.issue) continue
    const job = trial.tasks.at(-1)!
    if (row.ops.length > 1) job.next = row.ops.slice(1)
    if (job.trace > 0 && reserved + job.trace >= 100) {
      row.issue = unsafe
      continue
    }
    const estimate = quote(trial, g.tasks.length, reserved)
    const blocked = estimate.rows.find((r) => r.issue)
    if (blocked) {
      row.issue =
        blocked.id === id
          ? blocked.issue
          : 'Naruší plán na serveru ' + targets.get(blocked.id)!.name + '. ' + blocked.issue
      continue
    }
    if (job.trace > 0 && estimate.peak >= 100) {
      row.issue = unsafe
      continue
    }
    accepted.push(index)
    for (const [j, updated] of estimate.rows.entries()) rows[accepted[j]] = updated
    peak = estimate.peak
    view = trial
  }
  return { rows, peak, view }
}

export function previewBatch(g: Game, ids: string[], mode: BatchMode, cleanup: boolean): Batch {
  const { rows, peak } = stage(g, ids, mode, cleanup)
  return { rows, peak }
}

export function launchBatch(g: Game, ids: string[], mode: BatchMode, cleanup: boolean): Batch {
  // Always recheck against live state. This is a manual parallel launch, not
  // a replacement for the single-server template or an automation ticket.
  const { rows, peak, view } = stage(g, ids, mode, cleanup)
  if (view.tasks.length > g.tasks.length) {
    g.tasks.push(...view.tasks.slice(g.tasks.length))
    g.serial = view.serial
  }
  return { rows, peak }
}
