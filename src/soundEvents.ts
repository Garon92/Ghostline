import type { Cue } from './fx.ts'
import type { Game } from './game.ts'
import { defense } from './rivals.ts'
import type { Mood } from './score.ts'

export function moodOf(g: Game): Mood {
  return g.threat || g.trace >= 75 || g.duel ? 'alarm' : g.ally || g.shieldUntil > g.time ? 'shelter' : 'neon'
}
// Game objects mutate in place. Capture only primitives, task summaries and immutable receipts.
// Never infer sounds from a localized log message or from changes in passive earnings.
export function listenTo(g: Game, page: string, target: string) {
  const threat = g.threat
  return {
    time: g.time,
    light: g.renewal ? Object.values(g.renewal).join('.') : '',
    rushed: g.rushed,
    reaction: g.life?.serial ?? 0,
    night: g.life?.round ?? 0,
    awards: g.clans?.wins ?? 0,
    files: g.drive?.files.length ?? 0,
    sales: g.auction?.owned.reduce((a, b) => a + b, 0) ?? 0,
    dispatch: g.dispatch?.enabled,
    site: g.estate?.rooms.length ?? 0,
    agent: g.echoes?.active?.agent,
    role: g.role,
    rooms: g.estate?.run?.start,
    charter: g.charter?.join(','),
    service: g.backbone?.service,
    page,
    target,
    serial: g.serial,
    tasks: g.tasks.map(({ id, op, end }) => ({ id, op, end })),
    threat: threat?.at,
    urgent: !!threat && threat.at - g.time <= 6 && threat.at >= g.shieldUntil && defense(g) < threat.power,
    trace: g.trace,
    danger: g.logs.find((l) => l.tone === 'danger')?.id ?? 0,
    shield: g.shieldUntil,
    ally: g.ally?.botId,
    duel: g.duel?.botId,
    rounds: g.duel?.rounds.length,
    move: g.duel?.rounds.at(-1)?.you,
    outcome: g.lastDuel,
    bank: g.banking?.history[0]?.id,
    trade: g.exchange?.trades[0],
    orders: g.exchange?.orders.length ?? 0,
    unlocked: g.lab?.unlocked.length ?? 0,
    project: g.lab?.project?.until,
    module: g.lab?.installed,
    frequency: g.frequency,
    kit: Object.values(g.upgrades).join('.') + '-' + (g.rig?.cooler ?? 0),
    mode: g.rig?.profile ?? 'normal',
    hot: !!g.rig?.throttled,
  }
}
type Frame = ReturnType<typeof listenTo>
export function detect(a: Frame, b: Frame): Cue | undefined {
  if (b.time < a.time) return
  if (b.danger > a.danger) return 'loss'
  if (b.threat !== a.threat) return b.threat ? 'threat' : 'safe'
  if (!a.urgent && b.urgent) return 'urgent'
  if (b.hot !== a.hot) return b.hot ? 'hot' : 'cooled'
  if (b.serial !== a.serial && b.outcome && a.outcome !== b.outcome)
    return b.outcome.result === 'timeout' ? 'loss' : b.outcome.result
  if (a.trace < 75 && b.trace >= 75) return 'trace'
  if (b.duel && a.duel !== b.duel) return 'duel'
  if (b.rounds !== a.rounds && b.move) return b.move
  if (b.rushed !== a.rushed && b.rushed) return a.tasks.find((t) => t.id === b.rushed)?.op ?? 'unlock'
  if (b.light !== a.light) return 'unlock'
  if (b.reaction > a.reaction) return 'send'
  if (b.night > a.night && a.night) return 'tune'
  if (b.sales > a.sales || b.awards > a.awards) return 'win'
  if (b.files > a.files) return 'download'
  if (b.agent && a.agent !== b.agent) return 'pact'
  if (b.site > a.site || b.role !== a.role || b.service !== a.service || b.charter !== a.charter)
    return 'install'
  if (b.rooms !== a.rooms && b.rooms !== undefined && !a.rooms) return 'research'
  if (b.dispatch !== a.dispatch) return 'choose'
  if (b.shield > a.shield) return 'shield'
  if (b.ally && a.ally !== b.ally) return 'pact'
  if (b.unlocked > a.unlocked) return 'unlock'
  if (b.serial !== a.serial && b.trade && b.trade !== a.trade) return b.trade.order ? 'fill' : b.trade.side
  if (b.bank && a.bank !== b.bank) return 'wire'
  if (b.orders !== a.orders) return b.orders > a.orders ? 'order' : 'abort'
  if (b.project && !a.project) return 'research'
  if (a.module !== b.module || a.kit !== b.kit) return 'install'
  if (a.frequency !== b.frequency) return 'tune'
  if (a.mode !== b.mode) return b.mode
  const gone = a.tasks.find((j) => !b.tasks.some((p) => p.id === j.id))
  if (gone) return b.time >= gone.end ? gone.op : 'abort'
  const started = b.tasks.find((j) => !a.tasks.some((p) => p.id === j.id))
  if (started) return `start-${started.op}`
  if (b.target !== a.target && b.target) return b.target.startsWith('bot-') ? 'hacker' : 'server'
  if (b.page !== a.page) return 'navigate'
  if (b.target !== a.target) return 'leave'
}
