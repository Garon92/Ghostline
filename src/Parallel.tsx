import { Warning } from './Warning'
import { useState } from 'react'
import { ArrowRight, Check, ListChecks, Play, Workflow, X } from 'lucide-react'
import { Modal, useGame, money } from './ui'
import { batchNames, previewBatch, launchBatch, type BatchMode } from './batch'
import { slots, titles, imprintDrop } from './game'
import { exposure } from './dispatch'

export function Parallel({
  ids,
  remove,
  onClose,
  start,
  automatic,
  launched,
}: {
  ids: string[]
  remove: (id: string) => void
  onClose: () => void
  start: BatchMode
  automatic?: () => void
  launched: (started: string[]) => void
}) {
  const { g, commit, toast } = useGame()
  const [mode, pick] = useState(start)
  const [cleanup, clean] = useState(false)
  const { rows, peak } = previewBatch(g, ids, mode, cleanup)
  const ready = rows.filter((r) => !r.issue)
  const total = ready.reduce((s, r) => s + r.money, 0)
  const rate = ready.reduce((s, r) => s + r.rate, 0)
  const reserved = exposure(g)
  const names = new Map(g.targets.map((t) => [t.id, t]))
  const erase = mode === 'erase'
  const hasCleanup = mode !== 'breach' && !erase
  const relief = ready.reduce((n, r) => n + imprintDrop(names.get(r.id)!), 0)
  const clearing = erase || (hasCleanup && cleanup)
  function launch() {
    const current = launchBatch(
      g,
      ready.map((r) => r.id),
      mode,
      cleanup,
    )
    const done = current.rows.filter((r) => !r.issue).map((r) => r.id)
    if (!done.length) return toast('Situace se změnila. Zkontroluj výběr.', 'warning')
    commit(
      null,
      'Spuštěno · ' +
        done.length +
        ' z ' +
        ids.length +
        (done.length < ids.length ? ' · Ostatní zůstávají vybrané.' : ''),
    )
    launched(done)
    onClose()
  }
  return (
    <Modal title="Souběžné spuštění" className="parallel" onClose={onClose}>
      <header>
        <ListChecks size={20} />
        <h2>Souběžné spuštění</h2>
      </header>
      <div className="parallel-pad">
        <div className="parallel-modes">
          {(Object.keys(batchNames) as BatchMode[]).map((k) => (
            <button key={k} data-mode={k} aria-pressed={mode === k} onClick={() => pick(k)}>
              {batchNames[k]}
            </button>
          ))}
        </div>
        {hasCleanup && (
          <button
            className="parallel-clean"
            data-clean
            aria-pressed={cleanup}
            onClick={() => clean(!cleanup)}
          >
            <i>{cleanup && <Check size={14} />}</i> Na konci smazat otisk
          </button>
        )}
        <p>
          {clearing
            ? 'Na každém vybraném serveru smazání ukončí přístup a sníží celkovou stopu. Těžba zůstane.'
            : mode === 'breach'
              ? 'Každý průnik otevře dočasný přístup. Další kroky můžeš přidat za běhu.'
              : 'Kde přístup ještě nemáš, začne plán průnikem. Na otevřeném serveru ho přeskočí.'}
        </p>
        <div className="parallel-sum">
          <span>
            Volná místa{' '}
            <b>
              {slots(g) - g.tasks.length} / {slots(g)}
            </b>
          </span>
          <span>
            Odměna{' '}
            <b className="cash">
              +{money(total)}
              {rate > 0 ? ' · +' + money(rate) + '/s' : ''}
            </b>
          </span>
          <span>
            Nejdelší plán <b>{Math.max(0, ...ready.map((r) => r.seconds))} s</b>
          </span>
        </div>
        <div className="parallel-trace">
          Celková stopa{' '}
          <b className={peak >= 75 ? 'rust' : 'amber'}>
            {g.trace} % → až {peak} %
          </b>
        </div>
        <p>
          Běžící plány +{reserved - g.trace} b. · Výběr +{peak - reserved} b. · Před poklesem a smazáním.
        </p>
        {clearing && ready.length > 0 && (
          <p className="parallel-relief">
            Za smazání až −{relief} b.{' '}
            {erase
              ? 'Při současné stopě ' + g.trace + ' → ' + Math.max(0, g.trace - relief) + ' %.'
              : 'Odečte se při dokončení, nejníž na 0 %.'}
          </p>
        )}
        <div className="parallel-order">
          V pořadí výběru · {ready.length} z {rows.length} připraveno
        </div>
        <div className="parallel-rows">
          {rows.map((r) => {
            const t = names.get(r.id)
            return (
              <div key={r.id} data-batch-server={r.id} data-skip={!!r.issue}>
                <div>
                  <strong>{t?.name}</strong>
                  {!r.issue && (
                    <span>
                      {r.seconds} s ·{' '}
                      {r.trace > 0 ? '+' + r.trace + ' b.' : 'až −' + (t ? imprintDrop(t) : 0) + ' b.'}{' '}
                      {r.money > 0 ? ' · +' + money(r.money) : ''}
                      {r.rate ? ' · +' + money(r.rate) + '/s' : ''}
                    </span>
                  )}
                  <small>
                    {r.issue ? 'Přeskočím · ' + r.issue : r.ops.map((op) => titles[op]).join(' → ')}
                  </small>
                </div>
                {ids.length > 1 && (
                  <button aria-label={'Vyřadit ' + t?.name} onClick={() => remove(r.id)}>
                    <X size={15} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="parallel-sticky">
        <Warning />
        <div className="parallel-footer">
          {automatic ? (
            <button onClick={automatic} data-automate="parallel">
              <Workflow size={15} /> Výběr do automatiky <ArrowRight size={14} />
            </button>
          ) : (
            <button onClick={onClose}>Zpět</button>
          )}
          <button className="btn" disabled={!ready.length} data-launch onClick={launch}>
            <Play size={16} />
            Spustit {ready.length} z {ids.length}
          </button>
        </div>
      </div>
    </Modal>
  )
}
