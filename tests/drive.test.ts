import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actions, advance, newGame, start, type Game, type Specialty } from '../src/game.ts'
import {
  capacity,
  driveMods,
  driveSlots,
  editFile,
  expandDrive,
  families,
  fileLock,
  findFile,
  merge,
  license,
  paired,
  size,
  study,
  takeFile,
  tickDrive,
  used,
  type Study,
} from '../src/drive.ts'

function collect(g: Game, family: Specialty, version = 1) {
  const t = g.targets.find(
    (t) =>
      !t.bot &&
      t.specialty === family &&
      findFile(t).version === version &&
      findFile(t).edition === 'mini' &&
      !g.drive?.files.some((f) => f.id === t.id),
  )!
  t.accessUntil = g.time + 90
  t.visits++
  assert.equal(takeFile(g, t.id), null)
  return g.drive!.files.at(-1)!
}

test('drive is opt-in and all collectible builds are stable across different clocks and saves', () => {
  const g = newGame(3),
    other = newGame(807)
  const initial = structuredClone(g)
  const catalogue = g.targets.filter((t) => !t.bot).map(findFile)
  const versions = new Set(catalogue.map((f) => [f.family, f.version, f.edition].join('/')))
  assert.equal(versions.size, families.length * 3 * 3)
  assert.deepEqual(catalogue, other.targets.filter((t) => !t.bot).map(findFile))
  assert.ok(takeFile(g, g.targets[0].id))
  assert.ok(takeFile(g, g.bots[0].id))
  assert.ok(takeFile(g, 'missing'))
  assert.ok(study(g, 'twin'))
  assert.ok(study(g, 'bad' as Study))
  assert.deepEqual(driveMods(g, g.targets[0], 'drain'), { duration: 1, heat: 1, money: 1, rep: 1 })
  tickDrive(g)
  assert.deepEqual(g, initial)
  advance(g, 10)
  assert.deepEqual(g.targets.filter((t) => !t.bot).map(findFile), catalogue)
  assert.equal(g.drive, undefined)
})

test('one copy per source, lost files recoverable whenever access is live', () => {
  const g = newGame(7)
  const t = g.targets[0]
  assert.equal(start(g, 'breach', t.id), null)
  assert.ok(takeFile(g, t.id))
  advance(g, 6)
  assert.equal(fileLock(g, t), null)
  const seed = g.seed,
    cash = g.money
  assert.equal(takeFile(g, t.id), null)
  assert.ok(takeFile(g, t.id))
  assert.equal(g.money, cash)
  assert.equal(g.seed, seed)
  assert.equal(editFile(g, t.id, 'remove'), null)
  assert.equal(takeFile(g, t.id), null)
  assert.equal(editFile(g, t.id, 'remove'), null)
  advance(g, 90)
  assert.ok(takeFile(g, t.id))
  assert.equal(start(g, 'breach', t.id), null)
  advance(g, 6)
  assert.equal(takeFile(g, t.id), null)
})

test('disk and archive capacity are separate, expansion is bounded and paid only once', () => {
  const g = newGame(7)
  const files = Array.from({ length: 5 }, () => collect(g, 'Archiv'))
  assert.equal(used(g), capacity(g))
  const t = g.targets[0]
  t.accessUntil = 90
  assert.ok(takeFile(g, t.id))
  for (const f of files.slice(0, 4)) assert.equal(editFile(g, f.id, 'move'), null)
  assert.equal(used(g, true), capacity(g, true))
  assert.ok(editFile(g, files[0].id, 'install'))
  assert.ok(editFile(g, files[4].id, 'move'))
  assert.equal(expandDrive(g), null)
  assert.equal(g.money, 350)
  assert.equal(editFile(g, files[4].id, 'move'), null)
  assert.equal(used(g), 0)
  assert.ok(expandDrive(g))
  g.money = 20000
  assert.equal(expandDrive(g), null)
  assert.equal(expandDrive(g), null)
  assert.ok(expandDrive(g))
  assert.equal(g.money, 4700)
})

test('installed programs affect actual quotes and tradeoffs without changing ongoing operations', () => {
  const g = newGame(5)
  const a = collect(g, 'Archiv'),
    b = collect(g, 'Trezor')
  const t = g.targets[0]
  t.accessUntil = 90
  const quote = () => actions(g, t.id).find((x) => x.op === 'download')!
  const before = quote()
  assert.equal(editFile(g, a.id, 'install'), null)
  assert.ok(editFile(g, a.id, 'move'))
  assert.ok(editFile(g, a.id, 'remove'))
  assert.ok(editFile(g, b.id, 'install'))
  assert.ok(quote().money > before.money && quote().trace > before.trace)
  assert.equal(driveMods(g, t, 'erase').heat, 1)
  assert.equal(driveMods(g, t, 'drain').money, 1)
  const payout = quote().money
  assert.equal(start(g, 'download', t.id), null)
  assert.equal(g.tasks[0].money, payout)
  assert.ok(editFile(g, a.id, 'install'))
  advance(g, 12)
  assert.equal(editFile(g, a.id, 'install'), null)
  assert.equal(quote().money, before.money)
})

test('university locks both donors, rejects invalid pairs and resolves a saved fusion exactly once', () => {
  const g = newGame(9),
    a = collect(g, 'Archiv'),
    b = collect(g, 'Archiv'),
    c = collect(g, 'Trezor')
  assert.ok(merge(g, a.id, a.id))
  assert.ok(merge(g, a.id, c.id))
  assert.equal(editFile(g, b.id, 'move'), null)
  assert.ok(merge(g, a.id, b.id))
  assert.equal(editFile(g, b.id, 'move'), null)
  const start = g.money
  assert.equal(merge(g, a.id, b.id), null)
  assert.ok(merge(g, a.id, b.id))
  assert.equal(g.money, start - 360)
  for (const f of [a, b])
    for (const action of ['install', 'move', 'remove'] as const) assert.ok(editFile(g, f.id, action))
  advance(g, 11.5)
  assert.equal(g.drive?.files.length, 3)
  const saved: Game = JSON.parse(JSON.stringify(g))
  advance(saved, 0.5)
  assert.equal(saved.drive?.files.length, 2)
  assert.equal(saved.drive?.files[0].version, 2)
  assert.equal(used(saved), size(a) + 1 + size(c))
  tickDrive(saved)
  assert.equal(saved.drive?.files[0].version, 2)
  assert.equal(takeFile(saved, b.id), null)
})

test('all three courses reward coordinated v3+ builds with synergy and a third slot', () => {
  const g = newGame(6)
  g.money = 200000
  g.safeUntil = 5000
  for (let i = 0; i < 3; i++) expandDrive(g)
  const a = collect(g, 'Archiv', 3),
    b = collect(g, 'Trezor', 3)
  assert.ok(study(g, 'gold'))
  assert.equal(study(g, 'twin'), null)
  assert.equal(driveSlots(g), 1)
  advance(g, 30)
  assert.equal(driveSlots(g), 2)
  assert.ok(study(g, 'gold'))
  assert.equal(merge(g, a.id, collect(g, 'Archiv', 3).id), null)
  advance(g, 80)
  assert.equal(a.version, 4)
  assert.equal(editFile(g, a.id, 'install'), null)
  assert.equal(editFile(g, b.id, 'install'), null)
  const t = g.targets[0]
  assert.ok(driveMods(g, t, 'download').heat > 1)
  assert.equal(study(g, 'gold'), null)
  advance(g, 105)
  assert.equal(paired(g, a), true)
  assert.equal(driveMods(g, t, 'download').heat, 1)
  assert.ok(driveMods(g, t, 'download').money > 1)
  assert.ok(study(g, 'gold'))
  assert.equal(editFile(g, b.id, 'install'), null)
  assert.equal(paired(g, a), false)
  for (const [key, family, other] of [
    ['shadow', 'Rozcestník', 'Úkryt'],
    ['dawn', 'Těžba', 'Prestiž'],
  ] as const) {
    const base = collect(g, family, 3)
    const donor = collect(g, family, 3)
    assert.equal(merge(g, base.id, donor.id), null)
    advance(g, 80)
    const second = collect(g, other, 3)
    assert.equal(study(g, key), null)
    advance(g, 120)
    assert.equal(editFile(g, base.id, 'move'), null)
    assert.equal(editFile(g, second.id, 'move'), null)
  }
  assert.equal(driveSlots(g), 3)
})

test('paid upgrades need no extra copy, preserve the edition and check the extra disk block', () => {
  const g = newGame(53)
  const a = collect(g, 'Archiv')
  const edition = a.edition
  for (let i = 0; i < 4; i++) collect(g, 'Trezor')
  assert.ok(license(g, a.id))
  assert.equal(g.money, 1250)
  assert.equal(editFile(g, g.drive!.files[1].id, 'move'), null)
  assert.equal(license(g, a.id), null)
  assert.equal(a.version, 2)
  assert.equal(g.money, 450)
  assert.ok(license(g, a.id))
  assert.equal(expandDrive(g) != null, true)
  g.money = 30000
  assert.equal(expandDrive(g), null)
  assert.equal(license(g, a.id), null)
  assert.equal(license(g, a.id), null)
  assert.ok(license(g, a.id))
  assert.equal(a.version, 4)
  assert.equal(a.edition, edition)
  assert.equal(g.drive?.files.length, 5)
})
