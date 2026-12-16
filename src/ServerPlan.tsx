import { exposure } from './dispatch'
import { accessSeconds } from './street'
import { useState } from 'react'
import { ArrowRight, Clock3, Plus, ListOrdered, X, AlertTriangle, RotateCcw, Thermometer } from 'lucide-react'
import { enqueue, planForecast, truncate, draftPlan, startPlan } from './chain'
import { readRig, rigModifiers } from './rig'
import {
  LINK,
  titles,
  imprintDrop,
  actions,
  income,
  type Task,
  type Target,
  type Action,
  type Op,
} from './game'
import { TraceTag, left, money, useGame } from './ui'
import { categories, stock, price } from './exchange'
import { Glyph } from './Glyph'
import { TaskBar } from './Dashboard'
import { Switchboard } from './Switchboard.tsx'

export function ServerPlan({
  job,
  t,
  draft,
  forecast,
}: {
  job: Task
  t: Target
  draft?: (next: Op[]) => void
  forecast?: ReturnType<typeof planForecast>
}) {
  const { g, commit, act } = useGame()
  const queue = job.next ?? []
  const view = draft ? { ...g, tasks: [...g.tasks, job] } : g
  const { options: choices, steps: planned, tripAt, resumeAt, linkRate } = forecast ?? planForecast(view, job)
  const rig = readRig(g)
  const rate = linkRate ?? income(g, t)
  const steps = [job, ...planned.filter((a) => !a.disabled)]
  const mining = steps.some((a) => a.op === 'link')
  const dollars = steps.reduce((n, a) => n + a.money, 0)
  const rep = steps.reduce((n, a) => n + a.rep, 0)
  const ends = planned.filter((a) => !a.disabled).reduce((n, a) => n + a.duration, job.end)
  const peak = exposure(view)
  const blocked = planned.find((s) => s.disabled)
  const available = choices.filter((a) => a.op !== job.op && !queue.includes(a.op))
  const complete = queue.length === 3 || queue.includes('erase') || job.op === 'erase'
  return (
    <section className="planning">
      {draft ? (
        <button
          className="btn launch"
          data-op="breach"
          disabled={!!blocked || peak >= 100}
          onClick={() => commit(startPlan(g, t.id, queue))}
        >
          <Glyph name="breach" size={19} />
          {queue.length ? 'Spustit plán · ' + (queue.length + 1) + ' kroky' : 'Proniknout'}
          <ArrowRight size={17} />
        </button>
      ) : (
        <>
          <TaskBar task={job} detail />
          <Switchboard key={job.id} job={job} />
        </>
      )}
      {draft && (
        <div className="draft-hint">
          Průnik za {Math.round(job.end - g.time)} s · Přístup na {accessSeconds(g)} s
          {!t.visits ? ' · První návštěva' : ''}
        </div>
      )}
      <div className="plan-totals">
        <Clock3 size={14} />
        <b>{left(ends, g.time)}</b>
        <span className="cash">+{money(dollars)}</span>
        <span className="steel">+{rep} REP</span>
        {mining && <span className="cash">+{money(rate)}/s</span>}
        <span
          className={peak >= 75 ? 'rust' : ''}
          title="Horní odhad včetně rozběhnutých procesů, bez průběžného poklesu"
        >
          Celková stopa až {peak} %
        </span>
      </div>
      {(rig.throttled || rig.profile !== 'normal') && (
        <div
          className="draft-hint"
          title="Odhad pro tento plán, souběžné procesy a těžbu. Další kroky ostatních front se nezapočítávají."
        >
          <Thermometer size={14} style={{ verticalAlign: 'text-bottom' }} /> {rigModifiers(g).name} ·{' '}
          {Math.round(rig.heat)} °C
          {tripAt !== undefined && <span className="rust"> · Přehřátí asi za {left(tripAt, g.time)}</span>}
          {resumeAt !== undefined && <> · Standard asi za {left(resumeAt, g.time)}</>}
        </div>
      )}
      <div className="plan-heading">
        <ListOrdered size={16} /> Fronta
        {draft && g.lastPlan?.length && !queue.length ? (
          <button
            className="recall"
            title={g.lastPlan.map((op) => titles[op]).join(' → ')}
            onClick={() => draft([...g.lastPlan!])}
          >
            <RotateCcw size={12} />
            Minulý plán
          </button>
        ) : null}
        <b>{queue.length}/3</b>
      </div>
      {queue.length > 0 && (
        <div className="plan-steps">
          {queue.map((op, i) => (
            <div className="planned" key={op}>
              <span>0{i + 1}</span>
              <Glyph name={op} size={16} />
              <b>{titles[op]}</b>
              {planned[i] && <small>{planned[i].duration} s</small>}
              <button
                aria-label={'Odebrat ' + titles[op] + ' a vše za ním'}
                title="Odebrat tento a všechny následující kroky"
                onClick={() => (draft ? draft(queue.slice(0, i)) : commit(truncate(g, job.id, i)))}
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
      {blocked && <p className="rust">{blocked.disabled}</p>}
      {draft && !blocked && peak >= 100 && (
        <p className="rust">
          Celková stopa může při souběhu dosáhnout 100 %. Zkrať plán nebo počkej na pokles.
        </p>
      )}
      {!complete && !blocked && available.length > 0 && (
        <>
          <p>
            {draft
              ? 'Volitelně přidej další kroky v pořadí, v jakém mají proběhnout.'
              : 'Vyber další krok. Plán poběží i po zavření panelu.'}
          </p>
          <div className="add-options">
            {available.map((a) => (
              <button
                key={a.op}
                className="enqueue"
                data-queue={a.op}
                disabled={!!a.disabled}
                onClick={() => (draft ? draft([...queue, a.op]) : commit(enqueue(g, job.id, a.op)))}
              >
                <Glyph name={a.op} size={20} />
                <span>
                  <b>{a.title}</b>
                  <small>
                    {a.disabled ||
                      (a.op === 'link'
                        ? '+' + money(rate) + '/s · ' + LINK + ' s'
                        : a.op === 'erase'
                          ? 'Zavře zdejší přístup'
                          : '+' + money(a.money) + (a.op === 'download' ? ' · +1 vzorek' : ''))}
                  </small>
                </span>
                {!a.disabled && (
                  <>
                    <span className="queue-cost">
                      {a.duration} s<TraceTag value={a.trace} />
                    </span>
                    <Plus size={16} />
                  </>
                )}
              </button>
            ))}
          </div>
        </>
      )}
      {!blocked && !!queue.length && (
        <p>Časy a odměny se upřesní při spuštění kroku. Křížek odebere i následující kroky.</p>
      )}
      {draft && t.traced && (
        <button
          className="text-button erase-only"
          data-op="erase"
          onClick={() => act(actions(g, t.id).find((a) => a.op === 'erase')!)}
        >
          Smazat otisk bez průniku · až −{imprintDrop(t)} b. <ArrowRight size={13} />
        </button>
      )}
      {job.op === 'erase' && <p>Po dokončení se spojení uzavře. Spuštěná těžba zůstane aktivní.</p>}
    </section>
  )
}

export function Immediate({ t, options, locked }: { t: Target; options: Action[]; locked: boolean }) {
  const { g, act } = useGame()
  const [confirm, setConfirm] = useState('')
  const [queue, setQueue] = useState<Op[]>([])
  const access = t.accessUntil > g.time
  const feature = categories.find((c) => c.id === t.specialty)!
  const reserved = exposure(g)
  if (!options[0].disabled && reserved + options[0].trace < 100) {
    const { task, forecast } = draftPlan(g, t.id, queue)
    if (task) return <ServerPlan job={task} t={t} draft={setQueue} forecast={forecast} />
  }
  return (
    <div className="options">
      {options.map((a) => {
        const done =
          (access && a.op === 'breach') ||
          (a.op === 'drain' && t.refillAt > g.time) ||
          (a.op === 'download' && t.downloaded && access) ||
          (a.op === 'link' && t.linkUntil > g.time)
        const heat = reserved + a.trace
        const risky = !a.disabled && a.trace > 0 && heat >= 100
        const armed = risky && confirm === a.op
        return (
          <button
            key={a.op}
            className={'option' + (risky ? ' at-risk' : '')}
            data-op={a.op}
            disabled={!!a.disabled}
            title={a.disabled || a.description}
            onClick={() => {
              if (risky && !armed) return setConfirm(a.op)
              setConfirm('')
              act(a)
            }}
          >
            {risky ? <AlertTriangle size={22} /> : <Glyph name={a.op} size={22} />}
            <span>
              <strong>
                {armed ? 'Potvrdit riziko' : a.title}
                {a.rep > 0 && !done && <em>+{a.rep} REP</em>}
              </strong>
              <small>{a.disabled && (!done || !locked) ? a.disabled : a.description}</small>
              {risky && <small className="rust">Hrozí 100 % stopy, pokuta a ztráta těžby.</small>}
              {a.op === 'download' && !done && <small className="blue">+1 vzorek · {feature.title}</small>}
            </span>
            <div>
              <span>
                <Clock3 size={13} />
                {a.duration} s
              </span>
              <TraceTag value={a.trace} />
            </div>
          </button>
        )
      })}
    </div>
  )
}

export function ServerLinks({ t }: { t: Target }) {
  const { g, go } = useGame()
  const c = categories.find((v) => v.id === t.specialty)!
  const n = stock(g, c.id)
  return (
    <div className="server-links">
      <button className="market-link" onClick={() => go('market', t.specialty)}>
        <Glyph name="market" size={18} />
        <span>
          {c.title}
          <small>
            {n} ks · Výkup {money(price(g, c))}/ks
          </small>
        </span>
        <ArrowRight size={14} />
      </button>
      {t.accessUntil > g.time && (
        <button onClick={() => go('bank', 'most', t.id)}>
          <Glyph name="bank" size={18} /> Most · Prodloužit přístup <ArrowRight size={14} />
        </button>
      )}
      {t.linkUntil > g.time && (
        <button onClick={() => go('bank', 'rift', t.id)}>
          <Glyph name="bank" size={18} /> Rift · Prodloužit těžbu <ArrowRight size={14} />
        </button>
      )}
    </div>
  )
}
