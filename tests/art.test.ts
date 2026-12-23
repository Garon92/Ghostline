import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { CARDS, ICE } from '../src/core/index.ts'
import { figures } from '../src/gfx/figures.ts'
import { panes } from '../src/gfx/windows.ts'
import { districts } from '../src/world/districts.ts'
import { guests } from '../src/world/guests.ts'

const there = (path: string) => existsSync(`public/art/${path}.webp`) && statSync(`public/art/${path}.webp`).size > 900

test('Every program has its picture', () => {
  assert.deepEqual(Object.keys(CARDS).filter((k) => !there('p/' + k)), [])
})
test('Every ICE without a face and every figure of the network has its picture', () => {
  assert.deepEqual(Object.keys(ICE).filter((k) => !ICE[k].rank && !(k in figures)), [])
  assert.deepEqual(Object.keys(figures).filter((k) => !there('net/' + k)), [])
})
test('Things of the stops, the train and the paintings are in place', () => {
  const sets = ['trh', 'utociste', 'vysilani', 'nalez', 'depo', 'odmena', 'turniket', 'vuz', 'vnitrek'].map((k) => 'set/' + k)
  assert.deepEqual([...sets, 'neon', 'shelter', 'alarm', 'nomads', 'walker', 'identity-1', 'identity-2', 'identity-3', 'identity-4'].filter((k) => !there(k)), [])
})
test('Every district has a window in the painted city and every passenger a seat', () => {
  assert.equal(panes.length, districts.length)
  assert.equal(guests.length, 10)
  assert.equal(new Set(guests.map((g) => g.face)).size, guests.length)
})
