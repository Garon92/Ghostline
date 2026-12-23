import { useEffect } from 'react'
import { connect, mixer, muffle, tune } from '../audio/sound.ts'
import { lineOf } from '../world/districts.ts'
import { Backdrop } from './backdrop'
import { TipLayer, hideTip, preload } from './bits'
import { Book } from './Book'
import { Depot } from './Depot'
import { City } from './City'
import { DiveScreen } from './Dive'
import { Finale, Summary } from './End'
import { FilmLayer } from './Film'
import { Gate, Turnstile } from './Gate'
import { Hub } from './Hub'
import { Icon } from './icons'
import { Panels } from './Panels'
import { Platform } from './Platform'
import { RideMap } from './RideMap'
import { Call, Finds, Market, Picks, Reward, Shelter } from './Stops'
import { game, go, listen, open, say, set, takeOver, useGame } from './store.ts'
import type { Run } from '../core/run.ts'

function Ride({ run }: { run: Run }) {
  const key = run.seed + ':' + run.act + ':' + run.at
  const picking = run.picks.length > 0
  useEffect(() => preload(run.deck), [run.deck.length, run])
  return (
    <>
      {run.stage === 'dar' ? (
        <Turnstile key={run.seed} run={run} />
      ) : run.stage === 'mapa' ? (
        <RideMap key={run.seed + ':' + run.act} run={run} />
      ) : run.stage === 'ponor' && run.dive ? (
        <DiveScreen key={key} />
      ) : run.stage === 'odmena' ? (
        <Reward key={key} run={run} />
      ) : run.stage === 'trh' ? (
        <Market key={key} run={run} />
      ) : run.stage === 'utociste' ? (
        <Shelter key={key} run={run} />
      ) : run.stage === 'vysilani' ? (
        <Call key={key} run={run} />
      ) : run.stage === 'nalez' ? (
        <Finds key={key} run={run} />
      ) : run.stage === 'depo' ? (
        <Depot key={key} run={run} />
      ) : run.finale ? (
        <Finale run={run} />
      ) : (
        <Summary />
      )}
      {picking && <Picks run={run} />}
    </>
  )
}
export function App() {
  const g = useGame()
  const run = g.save.run
  const { sound, mix } = g.save.settings
  const window_ = !!g.panel || g.stale || !!run?.picks.length
  useEffect(() => listen(), [])
  useEffect(() => connect(), [])
  useEffect(() => mixer(sound && !g.stale, mix), [sound, mix, g.stale])
  useEffect(() => muffle(window_), [window_])
  // A ride without its screen, or a screen without its ride, always leads home.
  const screen = g.screen === 'ride' && !run ? (g.ended ? 'end' : 'hub') : g.screen
  const place = screen === 'ride' && run ? run.stage : screen
  useEffect(() => {
    hideTip()
    const act = run && screen === 'ride' ? run.act : 0
    tune(act ? lineOf(act).art : 'neon', place, run?.dive?.boss)
  }, [place, screen, run, run?.act, run?.dive?.boss])
  useEffect(() => {
    if (!g.toast) return
    const id = g.toast.id
    const t = setTimeout(() => {
      if (game.toast?.id === id) game.toast = undefined
    }, 2300)
    return () => clearTimeout(t)
  }, [g.toast])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key.toLowerCase() === 'm') {
        set({ sound: !game.save.settings.sound })
        say(game.save.settings.sound ? 'Zvuk zapnutý' : 'Zvuk vypnutý', false)
      }
      // Whatever else listens to Escape has a dialog or an aimed program on the screen.
      if (e.key === 'Escape' && !document.querySelector('[role=dialog], .dive.aiming')) open('settings')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <>
      <Backdrop />
      <main className="app" data-screen={screen} data-stage={place}>
        {screen === 'hub' && <Hub />}
        {screen === 'gate' && <Gate />}
        {screen === 'ride' && run && !g.film && <Ride run={run} />}
        {screen === 'end' && <Summary />}
        {screen === 'city' && <City />}
        {screen === 'book' && <Book />}
        {screen === 'platform' && <Platform />}
        {screen === 'ride' && g.film && <FilmLayer film={g.film} />}
        <div className="wipe" key={place + (run?.at ?? '') + !!g.film} aria-hidden />
        <Panels />
        {g.stale && (
          <div className="veil">
            <div className="modal">
              <header>
                <h2>Hra běží v&nbsp;jiném okně</h2>
              </header>
              <div className="modal-body">
                <p>Tady je pozastavená, aby si obě okna nepřepisovala postup.</p>
                <div className="row end-row">
                  <button className="btn primary" onClick={takeOver}>
                    Hrát tady
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {g.volatile && (
          <button className="volatile" onClick={() => go('hub')}>
            <Icon name="Info" size={15} /> Prohlížeč nedovoluje ukládat. Po zavření okna se postup ztratí.
          </button>
        )}
      </main>
      {g.toast && (
        <div className={'toast ' + (g.toast.bad ? 'bad' : '')} key={g.toast.id} role="status">
          {g.toast.text}
        </div>
      )}
      <TipLayer />
    </>
  )
}
