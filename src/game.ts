export type UpgradeId = 'cpu' | 'ram' | 'network' | 'decoder' | 'firewall' | 'cloak'
export type Op = 'breach' | 'download' | 'drain' | 'link' | 'erase' | 'shield'
export type Tone = 'info' | 'success' | 'warning' | 'danger'
export interface LogEntry {
  id: number
  time: number
  text: string
  tone: Tone
}
export interface Target {
  id: string
  name: string
  ip: string
  description: string
  level: number
  /** Absolute times in game seconds; access ends, vault restocks, passive income ends. */
  accessUntil: number
  refillAt: number
  linkUntil: number
  loot: number
  bot: boolean
  traced: boolean
  downloaded: boolean
}
export interface Bot {
  id: string
  name: string
  style: string
  rep: number
  money: number
  power: number
  nextAt: number
  grudge: number
  defeated: boolean
  retryAt: number
}
export interface Duel {
  botId: string
  until: number
  steps: Op[]
  progress: number
}
export interface DuelOffer {
  disabled: string | null
  steps: Op[]
  duration: number
  rep: number
}
export interface Threat {
  botId: string
  at: number
  power: number
}
export interface Task {
  id: number
  op: Op
  targetId: string
  title: string
  start: number
  end: number
}
export interface Mission {
  id: number
  title: string
  description: string
  targetId: string
  money: number
  rep: number
  steps: Op[]
  progress: number
}
export interface Game {
  version: 1
  seed: number
  serial: number
  time: number
  name: string
  ip: string
  money: number
  bank: number
  rep: number
  trace: number
  upgrades: Record<UpgradeId, number>
  bots: Bot[]
  targets: Target[]
  tasks: Task[]
  missions: Mission[]
  logs: LogEntry[]
  completed: number
  breaches: number
  shieldUntil: number
  threat: Threat | null
  duel: Duel | null
  wonAt: number | null
}
export interface Action {
  op: Op
  targetId: string
  title: string
  description: string
  duration: number
  trace: number
  disabled: string | null
}
export interface Upgrade {
  id: UpgradeId
  kind: 'hardware' | 'software'
  title: string
  description: string
  level: number
  max: number
  cost: number
  current: string
  next: string
  disabled: string | null
}
export interface Rank {
  id: string
  name: string
  rep: number
  rank: number
}
export const GOAL = 10000
const ACCESS = 90
const REFILL = 120
const LINK = 120
const SHIELD = 30
const PLAYER = 'player'
const timestamp = (seconds: number) => Math.round(seconds * 1e6) / 1e6
const botLoot = (power: number) => 100 + power * 220
const repCap = (power: number) => 7200 + power * 900

/** Only this seed drives the simulation. Saving the state also saves all future rolls. */
function roll(g: Game, n: number): number {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0
  return Math.floor((g.seed / 4294967296) * n)
}

function log(g: Game, tone: Tone, text: string) {
  g.logs.unshift({ id: ++g.serial, time: g.time, text, tone })
  if (g.logs.length > 120) g.logs.pop()
}

const SERVERS: [string, number, string][] = [
  ['Nexus-01', 1, 'Starý datový uzel na okraji města. Ideální první cíl.'],
  ['Lumen', 1, 'Archiv záznamů městské dopravy.'],
  ['Bitforge', 1, 'Malá směnárna v přístavní čtvrti.'],
  ['Arclight', 2, 'Rozvodna, která drží při životě noční tržiště.'],
  ['Silo-7', 2, 'Zapomenutá záloha výzkumné divize.'],
  ['Mirage', 2, 'Nezávislé studio vysílající pod falešným jménem.'],
  ['Helix', 3, 'Laboratoř, jejíž výzkum někdo vymazal z registru.'],
  ['Monolith', 3, 'Výpočetní centrum v hlubinách podzemní dráhy.'],
  ['Parallax', 4, 'Řídicí uzel orbitálních reklamních panelů.'],
  ['Strata', 4, 'Centrála obchodníků se syntetickými vzpomínkami.'],
  ['Oracle-9', 5, 'Predikční síť, která každé ráno určuje ceny ve městě.'],
  ['Zenith', 6, 'Nejstřeženější uzel města. Sem se dostane jen špička.'],
]

const RIVALS: [string, number, string, number][] = [
  ['Koi', 1, 'Těžař', 60],
  ['Sparrow', 1, 'Kurýr', 165],
  ['Blitz', 2, 'Lovec', 385],
  ['Echo', 2, 'Kurýr', 610],
  ['Drift', 3, 'Těžař', 1080],
  ['Vanta', 3, 'Lovec', 1520],
  ['Rook', 4, 'Těžař', 2130],
  ['Nyx', 4, 'Lovec', 2750],
  ['Proxy', 5, 'Kurýr', 3480],
  ['Hexborn', 5, 'Těžař', 4020],
  ['Cipher', 6, 'Lovec', 5160],
  ['Spectre', 6, 'Kurýr', 6280],
]

function node(id: string, name: string, level: number, ip: string, description: string, bot = false): Target {
  return {
    id,
    name,
    ip,
    level,
    description,
    bot,
    accessUntil: 0,
    refillAt: 0,
    linkUntil: 0,
    loot: bot ? botLoot(level) : 100 + level * 130,
    traced: false,
    downloaded: false,
  }
}

export function newGame(seed = Date.now()): Game {
  const g: Game = {
    version: 1,
    seed: seed >>> 0,
    serial: 0,
    time: 0,
    name: 'Zero',
    ip: '10.0.0.42',
    money: 1250,
    bank: 0,
    rep: 0,
    trace: 0,
    upgrades: { cpu: 1, ram: 1, network: 1, decoder: 1, firewall: 1, cloak: 1 },
    bots: [],
    targets: [],
    tasks: [],
    missions: [],
    logs: [],
    completed: 0,
    breaches: 0,
    shieldUntil: 0,
    threat: null,
    duel: null,
    wonAt: null,
  }
  SERVERS.forEach(([name, level, description], i) => {
    g.targets.push(node(`node-${i + 1}`, name, level, `10.24.${level}.${11 + i * 7}`, description))
  })
  RIVALS.forEach(([name, power, style, rep], i) => {
    const id = `bot-${i + 1}`
    const styleText =
      style === 'Lovec'
        ? 'Často útočí na soupeře.'
        : style === 'Kurýr'
          ? 'Rychle získává reputaci.'
          : 'Hromadí peníze z těžby.'
    g.targets.push(node(id, name, power, `10.72.${power}.${200 - i * 13}`, styleText, true))
    g.bots.push({
      id,
      name,
      style,
      rep,
      money: power * 1200,
      power,
      nextAt: 10 + i * 4 + roll(g, 9),
      grudge: 0,
      defeated: false,
      retryAt: 0,
    })
  })
  g.missions.push(
    {
      id: ++g.serial,
      title: 'První průnik',
      description: 'Získej přístup k serveru Nexus‑01 a ukaž, co umíš.',
      targetId: 'node-1',
      money: 500,
      rep: 100,
      steps: ['breach'],
      progress: 0,
    },
    {
      id: ++g.serial,
      title: 'Ztracený archiv',
      description: 'Pronikni do uzlu Lumen a stáhni ztracené záznamy.',
      targetId: 'node-2',
      money: 720,
      rep: 115,
      steps: ['breach', 'download'],
      progress: 0,
    },
    {
      id: ++g.serial,
      title: 'Černý rozpočet',
      description: 'Získej přístup do směnárny Bitforge a vyber její trezor.',
      targetId: 'node-3',
      money: 640,
      rep: 95,
      steps: ['breach', 'drain'],
      progress: 0,
    },
  )
  log(g, 'info', 'Připojeno k síti Ghostline.')
  log(g, 'success', 'Ochrana systému je aktivní.')
  log(g, 'info', 'K dispozici jsou 3 nové mise.')
  return g
}

export function ranking(g: Game): Rank[] {
  // Equal scores keep the incumbent ahead. Winning requires overtaking every rival.
  return [...g.bots.map(({ id, name, rep }) => ({ id, name, rep })), { id: PLAYER, name: g.name, rep: g.rep }]
    .sort((a, b) => b.rep - a.rep)
    .map((r, i) => ({ ...r, rank: i + 1 }))
}

export function slots(g: Game): number {
  return g.upgrades.ram + 1
}

interface Component {
  id: UpgradeId
  kind: Upgrade['kind']
  title: string
  description: string
  costs: number[]
  value: (level: number) => string
}
const speed = (level: number) => 100 + (level - 1) * 20
const concealment = (level: number) => (level - 1) * 8
const gear: Component[] = [
  {
    id: 'cpu',
    kind: 'hardware',
    title: 'Procesor',
    description: 'Zrychlí průniky, výběr z trezoru a mazání stop.',
    costs: [650, 2000, 6200, 15000, 38000],
    value: (lv) => speed(lv) + ' %',
  },
  {
    id: 'ram',
    kind: 'hardware',
    title: 'Operační paměť',
    description: 'Zvýší počet souběžných procesů.',
    costs: [2400, 10000],
    value: (lv) => String(lv + 1),
  },
  {
    id: 'network',
    kind: 'hardware',
    title: 'Síťová karta',
    description: 'Urychlí stahování dat a spuštění těžby.',
    costs: [550, 1700, 5200, 13000, 32000],
    value: (lv) => speed(lv) + ' %',
  },
  {
    id: 'decoder',
    kind: 'software',
    title: 'Dekodér',
    description: 'Odemkne servery vyšší úrovně a lukrativnější mise.',
    costs: [850, 3500, 10000, 22500, 43500],
    value: (lv) => 'Lv. ' + lv,
  },
  {
    id: 'firewall',
    kind: 'software',
    title: 'Firewall',
    description: 'Zastaví útoky stejné nebo nižší síly i bez štítu.',
    costs: [700, 1800, 5000, 12000, 25000],
    value: (lv) => 'Lv. ' + lv,
  },
  {
    id: 'cloak',
    kind: 'software',
    title: 'Maskování',
    description: 'Sníží nárůst stopy při všech operacích na síti.',
    costs: [650, 1900, 5800, 14000, 29000],
    value: (lv) => (lv === 1 ? '' : '−') + concealment(lv) + ' %',
  },
]
export function upgrades(g: Game): Upgrade[] {
  return gear.map(({ id, kind, title, description, value, costs }) => {
    const level = g.upgrades[id]
    const max = costs.length + 1
    const cost = costs[level - 1] ?? 0
    const disabled = level === max ? 'Nejvyšší úroveň' : cost > g.money ? `Chybí $${cost - g.money}` : null
    return {
      id,
      kind,
      title,
      description,
      level,
      max,
      cost,
      current: value(level),
      next: level < max ? value(level + 1) : '—',
      disabled,
    }
  })
}

export function buy(g: Game, id: UpgradeId): string | null {
  const upgrade = upgrades(g).find((u) => u.id === id)
  if (!upgrade) return 'Neznámé vylepšení.'
  if (upgrade.disabled) return upgrade.disabled
  g.money -= upgrade.cost
  g.upgrades[id]++
  log(g, 'success', `${upgrade.title} má nyní úroveň ${upgrade.level + 1} (−$${upgrade.cost}).`)
  return null
}

function transfer(g: Game, amount: number, from: 'bank' | 'money', to: 'bank' | 'money') {
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'Zadej kladnou celou částku.'
  if (amount > g[from]) return 'Nedostatek peněz.'
  g[from] -= amount
  g[to] += amount
  log(g, 'info', (to === 'bank' ? 'Vklad do banky' : 'Výběr z banky') + ` · $${amount}`)
  return null
}
export function deposit(g: Game, amount: number): string | null {
  return transfer(g, amount, 'money', 'bank')
}
export function withdraw(g: Game, amount: number): string | null {
  return transfer(g, amount, 'bank', 'money')
}
export function rename(g: Game, name: string): string | null {
  const alias = name.trim().normalize('NFC')
  if (!/^[\p{L}\p{N}._-]{2,16}$/u.test(alias)) return 'Použij 2 až 16 písmen, číslic nebo znaků ._-'
  if (g.bots.some((b) => b.name.toLowerCase() === alias.toLowerCase()))
    return 'Tuto přezdívku už používá soupeř.'
  g.name = alias
  return null
}

const titles: Record<Op, string> = {
  breach: 'Proniknout',
  download: 'Stáhnout data',
  drain: 'Vybrat trezor',
  link: 'Spustit těžbu',
  erase: 'Smazat stopy',
  shield: 'Aktivovat štít',
}
const downloadValue = (t: Target) => 80 * t.level
const income = (t: Target) => 2 * t.level
const remaining = (g: Game, until: number) => Math.ceil(until - g.time) + ' s'
const full = (g: Game) => (g.tasks.length >= slots(g) ? 'Není místo pro další proces.' : null)

export function shield(g: Game): Action {
  const active = g.shieldUntil > (g.threat?.at ?? g.time)
  const disabled = active
    ? 'Štít je už aktivní.'
    : g.tasks.some((p) => p.op === 'shield')
      ? 'Štít se aktivuje.'
      : full(g)
  return {
    op: 'shield',
    title: titles.shield,
    targetId: PLAYER,
    duration: 4,
    trace: 0,
    disabled,
    description: `Zablokuje útoky všech soupeřů na ${SHIELD} s.`,
  }
}

export function actions(g: Game, targetId: string): Action[] {
  const t = g.targets.find((t) => t.id === targetId)
  if (!t) return []
  const lv = t.level
  const access = t.accessUntil > g.time
  const locked = g.upgrades.decoder < lv ? `Vyžaduje dekodér úrovně ${lv}.` : null
  const busy = g.tasks.some((p) => p.targetId === t.id) ? 'Na cíli už běží proces.' : full(g)
  const open = !access ? 'Nejprve získej přístup.' : null
  function action(op: Op, description: string, seconds: number, heat: number, reason: string | null): Action {
    const device = op === 'download' || op === 'link' ? 'network' : 'cpu'
    const duration = Math.ceil((seconds * 100) / speed(g.upgrades[device]))
    const trace = heat < 0 ? heat : Math.ceil((heat * (100 - concealment(g.upgrades.cloak))) / 100)
    return {
      op,
      targetId,
      title: titles[op],
      description,
      duration,
      trace,
      disabled: locked || busy || reason,
    }
  }
  return [
    action(
      'breach',
      `Získáš přístup na ${ACCESS} s.`,
      3 + lv * 3,
      10 + lv,
      access ? 'Přístup je aktivní.' : null,
    ),
    action(
      'download',
      `Prodej dat ti vydělá $${downloadValue(t)}.`,
      5 + lv * 4,
      9 + lv,
      open || (t.downloaded ? 'Data už máš. Potřebuješ nový průnik.' : null),
    ),
    action(
      'drain',
      `Převedeš si $${t.loot} z trezoru.`,
      6 + lv * 3,
      16 + lv,
      t.refillAt > g.time ? `Trezor se doplní za ${remaining(g, t.refillAt)}.` : open,
    ),
    action(
      'link',
      `Těžba vynese $${income(t)}/s po dobu ${LINK} s.`,
      11 + lv * 4,
      18 + lv,
      t.linkUntil > g.time ? `Těžba skončí za ${remaining(g, t.linkUntil)}.` : open,
    ),
    action(
      'erase',
      'Sníží stopu a uzavře přístup. Těžba poběží dál.',
      4 + lv,
      -30 - 2 * lv,
      t.traced ? null : 'Na cíli nemáš žádné stopy.',
    ),
  ]
}

export function missionAction(g: Game, mission: Mission): Action {
  const options = actions(g, mission.targetId)
  const op = mission.steps[mission.progress]
  const target = g.targets.find((t) => t.id === mission.targetId)!
  // Access may expire between steps. Reconnecting doesn't reset completed work.
  if (op !== 'erase' && target.accessUntil <= g.time) return options[0]
  return options.find((a) => a.op === op)!
}

export function start(g: Game, op: Op, targetId = PLAYER): string | null {
  const action = op === 'shield' ? shield(g) : actions(g, targetId).find((a) => a.op === op)
  if (!action) return 'Neznámý cíl nebo operace.'
  if (action.disabled) return action.disabled
  g.tasks.push({
    id: ++g.serial,
    op,
    targetId: action.targetId,
    title: action.title,
    start: g.time,
    end: timestamp(g.time + action.duration),
  })
  return null
}

export function cancel(g: Game, taskId: number): string | null {
  const i = g.tasks.findIndex((p) => p.id === taskId)
  if (i < 0) return 'Proces už neběží.'
  const [task] = g.tasks.splice(i, 1)
  log(g, 'info', `Proces „${task.title}“ byl zrušen.`)
  return null
}

const duelReward = (bot: Bot) => Math.min(bot.rep, bot.power * 60)

export function duelOffer(g: Game, botId: string): DuelOffer {
  const bot = g.bots.find((b) => b.id === botId)
  const t = g.targets.find((t) => t.id === botId)
  if (!bot || !t) return { disabled: 'Neznámý soupeř.', steps: [], duration: 0, rep: 0 }

  const main = bot.style === 'Těžař' ? 'link' : bot.style === 'Lovec' ? 'drain' : 'download'
  const steps: Op[] = ['breach', main]
  if (bot.power >= 4) steps.push(main === 'download' ? 'drain' : 'download')
  steps.push('erase')
  const options = actions(g, t.id)
  const duration = steps.reduce((sum, op) => sum + options.find((a) => a.op === op)!.duration + 5, 0)
  const disabled = bot.defeated
    ? 'Tohoto soupeře už jsi porazil.'
    : g.duel
      ? 'Už probíhá jiný souboj.'
      : bot.retryAt > g.time
        ? `Další pokus za ${remaining(g, bot.retryAt)}.`
        : t.accessUntil > g.time
          ? 'Nejprve smaž stopy a ukonči přístup.'
          : options[0].disabled ||
            (steps.includes('drain') && t.refillAt > g.time
              ? `Počkej na doplnění trezoru · ${remaining(g, t.refillAt)}.`
              : null) ||
            (steps.includes('link') && t.linkUntil > g.time
              ? `Počkej na konec těžby · ${remaining(g, t.linkUntil)}.`
              : null)
  return { disabled, steps, duration, rep: duelReward(bot) }
}

export function challenge(g: Game, botId: string): string | null {
  const offer = duelOffer(g, botId)
  if (offer.disabled) return offer.disabled
  const name = g.bots.find((b) => b.id === botId)!.name
  g.duel = { botId, until: timestamp(g.time + offer.duration), steps: offer.steps, progress: 0 }
  log(g, 'info', `Začíná souboj s hráčem ${name}. Limit je ${offer.duration} s.`)
  return null
}

function duelProgress(g: Game, bot: Bot, op: Op) {
  const d = g.duel
  if (!d || d.botId !== bot.id || d.steps[d.progress] !== op) return
  if (++d.progress < d.steps.length) return
  const rep = duelReward(bot)
  g.rep += rep
  bot.rep -= rep
  bot.defeated = true
  g.duel = null
  log(g, 'success', `Souboj vyhrán! ${bot.name} ti přenechává ${rep} REP.`)
}

function expireDuel(g: Game, d: Duel) {
  const bot = g.bots.find((b) => b.id === d.botId)!
  const rep = Math.min(repCap(bot.power) - bot.rep, bot.power * 20)
  bot.rep += rep
  bot.retryAt = timestamp(g.time + 30)
  g.duel = null
  log(g, 'warning', `Čas vypršel. Souboj vyhrává ${bot.name} (+${rep} REP). Odveta za 30 s.`)
}

interface Contract {
  title: string
  steps: Op[]
  brief: (name: string) => string
}
const contracts: Contract[] = [
  { title: 'Soukromá sbírka', steps: ['download'], brief: (n) => `Stáhni soukromou sbírku dat z uzlu ${n}.` },
  { title: 'Opuštěný účet', steps: ['drain'], brief: (n) => `Převeď zůstatek z trezoru na uzlu ${n}.` },
  { title: 'Volný výkon', steps: ['link'], brief: (n) => `Využij výkon uzlu ${n} k těžbě.` },
  {
    title: 'Neviditelný kurýr',
    steps: ['download', 'erase'],
    brief: (n) => `Stáhni data z uzlu ${n} a smaž po sobě stopy.`,
  },
  { title: 'Tichý odběr', steps: ['link', 'erase'], brief: (n) => `Spusť těžbu na uzlu ${n} a smaž stopy.` },
  {
    title: 'Splátka dluhu',
    steps: ['drain', 'erase'],
    brief: (n) => `Vyber trezor na uzlu ${n} a smaž stopy.`,
  },
  {
    title: 'Dvojitý zisk',
    steps: ['download', 'drain'],
    brief: (n) => `Stáhni data z uzlu ${n} a pak vyber trezor.`,
  },
  {
    title: 'Vedlejší příjem',
    steps: ['link', 'download'],
    brief: (n) => `Spusť těžbu na uzlu ${n} a stáhni data.`,
  },
  {
    title: 'Poslední směna',
    steps: ['drain', 'link', 'erase'],
    brief: (n) => `Vyber trezor na uzlu ${n}, spusť těžbu a smaž stopy.`,
  },
  {
    title: 'Čistá práce',
    steps: ['download', 'drain', 'erase'],
    brief: (n) => `Stáhni data z uzlu ${n}, vyber trezor a smaž stopy.`,
  },
]

function newContract(g: Game): Mission {
  const eligible = g.targets.filter(
    (t) => t.level <= g.upgrades.decoder && !g.missions.some((m) => m.targetId === t.id),
  )
  // Favour new targets and high tiers, but let low-level rivals occasionally resurface.
  const fresh = eligible.filter(
    (t) => t.accessUntil <= g.time && !g.tasks.some((task) => task.targetId === t.id),
  )
  const pool = fresh.length ? fresh : eligible
  const choices = pool.filter((t) => t.level >= g.upgrades.decoder - 1)
  const preferred = choices.length && roll(g, 5) ? choices : pool
  const target = preferred[roll(g, preferred.length)]
  const options = contracts.filter(
    (c) =>
      (!c.steps.includes('link') || target.linkUntil <= g.time) &&
      (!c.steps.includes('drain') || target.refillAt <= g.time) &&
      (!c.steps.includes('download') || !target.downloaded || target.accessUntil <= g.time),
  )
  const distinct = options.filter((c) => !g.missions.some((m) => m.title === c.title))
  const templates = distinct.length ? distinct : options
  const template = templates[roll(g, templates.length)] ?? {
    title: 'Anonymní stopa',
    steps: ['erase'] as Op[],
    brief: (n: string) => `Smaž svoji stopu na uzlu ${n}.`,
  }
  const steps: Op[] = target.accessUntil > g.time ? [...template.steps] : ['breach', ...template.steps]
  return {
    id: ++g.serial,
    title: template.title,
    description: template.brief(target.name),
    targetId: target.id,
    steps,
    progress: 0,
    money: target.level * 360 + 140 * steps.length + (target.bot ? 180 : 0),
    rep: target.level * 16 + 17 * steps.length + (target.bot ? 12 : 0),
  }
}

function progress(g: Game, task: Task) {
  const mission = g.missions.find((m) => m.targetId === task.targetId)
  if (!mission || mission.steps[mission.progress] !== task.op) return
  mission.progress++
  if (mission.progress < mission.steps.length) return
  g.completed++
  g.money += mission.money
  g.rep += mission.rep
  log(g, 'success', `Mise „${mission.title}“ splněna. +$${mission.money}, +${mission.rep} REP.`)
  const replacement = newContract(g)
  g.missions.splice(g.missions.indexOf(mission), 1)
  g.missions.push(replacement)
}

function finish(g: Game, task: Task) {
  if (task.op === 'shield') {
    g.shieldUntil = timestamp(g.time + SHIELD)
    log(g, 'success', `Štít je aktivní na ${SHIELD} s.`)
    return
  }
  const t = g.targets.find((t) => t.id === task.targetId)!
  const bot = g.bots.find((b) => b.id === task.targetId)
  const action = actions(g, t.id).find((a) => a.op === task.op)!
  const before = g.trace
  g.trace = Math.max(0, g.trace + action.trace)
  t.traced = task.op !== 'erase'
  switch (task.op) {
    case 'breach':
      g.breaches++
      g.rep += 3 * t.level
      t.accessUntil = timestamp(g.time + ACCESS)
      t.downloaded = false
      log(g, 'success', `${t.name} · přístup získán na ${ACCESS} s. +${3 * t.level} REP.`)
      break
    case 'download':
      g.money += downloadValue(t)
      g.rep += 5 * t.level
      t.downloaded = true
      log(g, 'success', `${t.name} · prodej dat. +$${downloadValue(t)}, +${5 * t.level} REP.`)
      break
    case 'drain':
      t.refillAt = timestamp(g.time + REFILL)
      g.money += t.loot
      if (bot) bot.money -= t.loot
      g.rep += 5 * t.level
      log(g, 'success', `${t.name} · trezor vybrán. +$${t.loot}, +${5 * t.level} REP.`)
      break
    case 'link':
      t.linkUntil = timestamp(g.time + LINK)
      g.rep += 3 * t.level
      log(g, 'success', `${t.name} · těžba +$${income(t)}/s na ${LINK} s. +${3 * t.level} REP.`)
      break
    case 'erase':
      t.accessUntil = 0
      log(g, 'success', `${t.name} · stopy smazány.` + (before > 0 ? ` −${before - g.trace} %.` : ''))
      break
  }
  if (bot) bot.grudge = task.op === 'erase' ? 0 : Math.min(4, bot.grudge + 1)
  progress(g, task)
  if (bot) duelProgress(g, bot, task.op)
  if (g.trace >= 100) {
    const fine = Math.floor(g.money / 5)
    g.money -= fine
    g.trace = 0
    for (const target of g.targets) target.linkUntil = 0
    log(g, 'danger', `Stopa dosáhla 100 %. Těžba zastavena, pokuta −$${fine}.`)
  } else if (before < 75 && g.trace >= 75) {
    log(g, 'warning', 'Stopa je vysoká. Smaž stopy, jinak riskuješ ztrátu peněz a těžby.')
  }
}

// Rivals act on separate schedules. Couriers prize rank, miners hoard cash, hunters
// raid other wallets. Repeated visits without cleanup draw a rival's attention.
function act(g: Game, bot: Bot) {
  const hunter = bot.style === 'Lovec'
  const courier = bot.style === 'Kurýr'
  bot.nextAt = g.time + 35 + roll(g, 26)
  bot.money += (bot.power + 1) * (bot.style === 'Těžař' ? 140 : 75)
  const score = 9 + bot.power * 3 + roll(g, 20) + (courier ? 14 : 0)
  const chance = bot.grudge * 23 + Math.floor(g.trace * (hunter ? 0.42 : 0.2))
  if (!g.threat && g.breaches && roll(g, 100) < chance) {
    g.threat = { botId: bot.id, at: g.time + 16, power: bot.power }
    bot.grudge = 0
    log(g, 'warning', `${bot.name} chystá útok o síle ${bot.power}. Do zásahu zbývá 16 s.`)
  } else if (roll(g, 100) < (hunter ? 72 : 14)) {
    const others = g.bots.filter((b) => b !== bot)
    const victim = others[roll(g, others.length)]
    // Keep the advertised vault payout intact while the player is accessing it.
    const available = Math.max(0, victim.money - botLoot(victim.power))
    const amount = Math.min(35 * bot.power, Math.floor(available / 12))
    victim.money -= amount
    bot.money += amount
    if (amount && roll(g, 3) === 0)
      log(g, 'info', `${bot.name} získává $${amount} z účtu hráče ${victim.name}.`)
  }
  // Opponents approach their skill ceiling so even a long-idle save is winnable.
  bot.rep = Math.min(repCap(bot.power), bot.rep + score)
  const target = g.targets.find((t) => t.id === bot.id)!
  target.loot = Math.min(botLoot(bot.power), bot.money)
}

function resolve(g: Game, threat: Threat) {
  const bot = g.bots.find((b) => b.id === threat.botId)!
  g.threat = null
  if (g.shieldUntil > g.time || g.upgrades.firewall >= threat.power) {
    const barrier = g.shieldUntil > g.time ? 'Štít' : 'Firewall'
    log(g, 'success', `${barrier} odrazil útok od ${bot.name}.`)
  } else {
    const stolen = Math.ceil((g.money * (5 + 2 * (threat.power - g.upgrades.firewall))) / 100)
    g.money -= stolen
    bot.money += stolen
    bot.rep = Math.min(repCap(bot.power), bot.rep + 30)
    log(g, 'danger', `${bot.name} pronikl do systému a odnesl si $${stolen}. Bankovní účet zůstal v bezpečí.`)
  }
}

/** Times are measured in simulated seconds. Cross every event boundary in order so
 * equal elapsed time gives the same state at different rendering frame rates. */
export function advance(g: Game, deltaSeconds: number): void {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return
  const end = timestamp(g.time + deltaSeconds)
  while (g.time < end) {
    let next = Math.min(end, Math.floor(g.time) + 1)
    if (g.duel) next = Math.min(next, g.duel.until)
    for (const task of g.tasks) next = Math.min(next, task.end)
    g.time = next
    const tick = Number.isInteger(next)
    if (tick) {
      if (next % 6 === 0 && g.trace > 0) g.trace--
      for (const target of g.targets) {
        if (target.linkUntil >= next) g.money += income(target)
      }
    }
    for (const task of g.tasks.filter((task) => task.end <= g.time)) {
      g.tasks.splice(g.tasks.indexOf(task), 1)
      finish(g, task)
    }
    // Completing the final task exactly on the deadline still counts as a win.
    if (g.duel && g.duel.until <= next) expireDuel(g, g.duel)
    if (tick) {
      if (g.threat && g.threat.at <= next) resolve(g, g.threat)
      for (const bot of g.bots) {
        if (bot.nextAt <= next) act(g, bot)
      }
    }
    if (g.wonAt === null && g.rep >= GOAL && ranking(g)[0].id === PLAYER) {
      g.wonAt = g.time
      log(g, 'success', 'Vítězství! Ovládl jsi žebříček sítě Ghostline.')
    }
  }
}
