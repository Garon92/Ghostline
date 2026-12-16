import { actorOf, board, witness } from './pulse.ts'
import type { Bot, Game, Style } from './game.ts'
import { log } from './rivals.ts'
import { admit } from './depth.ts'

export const gifts: Record<Style, string> = {
  Těžař: 'Přidá 25 s běžící těžbě.',
  Kurýr: 'Přinese záchranný signál do Propasti.',
  Lovec: 'Získá pro tebe 30 REP.',
  Strážce: 'Zajistí štít na dalších 40 s.',
  Makléř: 'Uloží $500 do Centrálu.',
  Stín: 'Odvede pozornost a odstraní až 30 % stopy.',
  Archivář: 'Posune výzkum v laboratoři i na univerzitě o 15 s.',
  Duelant: 'Zajistí jednu laskavost u svého soupeře.',
}
type Pair = { id: number; a: string; b: string; why: string }
type Partnership = { agent: string; other: string; ties: number; payments: number; received: string }
export type Echoes = {
  ticket?: Pair
  active?: Partnership
  next: number
  sequence: number
  backed: Record<string, number>
  history: { who: string; why: string }[]
}

function participants(g: Game, turn: number) {
  const l = g.life!
  const p = g.pulse
  if (p?.moves && turn % 2 === 0) {
    const c = board(p)
    const pair = c.crew.find(
      (w) =>
        p.rifts[w] && c.crew.includes(p.rifts[w]) && actorOf(g, p.rifts[w]).style !== actorOf(g, w).style,
    )
    if (pair) {
      const x = actorOf(g, pair),
        y = actorOf(g, p.rifts[pair])
      const site = c.links.find((l) => l.partner === x.id || l.partner === y.id)
      const where = site ? g.targets.find((t) => t.id === site.site)?.name : ''
      return {
        a: x.id,
        b: y.id,
        why:
          x.name +
          ' a ' +
          y.name +
          ' si sem přinesli svůj spor ze sítě' +
          (where ? ' · ' + where : '') +
          '. Kdo získá tvoji podporu, bude ti krýt záda.',
      }
    }
  }
  const nearest = g.bots.slice().sort((a, b) => Math.abs(a.rep - g.rep) - Math.abs(b.rep - g.rep))[0]
  const archive = l.archive[turn % Math.max(1, l.archive.length)]
  const opponent = g.bots.find((b) => b.id === g.lastDuel?.botId)
  const leader = g.bots.reduce((a, b) => (a.rep > b.rep ? a : b))
  const pool: [string, string][] = []
  const known = g.bots.filter((b) => l.favors[b.id])
  const lot = g.auction?.archive.find((a) => a.winner.startsWith('bot-'))
  if (archive)
    pool.push([
      archive.caller,
      'Znovu se ozval hlas z vysílání. Od poslední volby se v ulicích začalo mluvit o tvém jménu.',
    ])
  if (opponent)
    pool.push([opponent.id, 'Váš poslední souboj skončil. Jeden z diváků nahrál vaše tahy a poslal je dál.'])
  if (lot)
    pool.push([
      lot.winner,
      'Po posledních příhozech se v dražebním sále někdo začal vyptávat na tvoji sbírku.',
    ])
  if (g.clans?.team.length)
    pool.push([
      g.clans.team[turn % g.clans.team.length],
      'Někdo z tvého týmu si v zadní místnosti domluvil schůzku s konkurencí.',
    ])
  if (known.length)
    pool.push([
      known[turn % known.length].id,
      'Tvůj kontakt vrací starý dluh. Nechává ti vzkaz na záznamníku.',
    ])
  const site = g.targets.filter((t) => t.witness).sort((a, b) => (b.lastVisit ?? 0) - (a.lastVisit ?? 0))[0]
  if (site?.witness)
    pool.push([
      site.witness,
      'Ve výpisu ze serveru ' + site.name + ' zůstalo jméno. Někdo hledá člověka, kterému může věřit.',
    ])
  pool.push([
    nearest.id,
    'Na stejné příčce žebříčku není dost místa. Nejbližší soupeř navrhuje společný postup.',
  ])
  pool.push([leader.id, 'Nejvýš postavený hacker ve městě uvolnil místo u svého stolu.'])
  const [a, why] = pool[turn % pool.length]
  const actor = g.bots.find((b) => b.id === a)!
  const alternatives = g.bots
    .filter((b) => b.id !== a && b.style !== actor.style)
    .sort((a, b) => b.grudge - a.grudge || a.rep - b.rep)
  const b = alternatives[(turn * 11 + g.life!.round) % alternatives.length]
  return { a, b: b.id, why }
}

export function inviteEcho(g: Game) {
  if (!g.life || g.echoes) return 'Otevři vysílání a odpověz na první zprávu.'
  g.echoes = { sequence: 0, next: 0, backed: {}, history: [] }
  tickEcho(g)
  return null
}
export function tickEcho(g: Game) {
  const e = g.echoes
  if (!e || !g.life || e.ticket || e.next > g.time) return
  e.ticket = { ...participants(g, e.sequence), id: ++e.sequence }
}
export function back(g: Game, id: number, who: string) {
  const e = g.echoes,
    q = e?.ticket,
    l = g.life
  if (!e || !q || !l || id !== q.id || ![q.a, q.b, ''].includes(who)) return 'Jednání už skončilo.'
  if (who) {
    const b = g.bots.find((b) => b.id === who)!
    e.backed[who] = (e.backed[who] ?? 0) + 1
    e.active = {
      agent: who,
      other: who === q.a ? q.b : q.a,
      ties: Math.min(3, e.backed[who]),
      payments: 0,
      received: '',
    }
    witness(g, b.id, 'pact', 'Zadní místnost')
    b.grudge = 0
    if (g.threat?.botId === who) g.threat = null
    e.history.unshift({ who, why: q.why })
    e.history.length = Math.min(12, e.history.length)
    log(g, 'info', b.name + ' přebírá spojení. ' + gifts[b.style])
  }
  delete e.ticket
  e.next = g.time + 90
  return null
}
export function share(g: Game, b: Bot) {
  const a = g.echoes?.active,
    l = g.life
  if (!a || !l || a.agent !== b.id) return
  // The agent keeps acting on their own schedule. Funding a capable rival
  // also accelerates their climb up the same leaderboard as the player.
  b.rep += 15
  a.payments++
  let result = gifts[b.style]
  switch (b.style) {
    case 'Těžař':
      for (const t of g.targets) if (t.linkUntil > g.time) t.linkUntil += 25
      break
    case 'Kurýr':
      admit(g)
      break
    case 'Lovec':
      g.rep += 30
      break
    case 'Strážce':
      g.shieldUntil = Math.max(g.time, g.shieldUntil) + 40
      break
    case 'Makléř':
      g.bank += 500
      break
    case 'Stín':
      g.trace = Math.max(0, g.trace - 30)
      break
    case 'Archivář':
      if (g.lab?.project) g.lab.project.until = Math.max(g.time + 1, g.lab.project.until - 15)
      if (g.drive?.project) g.drive.project.end = Math.max(g.time + 1, g.drive.project.end - 15)
      break
    case 'Duelant':
      l.favors[a.other] = Math.min(5, (l.favors[a.other] ?? 0) + 1)
      break
  }
  if (a.ties > 1) {
    g.rep += 10 * (a.ties - 1)
    result += ' +' + 10 * (a.ties - 1) + ' REP za věrnost.'
  }
  a.received = result
}
