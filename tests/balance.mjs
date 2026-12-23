// How often a careful bot finishes the ride. Slow on purpose, it plays every move of every dive.
// npm run balance -- [rides for each character] [closure] [characters]   e.g. npm run balance -- 40 5 zero,koi
import { ride } from '../src/core/bot.ts'
import { WHO, people } from '../src/core/meta.ts'
import { newRun, score } from '../src/core/run.ts'

const rides = Number(process.argv[2] ?? 12)
const hard = Number(process.argv[3] ?? 0)
const cast = process.argv[4]?.split(',') ?? WHO
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)
const percent = (x) => `${Math.round(x * 100)} %`.padStart(7)
const kinds = { server: 'server', elita: 'hacker', boss: 'konečná' }

console.log(`Výluka ${hard}, ${rides} jízd s každou postavou\n`)
console.log('postava   linka A  linka B      cíl   skóre  vzpomínky  programy  moduly')
const dives = []
for (const who of cast) {
  const rows = Array.from({ length: rides }, (_, i) => ride(newRun({ seed: (i + 1) * 104729 + who.length, who, hard })))
  const past = (n) => rows.filter((x) => x.run.stats.bosses.length >= n).length / rides
  const by = (f) => mean(rows.map((x) => f(x.run))).toFixed(0)
  console.log(
    people[who].name.padEnd(9),
    percent(past(1)),
    percent(past(2)),
    percent(past(3)),
    by(score).padStart(7),
    by((r) => r.memories).padStart(10),
    by((r) => r.deck.length).padStart(9),
    by((r) => r.mods.length).padStart(7),
  )
  dives.push(...rows.flatMap((x) => x.log))
}
console.log('\nponor             kolik   stopa navíc   tahů   nepřežito   útěk')
for (const act of [1, 2, 3])
  for (const k of Object.keys(kinds)) {
    const list = dives.filter((x) => x.act === act && x.k === k)
    if (!list.length) continue
    const share = (result) => percent(list.filter((x) => x.result === result).length / list.length)
    console.log(
      `${'ABC'[act - 1]} ${kinds[k]}`.padEnd(14),
      String(list.length).padStart(8),
      `${mean(list.map((x) => x.stopa - x.before)).toFixed(0)} %`.padStart(13),
      mean(list.map((x) => x.turns)).toFixed(1).padStart(6),
      share('odhalen').padStart(11),
      share('utek').padStart(6),
    )
  }
