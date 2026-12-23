import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** What the game never asks for: older formats and foreign alphabets of the fonts, licences and the icons, which belong to the system. */
const spare = /\.woff$|-(cyrillic|greek|vietnamese)(-ext)?-|NOTICES|^icon-|^cover|\.webmanifest$|^sw\.js$/

/** Writes the worker which keeps the built game in `dir` on the device of the player. */
export function seal(dir: string) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.startsWith('.'))
    .map((f) => join(f.parentPath, f.name).slice(dir.length + 1).replaceAll('\\', '/'))
    .filter((path) => !spare.test(path))
    .sort()
    .map((path) => [path, createHash('sha256').update(readFileSync(join(dir, path))).digest('hex').slice(0, 16)])
  const worker = readFileSync(new URL('./worker.js', import.meta.url), 'utf8')
  writeFileSync(join(dir, 'sw.js'), worker.replace('new Map(FILES)', () => `new Map(${JSON.stringify(files)})`))
  return files.length
}
export function offline(): Plugin {
  let dir = ''
  return {
    name: 'offline',
    apply: 'build',
    configResolved: (c) => void (dir = join(c.root, c.build.outDir)),
    closeBundle: () => void seal(dir),
  }
}
