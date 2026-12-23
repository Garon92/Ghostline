import assert from 'node:assert/strict'
import { test } from 'node:test'
import { begin, freshMeta } from '../src/core/meta.ts'
import { dive, gift, travel, ways } from '../src/core/run.ts'
import { pack, unpack } from '../src/view/parcel.ts'
import { freshSave } from '../src/view/save.ts'

function game() {
  const save = freshSave()
  save.meta = { ...freshMeta(), rides: 12, memories: 7, lit: ['neon', 'dvory'], seen: ['neon', 'dvory'] }
  const run = begin(save.meta, 'zero', 0, 5)
  gift(run, 0)
  run.picks = []
  travel(run, ways(run)[0])
  run.dive = dive(run)
  save.run = run
  return save
}
test('Progress travels as a piece of text and arrives as it was', async () => {
  const save = game()
  const code = await pack(save)
  assert.match(code, /^GL6\.[\w-]+$/)
  assert.ok(code.length < 9000, `${code.length} characters`)
  const link = `https://example.org/Ghostline/#${code}`
  const broken = `https://example.org/#${code.replace(/(.{70})/g, '$1\r\n')}`
  for (const text of [code, link, `Tady je ten postup:\n  ${broken}\n`, `${link} posílám postup`, `${broken}\nAhoj a hodně štěstí`, `(${link}).`, `<${link}>`, link.replace(/(.{40})/g, '$1\u200b')]) {
    const back = await unpack(text)
    assert.deepEqual(back?.meta, save.meta)
    assert.deepEqual(JSON.parse(JSON.stringify(back?.run)), JSON.parse(JSON.stringify({ ...save.run, dive: { ...save.run!.dive, out: null } })))
  }
})
test('A damaged code is refused as a whole', async () => {
  const code = await pack(game())
  for (const text of ['', 'ahoj', 'GL6.', 'GL6.abc', code.slice(0, -9), code.slice(0, 300) + code.slice(304), code.slice(0, 200) + (code[200] === 'A' ? 'B' : 'A') + code.slice(201)]) assert.equal(await unpack(text), undefined, text.slice(0, 30))
})
