import { CARDS, ICE, MODS, type Arrival, type Card, type Decoy, type Dive, type Ev, type Ice, type Player } from '../core/index.ts'
import type { NetScene } from '../gfx/net.ts'
import { cue } from '../audio/sound.ts'

// The engine answers at once. The director shows what happened step by step and keeps
// its own copy of the numbers, so bars and labels move in the same order as the blows.

export interface Shown {
  pos: number
  stopa: number
  kryti: number
  poplach: number
  turn: number
  takty: number
  hand: Card[]
  p: Player
  ice: Ice[]
  decoys: Decoy[]
  /** Help on its way in. */
  next: Arrival[]
}
export interface Pop {
  id: number
  key: string
  text: string
  tone: 'hit' | 'hurt' | 'block' | 'heal' | 'info' | 'gold' | 'miss' | 'shield'
}
export interface Flight {
  id: number
  c: Card
  from: DOMRect
  to?: string
}
const copy = (d: Dive): Shown => ({
  pos: d.pos,
  stopa: d.stopa,
  kryti: d.kryti,
  poplach: d.poplach,
  turn: d.turn,
  takty: d.takty,
  hand: d.hand.slice(),
  p: { ...d.p },
  ice: d.ice.map((i) => ({ ...i, st: { ...i.st } })),
  decoys: d.decoys.map((x) => ({ ...x })),
  next: d.next.slice(),
})
const names: Record<string, string> = {
  vir: 'Vir',
  zmraz: 'Zmrazeno',
  trhlina: 'Trhlina',
  ruseni: 'Rušení',
  vykon: 'Výkon',
  korist: 'Kořist',
  zmateni: 'Zmatení',
  neviditelnost: 'Neviditelnost',
  teplo: 'Teplo',
  ozvena: 'Ozvěna',
  vzhuru: 'Vzhůru!',
}
const lootTone: Record<string, string> = { data: '#ffc95c', zaznam: '#8cc8ff', cistic: '#7fe07a', jadro: '#ffffff', klic: '#ffc95c' }
/** Before a hacker goes there is a moment for the last words. Only the picture knows about it. */
type Beat = Ev | { e: 'fall'; uid: number }

export class Director {
  shown: Shown
  busy = false
  /** ICE is on the move. The player can only hurry it up. */
  enemy = false
  acting = 0
  pops: Pop[] = []
  flights: Flight[] = []
  banner = ''
  speech?: { uid: number; text: string; id: number }
  flashes: Record<string, number> = {}
  scene?: NetScene
  hit?: (power: number, color?: string) => void
  /** What somebody beaten has to say. */
  last?: (i: Ice) => string | undefined
  private queue: { evs: Beat[]; after: Shown; end: boolean }[] = []
  private hurry = false
  private gone = false
  /** Which playback is the current one. Going back leaves the old one behind. */
  private reel = 0
  private ids = 0
  private tell: () => void
  private speed: () => number

  constructor(d: Dive, tell: () => void, speed: () => number) {
    this.shown = copy(d)
    this.tell = tell
    this.speed = speed
  }
  /** The engine went a move back. Whatever is still playing is over and the screen goes back with it. */
  rewind(d: Dive) {
    const { scene, shown } = this
    this.reel++
    this.queue = []
    this.pops = []
    this.flights = []
    this.speech = undefined
    this.acting = 0
    this.busy = this.enemy = this.hurry = false
    scene?.settle()
    if (shown.pos !== d.pos) scene?.hop(d.pos, 'krok', 150)
    this.shown = copy(d)
    this.hit?.(0.14, '#8fd8ff')
    cue('rewind')
    this.tell()
  }
  stop() {
    this.gone = true
  }
  skip() {
    this.hurry = true
  }
  push(list: Ev[], d: Dive, end = false) {
    const after = copy(d)
    const evs = list.flatMap((e): Beat[] => (e.e === 'die' && ICE[e.k].rank === 'elita' ? [{ e: 'fall', uid: e.uid }, e] : [e]))
    if (!end) {
      // The hand and the energy answer immediately, only the network takes its time.
      this.shown.hand = after.hand
      this.shown.takty = after.takty
    } else {
      this.shown.hand = this.shown.hand.filter((c) => after.hand.some((x) => x.id === c.id) && !c.eth)
      // The turn is over at once, even when the last program is still flying. An early click only hurries things up.
      this.enemy = true
      this.hurry = false
    }
    this.queue.push({ evs, after, end })
    if (!this.busy) void this.run()
    else this.tell()
  }
  fly(c: Card, from: DOMRect, to?: string) {
    const f = { id: ++this.ids, c, from, to }
    this.flights.push(f)
    setTimeout(() => {
      this.flights = this.flights.filter((x) => x !== f)
      this.tell()
    }, 420)
  }
  private wait(ms: number) {
    if (this.hurry) ms *= 0.12
    return new Promise<void>((r) => setTimeout(r, ms / (this.speed() === 2 ? 1.75 : 1)))
  }
  private pop(key: string, text: string, tone: Pop['tone']) {
    const p = { id: ++this.ids, key, text, tone }
    this.pops.push(p)
    setTimeout(() => {
      this.pops = this.pops.filter((x) => x !== p)
      this.tell()
    }, 1050)
  }
  private ice(uid?: number) {
    return this.shown.ice.find((i) => i.uid === uid)
  }
  private async run() {
    const { reel } = this
    this.busy = true
    while (this.queue.length && !this.gone) {
      const { evs, after } = this.queue.shift()!
      for (const [n, e] of evs.entries()) {
        if (this.gone) return
        const ms = this.step(e, after, evs, n)
        this.tell()
        if (ms) await this.wait(ms)
        if (reel !== this.reel) return
      }
      if (!this.queue.length) this.shown = after
      this.acting = 0
      this.enemy = this.queue.some((x) => x.end)
    }
    this.busy = false
    this.hurry = false
    this.tell()
  }
  /** Plays one event and says how long to wait before the next one. */
  private step(e: Beat, after: Shown, all: Beat[], n: number): number {
    const s = this.shown
    const scene = this.scene
    const pace = this.speed() === 2 ? 0.6 : 1
    switch (e.e) {
      case 'turn':
        Object.assign(s, after)
        this.acting = 0
        this.enemy = false
        cue('turn')
        return 0
      case 'ice':
        s.ice = s.ice.map((i) => ({ ...i, armor: ICE[i.k].solid ? i.armor : 0 }))
        s.p = { ...s.p }
        cue('enemy')
        return 160
      case 'jump':
        s.pos = e.to
        scene?.hop(e.to, e.how, 260 * pace)
        cue(e.how === 'vratka' ? 'door' : 'jump')
        return 215
      case 'play':
        if (e.kind !== 'skript') cue(CARDS[e.k].type === 'utok' ? 'strikeCard' : CARDS[e.k].type === 'proces' ? 'powerCard' : 'trickCard')
        else cue('script')
        return 30
      case 'hit': {
        const i = this.ice(e.uid)
        if (!i) return 0
        i.hp = Math.max(0, i.hp - e.n)
        i.armor = Math.max(0, i.armor - e.armor)
        const heavy = e.n + e.armor >= 14
        const poison = e.src === 'vir'
        if (e.from !== undefined) scene?.bolt('me', e.uid, '#7ff5e4', heavy)
        else scene?.burst(i.node, poison ? '#a7f070' : '#ffd08a', 12)
        scene?.wince(e.uid, heavy ? 1.5 : 1)
        if (e.n) this.pop('i' + e.uid, String(e.n), poison ? 'heal' : 'hit')
        if (e.armor) this.pop('i' + e.uid, String(e.armor), 'shield')
        cue(poison ? 'poison' : e.n ? (heavy ? 'hitBig' : 'hit') : 'armor')
        return 120
      }
      case 'fall': {
        const i = this.ice(e.uid)
        if (!i) return 0
        Object.assign(i, { hp: 0, armor: 0, st: {} })
        const text = this.last?.(i)
        if (text) this.speech = { uid: e.uid, text, id: ++this.ids }
        scene?.stagger(e.uid, 1500 * pace)
        this.hit?.(0.3, '#ffd08a')
        cue('hitBig')
        return 1500 * pace
      }
      case 'away':
        s.ice = s.ice.filter((i) => i.uid !== e.uid)
        scene?.away(e.uid, 380 * pace)
        this.pop('n' + e.node, 'Posel utekl', 'hurt')
        cue('escape')
        return 320
      case 'die':
        s.ice = s.ice.filter((i) => i.uid !== e.uid)
        if (this.speech?.uid === e.uid) this.speech = undefined
        scene?.die(e.uid, 420 * pace)
        cue(ICE[e.k].rank === 'boss' ? 'bossDie' : ICE[e.k].rank ? 'eliteDie' : 'die')
        return ICE[e.k].rank === 'boss' ? 900 : 170
      case 'hurt': {
        if (e.by) this.acting = e.by
        const from = e.by && this.ice(e.by) ? e.by : undefined
        const marked = all[n - 1]?.e === 'blast'
        if (from && !marked) scene?.bolt(from, 'me', '#ff5a45', e.n > 11)
        if (e.miss) {
          this.pop('me', 'Vedle', 'miss')
          cue('miss')
          return 190
        }
        s.stopa = Math.min(100, s.stopa + e.n)
        s.kryti = Math.max(0, s.kryti - e.block)
        if (e.block) this.pop('me', String(e.block), 'block')
        if (e.n) {
          this.pop('me', `+${e.n} %`, 'hurt')
          scene?.wince('me', Math.min(2, 0.6 + e.n / 12))
          this.hit?.(Math.min(0.9, 0.25 + e.n / 26), e.heat ? '#ff9a3b' : '#ff3b30')
        }
        cue(e.n ? (e.n > 11 ? 'hurtBig' : 'hurt') : 'block')
        return e.n ? 250 : 170
      }
      case 'decoyhit': {
        this.acting = e.by
        scene?.bolt(e.by, { node: e.node }, '#ff5a45')
        const x = s.decoys.find((y) => y.node === e.node)
        if (x) x.hp -= e.n
        this.pop('n' + e.node, e.dead && !x?.guest ? 'Klam zničen' : String(e.n), x?.guest ? 'hurt' : 'info')
        if (e.dead) s.decoys = s.decoys.filter((y) => y.node !== e.node)
        cue(x?.guest ? 'hurt' : 'decoy')
        return 200
      }
      case 'move': {
        const i = this.ice(e.uid)
        if (i) i.node = e.path[e.path.length - 1]
        if (this.enemy) this.acting = e.uid
        const ms = 210 * (e.path.length - 1)
        scene?.walk(e.uid, e.path, ms * pace)
        cue('step')
        return ms
      }
      case 'spawn': {
        const real = after.ice.find((i) => i.uid === e.uid)
        s.ice.push(
          real
            ? { ...real, node: e.node, hp: e.hp, st: {} }
            : { uid: e.uid, k: e.k, node: e.node, hp: e.hp, max: e.hp, armor: 0, st: {}, intent: { t: 'none' }, mem: {} },
        )
        s.next = s.next.filter((x) => x.node !== e.node)
        scene?.raise(e.uid, e.k, e.node)
        this.pop('n' + e.node, ICE[e.k].name, 'info')
        cue('spawn')
        return 260
      }
      case 'block':
        s.kryti += e.n
        this.pop('me', '+' + e.n, 'block')
        cue('cover')
        return 60
      case 'icearmor': {
        const i = this.ice(e.uid)
        if (i) i.armor += e.n
        this.pop('i' + e.uid, '+' + e.n, 'shield')
        cue('armor')
        return 110
      }
      case 'iceheal': {
        const i = this.ice(e.uid)
        if (i) i.hp = Math.min(i.max, i.hp + e.n)
        this.pop('i' + e.uid, '+' + e.n, 'heal')
        cue('repair')
        return 130
      }
      case 'status': {
        const label = names[e.k]
        if (e.uid !== undefined) {
          const i = this.ice(e.uid)
          if (i && e.k !== 'vzhuru') i.st[e.k as 'vir'] = (i.st[e.k as 'vir'] ?? 0) + e.n
          if (i && e.k === 'vzhuru') i.asleep = false
          if (label) this.pop('i' + e.uid, e.k === 'zmraz' || e.k === 'vzhuru' || e.k === 'korist' ? label : `${label} ${e.n}`, 'info')
          cue(e.k === 'zmraz' ? 'freeze' : e.k === 'vir' ? 'virus' : 'status')
          return 70
        }
        s.p = after.p
        if (label && e.n > 0) this.pop('me', `${label}${e.k === 'neviditelnost' ? '' : ' ' + e.n}`, 'info')
        cue('status')
        return label ? 50 : 0
      }
      case 'link':
        cue(e.k === 'cut' ? 'cut' : 'link')
        return 90
      case 'node':
        if (e.k === 'boom') {
          scene?.burst(e.id, '#ffb347', 40, 1.4)
          scene?.shake(0.2)
          cue('boom')
          return 160
        }
        cue(e.k === 'flood' ? 'water' : 'build')
        return 70
      case 'loot': {
        scene?.loot(e.node, lootTone[e.k] ?? '#ffffff')
        if ((e.k === 'data' || e.k === 'cistic') && e.n) this.pop('n' + e.node, `+${e.n} $`, 'gold')
        if (e.k === 'zaznam') this.pop('n' + e.node, 'Záznam', 'info')
        if (e.k === 'klic') this.pop('n' + e.node, 'Klíč', 'gold')
        cue(e.k === 'data' || (e.k === 'cistic' && e.n) ? 'money' : 'memory')
        return 150
      }
      case 'work':
        scene?.ring(e.node, '#ffffff', 1.2)
        cue('work')
        return 90
      case 'goal':
        cue(e.done >= e.need ? 'goal' : 'work')
        return 60
      case 'alarm':
        if (e.n > s.poplach) cue(e.level > 0 && all.slice(n).some((x) => x.e === 'spawn') ? 'reinforce' : 'alarm')
        s.poplach = e.n
        return 60
      case 'heal':
        s.stopa = Math.max(0, s.stopa - e.n)
        this.pop('me', `−${e.n} %`, 'heal')
        cue('heal')
        return 90
      case 'takty':
        s.takty = after.takty
        return 0
      case 'shuffle':
        cue('shuffle')
        return 60
      case 'mod':
        if (MODS[e.k]) this.flashes[e.k] = ++this.ids
        cue('module')
        return 40
      case 'blast':
        this.acting = e.uid
        scene?.blast(e.nodes, !!e.train, (e.train ? 620 : 300) * pace)
        cue(e.train ? 'train' : 'blast')
        return e.train ? 330 : 190
      case 'say': {
        const id = ++this.ids
        this.speech = { uid: e.uid, text: e.text, id }
        setTimeout(() => {
          if (this.speech?.id === id) {
            this.speech = undefined
            this.tell()
          }
        }, 3800)
        return 500
      }
      case 'call':
        s.next = [...s.next, { k: e.k, node: e.node, t: after.turn }]
        this.pop('n' + e.node, e.k === 'posel' ? 'Další posel za tah' : 'Posila za tah', e.k === 'posel' ? 'info' : 'hurt')
        scene?.ring(e.node, e.k === 'posel' ? '#ffc95c' : '#ff3a26', 2)
        cue(e.k === 'posel' ? 'step' : 'reinforce')
        return 260
      case 'stop':
        s.next = s.next.filter((x) => x.node !== e.node)
        this.pop('n' + e.node, 'Sem nikdo nepřijde', 'info')
        scene?.ring(e.node, '#7ff5e4', 2)
        cue('block')
        return 240
      case 'halt':
        this.pop('me', 'Čas stojí', 'gold')
        this.hit?.(0.5, '#8fd8ff')
        cue('freeze')
        return 200
      case 'guest': {
        const g = s.decoys.find((x) => x.guest || x.trail)
        if (e.k === 'jde') {
          if (g) g.node = e.node
          return 0
        }
        if (e.k === 'vzhuru') {
          s.decoys = after.decoys.map((x) => ({ ...x }))
          this.pop('n' + e.node, 'Vstává', 'gold')
          cue('memory')
          return 420
        }
        s.decoys = s.decoys.filter((x) => !x.guest)
        this.pop('n' + e.node, e.k === 'doma' ? 'Je venku!' : 'Uložili ho zpátky', e.k === 'doma' ? 'gold' : 'hurt')
        cue(e.k === 'doma' ? 'goal' : 'hurtBig')
        return 420
      }
      case 'end':
        cue(e.result === 'odhalen' ? 'dead' : e.result === 'utek' ? 'escape' : 'done')
        return 420
      default:
        return 0
    }
  }
}
