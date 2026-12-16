import type { Game, Op, Specialty, Target } from './game.ts'
import { log } from './rivals.ts'

type Stat = 'duration' | 'money' | 'heat' | 'rep'
type Program = {
  name: string
  scope: string
  op?: Op
  bonus: Stat
  base: number
  gain: number
  penalty: 'heat' | 'duration'
}

export const programs: Record<Specialty, Program> = {
  Rozcestník: {
    name: 'Skok',
    scope: 'Průnik',
    op: 'breach',
    bonus: 'duration',
    base: 18,
    gain: 6,
    penalty: 'heat',
  },
  Úkryt: {
    name: 'Samet',
    scope: 'Kromě mazání a štítu',
    bonus: 'heat',
    base: 14,
    gain: 4,
    penalty: 'duration',
  },
  Archiv: {
    name: 'Svitek',
    scope: 'Stažení dat',
    op: 'download',
    bonus: 'money',
    base: 20,
    gain: 7,
    penalty: 'heat',
  },
  Trezor: {
    name: 'Karát',
    scope: 'Výběr trezoru',
    op: 'drain',
    bonus: 'money',
    base: 18,
    gain: 6,
    penalty: 'duration',
  },
  Těžba: {
    name: 'Rotor',
    scope: 'Spuštění těžby',
    op: 'link',
    bonus: 'duration',
    base: 26,
    gain: 8,
    penalty: 'heat',
  },
  Prestiž: { name: 'Maják', scope: 'Kromě mazání a štítu', bonus: 'rep', base: 20, gain: 6, penalty: 'heat' },
}
export const families = Object.keys(programs) as Specialty[]
export const editions = {
  mini: { name: 'Mini', size: 2, boost: 0, penalty: 20 },
  calm: { name: 'Klid', size: 3, boost: 0, penalty: 10 },
  peak: { name: 'Max', size: 4, boost: 6, penalty: 20 },
}
export type DriveFile = {
  id: string
  source: string
  family: Specialty
  edition: keyof typeof editions
  version: number
  archived: boolean
  installed: boolean
}
export const studies = {
  twin: { title: 'Dvojí jádro', pair: [], cost: 1150, seconds: 20 },
  shadow: { title: 'Neviditelné město', pair: ['Rozcestník', 'Úkryt'], cost: 5200, seconds: 45 },
  gold: { title: 'Zlatý řez', pair: ['Archiv', 'Trezor'], cost: 6800, seconds: 55 },
  dawn: { title: 'Umělý úsvit', pair: ['Těžba', 'Prestiž'], cost: 8400, seconds: 65 },
} as const
export type Study = keyof typeof studies
export const subjects = Object.keys(studies) as Study[]
type Project = { start: number; end: number } & (
  { kind: 'merge'; base: string; donor: string } | { kind: 'study'; key: Study }
)
export type DriveState = {
  files: DriveFile[]
  expansion: number
  studies: Study[]
  project?: Project
}
export const expansionCosts = [900, 3800, 11500]
export const capacity = (g: Game, archive = false) => (archive ? 8 : 10) + 4 * (g.drive?.expansion ?? 0)
export const size = (file: DriveFile) => editions[file.edition].size + file.version - 1
export const used = (g: Game, archive = false) =>
  g.drive?.files.reduce((n, f) => n + (archive === f.archived ? size(f) : 0), 0) ?? 0
export const driveSlots = (g: Game) =>
  !g.drive?.studies.includes('twin') ? 1 : g.drive.studies.length === subjects.length ? 3 : 2
export const fileName = (f: DriveFile) =>
  programs[f.family].name + ' v' + f.version + ' · ' + editions[f.edition].name
function drive(g: Game): DriveState {
  return (g.drive ??= { files: [], expansion: 0, studies: [] })
}

// The edition derives solely from the immutable server ID. Reading the
// catalogue never samples the simulation's mutable seed, even on a legacy save.
export function findFile(t: Target): DriveFile {
  let hash = 2166136261
  for (const c of t.id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
  const edition = (['mini', 'calm', 'peak'] as const)[(hash >>> 0) % 3]
  return {
    id: t.id,
    source: t.name,
    family: t.specialty,
    edition,
    version: 1 + Math.floor((t.level - 1) / 3),
    archived: false,
    installed: false,
  }
}
export function fileLock(g: Game, t: Target, via: 'server' | 'parcel' = 'server') {
  if (t.bot) return 'Tady žádný soubor není.'
  if (g.drive?.files.some((f) => f.id === t.id)) return 'Kopii už máš.'
  if (via === 'server' && t.accessUntil <= g.time) return 'Nejdřív získej přístup.'
  if (used(g) + size(findFile(t)) > capacity(g)) return 'Na disku není místo.'
  return null
}
export function takeFile(g: Game, id: string, via: 'server' | 'parcel' = 'server') {
  const t = g.targets.find((t) => t.id === id)
  if (!t) return 'Server neexistuje.'
  const reason = fileLock(g, t, via)
  if (reason) return reason
  const d = drive(g)
  const file = findFile(t)
  d.files.push(file)
  log(g, 'success', fileName(file) + ' · uloženo ze serveru ' + t.name + '.')
  return null
}
export function expandDrive(g: Game) {
  const cost = expansionCosts[g.drive?.expansion ?? 0]
  if (!cost) return 'Úložiště má nejvyšší kapacitu.'
  if (g.money < cost) return 'Na rozšíření chybí peníze.'
  g.money -= cost
  drive(g).expansion++
  log(g, 'info', 'Disk i archiv rozšířeny o 4 bloky. −$' + cost + '.')
  return null
}

type Change = 'install' | 'move' | 'remove'
function reserved(g: Game, f: DriveFile) {
  const project = g.drive?.project
  return project?.kind === 'merge' && (project.base === f.id || project.donor === f.id)
}
export function fileIssue(g: Game, f: DriveFile, change: Change) {
  if (reserved(g, f)) return 'Soubor upravuje univerzita.'
  if (change === 'install') {
    if (g.tasks.length) return 'Počkej na konec procesů.'
    if (f.archived) return 'Nejdřív vrať soubor na disk.'
    if (f.installed) return null
    const active = g.drive?.files.filter((x) => x.installed) ?? []
    if (active.some((x) => x.family === f.family)) return 'Odpoj druhou verzi programu.'
    if (active.length >= driveSlots(g)) return 'Odpoj jiný program.'
  } else {
    if (f.installed) return 'Nejdřív odpoj program.'
    if (change === 'move' && used(g, !f.archived) + size(f) > capacity(g, !f.archived))
      return f.archived ? 'Na disku není místo.' : 'Archiv je plný.'
  }
  return null
}
export function editFile(g: Game, id: string, change: Change) {
  const f = g.drive?.files.find((x) => x.id === id)
  if (!f || !['install', 'move', 'remove'].includes(change)) return 'Soubor nebo akce neexistuje.'
  const reason = fileIssue(g, f, change)
  if (reason) return reason
  if (change === 'install') f.installed = !f.installed
  else if (change === 'move') f.archived = !f.archived
  else g.drive!.files.splice(g.drive!.files.indexOf(f), 1)
  const action =
    change === 'install'
      ? f.installed
        ? 'zapojen'
        : 'odpojen'
      : change === 'remove'
        ? 'smazán'
        : f.archived
          ? 'v archivu'
          : 'na disku'
  log(g, 'info', fileName(f) + ' · ' + action + '.')
  return null
}

export const fusion = [
  { cost: 360, seconds: 12, license: 800 },
  { cost: 1450, seconds: 25, license: 2800 },
  { cost: 4400, seconds: 40, license: 7900 },
]
// An official copy skips the second server and the research queue. A new
// version takes one additional block, with no consumed donor to free space.
export function licenseIssue(g: Game, f: DriveFile) {
  const quote = fusion[f.version - 1]
  if (!quote) return 'Nejvyšší verze.'
  const lock = fileIssue(g, f, 'remove')
  if (lock) return lock
  if (f.archived) return 'Nejdřív vrať soubor na disk.'
  if (used(g) >= capacity(g)) return 'Pro licenci uvolni jeden blok na disku.'
  if (g.money < quote.license) return 'Na licenci chybí $' + (quote.license - g.money) + '.'
  return null
}
export function license(g: Game, id: string) {
  const f = g.drive?.files.find((file) => file.id === id)
  if (!f) return 'Soubor neexistuje.'
  const issue = licenseIssue(g, f)
  if (issue) return issue
  const cost = fusion[f.version - 1].license
  g.money -= cost
  f.version++
  log(g, 'success', 'Univerzitní licence · ' + fileName(f) + ' na disku. −$' + cost + '.')
  return null
}
export function mergeIssue(g: Game, base?: DriveFile, donor?: DriveFile) {
  if (g.drive?.project) return 'Univerzita už pracuje na jiném projektu.'
  if (
    !base ||
    !donor ||
    base.id === donor.id ||
    base.version !== donor.version ||
    base.family !== donor.family
  )
    return 'Potřebuješ dvě různé kopie téhož programu ve stejné verzi.'
  if (base.archived || donor.archived) return 'Vrať obě kopie na disk.'
  if (base.installed || donor.installed) return 'Nejdřív odpoj oba programy.'
  const quote = fusion[base.version - 1]
  if (!quote) return 'Program už má nejvyšší verzi.'
  if (g.money < quote.cost) return 'Na sloučení chybí peníze.'
  return null
}
export function merge(g: Game, id: string, other: string) {
  const d = g.drive
  const base = d?.files.find((f) => f.id === id),
    donor = d?.files.find((f) => f.id === other)
  if (!d || !base || !donor) return 'Chybí soubor.'
  const reason = mergeIssue(g, base, donor)
  if (reason) return reason
  const quote = fusion[base.version - 1]
  g.money -= quote.cost
  d.project = { kind: 'merge', base: id, donor: other, start: g.time, end: Math.ceil(g.time + quote.seconds) }
  log(
    g,
    'info',
    'Univerzita · sloučení programu ' + programs[base.family].name + ' začalo. −$' + quote.cost + '.',
  )
  return null
}
export function meets(g: Game, key: Study) {
  const files = g.drive?.files.filter((f) => !f.archived) ?? []
  if (key === 'twin') return new Set(files.map((f) => f.family)).size >= 2
  return (
    studies[key].pair.every((family) => files.some((f) => f.family === family && f.version >= 3)) &&
    files.some((f) => f.version === 4 && (studies[key].pair as readonly Specialty[]).includes(f.family))
  )
}
export function studyIssue(g: Game, key: Study) {
  if (!Object.hasOwn(studies, key)) return 'Neznámý obor.'
  if (g.drive?.studies.includes(key)) return 'Výzkum už je hotový.'
  if (g.drive?.project) return 'Univerzita už pracuje na jiném projektu.'
  if (key !== 'twin' && !g.drive?.studies.includes('twin')) return 'Nejdřív dokonči Dvojí jádro.'
  if (!meets(g, key))
    return key === 'twin'
      ? 'Na disk ulož dva různé programy.'
      : 'Na disku musí být oba programy alespoň v3, jeden z nich v4.'
  if (g.money < studies[key].cost) return 'Na výzkum chybí peníze.'
  return null
}
export function study(g: Game, key: Study) {
  const reason = studyIssue(g, key)
  if (reason) return reason
  const { cost, seconds, title } = studies[key]
  g.money -= cost
  drive(g).project = { kind: 'study', key, start: g.time, end: Math.ceil(g.time + seconds) }
  log(g, 'info', 'Univerzita · zahájen výzkum ' + title + '. −$' + cost + '.')
  return null
}
export function tickDrive(g: Game) {
  const d = g.drive,
    p = d?.project
  if (!d || !p || g.time < p.end) return
  delete d.project
  if (p.kind === 'study') {
    d.studies.push(p.key)
    log(
      g,
      'success',
      'Univerzita · ' +
        studies[p.key].title +
        ' dokončeno.' +
        (driveSlots(g) === 3 ? ' Třetí slot je otevřený.' : ''),
    )
  } else {
    const f = d.files.find((x) => x.id === p.base)
    const donor = d.files.findIndex((x) => x.id === p.donor)
    if (!f || donor === -1) return
    // A donor uses at least two blocks, while the output grows by one.
    d.files.splice(donor, 1)
    f.version++
    log(g, 'success', 'Univerzita · nová verze ' + fileName(f) + ' je na disku.')
  }
}

export function paired(g: Game, file: DriveFile) {
  if (!file.installed || file.version < 3) return false
  const d = g.drive
  return (
    d?.studies.some((key) => {
      const pair: readonly Specialty[] = studies[key].pair
      return (
        pair.includes(file.family) &&
        pair.every((family) => d.files.some((f) => f.installed && f.family === family && f.version >= 3))
      )
    }) ?? false
  )
}
export function effect(file: DriveFile) {
  const program = programs[file.family]
  const edition = editions[file.edition]
  const bonus = program.base + program.gain * (file.version - 1) + edition.boost
  return { ...program, bonusPercent: bonus, penaltyPercent: edition.penalty }
}
const neutral = { duration: 1, heat: 1, money: 1, rep: 1 }
export function driveMods(g: Game, t: Target, op: Op) {
  if (!g.drive || t.bot || op === 'erase' || op === 'shield') return neutral
  const mods = { ...neutral }
  for (const file of g.drive.files) {
    if (!file.installed) continue
    const program = programs[file.family]
    if (program.op && program.op !== op) continue
    const { bonus, bonusPercent, penalty, penaltyPercent } = effect(file)
    const sign = bonus === 'duration' || bonus === 'heat' ? -1 : 1
    mods[bonus] *= 1 + (sign * bonusPercent) / 100
    if (!paired(g, file)) mods[penalty] *= 1 + penaltyPercent / 100
  }
  return mods
}
