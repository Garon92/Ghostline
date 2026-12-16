import { useMemo, useState } from 'react'
import {
  Activity,
  Archive,
  FlaskConical,
  Factory,
  MapPin,
  ArrowRight,
  Check,
  ChevronRight,
  CirclePause,
  Clock3,
  Gauge,
  History,
  Layers,
  Play,
  Route,
  Save,
  ShieldCheck,
  Vault,
  type LucideIcon,
} from 'lucide-react'
import { slots, titles, type Op } from './game'
import { capacity, families, fileName, findFile, used } from './drive'
import {
  capacityLimit,
  isObjective,
  objectiveRule,
  objectiveState,
  type Objective,
  configure,
  defaults,
  previewDispatch,
  priorities,
  routes,
  ruleIssue,
  type Rule,
} from './dispatch'
import { blueprints } from './lab'
import { recipes, products, formula } from './logistics'
import { broadcast } from './frequencies'
import { control } from './pulse'
import { streets } from './renewal'
import { money, time, useGame } from './ui'
import { Select } from './Select'
import './dispatch.css'

const profiles: { name: string; settings: Partial<Rule> }[] = [
  { name: 'Průzkum', settings: { priority: 'fresh', route: 'survey', ceiling: 50 } },
  { name: 'Sběr programů', settings: { priority: 'files', route: 'data', collect: true } },
  { name: 'Výdělek', settings: { priority: 'profit', route: 'business', lanes: 2, ceiling: 80 } },
  { name: 'Podpora klanu', settings: { priority: 'fronts', route: 'survey', lanes: 2 } },
]
const levels = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))
const about = {
  fresh: 'Při shodě rozhodne pořadí v adresáři.',
  files: 'Přednost mají programy, které nemáš, potom vyšší verze a nové edice.',
  fronts: 'Přednost mají čtvrti, o které tvůj klan právě bojuje.',
  profit: 'Počítá se odhad odměn včetně celé těžby podle současného výkonu.',
  prestige: 'Počítá se součet REP za celý plán včetně bonusů.',
}
type SwitchKey = 'collect' | 'bank' | 'shield' | 'manual'
function Switch({
  name,
  icon: Icon,
  label,
  info,
  rule,
  change,
}: {
  name: SwitchKey
  icon: LucideIcon
  label: string
  info: string
  rule: Rule
  change: (patch: Partial<Rule>) => void
}) {
  return (
    <button
      role="switch"
      aria-checked={rule[name]}
      aria-label={label}
      data-pilot={name}
      className="pilot-switch"
      onClick={() => change({ [name]: !rule[name] })}
    >
      <Icon size={18} />
      <span>
        <b>{label}</b>
        <small>{info}</small>
      </span>
      <i />
    </button>
  )
}

function Goals({ rule, choose }: { rule: Rule; choose: (id: Objective) => void }) {
  const { g } = useGame()
  const radio = broadcast(g)
  const count = g.targets.filter((t) => !t.bot && (t.invitedUntil ?? 0) > g.time).length
  const p = g.pulse
  const option = (id: Objective, title: string, state: string) => (
    <button key={id} data-priority={id} onClick={() => choose(id)} aria-pressed={rule.priority === id}>
      <b>{title}</b>
      <small>{state}</small>
    </button>
  )
  return (
    <section className="panel pilot-goals">
      <h3>
        <Route size={17} /> Cíl automatiky
      </h3>
      <div>
        <span>
          <MapPin size={15} />
          Město
        </span>
        {option('links', 'Spoje', p?.moves ? control(p) + ' vlastních' : 'Bez spoje')}
        {option(
          'invites',
          'Pozvánky',
          count ? 'Aktivní · ' + count : radio.tuned ? 'Naladěno' : 'Bez signálu',
        )}
        {option('pressure', 'Klany', g.clans ? g.clans.fronts.length + ' fronty' : 'Bez klanu')}
      </div>
      <div>
        <span>
          <FlaskConical size={15} />
          Výzkum
        </span>
        {blueprints.map((b) => {
          const state = objectiveState(g, { ...rule, priority: b.id })
          return option(
            b.id,
            b.title,
            g.lab?.unlocked.includes(b.id)
              ? 'Hotovo'
              : g.lab?.project?.id === b.id
                ? 'Probíhá'
                : 'Vzorky ' + (2 - state.missing.length) + '/2',
          )
        })}
      </div>
      <div>
        <span>
          <Factory size={15} />
          Dílna
        </span>
        {products.map((id) => {
          const found = objectiveState(g, { ...rule, priority: id }).found
          return option(
            id,
            recipes[id].name,
            found?.installed ? 'Zapojeno' : found?.archived ? 'V archivu' : found ? 'Na disku' : 'Chybí',
          )
        })}
      </div>
    </section>
  )
}

function Purpose({ rule }: { rule: Rule }) {
  const { g, go } = useGame()
  const id = rule.priority
  if (!isObjective(id)) return null
  const { b, missing, product, complete } = objectiveState(g, rule)
  const links = id === 'links'
  return (
    <div className="pilot-purpose" data-intent={id}>
      <strong>{priorities[id]}</strong>
      {b ? (
        <>
          <small>{b.effect}</small>
          {!complete && (
            <div>
              {b.materials.map((m) => (
                <span className={missing.includes(m) ? 'amber' : 'cash'} key={m}>
                  {missing.includes(m) ? 'Chybí ' : '✓ '}
                  {m}
                </span>
              ))}
            </div>
          )}
        </>
      ) : product ? (
        <small>
          {recipes[product].effect} Recept odemkne zapojený program typu{' '}
          {families.filter((f) => formula[f] === product).join(' nebo ')}.
        </small>
      ) : (
        <small>
          {links
            ? 'Jen tvé spoje v aktuální čtvrti.'
            : id === 'pressure'
              ? 'Jen aktivní fronty. Přednost má remíza, pak nejmenší ztráta.'
              : 'Nejdřív pozvánka s nejkratší platností, pak naladěné vysílání.'}
        </small>
      )}
      {(b || product) && !complete && (
        <small>
          Po získání {b ? 'obou vzorků' : 'programu'} se automatika vypne. Spuštěné plány doběhnou.
        </small>
      )}
      <div>
        {b ? (
          <>
            <button className="text-button" onClick={() => go('software', 'lab')}>
              Výzkum <ArrowRight size={13} />
            </button>
            {!!missing.length && !complete && (
              <button className="text-button" onClick={() => go('market', missing[0])}>
                Koupit · {missing[0]} <ArrowRight size={13} />
              </button>
            )}
          </>
        ) : product ? (
          <>
            <button className="text-button" onClick={() => go('city', 'drive')}>
              Disk <ArrowRight size={13} />
            </button>
            <button className="text-button" onClick={() => go('city', 'backbone', 'workshop')}>
              Dílna <ArrowRight size={13} />
            </button>
          </>
        ) : links ? (
          <button className="text-button" onClick={() => go('home')}>
            Mapa · {streets[g.pulse?.zone ?? 0]} <ArrowRight size={13} />
          </button>
        ) : id === 'pressure' ? (
          <button className="text-button" onClick={() => go('city', 'clans')}>
            Klanové fronty <ArrowRight size={13} />
          </button>
        ) : (
          <>
            <button className="text-button" onClick={() => go('city', 'street')}>
              Vysílání <ArrowRight size={13} />
            </button>
            <button className="text-button" onClick={() => go('network', 'signal')}>
              Signál <ArrowRight size={13} />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function Forecast({ rule, edited }: { rule: Rule; edited: boolean }) {
  const { g, open } = useGame()
  // The clock redraws the app several times per tick. Reuse an unchanged quote.
  const second = Math.floor(g.time)
  const { reason, pick, done } = useMemo(() => previewDispatch(g, rule), [g, rule, second, g.serial])
  const ops: Op[] = ['breach', ...routes[rule.route].next]
  return (
    <section className="panel pilot-preview">
      <h3>
        <Route size={17} />
        {edited || !g.dispatch?.enabled ? 'Náhled plánu' : 'Další plán'}
      </h3>
      <Purpose rule={rule} />
      {!done && (
        <div className="pilot-path">
          {ops.map((op, i) => (
            <div key={op}>
              <span>0{i + 1}</span>
              {titles[op]}
              {i < ops.length - 1 && <ChevronRight size={14} />}
            </div>
          ))}
        </div>
      )}
      {pick ? (
        <div className="pilot-next">
          <button onClick={() => open(pick.target.id)} data-pilot="inspect">
            <strong>{pick.target.name}</strong>
            <span>
              {pick.target.specialty} · Úr. {pick.target.level}
            </span>
            <ArrowRight size={16} />
          </button>
          {pick.why && (
            <small className="pilot-why">
              {pick.target.district ? pick.target.district + ' · ' : ''}
              {pick.why}
            </small>
          )}
          <div className="pilot-numbers">
            <b className="cash">+{money(pick.money)}</b>
            <b>+{pick.rep} REP</b>
            <span>
              <Clock3 size={14} />
              {pick.seconds} s
            </span>
            <span className="amber">Stopa do {pick.peak} %</span>
          </div>
          {rule.collect && (
            <small>
              {pick.file
                ? 'K uložení · ' + fileName(findFile(pick.target))
                : 'Soubor už máš nebo se nevejde na disk.'}
            </small>
          )}
          <small>Odhad podle aktuálního stavu. Změny v síti mohou ovlivnit další kroky.</small>
        </div>
      ) : (
        <p className="pilot-wait" data-complete={done} role="status">
          {reason}
        </p>
      )}
      {!isObjective(rule.priority) && (
        <small>
          {rule.priority === 'fronts' && !g.clans
            ? 'Zatím nemáš klan. Rozhoduje počet návštěv.'
            : about[rule.priority]}
        </small>
      )}
    </section>
  )
}

export function Autopilot({ initialPriority }: { initialPriority?: string } = {}) {
  const { g, commit } = useGame()
  const d = g.dispatch
  const [rule, setRule] = useState<Rule>(() => objectiveRule(g, initialPriority ?? ''))
  const active = !!d?.enabled
  const goal = objectiveState(g, rule)
  const issue = ruleIssue(rule) || goal.issue
  const edited = JSON.stringify(rule) !== JSON.stringify(d?.rule ?? defaults)
  const change = (patch: Partial<Rule>) => setRule((r) => ({ ...r, ...patch }))
  const toggle = (enabled: boolean) =>
    commit(
      configure(g, enabled ? rule : (d?.rule ?? rule), enabled),
      enabled ? 'Automatizace zapnuta.' : 'Automatizace vypnuta.',
    )
  const blocks = capacity(g) - used(g)
  const switches = { rule, change }
  return (
    <div className="pilot-page stack">
      <div className="panel pilot-header" data-enabled={active}>
        <div>
          <h2>
            <Activity size={21} />
            {active ? 'Automatika běží' : goal.complete ? 'Cíl splněn' : 'Automatika vypnutá'}
          </h2>
          <p>
            {active
              ? routes[d!.rule.route].title +
                ' · ' +
                priorities[d!.rule.priority] +
                ' · stopa do ' +
                d!.rule.ceiling +
                ' %'
              : goal.complete ||
                (isObjective(rule.priority)
                  ? priorities[rule.priority] +
                    ' · ' +
                    routes[rule.route].title +
                    ' · stopa do ' +
                    rule.ceiling +
                    ' %'
                  : 'Po zapnutí každou sekundu prověřím, jestli můžu spustit plán.')}
          </p>
          {active && (
            <small>
              {edited
                ? 'Běží původní pravidla. Nový výběr potvrď uložením.'
                : 'Po vypnutí dokončí už zadané plány.'}
            </small>
          )}
        </div>
        <div className="pilot-head-actions">
          <button
            className={'btn ' + (active ? 'subtle' : '')}
            data-pilot="toggle"
            disabled={!active && !!(issue || goal.complete)}
            onClick={() => toggle(!active)}
          >
            {active ? <CirclePause size={16} /> : <Play size={16} />}
            {active ? 'Vypnout' : 'Zapnout'}
          </button>
          {edited && (
            <button
              className="btn small subtle"
              data-pilot="save"
              disabled={!!issue || !!(active && goal.complete)}
              onClick={() => commit(configure(g, rule, active), 'Pravidla uložena.')}
            >
              <Save size={14} />
              Uložit změny
            </button>
          )}
        </div>
        <div className="pilot-counts">
          <span>
            Plány <b>{d?.started ?? 0}</b>
          </span>
          <span>
            Kopie <b>{d?.copied ?? 0}</b>
          </span>
          <span>
            Štíty <b>{d?.shields ?? 0}</b>
          </span>
          <span>
            Vklady <b>{money(d?.saved ?? 0)}</b>
          </span>
        </div>
      </div>
      <div className="pilot-main">
        <div className="pilot-column">
          <Goals rule={rule} choose={(id) => setRule(objectiveRule(g, id, rule))} />
          <section className="panel pilot-fields">
            <h3>
              <Layers size={17} />
              Pravidla výběru
            </h3>
            <div className="pilot-chips">
              {profiles.map((p) => (
                <button key={p.name} className="tag" onClick={() => change(p.settings)}>
                  {p.name}
                </button>
              ))}
            </div>
            <div className="pilot-two">
              <div>
                <small>Plán</small>
                <Select
                  label="Plán automatizace"
                  value={rule.route}
                  items={Object.entries(routes).map(([value, r]) => ({ value, label: r.title }))}
                  onChange={(v) => change({ route: v as Rule['route'] })}
                />
              </div>
              <div>
                <small>Přednost</small>
                <Select
                  label="Přednost"
                  value={rule.priority}
                  items={Object.entries(priorities).map(([value, label]) => ({ value, label }))}
                  onChange={(v) =>
                    isObjective(v)
                      ? setRule(objectiveRule(g, v, rule))
                      : change({ priority: v as Rule['priority'] })
                  }
                />
              </div>
            </div>
            <div className="pilot-limits">
              <div>
                <small>Od úrovně</small>
                <Select
                  label="Od úrovně"
                  value={String(rule.from)}
                  items={levels(8)}
                  onChange={(v) => change({ from: +v, to: Math.max(rule.to, +v) })}
                />
              </div>
              <div>
                <small>Do úrovně</small>
                <Select
                  label="Do úrovně"
                  value={String(rule.to)}
                  items={levels(8)}
                  onChange={(v) => change({ to: +v, from: Math.min(rule.from, +v) })}
                />
              </div>
              <div>
                <small>Procesů</small>
                <Select
                  label="Limit procesů"
                  value={String(rule.lanes)}
                  items={levels(slots(g))}
                  onChange={(v) => change({ lanes: +v })}
                />
              </div>
            </div>
            <small>
              Dekodér pustí nejvýš na úroveň {g.upgrades.decoder}. Počítám všechny běžící procesy, včetně
              ručních.
            </small>
            <div className="pilot-chips">
              <button
                className={'tag' + (!rule.types.length ? ' selected' : '')}
                aria-pressed={!rule.types.length}
                onClick={() => change({ types: [] })}
              >
                Všechny typy
              </button>
              {families.map((f) => {
                const has = rule.types.includes(f)
                return (
                  <button
                    key={f}
                    className={'tag' + (has ? ' selected' : '')}
                    aria-pressed={has}
                    onClick={() =>
                      change({ types: has ? rule.types.filter((t) => t !== f) : [...rule.types, f] })
                    }
                  >
                    {has && <Check size={12} />}
                    {f}
                  </button>
                )
              })}
            </div>
            <div className="pilot-ceiling">
              <label htmlFor="pilot-limit">
                <Gauge size={16} />
                Limit stopy <b>{rule.ceiling} %</b>
              </label>
              <input
                id="pilot-limit"
                type="range"
                min={1}
                max={99}
                value={rule.ceiling}
                onChange={(e) => change({ ceiling: Number(e.target.value) })}
              />
              <small>
                Nový plán musí vejít pod limit i s frontami. Budoucí mazání ani přirozený pokles předem
                neodečítám.
              </small>
            </div>
            <Switch
              {...switches}
              name="manual"
              icon={Layers}
              label="Nechat místo pro ruční práci"
              info={
                'Nové plány do ' + capacityLimit(g, rule) + ' z ' + slots(g) + ' procesů. Obrana má přednost.'
              }
            />
          </section>
          <section className="panel pilot-fields">
            <h3>
              <ShieldCheck size={17} />
              Doplňkové akce
            </h3>
            <Switch
              {...switches}
              name="shield"
              icon={ShieldCheck}
              label="Spouštět štít"
              info="Na hrozbu nad sílu obrany potřebuji 4 s a volný proces. Při nebezpečí čekám."
            />
            <Switch
              {...switches}
              name="collect"
              icon={Archive}
              label="Ukládat programy"
              info={'Jen z vlastních automatických průniků. Volné bloky na disku · ' + blocks + '.'}
            />
            <Switch
              {...switches}
              name="bank"
              icon={Vault}
              label="Spořit u Centrálu"
              info="Každých 15 s a při hrozbě uložím přebytek. Z banky nic nevyberu."
            />
            {rule.bank && (
              <label className="pilot-reserve">
                Ponechat v peněžence
                <input
                  aria-label="Ponechat v peněžence"
                  type="number"
                  min={0}
                  step={1}
                  value={Number.isFinite(rule.reserve) ? rule.reserve : ''}
                  onChange={(e) => change({ reserve: e.target.valueAsNumber })}
                />{' '}
                $
              </label>
            )}
            {issue && <small className="amber">{issue}</small>}
            {edited && (
              <div className="pilot-head-actions">
                <button
                  className="btn small"
                  disabled={!!issue || !!(active && goal.complete)}
                  onClick={() => commit(configure(g, rule, active), 'Pravidla uložena.')}
                >
                  Uložit pravidla
                </button>
                <button className="text-button" onClick={() => setRule(d?.rule ?? defaults)}>
                  Zahodit změny
                </button>
              </div>
            )}
          </section>
        </div>
        <div className="pilot-column">
          <Forecast rule={rule} edited={edited} />
          <section className="panel pilot-history">
            <h3>
              <History size={17} />
              Deník automatiky
            </h3>
            {!d?.history.length ? (
              <p>Zatím bez záznamů. Tady uvidíš zahájené plány, ochranu, vklady i soubory.</p>
            ) : (
              d.history.map((entry, i) => (
                <div key={i}>
                  <time>{time(entry.time)}</time>
                  <span>{entry.text}</span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
