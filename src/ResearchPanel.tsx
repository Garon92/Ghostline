import { fieldModules } from './depth'
import { CircuitBoard, FlaskConical, ArrowRight, Timer } from 'lucide-react'
import { blueprints, equip, research, resources } from './lab'
import { stock, price } from './exchange'
import { owner } from './game'
import { left, money, pct, PanelTitle, useGame } from './ui'

export function Lab() {
  const { g, go, open, commit } = useGame()
  const researchJob = g.lab?.project
  return (
    <section className="lab panel" id="research">
      <PanelTitle
        icon={FlaskConical}
        extra={
          <button className="text-button" onClick={() => go('market')}>
            Burza <ArrowRight size={14} />
          </button>
        }
      >
        Výzkum
      </PanelTitle>
      <p>
        Potřebuješ jeden vzorek od každého uvedeného typu. Stáhni ho z doporučeného serveru nebo kup na burze.
        Výzkum oba vzorky spotřebuje. Mezi hotovými moduly můžeš zdarma přepínat, když neběží žádný proces.
      </p>
      <div className="blueprints">
        {blueprints.map((b) => {
          const ready = g.lab?.unlocked.includes(b.id)
          const active = g.lab?.installed === b.id
          const missing = resources(b).some((c) => !stock(g, c.id))
          const working = researchJob?.id === b.id
          return (
            <article key={b.id} className={active ? 'equipped' : ''}>
              <h3>
                <CircuitBoard size={18} />
                {b.title}
                <small>
                  {active ? 'Zapojen' : ready ? 'Připraven' : working ? 'Výzkum' : b.seconds + ' s'}
                </small>
              </h3>
              <p>{b.effect}</p>
              <p>{fieldModules[b.id]}</p>
              {ready ? (
                <button
                  className="btn small"
                  disabled={!!g.tasks.length}
                  onClick={() => commit(equip(g, active ? null : b.id))}
                >
                  {g.tasks.length ? 'Čekám na procesy' : active ? 'Odpojit' : 'Zapojit'}
                </button>
              ) : working ? (
                <>
                  <b className="mono cash">
                    <Timer size={15} />
                    Výzkum · {left(researchJob.until, g.time)}
                  </b>
                  {researchJob.until - g.time > 20 && (
                    <button className="lab-jump" onClick={() => go('bank', 'kvant', b.id)}>
                      Kvant · Urychlit o 20 s <ArrowRight size={13} />
                    </button>
                  )}
                  <div className="track">
                    <i style={{ width: pct(1 - (researchJob.until - g.time) / b.seconds) }} />
                  </div>
                </>
              ) : (
                <>
                  {resources(b).map((c) => {
                    const source = g.targets.find(
                      (t) =>
                        !t.bot &&
                        t.specialty === c.id &&
                        t.level <= g.upgrades.decoder &&
                        !(t.accessUntil > g.time && t.downloaded) &&
                        !owner(g, t),
                    )
                    const n = stock(g, c.id)
                    return (
                      <div className="sample-row" key={c.id}>
                        <button
                          className={'sample-source ' + (n ? 'cash' : '')}
                          onClick={() => (source ? open(source.id) : go('market', c.id))}
                          title={source ? 'Otevřít ' + source.name : 'Burza dat'}
                        >
                          <span>
                            {c.title}
                            <small>{source?.name ?? 'Burza dat'} ↗</small>
                          </span>
                          <b>{n}/1</b>
                        </button>
                        <button
                          aria-label={'Burza · ' + c.title}
                          title={'Výkup · ' + money(price(g, c)) + '/ks'}
                          onClick={() => go('market', c.id)}
                        >
                          Burza ↗
                        </button>
                      </div>
                    )
                  })}
                  {missing && (
                    <button
                      className="lab-jump"
                      data-gather={b.id}
                      onClick={() => go('city', 'dispatch', b.id)}
                    >
                      Automaticky získat chybějící vzorky <ArrowRight size={13} />
                    </button>
                  )}
                  {missing && (
                    <button className="lab-jump" onClick={() => go('bank', 'index', b.id)}>
                      Index · Koupit oba vzorky <ArrowRight size={13} />
                    </button>
                  )}
                  <button
                    className="btn small research"
                    disabled={!!researchJob || missing || g.money < b.cost}
                    onClick={() => commit(research(g, b.id), 'Výzkum zahájen.')}
                  >
                    {researchJob
                      ? 'Laboratoř obsazena'
                      : missing
                        ? 'Chybí vzorky'
                        : g.money < b.cost
                          ? 'Chybí peníze'
                          : 'Vyzkoumat'}{' '}
                    · {money(b.cost)}
                  </button>
                </>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
