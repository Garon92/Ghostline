// Run with node --experimental-strip-types tests/balance.mjs [minutes] [number of seeds] [normal|quiet|boost|cooled|burst].
// A player policy sees the public quotes, the clock and the visible duel hint.
// Never modify the simulation state directly or inspect hidden moves.
import assert from 'node:assert/strict'
import {
  advance,
  buy,
  challenge,
  defense,
  duelOffer,
  moves,
  newGame,
  partner,
  play,
  ranking,
  slots,
  start,
  upgrades,
} from '../src/game.ts'
import { enqueue } from '../src/chain.ts'
import { book, buySamples, categories, previewTrade, sell, stock } from '../src/exchange.ts'
import { blueprints, equip, research, resources } from '../src/lab.ts'

const mode = process.argv[4] ?? 'normal'
assert.ok(['normal', 'quiet', 'boost', 'cooled', 'burst'].includes(mode))
// The normal-mode benchmark also runs unchanged against the 3.1 source tree.
const setup = mode === 'normal' ? undefined : await import('../src/rig.ts')
const readRig = (g) => g.rig ?? { profile: 'normal', trips: 0 }
const rig = mode === 'cooled' || mode === 'burst' ? 'boost' : mode
const minutes = Number(process.argv[2] ?? 30)
const seeds = Number(process.argv[3] ?? 5)
assert.ok(Number.isInteger(minutes) && minutes > 0 && Number.isInteger(seeds) && seeds > 0)
const jobs = {
  Archiv: 'download',
  Těžba: 'link',
  Trezor: 'drain',
  Prestiž: 'download',
  Rozcestník: 'drain',
  Úkryt: 'link',
}
const rotating = Object.keys(jobs)
const profiles = {
  Archiv: { sites: ['Archiv'], lab: 'echo', ally: 'Archivář' },
  Těžba: { sites: ['Těžba'], lab: 'pulse', ally: 'Těžař' },
  Trezor: { sites: ['Trezor'], ally: 'Makléř' },
  Mix: { sites: rotating, lab: 'veil', ally: 'Stín' },
  Bez_štítu: { sites: rotating, lab: 'veil', ally: 'Stín', exposed: true },
  Duel: { sites: rotating, ally: 'Lovec', duel: true },
  Prestiž: { sites: ['Prestiž'], ally: 'Duelant' },
  Burza: { market: true },
}

function workshop(g, profile, stats) {
  const b = blueprints.find((b) => b.id === profile.lab)
  if (b && !g.lab) {
    const missing = resources(b).filter((c) => !stock(g, c.id))
    if (g.money < b.cost + missing.reduce((s, c) => s + book(g, c).ask, 0)) return
    for (const c of missing) assert.equal(buySamples(g, c, 1, book(g, c).ask), null)
    assert.equal(research(g, b.id), null)
    stats.spent += b.cost
  }
  if (g.time % 30 === 0) {
    for (const c of categories) {
      const offer = book(g, c)
      const n = Math.min(stock(g, c.id), offer.bidSize)
      if (n) assert.equal(sell(g, c, n, offer.bid), null)
    }
  }
  if (!g.ally) {
    const preferred = g.bots.filter((b) => b.style === profile.ally).sort((a, b) => a.power - b.power)[0]
    partner(g, preferred.id, 300)
  }
  if (mode === 'cooled' || mode === 'burst') {
    const part = setup.cooling[readRig(g).cooler]
    if (part && g.upgrades.decoder >= readRig(g).cooler + 2 && !setup.fitCooler(g)) {
      stats.spent += part.cost
      return
    }
  }
  // Alternate speed, concurrency, stealth and access. A specialist doesn't
  // invest in unrelated hardware. Save for the selected upgrade, one per visit.
  const weights = { decoder: 1, cpu: 0.5, network: 0.4, ram: 0.1, cloak: 0.05, firewall: -0.9, gpu: 0 }
  if (profile.sites.includes('Těžba')) weights.gpu = profile.sites.length === 1 ? 0.9 : 0.1
  else delete weights.gpu
  if (profile.sites.length === 1 && profile.sites[0] === 'Trezor') delete weights.network
  if (profile.exposed) delete weights.firewall
  const next = upgrades(g)
    .filter((u) => u.id in weights && u.level < u.max)
    .sort((a, b) => a.level - weights[a.id] - (b.level - weights[b.id]))[0]
  if (next && !buy(g, next.id)) stats.spent += next.cost
}

function launch(g, profile, stats) {
  if (g.lab?.unlocked.includes(profile.lab) && !g.lab.installed) {
    if (g.tasks.length) return
    assert.equal(equip(g, profile.lab), null)
  }
  if (g.tasks.length >= slots(g)) return
  const site = profile.sites[stats.plans % profile.sites.length]
  const busy = new Set(g.tasks.map((t) => t.targetId))
  const held = new Set(g.bots.filter((b) => b.id !== g.ally?.botId).map((b) => b.holding))
  const target = g.targets
    .filter(
      (t) =>
        !t.bot &&
        t.specialty === site &&
        t.level <= g.upgrades.decoder &&
        !busy.has(t.id) &&
        !held.has(t.id) &&
        t.accessUntil <= g.time &&
        (jobs[site] !== 'drain' || t.refillAt <= g.time) &&
        (jobs[site] !== 'link' || t.linkUntil <= g.time),
    )
    .sort((a, b) => b.level - a.level || a.visits - b.visits)[0]
  if (!target) return
  if (start(g, 'breach', target.id)) return
  const task = g.tasks.at(-1)
  if (enqueue(g, task.id, jobs[site])) stats.skips++
  assert.equal(enqueue(g, task.id, 'erase'), null)
  stats.plans++
}

function arena(g) {
  if (g.duel) {
    const guess = moves.find((m) => g.duel.hint.includes(m.title))
    assert.ok(guess)
    assert.equal(play(g, moves.find((m) => m.beats === guess.id).id), null)
  } else {
    const foe = g.bots
      .filter((b) => b.power <= g.upgrades.decoder && !duelOffer(g, b.id).disabled)
      .sort((a, b) => b.power - a.power || Number(a.defeated) - Number(b.defeated))[0]
    if (foe) assert.equal(challenge(g, foe.id), null)
  }
}

// Sell at the start of the minute up to current desk depth. Six seconds
// before the next auction buy only the best visible positive indication.
// The auction has not settled yet. New activity and noise can reverse it.
function trade(g, stats) {
  if (g.time % 60 === 0) {
    for (const c of categories) {
      const b = book(g, c)
      const n = Math.min(stock(g, c.id), b.bidSize)
      if (n) {
        const quote = previewTrade(g, c, 'sell', n)
        assert.equal(sell(g, c, n, b.bid), null)
        stats.losses += Number(quote.result < 0)
        stats.sold++
      }
    }
  }
  if (g.time % 60 !== 54) return
  const offers = categories
    .map((c) => {
      const b = book(g, c)
      const n = Math.min(b.askSize, Math.floor(g.money / b.ask))
      if (!n) return null
      const quote = previewTrade(g, c, 'buy', n)
      return { c, n, ask: b.ask, upside: n * (quote.estimate - b.ask) }
    })
    .filter((o) => o && o.upside > 0)
    .sort((a, b) => b.upside - a.upside)
  if (offers.length) {
    const { c, n, ask } = offers[0]
    assert.equal(buySamples(g, c, n, ask), null)
  }
}

function run(seed, profile) {
  const g = newGame(seed)
  const stats = {
    sold: 0,
    losses: 0,
    spent: 0,
    plans: 0,
    skips: 0,
    strikes: 0,
    attacks: 0,
    fines: 0,
    lost: 0,
  }
  const cash = g.money
  let first = null,
    retryAt = 0,
    boosted = 0
  for (let second = 0; second < minutes * 60; second += 3) {
    if (profile.market) {
      trade(g, stats)
      advance(g, 3)
      continue
    }
    if (!profile.exposed && g.threat && g.threat.power > defense(g)) start(g, 'shield')
    if (second % 15 === 0) workshop(g, profile, stats)
    // Retry Turbo no more than once per 90 s, waiting for outstanding
    // jobs to finish first. A forced return to Standard is never bypassed.
    const burstEnds = mode === 'burst' && readRig(g).profile === 'boost' && second >= retryAt - 75
    const desired = burstEnds ? 'normal' : rig
    const reconfigure = (burstEnds || second >= retryAt) && readRig(g).profile !== desired
    if (reconfigure && !setup.switchProfile(g, desired) && desired === 'boost') retryAt = second + 90
    if (readRig(g).profile === 'boost') boosted += 3
    const waiting = reconfigure && readRig(g).profile !== desired
    if (second % (profile.duel ? 12 : 6) === 0 && !waiting) launch(g, profile, stats)
    else if (profile.duel) arena(g)
    const last = g.serial
    advance(g, 3)
    for (const entry of g.logs) {
      if (entry.id <= last) break
      if (entry.text.includes('chystá útok')) stats.attacks++
      if (entry.text.includes('pokuta')) stats.fines++
      if (entry.text.includes('odnesl si')) stats.strikes++
      if (entry.tone === 'danger') stats.lost += Number(entry.text.match(/\$(\d+)/)?.[1] ?? 0)
    }
    if (!first && g.bots.every((b) => g.rep > b.rep)) first = g.time
    assert.ok(g.money >= 0 && g.trace >= 0 && g.trace < 100)
  }
  const inventory = categories.reduce((s, c) => s + stock(g, c.id) * book(g, c).bid, 0)
  const wealth = g.money + g.bank + stats.spent + inventory + (g.duel?.stake ?? 0)
  return {
    assets: wealth,
    netMin: (wealth - cash) / minutes,
    rep: g.rep,
    repMin: g.rep / minutes,
    inventory,
    trips: readRig(g).trips,
    turboPct: (100 * boosted) / (minutes * 60),
    level: g.upgrades.decoder,
    visits: g.breaches,
    rank: ranking(g).find((r) => r.id === 'player').rank,
    first,
    wins: g.bots.reduce((s, b) => s + b.wins, 0),
    ...stats,
  }
}

const table = {}
for (const [name, profile] of Object.entries(profiles)) {
  const rows = Array.from({ length: seeds }, (_, i) => run(42 + 7919 * i, profile))
  const mean = (key) => Math.round(rows.reduce((n, r) => n + r[key], 0) / seeds)
  const first = rows.filter((r) => r.first !== null)
  table[name] = {
    ...Object.fromEntries(Object.keys(rows[0]).map((k) => [k, mean(k)])),
    first: first.length ? +(first.reduce((s, r) => s + r.first, 0) / first.length / 60).toFixed(1) : '-',
    leads: first.length,
    min: Math.min(...rows.map((r) => r.assets)),
    max: Math.max(...rows.map((r) => r.assets)),
  }
}
console.log({ minutes, seeds, mode })
console.table(table, [
  'assets',
  'netMin',
  'rep',
  'repMin',
  'level',
  'rank',
  'first',
  'leads',
  'visits',
  'wins',
  'min',
  'max',
])
console.table(table, [
  'spent',
  'plans',
  'skips',
  'trips',
  'turboPct',
  'attacks',
  'strikes',
  'fines',
  'lost',
  'sold',
  'losses',
  'inventory',
])
