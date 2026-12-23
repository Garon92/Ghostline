import { useState } from 'react'
import { CARDS, MODS, RECIPES, count, halves, isFused, misfit, pairOf, weld, type Card } from '../core/index.ts'
import { COST, NOISE, matches, press, scrap, type Run } from '../core/run.ts'
import { cue } from '../audio/sound.ts'
import { CardTip, Ticket, Times, piles, sortDeck, tipFor } from './bits'
import { Note } from './Hud'
import { Icon } from './icons'
import { Frame, Go, act } from './Stops'
import { game } from './store.ts'

// Depo: two programs go into the press and one comes out. What it will be is known before the wheel turns.

export function Depot({ run }: { run: Run }) {
  const p = run.press!
  const [chosen, setChosen] = useState<number[]>([])
  // While the ram comes down, the save already holds the result. The bench still shows what lies under it.
  const [under, setUnder] = useState<{ a: Card; b: Card; fresh: boolean; paid: boolean; deck: Card[] }>()
  const busy = !!under
  const deck = under?.deck ?? run.deck
  const [a, b] = under ? [under.a, under.b] : chosen.map((id) => deck.find((c) => c.id === id))
  const out = a && b && !misfit(a, b) ? weld(a, b) : undefined
  const takty = (c: { k: string; up: number }) => CARDS[c.k].cost[c.up ? 1 : 0]
  const saved = out && takty(out) >= 0 ? takty(a!) + takty(b!) - takty(out) : 0
  const secret = out && RECIPES[pairOf(out.k)]
  const fresh = under?.fresh ?? (!!secret && !run.known.includes(pairOf(out.k)) && !run.welded.includes(pairOf(out.k)))
  // The press starts once, for minutes twice.
  const paid = under?.paid ?? !p.left
  const over = p.made === '-' || (paid && !!p.paid)
  const poor = paid && run.min < COST.lis
  const shut = over || poor
  // Every pile keeps its place, also the one which has just gone under the ram.
  const pool = piles(sortDeck(deck)).map(({ c }) => {
    const left = deck.filter((x) => x.k === c.k && x.up === c.up && x !== a && x !== b)
    return { c: left[0] ?? c, n: left.length }
  })
  const fits = a && !b ? new Set(matches(run, a.id)) : undefined
  const choose = (c: Card) => {
    if (busy || shut) return
    const problem = a && !b ? misfit(a, c) : !a && !run.deck.some((x) => x !== c && !misfit(c, x)) ? misfit(c, run.deck.find((x) => x !== c)!) : b ? 'Lis je plný. Nejdřív z\u00a0něj něco vyndej.' : null
    if (!act(problem, 'lift')) return
    setChosen([...chosen, c.id])
  }
  const start = () => {
    if (!a || !b) return
    const before = { a, b, fresh, paid, deck: [...run.deck] }
    const problem = press(run, a.id, b.id)
    if (problem) return void act(problem)
    setUnder(before)
    cue('weld')
    // The ram needs half a second to come down, the program is ready in the save at once.
    setTimeout(
      () => {
        setUnder(undefined)
        setChosen([])
        act(null, fresh ? 'gift' : 'card')
      },
      game.save.settings.still ? 60 : 900,
    )
  }
  const made = !busy && p.made && p.made !== '-' ? p.made : undefined
  const madeUp = run.got.find((g) => g.id === made)?.up ?? 0
  const slot = (c: Card | undefined, n: number) =>
    c ? (
      <button className="press-in" onClick={() => !busy && setChosen(chosen.filter((x) => x !== c.id))} data-out={n} aria-label={`Vyndat ${CARDS[c.k].name}`} {...tipFor(() => <CardTip k={c.k} up={c.up} />, 'right')}>
        <Ticket k={c.k} up={c.up} />
      </button>
    ) : (
      <span className="press-in empty">
        <b>{n + 1}</b>
        {n ? 'Druhý program' : 'První program'}
      </span>
    )
  return (
    <Frame
      run={run}
      kind="depo"
      busy={busy}
      title="Depo"
      sub="Dva programy do lisu, jeden ven"
      foot={
        <>
          {!p.made && !busy && (
            <button className="btn" data-go="scrap" onClick={() => act(scrap(run), 'money')}>
              <Icon name="CircleDollarSign" /> Nelisovat, vzít 30&nbsp;$
            </button>
          )}
          <Go run={run} quiet={!made && p.made !== '-'} label={p.made ? 'Zpátky na trať' : 'Nechat to být'} />
        </>
      }
      side={
        p.hint && (
          <p className="chalk">
            <small>Na zdi je vyškrábáno</small>
            <q>{RECIPES[p.hint].hint}</q>
          </p>
        )
      }
    >
      <div className={'bench ' + (busy ? 'busy' : '')}>
        {made && !a ? (
          <>
            <span className="press-out made" {...tipFor(() => <CardTip k={made} up={madeUp} />, 'right')}>
              <Ticket k={made} up={madeUp} />
            </span>
            <div className="bench-note">
              <b>{CARDS[made].name} je v&nbsp;balíčku</b>
              <span>{RECIPES[pairOf(made)] ? 'Tahle dvojice má něco navíc. Recept si najdeš v\u00a0deníku.' : 'Místo dvou programů budeš lízat jeden.'}</span>
              {!over && (
                <small>{poor ? `Další kolo stojí ${COST.lis}\u00a0minuty, tolik jich nemáš.` : paid ? `Lis může jet ještě jednou za ${COST.lis}\u00a0minuty.` : 'Lis může jet ještě jednou.'}</small>
              )}
            </div>
          </>
        ) : p.made === '-' ? (
          <div className="bench-note">
            <b>Lis stojí</b>
            <span>Šrot je prodaný a&nbsp;olej studený.</span>
          </div>
        ) : (
          <>
            {slot(a, 0)}
            <span className="bench-sign">
              <Icon name="Plus" size={26} />
            </span>
            {slot(b, 1)}
            <span className="bench-sign">
              <Icon name="ArrowRight" size={28} />
            </span>
            <span className={'press-out ' + (out ? (secret ? 'secret' : '') : 'empty')}>
              {out ? <Ticket k={out.k} up={out.up} /> : <Icon name="Combine" size={40} stroke={1.2} />}
            </span>
            <div className="bench-note">
              {out ? (
                <>
                  <b>{CARDS[out.k].name}</b>
                  <span>{secret ? (fresh ? 'Tyhle dva do sebe zapadly. Umí spolu něco navíc!' : 'Známý recept, umí něco navíc.') : saved > 0 ? `Udělá jedno po druhém a\u00a0ušetří ${saved > 1 ? count(saved, 'takt', 'takty', 'taktů') : 'takt'}.` : 'Udělá jedno po druhém a\u00a0v\u00a0ruce zabere jedno místo.'}</span>
                  <button className="btn primary" data-go="press" disabled={busy || shut} onClick={start}>
                    <Icon name="Combine" /> Pustit lis {paid && <span className="cost">{COST.lis} min</span>}
                  </button>
                  <small>Je ho slyšet přes půl města, +{NOISE}&nbsp;% stopy.</small>
                </>
              ) : (
                <span>{a ? 'Teď druhý. Šedé programy k\u00a0němu nejdou.' : 'Vyber z\u00a0balíčku dva programy. Nový udělá obojí a\u00a0v\u00a0ruce zabere jedno místo.'}</span>
              )}
            </div>
          </>
        )}
      </div>
      <div className={'block ' + (shut ? 'spent' : '')}>
        <div className="block-head">
          <h2>Balíček</h2>
          <span className="dim">{count(run.deck.length, 'program', 'programy', 'programů')}</span>
        </div>
        <div className="tickets offer bench-deck">
          {pool.map(({ c, n }) => {
            const off = shut || !!b || (fits ? !fits.has(c.id) : CARDS[c.k].type === 'smeti' || isFused(c.k))
            if (!n)
              return (
                <button key={c.k + c.up} className="pickable away" disabled={busy} data-back={c.k} aria-label={`Vyndat ${CARDS[c.k].name} z lisu`} onClick={() => setChosen(chosen.filter((x) => x !== c.id))}>
                  <Ticket k={c.k} up={c.up} />
                  <i>v&nbsp;lisu</i>
                </button>
              )
            return (
              <button key={c.k + c.up} className={'pickable ' + (off ? 'no ' : '') + (n > 1 ? 'pile-of' : '')} data-weld={c.k} data-choose={c.id} aria-disabled={off} onClick={() => choose(c)} {...tipFor(() => (fits && a && !fits.has(c.id) ? <Note title={CARDS[c.k].name} text={misfit(a, c) ?? ''} /> : <CardTip k={c.k} up={c.up} />), 'right')}>
                <Ticket k={c.k} up={c.up} />
                <Times n={n} />
              </button>
            )
          })}
        </div>
      </div>
    </Frame>
  )
}
/** Names of both halves, for the book and for tips. */
export const partsOf = (k: string) => halves(k).map((h) => CARDS[h.k].name + (h.up ? '+' : ''))
export const lendName = (k: string) => MODS[k].name
