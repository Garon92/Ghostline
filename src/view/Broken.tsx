import { Component, type ReactNode } from 'react'
import { finish } from '../core/meta.ts'
import { flush, game } from './store.ts'

/** The last net under the whole game. Nothing found so far is lost, whatever has just failed. */
export class Broken extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  again = () => {
    flush()
    location.reload()
  }
  end = () => {
    const { meta, run } = game.save
    game.save.run = undefined
    try {
      if (run) finish(meta, run, Date.now())
    } catch {
      meta.memories += run?.memories ?? 0
    }
    this.again()
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="app">
        <div className="veil">
          <div className="modal" role="alertdialog" aria-labelledby="broken">
            <header>
              <h2 id="broken">Vlak zůstal stát v&nbsp;tunelu</h2>
            </header>
            <div className="modal-body">
              <p>Něco se ve hře pokazilo. Postup je uložený, většinou stačí hru načíst znovu.</p>
              <div className="row end-row">
                {game.save.run && (
                  <button className="link" onClick={this.end}>
                    Ukončit jízdu a&nbsp;nechat si vzpomínky
                  </button>
                )}
                <button className="btn primary" onClick={this.again}>
                  Načíst znovu
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    )
  }
}
