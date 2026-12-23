import { CARDS, ICE, aim, force, plural, type Dive, type Ice, type Intent } from '../core/index.ts'

export interface Badge {
  icon: string
  /** Number printed beside the icon. */
  n: string
  text: string
  tone: 'attack' | 'help' | 'wait'
}
const nodes = (n: number) => `${n} ${plural(n, 'uzel', 'uzly', 'uzlů')}`
/** One planned move in a badge and in a sentence. Nothing about it is a guess. */
export function badge(d: Dive, i: Ice, it: Intent): Badge {
  const f = (n: number) => force(d, i, n)
  const times = (n: number, k = 1) => (k > 1 ? `${f(n)}×${k}` : String(f(n)))
  const said = (n: number, k = 1) => (k > 1 ? `${k}krát za ${f(n)}` : `za ${f(n)}`)
  switch (it.t) {
    case 'hit':
      return {
        icon: it.r > 1 ? 'Crosshair' : 'Swords',
        n: times(it.dmg, it.times),
        text: `Zasáhne ${said(it.dmg, it.times)} ${it.r > 1 ? `do vzdálenosti ${it.r}` : 'sousední uzel'}.${it.push ? ' Odstrčí tě o uzel zpátky.' : ''}${it.steal ? ` Vezme ti až ${it.steal} $ z kořisti.` : ''}`,
        tone: 'attack',
      }
    case 'chase':
      return {
        icon: it.push ? 'Tractor' : 'Footprints',
        n: times(it.dmg, it.times),
        text: `Přiblíží se až o ${nodes(it.steps)}. Když tě dostihne, zasáhne ${said(it.dmg, it.times)}.${it.push ? ' A odstrčí tě o uzel zpátky.' : ''}${it.junk ? ` Přimíchá ti ${CARDS[it.junk].name}.` : ''}`,
        tone: 'attack',
      }
    case 'mark':
      return { icon: 'Target', n: String(f(it.dmg)), text: `Vypálí do označených uzlů za ${f(it.dmg)}, ať na nich stojí kdokoli.`, tone: 'attack' }
    case 'dark':
      return { icon: 'Moon', n: String(f(it.dmg)), text: `Zhasne označené uzly. Kdo v nich zůstane, dostane ${f(it.dmg)}.`, tone: 'attack' }
    case 'train':
      return { icon: 'TrainFront', n: String(f(it.dmg)), text: `Označenou řadou projede vlak za ${f(it.dmg)}. Smete v ní všechno, i ICE.`, tone: 'attack' }
    case 'web':
      return { icon: 'Bug', n: String(f(it.dmg)), text: `Opřede linku. Skok po ní bude stát o takt víc. Když jsi vedle, kousne za ${f(it.dmg)}.`, tone: 'attack' }
    case 'junk':
      return {
        icon: 'Megaphone',
        n: String(f(it.dmg)),
        text: `Zasáhne za ${f(it.dmg)} do vzdálenosti ${it.r} a přimíchá ti ${it.n}× ${CARDS[it.card].name}.`,
        tone: 'attack',
      }
    case 'blink':
      return { icon: 'Ghost', n: '', text: 'Objeví se hned vedle tebe.', tone: 'help' }
    case 'guard':
      return { icon: 'ShieldPlus', n: String(it.armor), text: `Přidá ${it.armor} pancíře ${it.r ? 'sobě i ICE na sousedních uzlech' : 'sobě'}.`, tone: 'help' }
    case 'heal':
      return { icon: 'Wrench', n: String(it.amount), text: `Opraví nejpoškozenější ICE o ${it.amount}. Když není co, přidá pancíř.`, tone: 'help' }
    case 'alarm':
      return { icon: 'Siren', n: '+' + it.n, text: `Zvedne poplach o ${it.n}.`, tone: 'help' }
    case 'spawn':
      return { icon: 'Copy', n: it.n > 1 ? '×' + it.n : '', text: `Přivolá: ${ICE[it.kind].name}${it.n > 1 ? ' ×' + it.n : ''}.`, tone: 'help' }
    case 'lock':
      return { icon: 'Lock', n: '', text: 'Na tah zavře linku, po které chceš jít.', tone: 'help' }
    case 'grab':
      return { icon: 'Hand', n: '', text: 'Běží pro data. Co sebere, vrátí, až když padne.', tone: 'help' }
    case 'run':
      return { icon: 'MoveRight', n: '', text: d.nodes[it.to].k === 'vychod' ? 'Příští krok ho dovede k východu.' : 'Popojde na uzel, kam míří šipka. Když tam bude někdo stát, počká.', tone: 'help' }
    case 'buff':
      return { icon: 'ChevronsUp', n: '+' + it.n, text: `Trvale zesílí o ${it.n}.${it.armor ? ` A přidá si ${it.armor} pancíře.` : ''}`, tone: 'help' }
    case 'charge':
      return { icon: 'Hourglass', n: '', text: it.text + '. Tenhle tah nic neudělá.', tone: 'wait' }
    default:
      return { icon: 'Minus', n: '', text: 'Zatím nic nechystá.', tone: 'wait' }
  }
}
export function badges(d: Dive, i: Ice): Badge[] {
  if (i.asleep) return [{ icon: 'Moon', n: '', text: 'Spí. Zatím o tobě neví.', tone: 'wait' }]
  if (i.st.zmraz) return [{ icon: 'Snowflake', n: '', text: 'Je zmrazené. Další akci vynechá.', tone: 'wait' }]
  const list = [badge(d, i, i.intent)]
  if (i.also) list.push(badge(d, i, i.also))
  if (i.st.zmateni) list.push({ icon: 'Shuffle', n: '', text: 'Je zmatené. Zaútočí na nejbližší jiné ICE.', tone: 'help' })
  return list
}
/** Whom this ICE goes after, in words. */
export function quarry(d: Dive, i: Ice): string {
  if (i.k === 'posel') return 'Nesleduje tě, má svoji cestu.'
  const a = aim(d, i)
  if (!a) return 'Nikoho nevidí.'
  if (a.me) return a.far === 1 ? 'Jde po tobě. Stojí hned vedle.' : `Jde po tobě. Je daleko ${nodes(a.far)}.`
  if (a.decoy) return `Nechalo se nalákat na klam. Je od něj daleko ${nodes(a.far)}.`
  return 'Jde po jiném ICE.'
}
