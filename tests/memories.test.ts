import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame } from '../src/game.ts'
import { listen } from '../src/street.ts'
import {
  dismiss,
  latest,
  memoryLabels,
  reconcile,
  relationText,
  remember,
  sentiment,
  type Recall,
} from '../src/memories.ts'

const koi = 'bot-1',
  sparrow = 'bot-2'

test('old saves and unknown contacts do not generate messages or consume randomness', () => {
  const g = newGame(42)
  const before = structuredClone(g)
  assert.equal(latest(g), undefined)
  assert.equal(sentiment(g, koi), 0)
  assert.equal(relationText(g, koi), 'Neutrální')
  remember(g, 'player', 'visit', 'Endstop')
  remember(g, 'bot-101', 'rescue', 'Endstop')
  remember(g, '__proto__', 'share', 'Endstop')
  remember(g, koi, 'bogus' as Recall, 'Endstop')
  remember(g, koi, 'amends', '')
  assert.deepEqual(g, before)
  remember(g, koi, 'visit', 'Endstop')
  assert.equal(sentiment(g, koi), 0)
  const { memories, ...rest } = g
  assert.equal(memories?.seq, 1)
  assert.deepEqual(rest, before)
})

test('personal messages use actual people and subjects and remember contrasting past choices', () => {
  const g = newGame(32)
  remember(g, koi, 'visit', 'Endstop')
  assert.match(latest(g)!.text, /Endstop.*prádelně/)
  remember(g, sparrow, 'visit', 'Endstop')
  assert.match(latest(g)!.text, /Endstop.*obálce/)
  remember(g, koi, 'steal', 'Endstop')
  assert.equal(sentiment(g, koi), -2)
  const stolen = latest(g, koi)
  remember(g, sparrow, 'trade', 'Digitální podpisy')
  assert.equal(latest(g)?.id, sparrow)
  assert.equal(latest(g, koi), stolen)
  const loaded = JSON.parse(JSON.stringify(g))
  for (const save of [g, loaded]) {
    save.time = 29.2
    remember(save, koi, 'rescue', 'Nexus-01')
    const note = latest(save, koi)!
    assert.match(note.text, /Endstop.*Nexus-01/)
    assert.equal(note.change, 2)
    assert.equal(note.at, 29.2)
    assert.equal(sentiment(save, koi), 0)
  }
  assert.deepEqual(g.memories, loaded.memories)
})

test('all recalls work with named and anonymous subjects, and every profession has its own voice', () => {
  const g = newGame(16)
  const styles = new Set<string>()
  const voices = new Set<string>()
  for (const b of g.bots) {
    if (styles.has(b.style)) continue
    styles.add(b.style)
    remember(g, b.id, 'pact', '')
    voices.add(latest(g)!.text)
    for (const act of Object.keys(memoryLabels) as Recall[]) {
      if (act === 'amends') continue
      for (const subject of ['Stanice Ø', '']) {
        g.time += 60
        remember(g, b.id, act, subject)
        const note = latest(g)!
        assert.equal(note.act, act)
        assert.equal(note.subject, subject)
        assert.ok(note.text.length >= 15 && note.text.length < 220, note.text)
        if (subject) assert.ok(note.text.includes(subject), note.text)
        assert.doesNotMatch(note.text, /undefined|null|\b[bB]ot\b|\s\s|„“/)
      }
    }
  }
  assert.equal(voices.size, 8)
})

test('sentiment saturates, telemetry is bounded and repeat trades cannot manufacture trust', () => {
  const g = newGame(8)
  for (let i = 0; i < 60; i++) {
    remember(g, koi, 'trade', i % 2 ? 'Archiv' : 'Trezor')
    g.time++
  }
  assert.equal(sentiment(g, koi), 1)
  assert.ok(g.memories!.threads[koi].events.length <= 2)
  remember(g, koi, 'share', 'A')
  assert.equal(relationText(g, koi), 'Přítel')
  for (let i = 0; i < 20; i++) remember(g, koi, 'rescue', 'A' + i)
  assert.equal(sentiment(g, koi), 5)
  assert.equal(latest(g)!.change, 0)
  for (let i = 0; i < 20; i++) remember(g, koi, 'steal', 'A' + i)
  assert.equal(sentiment(g, koi), -5)
  assert.equal(relationText(g, koi), 'Rival')
  const held = g.memories!.threads[koi]
  assert.equal(held.events.length, 6)
  assert.equal(held.events[5].subject, 'A14')
  const latestSeq = latest(g)!.seq
  remember(g, koi, 'steal', 'A19')
  assert.equal(latest(g)!.seq, latestSeq)
  for (const b of g.bots) for (let i = 0; i < 10; i++) remember(g, b.id, 'visit', 'Místo ' + i)
  assert.equal(Object.keys(g.memories!.threads).length, 100)
  assert.ok(Object.values(g.memories!.threads).every((t) => t.events.length <= 6))
  assert.equal(sentiment(g, koi), -5)
})

test('a specific favor can resolve a dispute once, never change an active threat or build positive points', () => {
  const g = newGame(17)
  remember(g, koi, 'steal', 'Tower')
  assert.ok(reconcile(g, koi, latest(g)!.seq))
  assert.equal(listen(g, 0, 1), null)
  const life = g.life!
  life.favors[koi] = 2
  g.threat = { botId: koi, at: 9, power: 2 }
  const threat = structuredClone(g.threat)
  remember(g, koi, 'beat', 'Tower')
  const first = latest(g)!.seq
  assert.equal(reconcile(g, koi, first), null)
  assert.equal(sentiment(g, koi), -1)
  assert.equal(life.favors[koi], 1)
  assert.ok(reconcile(g, koi, first))
  assert.equal(life.favors[koi], 1)
  assert.equal(reconcile(g, koi, latest(g)!.seq), null)
  assert.equal(life.used, 2)
  assert.equal(sentiment(g, koi), 0)
  assert.equal(latest(g)?.change, 1)
  assert.equal(latest(g)?.act, 'amends')
  life.favors[koi] = 1
  assert.ok(reconcile(g, koi, latest(g)!.seq))
  assert.equal(life.favors[koi], 1)
  assert.deepEqual(g.threat, threat)
})

test('dismissing a banner persists without losing history or dismissing a newer message at the same time', () => {
  const g = newGame()
  remember(g, koi, 'beat', '')
  const old = latest(g)!
  remember(g, sparrow, 'pact', '')
  dismiss(g, old.seq)
  assert.equal(g.memories?.dismissed, undefined)
  const top = latest(g)!
  dismiss(g, top.seq)
  const loaded = JSON.parse(JSON.stringify(g))
  assert.equal(loaded.memories.dismissed, top.seq)
  assert.deepEqual(latest(loaded), top)
  assert.deepEqual(latest(loaded, koi), old)
  remember(loaded, koi, 'lost', '')
  assert.notEqual(latest(loaded)?.seq, loaded.memories.dismissed)
  assert.match(latest(loaded)!.text, /Minule/)
})

test('all one hundred contacts recognize a first server visit in their own voice', () => {
  const g = newGame(42)
  const voices = new Set<string>()
  for (const b of g.bots) {
    remember(g, b.id, 'visit', 'Endstop')
    const message = latest(g, b.id)!
    assert.match(message.text, /Endstop/)
    assert.equal(message.change, 0)
    voices.add(message.text)
  }
  assert.equal(voices.size, 100)
})
