// Runs all browser checks one after another. A failure of one of them does not hide the others.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const failed = ['screens', 'journey', 'ride', 'offline'].filter((name) => {
  console.log(`\n— ${name}`)
  const path = fileURLToPath(new URL(`./${name}.mjs`, import.meta.url))
  return spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', path], { stdio: 'inherit' }).status !== 0
})
if (failed.length) console.log(`\nFailed: ${failed.join(', ')}`)
process.exit(failed.length ? 1 : 0)
