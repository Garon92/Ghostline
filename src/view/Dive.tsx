import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  BETS,
  CARDS,
  HALT,
  HOLD,
  ICE,
  KEYS,
  POWERS,
  RULES,
  SCRIPTS,
  SPARE,
  TUNE,
  betState,
  calm as empty,
  choose,
  clone,
  coins,
  collect,
  complete,
  count,
  endTurn,
  fee,
  forecast,
  goalText,
  guest,
  halt,
  haul,
  haulText,
  jump,
  jumps,
  known,
  leave,
  locked,
  minutes,
  nodeName,
  nodeText,
  play,
  plural,
  price,
  redLine,
  rewind,
  runScript,
  search,
  scriptTargets,
  source,
  spare,
  stake,
  statusName,
  stroll,
  targets,
  toll,
  trapped,
  walkTo,
  washed,
  why,
  work,
  workCost,
  zone,
  type Arrival,
  type Card,
  type Dive,
  type Ev,
  type Ice,
  type Decoy,
  type NetNode,
} from '../core/index.ts'
import { people } from '../core/meta.ts'
import { SWEEP, describe, drop, site, station, surface, type Run } from '../core/run.ts'
import { cue, tension } from '../audio/sound.ts'
import type { FlatNet } from '../gfx/flat.ts'
import { figures } from '../gfx/figures.ts'
import { middles } from '../gfx/labels.ts'
import type { Inset, Look, NetScene } from '../gfx/net.ts'
import { districtBy, lineOf } from '../world/districts.ts'
import { guests } from '../world/guests.ts'
import { hackers } from '../world/hackers.ts'
import { bosses, lastWords } from '../world/story.ts'
import { usePlace } from './backdrop'
import { AimNote, Bullet, Face, ModBadge, Modal, Rich, ScriptTip, Terms, Ticket, CardTip, byFinger, hideTip, portrait as faceOf, showTip, sortDeck, tipFor, twice } from './bits'
import { Director } from './director.ts'
import { Dial, Flaps, Gauge, Rack } from './Hud'
import { Icon } from './icons'
import { badges, quarry } from './intents.ts'
import { Radio } from './Radio'
import { kinds } from './RideMap'
import { announce, bump, open, say, useGame } from './store.ts'

type Armed = { k: 'card'; id: number } | { k: 'script'; i: number } | null
const portraitNow = () => innerWidth / innerHeight < 0.95
/** A phone held sideways is short of height. */
const lowNow = () => innerHeight <= 480
/** The smallest phones held sideways, the same ones as in the style sheet. */
const tinyNow = () => lowNow() && innerWidth > innerHeight && (innerWidth <= 760 || innerHeight <= 345)

export function DiveScreen() {
  const g = useGame()
  const run = g.save.run!
  const d = run.dive!
  const speed = useRef(g.save.settings.speed)
  speed.current = g.save.settings.speed
  const [dir] = useState(() => {
    const x = new Director(d, announce, () => speed.current)
    x.last = (i) => {
      const h = hackers.find((y) => y.name === i.hacker)
      return h && lastWords(run, h.style)
    }
    return x
  })
  const [portrait, setPortrait] = useState(portraitNow)
  const [net, setNet] = useState<NetScene | FlatNet | null>(null)
  const [armed, setArmed] = useState<Armed>(null)
  const [hover, setHover] = useState('')
  const [asking, setAsking] = useState(false)
  const flatRef = useRef<HTMLCanvasElement>(null)
  const line = lineOf(d.act)
  const me = people[d.who]
  const s = station(run)!
  const [teaching] = useState(() => g.save.settings.hints && !g.save.meta.rides && !run.stats.dives && !d.boss)

  useEffect(() => {
    const f = () => setPortrait(portraitNow())
    window.addEventListener('resize', f)
    return () => {
      window.removeEventListener('resize', f)
      dir.stop()
    }
  }, [dir])

  // ---- the scene
  const build = useCallback(async () => {
    const { NetScene } = await import('../gfx/net.ts')
    return new NetScene(d, {
      color: line.color,
      who: me.color,
      kind: d.who,
      art: line.art,
      portrait,
      low: lowNow(),
      still: g.save.settings.still,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portrait])
  usePlace(build, [portrait], {
    show(p, e) {
      dir.scene = p
      dir.hit = (n, c) => e.hit(n, c)
      setNet(p)
    },
    hide() {
      dir.scene = dir.hit = undefined
    },
    async draw() {
      const { FlatNet } = await import('../gfx/flat.ts')
      if (flatRef.current) setNet(new FlatNet(flatRef.current, d, { color: line.color, portrait, art: line.art, who: me.color }))
    },
  })
  useEffect(() => () => void (net && 'draw' in net && (net as FlatNet).dispose()), [net])

  // ---- what can be done right now
  const rev = g.rev
  const calm = !dir.enemy && !d.result
  const card = armed?.k === 'card' ? d.hand.find((c) => c.id === armed.id) : undefined
  const script = armed?.k === 'script' ? run.scripts[armed.i] : undefined
  const legal = useMemo(
    () => (card ? targets(d, card) : script ? scriptTargets(d, script) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rev, card, script],
  )
  const kind = card ? CARDS[card.k].target : script ? SCRIPTS[script].target : undefined
  /** Nobody is left here, so a single click walks anywhere. */
  const quiet = empty(d)
  const ways = useMemo(() => (empty(d) ? d.nodes.filter((n) => stroll(d, n.id).length).map((n) => ({ to: n.id, cost: 0, door: false })) : jumps(d).filter((j) => j.cost <= d.takty)), [rev, d])
  /** What a walk through an empty network brings, when it is more than the node under the feet. */
  const load = useMemo(() => {
    const x = haul(d)
    return x.to.length > 1 || (x.to.length && x.to[0] !== d.pos) ? x : null
  }, [rev, d])
  const now = useMemo(() => forecast(d), [rev, d])
  const there = useMemo(() => new Map(ways.map((j) => [j.to, forecast(d, j.to)])), [ways, d])
  /** What the board would look like after the aimed program. */
  const preview = useMemo(() => {
    if (!calm) return null
    let t: number | undefined
    let id = card?.id
    if (card && kind) t = pointed(d, kind, hover, legal)
    else if (!card && hover[0] === 'c') {
      const c = d.hand.find((x) => x.id === Number(hover.slice(1)))
      if (c && !CARDS[c.k].target && !why(d, c)) {
        id = c.id
        t = -1
      }
    }
    if (t === undefined || id === undefined) return null
    const c = clone(d)
    if (play(c, id, t)) return null
    c.ask = []
    return { d: c, f: c.result ? null : forecast(c), hp: new Map(c.ice.map((i) => [i.uid, i.hp])) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, card, hover, legal, calm])

  /** A finger cannot hover, so every target in reach shows at once what the program would do to it. */
  const outlook = useMemo(() => {
    if (!calm || !card || kind !== 'ice' || !matchMedia('(hover: none)').matches) return null
    return new Map(
      legal.map((t) => {
        const c = clone(d)
        return [t, play(c, card.id, t) ? undefined : (c.ice.find((i) => i.uid === t)?.hp ?? 0)]
      }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, card, kind, legal, calm])

  /** States of this turn which a move can be taken back to. */
  const past = useRef<{ d: Dive; scripts: string[]; min: number }[]>([])
  const act = useCallback(
    (fn: (d: Dive) => string | null, end = false) => {
      if (dir.enemy) {
        dir.skip()
        return false
      }
      const before = { d: clone(d), scripts: run.scripts.slice(), min: run.min }
      const evs: Ev[] = []
      d.out = evs
      const problem = fn(d)
      d.out = null
      if (problem) {
        say(problem)
        cue('error')
        return false
      }
      if (!end && known(before.d, d)) past.current.push(before)
      else past.current = []
      setArmed(null)
      // What the pointer rests on belongs to the move before. It speaks again as soon as it moves.
      setHover('')
      hideTip()
      dir.push(evs, d, end)
      bump()
      return true
    },
    [d, dir, run],
  )
  const back = () => {
    if (dir.enemy) return dir.skip()
    const old = d.result ? undefined : past.current.pop()
    if (!old) return
    rewind(d, old.d)
    run.scripts = old.scripts
    run.min = old.min
    hideTip()
    setArmed(null)
    dir.rewind(d)
    bump()
  }
  const fire = (c: Card, t: number, from?: DOMRect) => {
    const box = from ?? document.querySelector(`[data-card="${c.id}"]`)?.getBoundingClientRect()
    if (act((x) => play(x, c.id, t)) && box) dir.fly(c, box)
  }
  const launch = (i: number, t: number) => {
    const k = run.scripts[i]
    if (act((x) => runScript(x, k, t))) {
      drop(run, i)
      bump()
    }
  }
  const finish = () => {
    if (d.ask.length) return
    cue('press')
    act((x) => {
      endTurn(x)
      return null
    }, true)
  }
  const jumpTo = (n: number) => act((x) => (empty(x) ? walkTo(x, n) : jump(x, n)))
  const download = () => act(load ? collect : work)
  const go = () => act(leave)
  const stop = () => {
    if (run.min < HALT) return
    if (act(halt)) {
      run.min -= HALT
      bump()
    }
  }
  const canStop = !d.halted && run.min >= HALT && d.ice.some((i) => !i.asleep)
  /** Minutes are dear and a finger has not read what they buy: the first tap says it, the second one pays. */
  const paying = useRef(false)
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest('[data-go=halt]')) paying.current = false
    }
    window.addEventListener('pointerdown', away)
    return () => window.removeEventListener('pointerdown', away)
  }, [])
  const pressHalt = (e: React.MouseEvent) => {
    if (byFinger() && !paying.current) {
      paying.current = true
      return showTip(e.currentTarget, <HaltTip min={run.min} again />, 'top')
    }
    paying.current = false
    hideTip()
    stop()
  }

  /** A click on a node or on somebody who stands there. */
  const touch = (key: string) => {
    if (dir.enemy) return dir.skip()
    if (armed && kind) {
      const t = pointed(d, kind, key, legal)
      if (t === undefined) {
        cue('error')
        say('Sem to nedosáhne.')
        return
      }
      if (card) fire(card, t)
      else if (armed.k === 'script') launch(armed.i, t)
      return
    }
    const n = key[0] === 'n' ? Number(key.slice(1)) : dir.shown.ice.find((i) => i.uid === Number(key.slice(1)))?.node
    if (n === undefined || n === d.pos) return
    if (key[0] === 'i') return
    if (ways.some((j) => j.to === n)) jumpTo(n)
    else {
      const all = jumps(d).find((j) => j.to === n)
      cue('error')
      say(all ? 'Na skok už nemáš takt.' : 'Tam odsud neskočíš.')
    }
  }
  /** What a click or a drop a little beside a target means. */
  const nearest = (x: number, y: number) => {
    let far = 46
    let key = ''
    const list = card ? targets(d, card) : legal
    for (const t of list)
      for (const el of root.current!.querySelectorAll(`[data-key="${keyOf(kind, t)}"]`)) {
        const r = el.getBoundingClientRect()
        const n = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
        if (n < far) [far, key] = [n, keyOf(kind, t)]
      }
    return key
  }
  const pick = (c: Card, quick: boolean) => {
    if (dir.enemy) return dir.skip()
    const problem = why(d, c)
    if (problem) {
      cue('error')
      say(problem)
      return
    }
    const list = targets(d, c)
    const same = armed?.k === 'card' && armed.id === c.id
    if (!CARDS[c.k].target) {
      if (quick || same) fire(c, -1)
      else setArmed({ k: 'card', id: c.id })
      return
    }
    if (same) {
      if (list.length === 1) fire(c, list[0])
      else setArmed(null)
      return
    }
    cue('lift')
    setArmed({ k: 'card', id: c.id })
  }
  const pickScript = (i: number) => {
    if (dir.enemy) return dir.skip()
    const k = run.scripts[i]
    const list = scriptTargets(d, k)
    if (!list.length) {
      cue('error')
      say(SCRIPTS[k].target ? 'V\u00a0dosahu není žádný cíl.' : 'Teď by nic neudělal.')
      return
    }
    if (armed?.k === 'script' && armed.i === i) {
      if (list.length === 1) launch(i, list[0])
      else setArmed(null)
      return
    }
    hideTip()
    setArmed({ k: 'script', i })
    cue('lift')
  }

  // ---- keys
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    if (e.altKey || g.panel || asking || e.target instanceof HTMLInputElement) return
    const k = e.key.toLowerCase()
    if (k === 'z' && !e.shiftKey && past.current.length) {
      e.preventDefault()
      return back()
    }
    if (e.ctrlKey || e.metaKey || d.ask.length) return
    // The dive is over. A new press of a key gets on with it, a key held since the last blow does not.
    if (d.result) {
      if (!['enter', ' ', 'e', 'escape'].includes(k)) return
      e.preventDefault()
      if (dir.enemy) dir.skip()
      else if (!e.repeat && performance.now() - told.current > 500) over.current?.()
      return
    }
    if (dir.enemy && (k === ' ' || k === 'enter' || k === 'e')) {
      e.preventDefault()
      return dir.skip()
    }
    if (/^[0-9]$/.test(k)) {
      const c = d.hand[k === '0' ? 9 : Number(k) - 1]
      if (c) pick(c, true)
    } else if (k === 'e') finish()
    else if (k === 's' && (load || source(d))) download()
    else if (k === 'q' && complete(d)) go()
    else if (k === 'h' && canStop) stop()
    else if (k === 'escape' && armed) setArmed(null)
    else if ((k === 'arrowright' || k === 'arrowleft' || k === 'tab') && armed && legal.length > 1) {
      e.preventDefault()
      const list = legal.map((t) => keyOf(kind, t))
      const at = list.indexOf(hover)
      setHover(list[(at + (k === 'arrowleft' || e.shiftKey ? -1 : 1) + list.length) % list.length])
    } else if (k === 'enter' && armed && legal.some((t) => keyOf(kind, t) === hover)) {
      // Whatever has the focus, a program is aimed and this is what it is aimed at.
      e.preventDefault()
      touch(hover)
    } else return
    e.stopPropagation()
  }
  useEffect(() => {
    const f = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  // ---- the end
  const over = useRef<() => void>(undefined)
  const told = useRef(0)
  useEffect(() => {
    if (!d.result || dir.busy) return
    const last = d.boss && d.result === 'splneno'
    if (last && !told.current) cue('terminus')
    told.current = performance.now()
    const t = setTimeout(
      (over.current = () => {
        clearTimeout(t)
        if (run.dive !== d) return
        surface(run)
        const { reward } = run
        if (reward?.guest) cue('board', 0.2)
        if (reward?.bet?.won) cue('bet', reward.guest ? 1.5 : 0.35)
        bump()
      }),
      d.result === 'odhalen' ? 1500 : last ? 3600 : 900,
    )
    return () => clearTimeout(t)
  }, [d.result, dir.busy, run, d])

  // ---- the picture follows the state
  const { shown } = dir
  useEffect(() => {
    // The music grows with the alarm, with the trace and with how many of them are on the move.
    const awake = shown.ice.filter((i) => !i.asleep).length
    tension((d.boss ? 0.36 : 0.08) + shown.poplach * (d.boss ? 0.05 : 0.075) + Math.max(0, shown.stopa - 45) * 0.005 + awake * 0.035, (shown.stopa - 72) / 22)
  }, [d.boss, shown, shown.poplach, shown.stopa, shown.ice])
  const danger = useMemo(() => {
    const out = new Set<number>()
    if (dir.enemy) return out
    for (const i of d.ice)
      if (!i.asleep && !i.st.zmraz)
        for (const it of [i.intent, i.also])
          if (it?.t === 'mark' || it?.t === 'dark') it.nodes.forEach((n) => out.add(n))
          else if (it?.t === 'train') d.nodes.forEach((n) => it.rows.includes(n.layer) && out.add(n.id))
    return out
  }, [rev, d, dir.enemy])
  const looked = hover[0] === 'i' ? d.ice.find((i) => i.uid === Number(hover.slice(1))) : undefined
  useEffect(() => {
    if (!net) return
    const look: Look = {
      pos: shown.pos,
      ice: shown.ice.map((i) => ({ uid: i.uid, k: i.k, node: i.node, asleep: i.asleep, frozen: !!i.st.zmraz, face: ICE[i.k].rank && painted(i) })),
      friends: shown.decoys.map((x) => ({ uid: x.uid, node: x.node, k: x.guest ? 'host' : x.trail ? 'stin' : 'klam', color: x.guest ? '#ffd27a' : undefined })),
      next: shown.next.map((x) => ({ node: x.node, k: x.k })),
      marks: goalNodes(d),
      nodes: d.nodes,
      links: d.links,
      near: calm && !armed ? ways.map((j) => j.to) : [],
      free: !calm ? [shown.pos] : !armed ? [d.pos, ...ways.map((j) => j.to)] : kind === 'uzel' ? [d.pos, ...legal] : [],
      hold: calm && !!armed,
      walls: [...root.current!.querySelectorAll('.dive-right .btn, .dive-right .script, .back, .radio, .heed')].map((el) => el.getBoundingClientRect()),
      danger: [...danger],
      zone: calm && looked && !armed ? zone(d, looked) : [],
      targets: calm && armed ? legal.flatMap((t) => (kind === 'ice' ? d.ice.filter((i) => i.uid === t).map((i) => i.node) : kind === 'uzel' ? [t] : [])) : [],
      hover: hover[0] === 'n' ? Number(hover.slice(1)) : -1,
      threats: calm ? d.ice.filter((i) => now.by[i.uid] > 0).map((i) => i.uid) : [],
      runs: calm ? d.ice.flatMap((i) => (i.intent.t === 'run' && !i.st.zmraz ? [{ uid: i.uid, to: i.intent.to }] : [])) : [],
      shut: locked(d),
      hidden: shown.p.neviditelnost > 0,
      alarm: search(d) ? 1 : 0,
    }
    net.sync(look)
  })
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!net) return
    const fit = () => {
      const box = root.current!
      const top = box.querySelector('.dive-top')!.getBoundingClientRect().bottom
      const belt = box.querySelector('.belt')!.getBoundingClientRect().bottom
      const bottom = innerHeight - box.querySelector('.hand')!.getBoundingClientRect().top
      const wide = innerWidth > 1000
      const low = lowNow()
      // Koi needs a place to talk, the network makes room during the first dive. On a small phone her words lie over it and fold.
      const radio = teaching && !tinyNow() ? 1 : 0
      // Hackers and bosses are tall and have more to say above their heads.
      const big = d.ice.some((i) => ICE[i.k].rank) ? 1 : 0
      const roof = top + 3
      // On a low screen the labels under the feet may come right to the edge of the programs.
      const floor = innerHeight - bottom + (low ? 6 : -6)
      // There is one more button above this one on some of the nodes.
      const end = box.querySelector('.btn.end')!.getBoundingClientRect()
      const corner = low ? { left: end.left, top: end.top - 50 } : undefined
      const inset: Inset = portrait
        ? { top: Math.max(top + 58, belt + 40) + (d.boss ? 88 : big * 44) + radio * (innerWidth <= 760 ? 104 : 150), bottom: bottom + (innerHeight < 700 ? 52 : 58), left: 8, right: 8, roof: Math.max(roof, belt + 2), floor }
        : { roof, floor, corner, top: top + (low ? 46 : 56) + big * 18, bottom: bottom + (low ? 20 : 26), left: (wide ? 40 : 20) + radio * (wide ? 300 : low ? 250 : 0), right: wide ? 90 : 50 }
      net.setInset(inset)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [net, portrait, teaching])

  const src = source(d)
  const ready = complete(d)
  /** Something about this very turn which is not in the numbers. */
  const warned = d.ice.map((i) => (i.asleep ? undefined : ICE[i.k].note?.(d, i))).find(Boolean)
  const best = preview?.f ?? (hover[0] === 'n' ? there.get(Number(hover.slice(1))) : undefined)
  const moved = best && best.n !== now.n ? best : undefined
  const rule = RULES[d.rule]
  const boss = d.boss ? bosses[d.boss] : undefined
  const met = d.boss ? (g.save.meta.bosses[d.boss] ?? 0) : 0

  return (
    <div
      className={`dive ${portrait ? 'portrait' : ''} ${dir.enemy ? 'enemy' : ''} ${armed ? 'aiming' : ''} ${d.boss ? 'arena' : ''}`}
      ref={root}
      style={{ '--line': line.color, '--who': me.color } as React.CSSProperties}
      onPointerDown={() => {
        if (dir.enemy) dir.skip()
      }}
      onClick={(e) => {
        if (!armed || e.target !== e.currentTarget) return
        const key = kind ? nearest(e.clientX, e.clientY) : ''
        if (key) return touch(key)
        cue('drop')
        setArmed(null)
      }}
    >
      <canvas className="flat-net" ref={flatRef} aria-hidden />
      <header className="dive-top">
        <div className={'sign' + (d.boss ? '' : ' place')}>
          <Bullet code={line.code} />
          <div>
            <b>{d.boss ? ICE[d.boss].name : districtBy(s.d).name}</b>
            <small>
              {d.loop > 0 && `${d.loop + 1}. okruh · `}
              {d.boss ? boss!.title : s.hacker ? `${s.hacker} · ${site(s)[0]}` : site(s)[0]}
            </small>
          </div>
          {rule && (
            <span className={'rule ' + rule.tone} tabIndex={0} {...tipFor(() => <RuleTip k={d.rule} />, 'bottom')}>
              <Icon name="Info" size={14} />
              {rule.name}
            </span>
          )}
        </div>
        <div className="press">
          <StationClock d={d} n={shown.poplach} />
          <Gauge stopa={shown.stopa} plus={calm ? now.n : 0} then={best?.n} caught={calm && now.caught} />
        </div>
        <div className="dive-side">
          <div className="board">
            <GoalSign d={d} />
            {d.bet && <BetSign d={d} />}
          </div>
          <button className="icon-btn ask" aria-label="Nápověda" onClick={() => open('help')}>
            <Icon name="CircleHelp" />
          </button>
          <button className="icon-btn" aria-label="Nastavení" onClick={() => open('settings')}>
            <Icon name="Settings" />
          </button>
        </div>
      </header>
      <div className="belt" style={{ '--s': run.scripts.length } as React.CSSProperties}>
        <Rack n={d.mods.length + d.powers.length}>
          {d.mods.map((k) => (
            <ModBadge key={k} k={k} count={d.mem[k]} flash={dir.flashes[k]} />
          ))}
          {d.powers.map(([k, n]) => (
            <span key={k} className="mod power" tabIndex={0} aria-label={POWERS[k].text(n)} {...tipFor(() => <PowerTip k={k} n={n} />, 'bottom')}>
              <Icon name={CARDS[k]?.icon ?? (k === 'stitdemon' ? 'ShieldPlus' : 'Sparkle')} size={18} />
              {n > 1 && <i>{n}</i>}
            </span>
          ))}
        </Rack>
      </div>

      {net && (
        <div className="net-ui">
          {[
            ...d.nodes.filter((n) => things.has(n.k) && !n.done).map((n) => ({ key: 'o' + n.id, to: 'n' + n.id, node: n.id, tip: () => <NodeTip n={n} d={d} /> })),
            ...shown.ice.map((i) => ({ key: 'b' + i.uid, to: 'i' + i.uid, node: i.node, tip: () => <FoeTip i={d.ice.find((x) => x.uid === i.uid) ?? i} d={d} /> })),
          ]
            // Whoever stands closer covers those behind.
            .sort((a, b) => (portrait ? d.nodes[b.node].x - d.nodes[a.node].x : d.nodes[a.node].y - d.nodes[b.node].y))
            .map((x) => (
              <Body key={x.key} k={x.key} to={x.to} net={net} target={calm && !!armed && pointed(d, kind, x.to, legal) !== undefined} tip={x.tip} onHover={setHover} onClick={touch} />
            ))}
          {d.nodes.map((n) => (
            <Spot
              key={n.id}
              n={n}
              d={d}
              net={net}
              near={calm && !armed ? ways.find((j) => j.to === n.id) : undefined}
              quiet={quiet}
              risk={there.get(n.id)?.n}
              caught={there.get(n.id)?.caught}
              lost={there.get(n.id)?.guest === 0}
              fate={now.guest}
              target={calm && kind === 'uzel' && legal.includes(n.id)}
              here={shown.pos === n.id}
              soon={shown.next.find((x) => x.node === n.id)}
              friend={shown.decoys.find((x) => x.node === n.id)}
              onHover={setHover}
              onClick={touch}
            />
          ))}
          {calm && kind === 'linka' && <Bridges key={legal.join()} list={legal} d={d} net={net} hot={hover} onHover={setHover} onPick={(i) => card && fire(card, i)} />}
          {shown.ice.map((i) => (
            <Foe
              key={i.uid}
              i={i}
              d={d}
              net={net}
              hide={dir.enemy}
              acting={dir.acting === i.uid}
              target={calm && kind === 'ice' && legal.includes(i.uid)}
              after={preview ? (preview.hp.get(i.uid) ?? 0) : outlook?.get(i.uid)}
              hurts={calm ? now.by[i.uid] : undefined}
              speech={dir.speech?.uid === i.uid ? dir.speech.text : undefined}
              hot={hover === 'i' + i.uid}
              onHover={setHover}
              onClick={touch}
            />
          ))}
          <Me dir={dir} net={net} d={d} />
          <Pops dir={dir} net={net} />
        </div>
      )}

      {g.save.settings.hints && <Radio d={d} run={run} busy={dir.enemy} />}

      <div className="dive-left">
        <Energy d={d} takty={shown.takty} />
        <div className="tapes">
          {calm && past.current.length > 0 && (
            <button className={'pile back' + (ready || d.boss ? ' free' : '')} onClick={back} data-go="back" aria-label="Vzít zpět poslední krok" {...tipFor(() => <BackTip />, 'right')}>
              <Icon name="Undo2" size={18} />
              <small>zpět</small>
              <kbd>Z</kbd>
            </button>
          )}
          <button className="pile" onClick={() => open('draw')} aria-label={`Zásobník, ${d.draw.length} programů`}>
            <Icon name="Layers" />
            <b>{d.draw.length}</b>
            <small>zásobník</small>
          </button>
        </div>
      </div>
      <Hand d={d} hand={shown.hand} armed={armed} rev={rev} hover={hover} target={card ? pointed(d, kind, hover, legal) : undefined} setHover={setHover} pick={pick} fire={fire} legal={legal} kind={kind} busy={dir.enemy} nearest={nearest} cancel={() => setArmed(null)} />
      {calm && armed && (card || script) && (
        <AimNote
          card={card}
          script={script}
          d={d}
          target={card ? pointed(d, kind, hover, legal) : undefined}
          ask={kind ? 'Vyber cíl v\u00a0síti.' : 'Klepni znovu a\u00a0spustíš ho.'}
          onClick={() => (armed.k === 'script' ? pickScript(armed.i) : pick(card!, false))}
        />
      )}
      <div className="dive-right">
        <div className="slots">
          {run.scripts.map((k, i) => (
            <button
              key={i + k}
              className={'script ' + (armed?.k === 'script' && armed.i === i ? 'on' : '')}
              aria-label={`Skript ${SCRIPTS[k].name}`}
              data-slot={i}
              onClick={() => pickScript(i)}
              {...tipFor(() => <ScriptTip k={k} />, 'left')}
            >
              <Icon name={SCRIPTS[k].icon} size={20} />
            </button>
          ))}
          {script && (
            <div className="slot-note">
              <ScriptTip k={script} />
              <em>{SCRIPTS[script].target ? 'Vyber cíl v síti.' : 'Klepni znovu a spustíš ho.'}</em>
            </div>
          )}
        </div>
        {load ? (
          <button className="btn download gather" onClick={download} disabled={!calm} data-go="collect" {...tipFor(() => <GatherTip />, 'left')}>
            <Icon name="Download" />
            <span>Posbírat</span>
            <em className="gain">{load.cost ? count(load.cost, 'takt', 'takty', 'taktů') : 'zdarma'}</em>
            <small>{haulText(d, load.to)}</small>
            <kbd>S</kbd>
          </button>
        ) : (
          src && (
            <button className="btn download" onClick={download} disabled={!calm || workCost(d) > d.takty} data-go="work">
              <Icon name={src.k === 'klic' ? 'KeyRound' : src.k === 'spac' ? 'HeartPulse' : 'Download'} />
              <span>{src.k === 'jadro' ? `Stáhnout část ${d.goal.done - (d.goal.need - PARTS(d)) + 1}/${PARTS(d)}` : src.k === 'klic' ? 'Sebrat klíč' : src.k === 'spac' ? 'Probudit' : `Stáhnout ${src.k === 'data' ? `${coins(d, src)} $` : src.k === 'cistic' ? washed(d.stopa, src.value) : 'záznam'}`}</span>
              <kbd>S</kbd>
            </button>
          )
        )}
        {ready && !d.boss && (
          <button className="btn unplug" onClick={go} disabled={!calm} data-go="leave">
            <Icon name="Unplug" />
            <span>Odpojit se</span>
            {minutes(d) > 0 && <em className="gain">+{minutes(d)} min</em>}
            <kbd>Q</kbd>
          </button>
        )}
        {calm && warned && (
          <p className="heed">
            <Icon name="TriangleAlert" size={16} />
            {warned}
          </p>
        )}
        <button className={'btn end ' + (now.caught ? 'deadly' : '')} onClick={finish} disabled={!calm || d.ask.length > 0} data-go="end">
          <span>{dir.enemy ? 'ICE je na tahu' : 'Pustit tah'}</span>
          {calm && (
            <small className={now.n > 0 ? 'bad' : 'good'}>
              {now.caught ? 'Najdou tě' : moved ? signed(now.n) : now.n ? `${signed(now.n)} stopy` : 'Bez stopy'}
              {moved && (
                <em className={moved.n > now.n ? 'bad' : 'good'}>
                  {preview ? '→' : 'skokem'} {moved.caught ? 'najdou tě' : signed(moved.n)}
                </em>
              )}
            </small>
          )}
          <kbd>E</kbd>
        </button>
        <div className="under">
          <button className="pile small" onClick={() => open('used')} aria-label={`Použité programy: ${d.used.length}`}>
            <Icon name="RefreshCw" size={15} />
            <b>{d.used.length}</b>
          </button>
          {d.gone.length > 0 && (
            <button className="pile small" onClick={() => open('gone')} aria-label={`Smazané programy: ${d.gone.length}`}>
              <Icon name="Eraser" size={15} />
              <b>{d.gone.length}</b>
            </button>
          )}
          {!d.boss && !ready && (
            <button
              className="link flee"
              onClick={() => setAsking(true)}
              disabled={!calm || trapped(d)}
              data-go="flee"
              {...tipFor(() => <FleeTip d={d} />, 'left')}
            >
              Utéct
              <small>{trapped(d) ? 'už je pozdě' : toll(d) ? signed(toll(d)) : 'zdarma'}</small>
            </button>
          )}
          {canStop && (
            <button className="pile small halt" onClick={pressHalt} disabled={!calm} data-go="halt" aria-label={`Zastavit hodiny za ${HALT} minuty`} {...tipFor(() => <HaltTip min={run.min} />, 'left')}>
              <Icon name="TimerReset" size={15} />
              <b>{HALT}</b>
            </button>
          )}
        </div>
      </div>

      {dir.flights.map((f) => (
        <div key={f.id} className={'flight ' + CARDS[f.c.k].type} style={{ left: f.from.left, top: f.from.top, width: f.from.width }}>
          <Ticket k={f.c.k} up={f.c.up} />
        </div>
      ))}
      {calm && d.ask[0] && <Choice d={d} onDone={(ids) => act((x) => choose(x, ids))} onBack={past.current.length ? back : undefined} />}
      {asking && (
        <Modal title="Utéct z&nbsp;ponoru?" onClose={() => setAsking(false)}>
          <p>
            Odpojíš se hned a&nbsp;všechno, co z&nbsp;téhle sítě neseš, tu zůstane. Odměnu nedostaneš.{' '}
            {toll(d) ? (
              <>
                Stopa ti stoupne o&nbsp;{toll(d)}&nbsp;% na <b>{d.stopa + toll(d)}&nbsp;%</b>, {[fee(d) && `za poplach ${d.poplach}`, stake(d) && 'za prohranou sázku'].filter(Boolean).join(' a\u00a0')}.
              </>
            ) : (
              <>Dokud síť o&nbsp;tobě neví, nestojí to žádnou stopu.</>
            )}
          </p>
          <div className="row end-row">
            <button className="btn" onClick={() => setAsking(false)}>
              Zůstat
            </button>
            <button
              className="btn danger"
              data-go="flee-now"
              onClick={() => {
                setAsking(false)
                go()
              }}
            >
              Utéct bez kořisti
            </button>
          </div>
        </Modal>
      )}
      {d.boss && d.turn === 1 && !d.sum.programy && !d.sum.skoky && <Entrance k={d.boss} text={boss!.intro[Math.min(met, boss!.intro.length - 1)]} />}
      {s.hacker && d.turn === 1 && !d.sum.programy && !d.sum.skoky && <Meeting name={s.hacker} nemesis={run.nemesis === s.hacker} />}
      {d.result && !dir.busy && (d.boss && d.result === 'splneno' ? <Terminus d={d} run={run} onClick={(e) => twice(e) || over.current?.()} /> : <Verdict d={d} run={run} />)}
    </div>
  )
}

/** Hackers and lords are shown by their portrait, somebody nameless hides under a hood. */
const painted = (i: Ice) => faceOf(i.k === 'vypravci' ? 'vypravci' : undefined, i.hacker ?? ICE[i.k].name) ?? { sheet: 'nomads', n: 4, i: 12 }
/** Where the goal of the dive waits. */
function goalNodes(d: Dive): number[] {
  if (complete(d)) return []
  const all = (k: NetNode['k']) => d.nodes.filter((n) => n.k === k && !n.done).map((n) => n.id)
  switch (d.goal.k) {
    case 'vymaz':
      return all('zaznam')
    case 'pasazer':
      return guest(d) ? [0] : all('spac')
    case 'klice':
      return all(locked(d) ? 'klic' : 'jadro')
    case 'posel': {
      const him = d.ice.filter((i) => i.k === 'posel').map((i) => i.node)
      return him.length ? him : [0]
    }
    case 'boss':
      return []
    default:
      return all('jadro')
  }
}
const keyOf = (kind: string | undefined, t: number) => (kind === 'ice' ? 'i' : kind === 'linka' ? 'l' : 'n') + t
/** Which legal target the pointer means. Pointing at ICE also means its node. */
function pointed(d: Dive, kind: string | undefined, key: string, legal: number[]): number | undefined {
  if (!key) return
  const id = Number(key.slice(1))
  if (kind === 'linka') return key[0] === 'l' && legal.includes(id) ? id : undefined
  const node = key[0] === 'i' ? d.ice.find((i) => i.uid === id)?.node : key[0] === 'n' ? id : undefined
  if (node === undefined) return
  const t = kind === 'ice' ? d.ice.find((i) => i.node === node)?.uid : node
  return t !== undefined && legal.includes(t) ? t : undefined
}

// ---------------------------------------------------------------- top panel

/** How much time is left before the network starts to search. */
function StationClock({ d, n }: { d: Dive; n: number }) {
  const red = redLine(d)
  const left = red - n
  const now = Math.max(0, n - red + 1)
  return (
    <div
      className={'watch ' + (left <= 0 ? 'over' : left < 3 ? 'near' : '')}
      tabIndex={0}
      role="img"
      aria-label={left > 0 ? `Poplach ${n}, pátrání za ${left}` : `Poplach ${n}, síť pátrá`}
      {...tipFor(
        () => (
          <div className="tip-mod">
            <b>Poplach {n}</b>
            <p>Každý tah se ručička posune o&nbsp;1.{d.boss ? '' : ' Ve třetí, šestou, devátou a\u00a0dvanáctou se ohlásí posila a\u00a0o\u00a0tah později dorazí.'}</p>
            <p>
              {left > 0 ? `V\u00a0červeném poli tě síť začne hledat a\u00a0na konci každého tahu přidá stopu, kterou krytí nezastaví.` : `Síť tě hledá. Na konci tahu přidá ${now} % stopy a\u00a0s\u00a0každým dalším o\u00a01 víc. Krytí to nezastaví.`}
            </p>
            {!d.boss && left > 0 && <p>Co zbývá do červené, si odneseš v&nbsp;minutách. Teď by to bylo {left}.</p>}
          </div>
        ),
        'bottom',
      )}
    >
      <Dial n={n} red={red} help={!d.boss} />
      <span className="watch-text">
        <small>{left > 0 ? 'pátrání za' : 'síť pátrá'}</small>
        {left > 0 ? (
          <b>
            <Flaps n={left} /> min
          </b>
        ) : (
          <b className="bad">+{now} %</b>
        )}
      </span>
    </div>
  )
}
const goalIcon: Record<string, string> = { boss: 'Skull', prenos: 'RadioTower', pasazer: 'HeartPulse', vymaz: 'CassetteTape', klice: 'KeyRound', posel: 'Package' }
/** Parts of the core, without the keys to it. */
const PARTS = (d: Dive) => d.goal.need - (d.goal.k === 'klice' ? KEYS : 0)
function GoalSign({ d }: { d: Dive }) {
  const t = goalText[d.goal.k]
  const done = complete(d)
  const step = d.goal.k === 'pasazer' && guest(d) ? 'Zpátky ke vstupu' : d.goal.k === 'klice' ? (locked(d) ? 'Seber klíče' : 'Vytěž jádro') : t.name
  return (
    <div className={'goal ' + (done ? 'done' : '')} tabIndex={0} {...tipFor(() => <div className="tip-mod"><b>{t.name}</b><p>{t.text}</p></div>, 'bottom')}>
      <Icon name={done ? 'Check' : (goalIcon[d.goal.k] ?? 'Atom')} size={16} />
      <span>{done ? 'Splněno' : step}</span>
      {d.goal.k !== 'boss' && !done && (
        <span className="pips">
          {Array.from({ length: d.goal.need }, (_, i) => (
            <i key={i} className={(i < d.goal.done ? 'on' : '') + (d.goal.k === 'klice' && i < KEYS ? ' key' : '')} />
          ))}
        </span>
      )}
    </div>
  )
}
function BetSign({ d }: { d: Dive }) {
  const b = d.bet!
  const def = BETS[b.k]
  const state = betState(d)
  return (
    <div
      className={'bet ' + state}
      tabIndex={0}
      aria-label={`Sázka ${def.name}, ${state === 'lost' ? 'prohraná' : state === 'won' ? 'splněná' : 've hře'}`}
      {...tipFor(
        () => (
          <div className="tip-mod">
            <b>Sázka: {def.name}</b>
            <p>{def.text(b.n)}</p>
            <p>Výhra: {describe(b.pay)}</p>
            {state === 'lost' && <p className="dim">Tahle už je prohraná.{d.hard > 0 ? ' Bude tě stát 3 % stopy.' : ' Nic tě nestojí.'}</p>}
            {state === 'won' && <p>Při odpojení v&nbsp;téhle chvíli se vyplatí.</p>}
          </div>
        ),
        'bottom',
      )}
    >
      <Icon name={state === 'won' ? 'Check' : state === 'lost' ? 'X' : 'Dices'} size={14} />
      <span>{def.name}</span>
      <small>{state === 'lost' ? 'prohráno' : state === 'won' ? describe(b.pay) : (def.now?.(d, b.n) ?? '')}</small>
    </div>
  )
}
const FleeTip = ({ d }: { d: Dive }) => (
  <>
    <b className="tip-title">Utéct</b>
    <p>
      Odpojíš se bez kořisti. Za každý stupeň poplachu to stojí {TUNE.flee}&nbsp;% stopy{stake(d) > 0 && <>, za prohranou sázku {stake(d)}&nbsp;%</>}. Teď {trapped(d) ? fee(d) : toll(d)}&nbsp;%.
      {trapped(d) && ' Tolik už ti nezbývá.'}
    </p>
  </>
)
const HaltTip = ({ min, again }: { min: number; again?: boolean }) => (
  <div className="tip-mod">
    <b>Zastavit hodiny</b>
    <small>Stojí {HALT} minuty z tvých {min}</small>
    <p>Všechno ICE tenhle tah vynechá a&nbsp;na hodinách neubude ani minuta. Jde to jednou za ponor.</p>
    {again && <p className="more">Klepni znovu a&nbsp;zastavíš je.</p>}
  </div>
)
const BackTip = () => (
  <div className="tip-mod">
    <b>Vzít zpět</b>
    <p>Vrátí poslední krok, jako by se nestal. Jde to až do chvíle, kdy lízneš program, rozhodne náhoda nebo pustíš tah.</p>
  </div>
)
const RuleTip = ({ k }: { k: string }) => (
  <div className="tip-mod">
    <b>{RULES[k].name}</b>
    <small>Pravidlo téhle čtvrti</small>
    <p>{RULES[k].text}</p>
  </div>
)
const PowerTip = ({ k, n }: { k: string; n: number }) => (
  <div className="tip-mod">
    <b>{POWERS[k].name}</b>
    <small>Běží do konce ponoru</small>
    <p>{POWERS[k].text(n)}</p>
  </div>
)
function Energy({ d, takty }: { d: Dive; takty: number }) {
  return (
    <div className="energy" aria-label={`${takty} ${plural(takty, 'takt', 'takty', 'taktů')}, ${d.skoky} ${plural(d.skoky, 'skok', 'skoky', 'skoků')} zdarma`}>
      <span className={'takty ' + (takty ? '' : 'out')} tabIndex={0} {...tipFor(() => <div className="tip-mod"><b>Takty</b><p>Platíš jimi programy, stahování i&nbsp;další skoky. Každý tah se obnoví.</p></div>, 'right')}>
        <b>{takty}</b>
        <small>/{d.taktyMax}</small>
      </span>
      <span className={'skoky ' + (d.skoky || empty(d) ? '' : 'out')} tabIndex={0} {...tipFor(() => <div className="tip-mod"><b>Skoky zdarma</b><p>{empty(d) ? 'Síť je prázdná. Dokud do ní nikdo nepřijde, nestojí tě žádný skok nic.' : <>Tolik skoků v&nbsp;tomhle tahu nestojí nic. Každý další stojí 1 takt.</>}</p></div>, 'right')}>
        <Icon name="Route" size={15} />
        <b>{empty(d) ? '∞' : d.skoky}</b>
      </span>
    </div>
  )
}

// ---------------------------------------------------------------- labels in the network

const usePin = (net: NetScene | FlatNet, key: string, dy = 0) => {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => net.pin(ref.current!, key, dy), [net, key, dy])
  return ref
}
const nodeIcon: Partial<Record<NetNode['k'], string>> = {
  data: 'Database',
  rele: 'BatteryCharging',
  stin: 'CloudMoon',
  senzor: 'Cctv',
  jadro: 'Atom',
  zaznam: 'CassetteTape',
  cistic: 'Droplet',
  klic: 'KeyRound',
  vychod: 'LogOut',
}
/** On a phone the nodes stand close together. A tap belongs to the one whose middle is the nearest, and a tap on a small
    label to its owner, unless there is another node right under the finger. */
function hitBy(e: React.MouseEvent, key: string, reach = 99) {
  if (!e.detail) return key
  let far = reach
  for (const el of document.querySelectorAll<HTMLElement>('.spot')) {
    const r = el.getBoundingClientRect()
    // Between two of them rather the one where something happens.
    const n = Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY) + (el.matches('.near, .target') ? 0 : 6)
    if (n < far) [far, key] = [n, el.dataset.key!]
  }
  return key
}
function Spot({
  n,
  d,
  net,
  near,
  quiet,
  risk,
  caught,
  lost,
  fate,
  target,
  here,
  soon,
  friend,
  onHover,
  onClick,
}: {
  n: NetNode
  d: Dive
  net: NetScene | FlatNet
  near?: { cost: number; door: boolean }
  /** Nobody is here, so there is nothing to say about a step which costs nothing. */
  quiet: boolean
  risk?: number
  caught?: boolean
  /** Whoever walks behind the player would not live through a turn which ends here. */
  lost?: boolean
  /** What the follower is left with if the turn ends now. */
  fate?: number
  target: boolean
  here: boolean
  /** Who steps in here soon. */
  soon?: Arrival
  friend?: Decoy
  onHover: (k: string) => void
  onClick: (k: string) => void
}) {
  const key = 'n' + n.id
  const ref = usePin(net, key)
  const shut = n.k === 'jadro' && locked(d)
  const icon = shut ? 'Lock' : nodeIcon[n.k]
  const label = n.done ? '' : n.k === 'data' ? `${coins(d, n)} $` : n.k === 'cistic' ? washed(d.stopa, n.value) : n.k === 'rele' ? '+1' : ''
  return (
    <div className={'pin node-pin' + (near || target ? ' open' : '')} ref={ref}>
      <button
        className={`spot k-${n.k} ${near ? 'near' : ''} ${target ? 'target' : ''} ${here ? 'here' : ''} ${n.done ? 'done' : ''}`}
        data-key={key}
        data-node={n.id}
        aria-label={`${nodeName[n.k]}${label ? ', ' + label : ''}${here ? ', tady jsi' : ''}${near ? `, skok ${near.cost ? 'za ' + near.cost + ' ' + plural(near.cost, 'takt', 'takty', 'taktů') : 'zdarma'}, konec tahu tady ${signed(risk!)} stopy${lost ? ' a cestujícího ztratíš' : ''}` : ''}`}
        onClick={(e) => onClick(hitBy(e, key))}
        {...merge(tipFor(() => (things.has(n.k) && !n.done ? <NodeTip n={n} d={d} /> : null), 'top', 420), {
          onPointerEnter: () => onHover(key),
          onPointerMove: () => onHover(key),
          onPointerLeave: () => onHover(''),
          onFocus: () => onHover(key),
        })}
      />
      <div className="spot-tags" onClick={(e) => onClick(hitBy(e, key, 16))}>
        {icon && !n.done && (
          <span className={'tag k-' + n.k + (shut ? ' shut' : '')} tabIndex={-1} {...tipFor(() => <NodeTip n={n} d={d} />, 'bottom')}>
            <Icon name={icon} size={13} />
            {label}
          </span>
        )}
        {soon && (
          <span className={'tag soon' + (soon.t < d.turn ? ' now' : '')} tabIndex={-1} {...tipFor(() => <SoonTip x={soon} d={d} />, 'bottom')}>
            <Icon name={ICE[soon.k].icon} size={13} />
            {ICE[soon.k].name}
            <em>{soon.t < d.turn ? 'teď' : 'za tah'}</em>
          </span>
        )}
        {friend && (
          <span className={'tag ' + (friend.guest ? 'guest' : 'decoy')} tabIndex={-1} {...tipFor(() => <FriendTip x={friend} d={d} fate={fate} />, 'bottom')}>
            <Icon name={friend.guest ? 'HeartPulse' : 'Ghost'} size={13} />
            {friend.hp}
            {friend.guest && fate !== undefined && fate < friend.hp && (
              <em>
                → {fate || <Icon name="HeartCrack" size={14} />}
              </em>
            )}
          </span>
        )}
        {!!n.trap && (
          <span className="tag trap">
            <Icon name="Bomb" size={13} />
            {n.trap}
          </span>
        )}
        {near && !(quiet && !risk) && (
          <span className={'tag risk ' + (caught ? 'deadly' : risk! > 0 ? 'bad' : 'good')}>
            {near.cost > 0 && <i className="cost">{near.cost}</i>}
            {caught ? 'najdou tě' : risk ? signed(risk) : 'klid'}
            {lost && !caught && <Icon name="HeartCrack" size={13} />}
          </span>
        )}
      </div>
    </div>
  )
}
/** Kinds of nodes which carry a thing worth a word. */
const things = new Set<NetNode['k']>(['data', 'jadro', 'rele', 'senzor', 'zaznam', 'cistic', 'spac', 'stin', 'klic', 'vychod'])
/** The figure itself. The label above it may stand aside, the body is where everybody points first. */
function Body({ k, to, net, target, tip, onHover, onClick }: { k: string; to: string; net: NetScene | FlatNet; target: boolean; tip: () => ReactNode; onHover: (k: string) => void; onClick: (k: string) => void }) {
  const ref = usePin(net, k)
  return (
    <div className="pin" ref={ref}>
      <i
        className={'body' + (target ? ' target' : '')}
        data-key={to}
        aria-hidden
        onClick={(e) => {
          if (byFinger() && !target && to[0] === 'i') showTip(e.currentTarget, tip(), 'top')
          onClick(to)
        }}
        {...merge(tipFor(tip, 'right', 220), {
          onPointerEnter: () => onHover(to),
          onPointerMove: () => onHover(to),
          onPointerLeave: () => onHover(''),
        })}
      />
    </div>
  )
}
const NodeTip = ({ n, d }: { n: NetNode; d: Dive }) => (
  <div className="tip-mod">
    <b>{nodeName[n.k]}</b>
    <p>{n.k === 'jadro' && locked(d) ? 'Zamčené. Otevřou ho dva klíče, které leží jinde v\u00a0síti.' : nodeText[n.k]}</p>
    {n.k === 'cistic' && spare(d.stopa, n.value) > 0 && <p>Co z&nbsp;tebe nemá smýt, prodáš po {SPARE}&nbsp;$ za procento.</p>}
  </div>
)
const GatherTip = () => (
  <div className="tip-mod">
    <b>Posbírat</b>
    <p>Síť je prázdná. Projdeš ji a&nbsp;vezmeš všechno, na co ti v&nbsp;tomhle tahu stačí takty. Nejdřív to, co potřebuje cíl.</p>
    <p className="dim">Senzorům se vyhneš, pokud za nimi neleží cíl.</p>
  </div>
)
function SoonTip({ x, d }: { x: Arrival; d: Dive }) {
  if (x.k === 'posel')
    return (
      <div className="tip-mod">
        <b>Další posel</b>
        <small>{x.t < d.turn ? 'Vyrazí na konci tohohle tahu' : 'Vyrazí na konci příštího tahu'}</small>
        <p>Když někdo stojí na vstupu, počká, až se uvolní.</p>
      </div>
    )
  return (
    <div className="tip-mod">
      <b>Posila: {ICE[x.k].name}</b>
      <small>{x.t < d.turn ? 'Dorazí na konci tohohle tahu' : 'Dorazí na konci příštího tahu'}</small>
      <p>{ICE[x.k].desc}</p>
      <p>Když uzel obsadíš, dovnitř ji nepustíš. Stojí tě to zásah {HOLD[d.act - 1]}. Klam ji zastaví za tebe.</p>
    </div>
  )
}
function FriendTip({ x, d, fate }: { x: Decoy; d: Dive; fate?: number }) {
  const who = guests.find((g) => g.id === d.guest)
  if (x.guest)
    return (
      <div className="tip-mod">
        <b>{who?.name ?? 'Cestující'}</b>
        <small>{who?.role ?? 'Někdo beze jména'}</small>
        <p>Jde vždycky o&nbsp;uzel za tebou. Má ještě {x.hp} integrity a&nbsp;ICE po něm jde taky.</p>
        {fate === 0 ? (
          <p className="wrong">Tenhle tah nevydrží. Síť ho uloží zpátky a&nbsp;musíš ho probudit znovu.</p>
        ) : fate !== undefined && fate < x.hp ? (
          <p className="wrong">Tenhle tah mu vezme {x.hp - fate}.</p>
        ) : (
          <p>Venku bude, jakmile dojdeš na vstup.</p>
        )}
      </div>
    )
  return (
    <div className="tip-mod">
      <b>{x.trail ? 'Stín' : 'Klam'}</b>
      <p>ICE jde po tom, kdo je blíž. Má ještě {x.hp} integrity.</p>
    </div>
  )
}
/** A change of the trace as it is written on the screen. */
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} %`
/** Scissors on the links. They stand in the middle, or a bit further where two of them would lie over each other. */
function Bridges({ list, d, net, hot, onHover, onPick }: { list: number[]; d: Dive; net: NetScene | FlatNet; hot: string; onHover: (k: string) => void; onPick: (i: number) => void }) {
  const root = useRef<HTMLDivElement>(null)
  const ends = useMemo(() => [...new Set(list.flatMap((i) => [d.links[i].a, d.links[i].b]))], [list, d])
  useLayoutEffect(() => {
    const pins = [...root.current!.querySelectorAll<HTMLElement>('.pin')]
    const buttons = [...root.current!.querySelectorAll<HTMLElement>('.bridge')]
    const off = pins.map((el, n) => net.pin(el, 'n' + ends[n]))
    let frame = 0
    let along: number[] = []
    let size = ''
    let settle = 0
    const follow = (now: number) => {
      const at = pins.map((el) => el.getBoundingClientRect())
      const links = list.map((i): [DOMRect, DOMRect] => [at[ends.indexOf(d.links[i].a)], at[ends.indexOf(d.links[i].b)]])
      // The places are chosen when the scissors come up and in a window of another size, never under a hand which is aiming.
      if (size !== `${innerWidth} ${innerHeight}`) {
        size = `${innerWidth} ${innerHeight}`
        settle = now + 400
      }
      if (now < settle) along = middles(links)
      links.forEach(([a, b], n) => (buttons[n].style.transform = `translate(${a.x + (b.x - a.x) * along[n]}px,${a.y + (b.y - a.y) * along[n]}px) translate(-50%,-50%)`))
      frame = requestAnimationFrame(follow)
    }
    follow(performance.now())
    return () => {
      cancelAnimationFrame(frame)
      off.forEach((f) => f())
    }
  }, [net, d, list, ends])
  /** A finger is wider than the scissors, so the nearest ones count. */
  const nearest = (e: React.PointerEvent | React.MouseEvent, i: number) => {
    let best = Infinity
    for (const el of root.current!.querySelectorAll<HTMLElement>('.bridge')) {
      const r = el.getBoundingClientRect()
      const far = Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY)
      if (far < best) [best, i] = [far, Number(el.dataset.key!.slice(1))]
    }
    return i
  }
  return (
    <div className="bridges" ref={root}>
      {ends.map((id) => (
        <div key={id} className="pin" />
      ))}
      {list.map((i) => (
        <button key={i} className={'bridge ' + (hot === 'l' + i ? 'on' : '')} data-key={'l' + i} aria-label={`Linka ${d.links[i].a}–${d.links[i].b}`} onPointerMove={(e) => onHover('l' + nearest(e, i))} onPointerLeave={() => onHover('')} onClick={(e) => onPick(e.detail ? nearest(e, i) : i)}>
          <Icon name="Scissors" size={16} />
        </button>
      ))}
    </div>
  )
}
const statusIcon: Record<string, string> = {
  vir: 'Biohazard',
  zmraz: 'Snowflake',
  trhlina: 'Bug',
  ruseni: 'WifiOff',
  vykon: 'ChevronsUp',
  korist: 'Focus',
  zmateni: 'Shuffle',
  neviditelnost: 'VenetianMask',
  rozbeh: 'Rabbit',
  teplo: 'Flame',
  ozvena: 'Repeat',
  minuti: 'Wind',
  takty: 'BatteryCharging',
  lizni: 'Layers',
  skoky: 'Route',
}
function Foe({
  i,
  d,
  net,
  hide,
  acting,
  target,
  after,
  hurts,
  speech,
  hot,
  onHover,
  onClick,
}: {
  i: Ice
  d: Dive
  net: NetScene | FlatNet
  hide: boolean
  acting: boolean
  target: boolean
  after?: number
  hurts?: number
  speech?: string
  hot: boolean
  onHover: (k: string) => void
  onClick: (k: string) => void
}) {
  const key = 'i' + i.uid
  const ref = usePin(net, key, 0.12)
  const def = ICE[i.k]
  const real = d.ice.find((x) => x.uid === i.uid)
  const list = real && !hide ? badges(d, real) : []
  const loss = after !== undefined && after < i.hp ? i.hp - after : 0
  return (
    <div className={`pin foe-pin ${hot ? 'hot' : ''} ${acting ? 'acting' : ''}`} ref={ref}>
      <button
        className={`foe ${def.rank ?? ''} ${i.k === 'posel' ? 'parcel' : ''} ${target ? 'target' : ''} ${hurts ? 'threat' : ''} ${i.asleep ? 'asleep' : ''}`}
        data-key={key}
        data-ice={i.k}
        aria-label={`${i.hacker ?? def.name}, integrita ${i.hp} z ${i.max}. ${list.map((b) => b.text).join(' ')}`}
        onClick={(e) => {
          if (byFinger() && !target) showTip(e.currentTarget, <FoeTip i={real ?? i} d={d} />, 'bottom')
          onClick(key)
        }}
        {...merge(tipFor(() => <FoeTip i={real ?? i} d={d} />, 'right'), {
          onPointerEnter: () => onHover(key),
          onPointerMove: () => onHover(key),
          onPointerLeave: () => onHover(''),
          onFocus: () => onHover(key),
        })}
      >
        {speech && <q className="speech">{speech}</q>}
        {list.length > 0 && (
          <span className="plans">
            {list.map((b, n) => (
              <span key={n} className={'plan ' + b.tone + (hurts && b.tone === 'attack' ? ' live' : '')}>
                <Icon name={b.icon} size={16} stroke={2} />
                {b.n}
              </span>
            ))}
          </span>
        )}
        <span className="foe-name">
          <Icon name={def.icon} size={12} />
          {i.hacker ?? def.name}
        </span>
        <span className="hp">
          <i style={{ width: (i.hp / i.max) * 100 + '%' }} />
          {loss > 0 && <i className="loss" style={{ left: (after! / i.max) * 100 + '%', width: (loss / i.max) * 100 + '%' }} />}
          <b>
            {i.hp}
            {loss > 0 && <em>{after! <= 0 ? ' zničeno' : ` → ${after}`}</em>}
          </b>
          {i.armor > 0 && (
            <span className="armor">
              <Icon name="Shield" size={13} />
              {i.armor}
            </span>
          )}
        </span>
        <span className="marks">
          {Object.entries(i.st)
            .filter(([, n]) => n)
            .map(([k, n]) => (
              <span key={k} className={'st t-' + k}>
                <Icon name={statusIcon[k]} size={12} />
                {k === 'korist' ? '' : n}
              </span>
            ))}
        </span>
      </button>
    </div>
  )
}
const merge = (a: Record<string, (e: never) => void>, b: Record<string, () => void>) => {
  const out: Record<string, (e: never) => void> = { ...a }
  for (const [k, f] of Object.entries(b)) {
    const g = a[k]
    out[k] = (e) => {
      g?.(e)
      f()
    }
  }
  return out
}
function FoeTip({ i, d }: { i: Ice; d: Dive }) {
  const def = ICE[i.k]
  const h = i.hacker ? hackers.find((x) => x.name === i.hacker) : undefined
  const st = Object.keys(i.st).filter((k) => i.st[k as 'vir'])
  return (
    <div className="tip-foe">
      <header>
        {h || def.rank === 'boss' ? (
          <Face who={i.k === 'vypravci' ? 'vypravci' : undefined} name={h?.name ?? def.name} size={56} />
        ) : (
          i.k in figures && <img className="tip-shot" src={`./art/net/${i.k}.webp`} alt="" />
        )}
        <div>
          <b>{i.hacker ?? def.name}</b>
          <small>
            {h ? `${h.style} · ` : ''}
            {i.hp} / {i.max} integrity{i.armor ? ` · pancíř ${i.armor}` : ''}
          </small>
        </div>
      </header>
      <p className="dim">{def.desc}</p>
      {badges(d, i).map((b, n) => (
        <p key={n} className={'tip-plan ' + b.tone}>
          <Icon name={b.icon} size={16} />
          <span>{b.text}</span>
        </p>
      ))}
      {!i.asleep && !i.st.zmateni && <p className="dim">{quarry(d, i)}</p>}
      {h && (
        <p className="tip-plan prize">
          <Icon name="Trophy" size={16} />
          <span>Porazit ho nemusíš. Když padne, vynese modul, vylepšení programu a&nbsp;{washed(d.stopa, SWEEP)}{d.stopa >= SWEEP ? ' stopy' : ''}.</span>
        </p>
      )}
      <Terms keys={st} />
    </div>
  )
}
function Me({ dir, net, d }: { dir: Director; net: NetScene | FlatNet; d: Dive }) {
  const ref = usePin(net, 'me', 0.1)
  const { p, kryti } = dir.shown
  const list = (Object.keys(p) as (keyof typeof p)[]).filter((k) => p[k] > 0)
  return (
    <div className="pin me-pin" ref={ref}>
      <div className="me">
        {list.length > 0 && (
          <span className="marks">
            {list.map((k) => (
              <span key={k} className={'st t-' + k} tabIndex={0} {...tipFor(() => <MarkTip k={k} n={p[k]} />, 'top')}>
                <Icon name={statusIcon[k]} size={13} />
                {k === 'neviditelnost' ? '' : p[k]}
              </span>
            ))}
          </span>
        )}
        {kryti > 0 && (
          <span className="cover" key={kryti}>
            <Icon name="Shield" size={26} stroke={2} />
            <b>{kryti}</b>
          </span>
        )}
        {d.tape.length > 0 && (
          <span className="st t-ozvena" tabIndex={0} {...tipFor(() => <div className="tip-mod"><b>Nahráno na příští tah</b>{d.tape.map(([k, up], i) => <p key={i}>{CARDS[k].name}{up ? '+' : ''}</p>)}</div>, 'top')}>
            <Icon name="CassetteTape" size={13} />
            {d.tape.length}
          </span>
        )}
      </div>
    </div>
  )
}
const markText: Record<string, (n: number) => string> = {
  rozbeh: (n) => `Tvůj příští útok má zásah o\u00a0${n} větší.`,
  ozvena: (n) => (n === 1 ? 'Příští program se přehraje dvakrát.' : `Příští ${n} programy se přehrají dvakrát.`),
  minuti: (n) => (n === 1 ? 'Příští zásah tě mine.' : `Příštích ${n} zásahů tě mine.`),
  takty: (n) => `Příští tah máš o\u00a0${n} ${plural(n, 'takt', 'takty', 'taktů')} víc.`,
  lizni: (n) => `Příští tah lízneš o\u00a0${n} ${plural(n, 'program', 'programy', 'programů')} víc.`,
  skoky: (n) => `Příští tah máš o\u00a0${n} ${plural(n, 'skok', 'skoky', 'skoků')} zdarma víc.`,
  ruseni: () => 'Tvoje útoky jsou o\u00a0čtvrtinu slabší.',
  trhlina: () => 'Zásahy, které dostaneš, jsou o\u00a0polovinu větší.',
}
function MarkTip({ k, n }: { k: string; n: number }) {
  return (
    <div className="tip-mod">
      <b>
        {statusName[k]} {k === 'neviditelnost' ? '' : n}
      </b>
      {markText[k] ? <p>{markText[k](n)}</p> : <Terms keys={[k]} />}
    </div>
  )
}
function Pops({ dir, net }: { dir: Director; net: NetScene | FlatNet }) {
  return (
    <>
      {dir.pops.map((p) => (
        <PopText key={p.id} k={p.key} text={p.text} tone={p.tone} net={net} n={p.id} />
      ))}
    </>
  )
}
function PopText({ k, text, tone, net, n }: { k: string; text: string; tone: string; net: NetScene | FlatNet; n: number }) {
  const ref = useRef<HTMLDivElement>(null)
  // The place is fixed at the start, somebody who has just died still shows the last number.
  useLayoutEffect(() => {
    const off = net.pin(ref.current!, k, -0.2)
    const t = setTimeout(off, 60)
    return () => {
      clearTimeout(t)
      off()
    }
  }, [net, k])
  return (
    <div className="pin" ref={ref}>
      <span className={'pop ' + tone} style={{ '--drift': ((n * 37) % 40) - 20 + 'px' } as React.CSSProperties}>
        {text}
      </span>
    </div>
  )
}

// ---------------------------------------------------------------- hand

function Hand({
  d,
  hand,
  armed,
  rev,
  hover,
  target,
  setHover,
  pick,
  fire,
  legal,
  kind,
  busy,
  nearest,
  cancel,
}: {
  d: Dive
  hand: Card[]
  armed: Armed
  rev: number
  hover: string
  target?: number
  setHover: (k: string) => void
  pick: (c: Card, quick: boolean) => void
  fire: (c: Card, t: number, from?: DOMRect) => void
  legal: number[]
  kind?: string
  busy: boolean
  nearest: (x: number, y: number) => string
  cancel: () => void
}) {
  const drag = useRef<{ c: Card; x: number; y: number; on: boolean; el: HTMLElement; type: string } | null>(null)
  const aimLine = useRef<SVGPathElement>(null)
  const latest = useRef({ legal, kind })
  latest.current = { legal, kind }
  const mid = (hand.length - 1) / 2
  /** Somebody under the pointer who can be hit, otherwise the closest one. */
  const meant = (el: HTMLElement | undefined, e: React.PointerEvent) => {
    const key = el?.dataset.key ?? ''
    return key && pointed(d, latest.current.kind, key, latest.current.legal) !== undefined ? key : nearest(e.clientX, e.clientY) || key
  }
  const move = (e: React.PointerEvent) => {
    const g = drag.current
    if (!g) return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.on) {
      if (Math.hypot(dx, dy) < 14 || dy > 4) return
      if (why(d, g.c)) return
      g.on = true
      if (armed?.k !== 'card' || armed.id !== g.c.id) pick(g.c, false)
    }
    const def = CARDS[g.c.k]
    if (def.target) {
      const r = g.el.getBoundingClientRect()
      const x = r.left + r.width / 2
      const y = r.top + 10
      aimLine.current?.setAttribute('d', `M${x} ${y} Q${x} ${(y + e.clientY) / 2 - 90} ${e.clientX} ${e.clientY}`)
      const el = document.elementsFromPoint(e.clientX, e.clientY).find((x) => (x as HTMLElement).dataset?.key) as HTMLElement | undefined
      setHover(meant(el, e))
    } else g.el.style.translate = `${dx}px ${dy}px`
  }
  const up = (e: React.PointerEvent) => {
    const g = drag.current
    drag.current = null
    aimLine.current?.setAttribute('d', '')
    if (!g) return
    g.el.style.translate = ''
    if (!g.on) {
      pick(g.c, g.type === 'mouse')
      return
    }
    const def = CARDS[g.c.k]
    const box = g.el.getBoundingClientRect()
    if (def.target) {
      const key = meant(document.elementsFromPoint(e.clientX, e.clientY).find((x) => (x as HTMLElement).dataset?.key) as HTMLElement | undefined, e)
      const t = key ? pointed(d, latest.current.kind, key, latest.current.legal) : undefined
      if (t !== undefined) fire(g.c, t, box)
      else cancel()
    } else if (g.y - e.clientY > 90) fire(g.c, -1, new DOMRect(e.clientX - box.width / 2, e.clientY - box.height / 2, box.width, box.height))
    else cancel()
  }
  return (
    <>
      <svg className="aim-line" aria-hidden>
        <path ref={aimLine} />
      </svg>
      <div className={'hand ' + (busy ? 'busy' : '')} style={{ '--n': Math.max(5, hand.length) } as React.CSSProperties}>
        {hand.map((c, i) => {
          const can = !why(d, c)
          const on = armed?.k === 'card' && armed.id === c.id
          const off = i - mid
          const drop = mid ? (off / mid) ** 2 * Math.min(18, mid * 7) : 0
          return (
            <button
              key={c.id}
              data-card={c.id}
              data-k={c.k}
              className={`held ${can ? 'can' : ''} ${on ? 'on' : ''} ${c.eth ? 'eth' : ''}`}
              style={{ '--i': i, '--rot': off * Math.min(2.4, 13 / hand.length) + 'deg', '--drop': drop + 'px' } as React.CSSProperties}
              aria-label={`${i + 1}. ${CARDS[c.k].name}, cena ${price(d, c) < 0 ? 'všechny takty' : price(d, c)}`}
              onPointerDown={(e) => {
                if (e.button) return
                e.currentTarget.setPointerCapture(e.pointerId)
                drag.current = { c, x: e.clientX, y: e.clientY, on: false, el: e.currentTarget, type: e.pointerType }
              }}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={() => {
                if (drag.current) drag.current.el.style.translate = ''
                drag.current = null
                aimLine.current?.setAttribute('d', '')
              }}
              onClick={(e) => {
                // Real clicks come from the pointer, this one is a keyboard or a screen reader.
                if (e.detail === 0) pick(c, true)
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse' && !drag.current) setHover('c' + c.id)
              }}
              onPointerLeave={() => {
                if (!drag.current) setHover('')
              }}
            >
              <Ticket k={c.k} up={c.up} cost={price(d, c)} d={d} target={on ? target : undefined} v={rev} mark={c.eth ? 'prchavý' : undefined} />
              {hover === 'c' + c.id && (
                <aside className="held-tip">
                  <CardTip k={c.k} up={c.up} />
                </aside>
              )}
            </button>
          )
        })}
      </div>
    </>
  )
}
/** A program asks which other program to use. */
function Choice({ d, onDone, onBack }: { d: Dive; onDone: (ids: number[]) => void; onBack?: () => void }) {
  const a = d.ask[0]
  const [ids, setIds] = useState<number[]>([])
  useEffect(() => setIds([]), [a])
  const pool = a.from === 'draw' ? sortDeck(d.draw) : d[a.from]
  return (
    <div className="veil soft">
      <div className="choice" role="dialog" aria-modal="true" aria-label={a.text}>
        <h2>{a.text}</h2>
        <div className="tickets">
          {pool.map((c) => (
            <button
              key={c.id}
              className={'pickable ' + (ids.includes(c.id) ? 'on' : '')}
              data-choose={c.id}
              onClick={() => {
                if (a.n === 1) return onDone([c.id])
                setIds(ids.includes(c.id) ? ids.filter((x) => x !== c.id) : ids.length < a.n ? [...ids, c.id] : ids)
              }}
            >
              <Ticket k={c.k} up={c.up} />
            </button>
          ))}
        </div>
        <div className="row end-row">
          {onBack && (
            <button className="btn quiet" onClick={onBack} data-go="unplay">
              <Icon name="Undo2" size={18} />
              Vzít zpět
            </button>
          )}
          {a.skip && (
            <button className="btn" onClick={() => onDone([])} data-go="skip">
              Nic nevybrat
            </button>
          )}
          {a.n > 1 && (
            <button className="btn primary" disabled={!ids.length} onClick={() => onDone(ids)} data-go="confirm">
              Potvrdit
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- entrances and ends

function Entrance({ k, text }: { k: string; text: string }) {
  return (
    <div className="entrance" aria-hidden>
      <Face who={k === 'vypravci' ? 'vypravci' : undefined} name={ICE[k].name} />
      <div>
        <small>{bosses[k].title}</small>
        <h1>{ICE[k].name}</h1>
        <q>{text}</q>
      </div>
    </div>
  )
}
function Meeting({ name, nemesis }: { name: string; nemesis: boolean }) {
  const h = hackers.find((x) => x.name === name)!
  return (
    <div className="entrance small" aria-hidden>
      <Face name={name} />
      <div>
        <small>{nemesis ? 'Čeká na tebe od minula' : h.style}</small>
        <h1>{name}</h1>
        <q>{h.hello}</q>
      </div>
    </div>
  )
}
/** The line is done. Every stop of this ride lights up once more, the end station last. */
function Terminus({ d, run, onClick }: { d: Dive; run: Run; onClick: (e: React.MouseEvent) => void }) {
  const line = lineOf(run.act)
  return (
    <div className="verdict terminus" onClick={onClick} role="status">
      <small>{line.name}</small>
      <h1>Linka {line.code} je tvoje</h1>
      <ol className="strip" aria-hidden>
        {run.path.map((id, i) => (
          <li key={id} className={run.map[id].boss ? 'last' : ''} style={{ '--i': i } as React.CSSProperties}>
            <Icon name={run.map[id].boss ? ICE[d.boss!].icon : kinds[run.map[id].k].icon} size={run.map[id].boss ? 30 : 18} />
          </li>
        ))}
      </ol>
      <p>{bosses[d.boss!].gone}</p>
    </div>
  )
}
function Verdict({ d, run }: { d: Dive; run: Run }) {
  const text = d.result === 'splneno' ? 'Odpojeno' : d.result === 'utek' ? 'Spojení přerušeno' : 'Našli tě'
  const line =
    d.result === 'splneno'
      ? (d.sum.stopa ? `Stopa ${d.stopa} %` : 'Nikdo o\u00a0tobě neví') + (minutes(d) ? `, ušetřené minuty: ${minutes(d)}` : '')
      : d.result === 'utek'
        ? 'Kořist zůstala v\u00a0síti'
        : (run.dive?.killer ?? d.killer ?? '')
  return (
    <div className={'verdict ' + d.result}>
      <h1>{text}</h1>
      <p>
        <Rich text={line} />
      </p>
    </div>
  )
}
