// node --experimental-strip-types tests/night.mjs [minutes=60] [seeds=10] [one profile]
// Use player actions exclusively. No direct state edits or inspection of rival orders,
// auction ceilings, random seeds, unrevealed stories, future prices or expedition decks.
import assert from 'node:assert/strict'
import { advance, buy, newGame, ranking, slots, upgrades, withdraw } from '../src/game.ts'
import { defaults, configure } from '../src/dispatch.ts'
import { automate, joinClan, recruit, recruitOffer, waves, waveTime } from '../src/clans.ts'
import { joinAuction, watch, equip } from '../src/auctions.ts'
import { acquire, autoRenew, dispatch, dispatchQuote, swap, swapQuote, decide } from '../src/estate.ts'
import { election, listen, mailReady, sponsor, useRecord } from '../src/street.ts'
import { letters } from '../src/letters.ts'
import { changeRole } from '../src/roles.ts'
import { adjacent, dive, east, floorCap, leave, rescue, walk } from '../src/depth.ts'
import { book, categories, sell, stock } from '../src/exchange.ts'
import { switchProfile } from '../src/rig.ts'

const minutes = Number(process.argv[2] ?? 60)
const seeds = Number(process.argv[3] ?? 10)
const only = process.argv[4]
const strategies = {
  Archiv: { side: 0, priority: 'profit', route: 'data', types: ['Archiv'] },
  Trezor: { side: 2, priority: 'profit', route: 'vault', types: ['Trezor'] },
  Odkrytý: { side: 2, priority: 'profit', route: 'vault', types: ['Trezor'], exposed: true },
  Těžba: { side: 2, priority: 'profit', route: 'mining', types: ['Těžba'] },
  Prestiž: { side: 0, priority: 'prestige', route: 'data', types: ['Prestiž'] },
  Klan: { side: 1, priority: 'fronts', route: 'survey', types: [], quiet: true },
  Výchozí: { defaults: true },
  Propast: { depth: true },
}
assert.ok([minutes, seeds].every((n) => Number.isSafeInteger(n) && n > 0))
assert.ok(!only || Object.hasOwn(strategies, only), Object.keys(strategies).join(', '))

const ok = (result) => assert.equal(result, null)
function policy(g, p) {
  return {
    ...defaults,
    route: p.route,
    priority: p.priority,
    types: p.types,
    ceiling: 85,
    lanes: Math.min(4, slots(g) - 1),
    shield: !p.exposed,
    bank: !p.exposed,
    reserve: 20000,
    collect: true,
  }
}
function start(g, p) {
  if (p.depth) return
  if (p.defaults) return ok(configure(g, defaults, true))
  ok(joinClan(g, 0))
  ok(automate(g, true))
  ok(joinAuction(g))
  ok(watch(g, -1, 1500, 12000))
  ok(acquire(g, 'tower'))
  ok(dispatch(g, dispatchQuote(g).cost))
  ok(autoRenew(g, true))
  if (p.quiet) ok(switchProfile(g, 'quiet'))
  ok(configure(g, policy(g, p), true))
}

// One purchase per visit. Only the mining specialist invests in a GPU.
// Four parallel jobs leave one additional process free to activate the shield.
function hardware(g, p, stats) {
  const order = p.depth
    ? ['decoder']
    : ['decoder', 'cpu', 'ram', 'cloak', 'network', 'gpu', 'firewall'].filter(
        (k) =>
          (!p.exposed || k !== 'firewall') &&
          (k !== 'network' || p.route === 'data' || p.route === 'mining') &&
          (k !== 'gpu' || p.route === 'mining'),
      )
  const next = upgrades(g)
    .filter((u) => order.includes(u.id) && u.level < u.max && (u.id !== 'ram' || u.level < 4))
    .sort((a, b) => a.level - b.level || order.indexOf(a.id) - order.indexOf(b.id))[0]
  if (!next || g.money + g.bank < next.cost) return
  if (g.money < next.cost) ok(withdraw(g, next.cost - g.money))
  ok(buy(g, next.id))
  stats.gear += next.cost
  if (next.id === 'ram') ok(configure(g, policy(g, p), true))
  if (next.id === 'decoder' && next.level + 1 === next.max) stats.maxAt = g.time
}
function town(g, p, stats) {
  if (mailReady(g)) {
    const before = g.money
    ok(listen(g, g.life?.serial ?? 0, p.side))
    stats.lettersCash += g.money - before
    if (g.life.path === undefined) {
      stats.stories.add(g.life.archive[0].story)
      if (!stats.readAt && stats.stories.size === letters.length) stats.readAt = g.time
    }
  }
  if (g.life.support === undefined) ok(sponsor(g, p.side))
  const record = g.targets.find((t) => t.witness && !t.usedRecord)
  if (record) ok(useRecord(g, record.id, ['print', 'tip', 'credit'][p.side]))
  if (!g.role && g.targets.filter((t) => t.visits > 0).length >= 4) ok(changeRole(g, 'Nomád'))
  const item = g.auction.owned.findIndex((n) => n > 0)
  if (g.auction.equipped === -1 && item >= 0) ok(equip(g, item))
  if (g.clans.team.length < 5 && g.upgrades.decoder >= 3) {
    const hire = g.bots.filter((b) => !recruitOffer(g, b).disabled).sort((a, b) => b.power - a.power)[0]
    if (hire) ok(recruit(g, hire.id))
  }
  if (!g.estate.run) {
    const q = dispatchQuote(g)
    if (!q.error) {
      ok(dispatch(g, q.cost))
      ok(autoRenew(g, true))
    }
  }
  const r = g.estate.run
  if (r && g.time >= r.start + 60 && r.choice === undefined && r.incident !== 2) ok(decide(g, r.start, 1))
  hardware(g, p, stats)
}
function sellProduction(g, stats) {
  const e = g.estate
  if (e?.wallet) {
    const quote = swapQuote(e, 'sell', e.wallet)
    if (quote.cash > 0) {
      ok(swap(g, 'sell', e.wallet, quote.cash))
      stats.btc += quote.cash
    }
  }
  for (const c of categories) {
    const n = stock(g, c.id)
    if (!n) continue
    const before = g.money
    ok(sell(g, c, n, book(g, c).bid))
    stats.samples += g.money - before
  }
}

// Walk to the closest open gate using only visible, safe cells. Ignore loot
// and future rival moves. Keep one board input per three seconds.
function board(g) {
  const d = g.deep?.current
  if (!d) return ok(dive(g, 'shell'))
  const f = d.floor
  if (east(f.player)) return ok(leave(g, f.depth === floorCap ? 'cash' : 'lower'))
  if (!f.steps) return ok(rescue(g))
  const queue = [[f.player]]
  const seen = new Set([f.player])
  for (const path of queue) {
    for (const i of adjacent(path.at(-1))) {
      if (seen.has(i) || ['wall', 'noise'].includes(f.tiles[i])) continue
      const next = [...path, i]
      if (f.tiles[i] === 'gate') return ok(walk(g, next[1]))
      seen.add(i)
      queue.push(next)
    }
  }
  assert.fail('No safe route to the gate')
}

function validate(g, p) {
  for (const n of [g.money, g.bank, g.rep, g.estate?.wallet ?? 0])
    assert.ok(Number.isSafeInteger(n) && n >= 0)
  assert.ok(g.trace >= 0 && g.trace < 100)
  assert.ok(g.tasks.length <= slots(g) && g.tasks.every((t) => t.end > g.time))
  assert.equal(new Set(g.tasks.map((t) => t.targetId)).size, g.tasks.length)
  if (p.depth || p.defaults) return
  assert.equal(g.life.round - 1, Math.floor(g.time / election))
  assert.equal(g.clans.round - 1, Math.floor(g.time / (waves * waveTime)))
  assert.equal(g.life.visits, g.breaches)
  assert.ok(g.life.returned <= letters.length)
  for (const lot of g.auction.lots) {
    assert.equal(lot.proxy > 0, lot.leader === 'player')
    if (lot.proxy) assert.ok(lot.proxy >= lot.price)
  }
  assert.ok(g.auction.watch.remaining >= 0)
  assert.equal(g.lastPlan, undefined)
}
function run(seed, p) {
  let g = newGame(seed)
  const stats = {
    gear: 0,
    lettersCash: 0,
    samples: 0,
    btc: 0,
    attacks: 0,
    hits: 0,
    fines: 0,
    lost: 0,
    stories: new Set(),
  }
  start(g, p)
  for (let second = 0; second < minutes * 60; second += 3) {
    if (p.depth) {
      if (second % 15 === 0) hardware(g, p, stats)
      board(g)
    } else if (!p.defaults && second % 15 === 0) town(g, p, stats)
    const last = g.serial
    advance(g, 3)
    for (const entry of g.logs) {
      if (entry.id <= last) break
      if (entry.text.includes('chystá útok')) stats.attacks++
      if (entry.text.includes('odnesl si')) stats.hits++
      if (entry.text.includes('pokuta')) stats.fines++
      if (entry.tone === 'danger') stats.lost += Number(entry.text.match(/\$(\d+)/)?.[1] ?? 0)
    }
    if (!stats.first && g.bots.every((b) => g.rep > b.rep)) stats.first = g.time
    if (!p.depth && !p.defaults && g.time % 60 === 0) sellProduction(g, stats)
    validate(g, p)
    // A JSON round trip should leave active queues and partial stories playable.
    if (g.time === minutes * 30) g = JSON.parse(JSON.stringify(g))
  }
  const cash = g.money + g.bank + (g.auction?.lots.reduce((s, l) => s + l.proxy, 0) ?? 0)
  const { stories, ...measurements } = stats
  assert.equal(stories.size, g.life?.returned ?? 0)
  return {
    cash,
    earned: cash + stats.gear - 1250,
    rep: g.rep,
    rank: ranking(g).find((r) => r.id === 'player').rank,
    decoder: g.upgrades.decoder,
    visits: g.breaches,
    unique: g.targets.filter((t) => t.visits > 0).length,
    stories: g.life?.returned ?? 0,
    distinct: stories.size,
    votes: g.life?.wins[p.side] ?? 0,
    clan: g.clans?.wins ?? 0,
    items: g.auction?.owned.filter((n) => n).length ?? 0,
    files: g.drive?.files.length ?? 0,
    dives: g.deep?.runs ?? 0,
    exits: g.deep?.wins ?? 0,
    ...measurements,
  }
}
function summarize(rows) {
  const mean = (k) => {
    const value = rows.reduce((n, r) => n + r[k], 0) / rows.length
    return ['votes', 'clan', 'hits', 'attacks', 'rank', 'items', 'fines', 'exits', 'decoder'].includes(k)
      ? +value.toFixed(1)
      : Math.round(value)
  }
  const duration = (k) => {
    const found = rows.filter((r) => r[k] !== undefined)
    return found.length ? +(found.reduce((s, r) => s + r[k], 0) / found.length / 60).toFixed(1) : '–'
  }
  const table = Object.fromEntries(Object.keys(rows[0]).map((k) => [k, mean(k)]))
  for (const k of ['first', 'maxAt', 'readAt']) {
    table[k] = duration(k)
    table[k + 'Count'] = rows.filter((r) => r[k] !== undefined).length
  }
  const scores = rows.map((r) => r.earned)
  return { ...table, min: Math.min(...scores), max: Math.max(...scores) }
}
const results = {}
for (const [name, p] of Object.entries(strategies)) {
  if (only && only !== name) continue
  const rows = Array.from({ length: seeds }, (_, i) => run(42 + 7919 * i, p))
  results[name] = summarize(rows)
  console.log(name, JSON.stringify(results[name]))
}
console.log({ minutes, seeds, letters: letters.length })
console.table(results, [
  'cash',
  'gear',
  'earned',
  'min',
  'max',
  'rep',
  'rank',
  'first',
  'firstCount',
  'decoder',
  'maxAt',
  'maxAtCount',
])
console.table(results, [
  'visits',
  'unique',
  'stories',
  'distinct',
  'readAt',
  'readAtCount',
  'votes',
  'clan',
  'items',
  'files',
  'dives',
  'exits',
])
console.table(results, ['lettersCash', 'samples', 'btc', 'attacks', 'hits', 'fines', 'lost'])
