import { Escrow } from './Contracts'
import { Select } from './Select'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowRightLeft,
  ChevronDown,
  Fingerprint,
  FolderClock,
  Hourglass,
  LockKeyhole,
  Clock3,
  CircuitBoard,
  FlaskConical,
  Layers3,
  Search,
  Columns3,
  ShieldCheck,
  Vault,
  Wallet,
} from 'lucide-react'
import {
  activate,
  balance,
  bankTotal,
  cancelTerm,
  requirement,
  sampleQuote,
  exitFee,
  interest,
  isOpen,
  ledger,
  lockFunds,
  moveFunds,
  names,
  openAccount,
  partners,
  savings,
  serviceEnd,
  serviceReady,
  services,
  type Account,
  type Purse,
} from './banking'
import { blueprints } from './lab'
import { income } from './game'
import { left, normalize, money, PanelTitle, pct, time, useGame } from './ui'
import './bank.css'

// A separate die and line engraving for each institution. These never change on the game clock.
const seals = {
  bank: {
    mark: 'M6 13 24 3l18 10v6L24 9 6 19z M9 22l6-3v13l-6-3z M21 16l3-2 3 2v17l-3 2-3-2z M33 19l6 3v7l-6 3z M6 32l18 9 18-9v6l-18 9-18-9z',
    petals: 12,
    twist: 5,
  },
  kobalt: {
    mark: 'M3 13 23 2l18 10-7 4-11-6-13 7v14l13 7 11-6 7 4-18 10L3 35z M14 19l7-4v8l17-10 7 4-13 7 13 7-7 4-17-10v8l-7-4z',
    petals: 6,
    twist: 4,
  },
  bastion: {
    mark: 'M3 4h9v8h7V4h10v8h7V4h9v19L35 35 24 45 13 35 3 23z M11 18v4l10 11V22h6v11l10-11v-4z',
    petals: 8,
    twist: 7,
  },
  mlha: {
    mark: 'M1 17 15 6h29l-8 7H17l-5 4zm0 10 14-11h32L33 27H22l5-4H17l-5 4zm3 10 8-7h19l5-4h11L33 37zm8 7 5-4h12l-5 4z',
    petals: 3,
    twist: 8,
  },
  rift: {
    mark: 'M4 13 24 2l20 11-7 4-13-7-13 7zm0 5 7 4v9l9 5V24l-6-4 10-6 10 6-7 4v22L4 33zm40 0v15L31 41v-8l6-4v-7z',
    petals: 5,
    twist: 6,
  },
  most: {
    mark: 'M3 9h8v6l10 10v10L11 25v15H3zm42 0h-8v6L27 25v10l10-10v15h8zM15 5h18v6l-9 9-9-9z',
    petals: 9,
    twist: 4,
  },
  kvant: {
    mark: 'M24 1 43 12 35 17 24 11 13 17 5 12zm-20 15 8 5v8l12 7 12-7v-8l8-5v18L24 46 4 34zm12 5 8-5 8 5v6l-8 5-8-5z',
    petals: 4,
    twist: 7,
  },
  index: {
    mark: 'M4 12 36 3l8 5-32 10zm0 6 8 5 32-10v7l-32 10-8-5zm0 12 8 5 32-10v7l-32 10-8-5z',
    petals: 7,
    twist: 8,
  },
}

function BankMark({ id }: { id: Account }) {
  return (
    <svg className="bank-mark" width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <path d={seals[id].mark} fillRule="evenodd" fill="currentColor" />
    </svg>
  )
}

function engraving(id: Account) {
  const { petals, twist } = seals[id]
  // Successive passes of an eccentric wheel leave interlocking loops like a banknote rosette.
  const contour = Array.from({ length: 240 }, (_, i) => {
    const a = (2 * Math.PI * i) / 240
    const radius = 58 + 12 * Math.cos(petals * a)
    return (radius * Math.cos(a)).toFixed(2) + ',' + (radius * Math.sin(a)).toFixed(2)
  }).join(' ')
  return (
    <svg
      aria-hidden="true"
      className="bank-engraving"
      viewBox="-90 -90 180 180"
      fill="none"
      stroke="currentColor"
    >
      <defs>
        <polygon id={'seal-' + id} points={contour} />
      </defs>
      <g strokeWidth=".7">
        {Array.from({ length: 24 }, (_, i) => (
          <use key={i} href={'#seal-' + id} transform={`rotate(${(i * twist) / 3}) scale(${1 - i / 70})`} />
        ))}
      </g>
      <circle r="74" />
      <circle r="77" strokeDasharray="1 3" strokeWidth="4" />
      <circle r="82" strokeWidth=".5" />
      <circle r="29" />
      <circle r="24" strokeDasharray="5 3" strokeWidth=".7" />
      <path
        transform="translate(-18 -18) scale(.75)"
        d={seals[id].mark}
        fillRule="evenodd"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  )
}
const bankEngravings = {
  bank: engraving('bank'),
  kobalt: engraving('kobalt'),
  bastion: engraving('bastion'),
  mlha: engraving('mlha'),
  rift: engraving('rift'),
  most: engraving('most'),
  kvant: engraving('kvant'),
  index: engraving('index'),
}

const offers = {
  bank: {
    icon: Vault,
    title: 'Běžný účet',
    text: 'Bezpečná rezerva bez úroků. Vklady, převody i výběry jsou zdarma a peníze máš hned k dispozici.',
  },
  kobalt: {
    icon: Hourglass,
    title: 'Termínovaný vklad',
    text: `Uzamkni ${money(savings.min)} až ${money(savings.max)} na ${savings.duration} s. Získáš ${savings.bonus} % navíc. Předčasné zrušení stojí ${savings.penalty} % vkladu a přijdeš o výnos.`,
  },
  bastion: {
    icon: ShieldCheck,
    title: services.bastion.title,
    text: `Za ${money(services.bastion.cost)} odrazíš útoky hackerů na ${services.bastion.duration} s. Štít se zapne hned a nezabere proces.`,
  },
  mlha: {
    icon: Fingerprint,
    title: services.mlha.title,
    text: `Za ${money(services.mlha.cost)} snížíš digitální stopu o 1 bod navíc každou sekundu po dobu ${services.mlha.duration} s.`,
  },
  rift: {
    icon: CircuitBoard,
    title: services.rift.title,
    text: 'Přidej 35 s k jedné běžící těžbě. Při útoku nebo naplnění stopy můžeš o těžbu přijít.',
  },
  most: {
    icon: Clock3,
    title: services.most.title,
    text: 'Prodluž přístup k jednomu serveru o 45 s. Data ani trezor se tím neobnoví. Smazání stop přístup ukončí.',
  },
  kvant: {
    icon: FlaskConical,
    title: services.kvant.title,
    text: 'Zkrať probíhající výzkum modulu o 20 s. V posledních 20 s už projekt urychlit nelze.',
  },
  index: {
    icon: Layers3,
    title: services.index.title,
    text: 'Kup oba vzorky pro vybraný modul za aktuální cenu na burze. Banka doplatí polovinu rozdílu mezi nákupem a prodejem.',
  },
}

function Savings() {
  const { g, commit } = useGame()
  const [custom, setCustom] = useState('')
  const [confirm, setConfirm] = useState(false)
  const term = g.banking?.term
  if (term) {
    const fee = exitFee(term.amount)
    return (
      <>
        <div className="bank-progress">
          <div className="split">
            <span>
              <LockKeyhole size={13} /> {money(term.amount)}
            </span>
            <span className="cash">
              +{money(interest(term.amount))} za {left(term.end, g.time)}
            </span>
          </div>
          <div className="track">
            <i style={{ width: pct(1 - (term.end - g.time) / savings.duration) }} />
          </div>
        </div>
        {confirm ? (
          <>
            <small>
              Na účet se vrátí {money(term.amount - fee)} po odečtení poplatku {money(fee)}.
            </small>
            <div className="bank-options">
              <button className="btn small subtle" onClick={() => setConfirm(false)}>
                Zpět
              </button>
              <button
                className="btn small reset"
                data-action="confirm"
                onClick={() => {
                  commit(cancelTerm(g), 'Vklad zrušen.')
                  setConfirm(false)
                }}
              >
                Zrušit · −{money(fee)}
              </button>
            </div>
          </>
        ) : (
          <button className="btn small subtle" data-action="cancel" onClick={() => setConfirm(true)}>
            Uvolnit předčasně
          </button>
        )}
      </>
    )
  }
  const max = Math.min(balance(g, 'kobalt'), savings.max)
  const amount = custom ? Number(custom) : max
  const valid = Number.isSafeInteger(amount) && amount >= savings.min && amount <= max
  return (
    <form
      className="bank-deposit"
      onSubmit={(e) => {
        e.preventDefault()
        if (commit(lockFunds(g, amount), 'Vklad uzamčen.')) {
          setCustom('')
          setConfirm(false)
        }
      }}
    >
      <input
        type="number"
        aria-label="Termínovaný vklad"
        min={savings.min}
        max={max}
        step="1"
        value={custom}
        placeholder={String(max)}
        onChange={(e) => setCustom(e.target.value)}
      />
      <button className="btn small" disabled={!valid} data-action="activate">
        Uzamknout{valid && ' ' + money(amount)}
      </button>
      <small className={valid ? 'cash' : 'amber'}>
        {valid
          ? 'Při splatnosti získáš ' + money(amount + interest(amount)) + '.'
          : 'Zadej ' + money(savings.min) + ' až ' + money(max) + ' v celých dolarech.'}
      </small>
    </form>
  )
}

type Transfer = (id: Account, needed?: number, withdraw?: boolean) => void

function AccountCard({
  id,
  fund,
  initialTarget,
  compact,
  show,
}: {
  id: Account
  fund: Transfer
  initialTarget?: string
  compact: boolean
  show: () => void
}) {
  const { g, commit, go } = useGame()
  const { icon: Icon, title, text } = offers[id]
  const [picked, setPicked] = useState(initialTarget ?? '')
  const available = balance(g, id)
  const opened = isOpen(g, id)
  const service = id === 'bank' || id === 'kobalt' ? null : id
  const serverAction = id === 'rift' || id === 'most'
  const field = id === 'rift' ? 'linkUntil' : 'accessUntil'
  const servers = serverAction ? g.targets.filter((t) => !t.bot && t[field] > g.time) : []
  const project = g.lab?.project
  const recipe = blueprints.find((b) => b.id === project?.id)
  const target =
    id === 'index'
      ? (blueprints.find((b) => b.id === picked)?.id ?? blueprints[0].id)
      : id === 'kvant'
        ? (project?.id ?? '')
        : picked || servers[0]?.id || ''
  const selected = servers.find((t) => t.id === target)
  const quote = id === 'index' ? sampleQuote(g, target) : null
  const required = quote?.cost ?? (service ? services[service].cost : id === 'kobalt' ? savings.min : 0)
  const reason = service && requirement(g, service, target)
  const activeUntil = service ? serviceEnd(g, service) : 0
  const readyAt = service ? serviceReady(g, service) : 0
  const price = id === 'bank' ? 'Zdarma' : (id === 'kobalt' ? 'Od ' : '') + money(required)
  if (compact)
    return (
      <button className="bank-row" data-bank={id} onClick={show}>
        <BankMark id={id} />
        <span>
          <b>{names[id]}</b>
          <small>
            {title}
            {quote && ' · ' + quote.title}
          </small>
        </span>
        <span>
          {price}
          <small>{opened ? 'Účet · ' + money(available) : 'Bez účtu'}</small>
        </span>
        <ArrowRight size={16} />
      </button>
    )
  return (
    <section className="bank-offer panel" data-bank={id}>
      <div className="bank-plate">
        {bankEngravings[id]}
        <BankMark id={id} />
        <div>
          <h3>{names[id]}</h3>
          {opened ? (
            <strong className="mono cash" aria-label={'Dostupný zůstatek ' + money(available)}>
              {money(available)}
            </strong>
          ) : (
            <small>Bez účtu</small>
          )}
        </div>
      </div>
      <div className="bank-product">
        <b>
          <Icon size={15} />
          {title}
        </b>
        <p>{text}</p>
      </div>
      <div className="bank-rate">
        <b>{price}</b>
        <span>
          {service
            ? 'Jednou za ' + services[service].cooldown + ' s'
            : id === 'kobalt'
              ? '+10 % za 120 s'
              : 'Bez omezení'}
        </span>
      </div>
      {serverAction && servers.length > 0 && (
        <Select
          label={'Server · ' + names[id]}
          data-action="target"
          value={selected?.id ?? ''}
          onChange={setPicked}
          items={servers.map((t) => ({ value: t.id, label: t.name, detail: left(t[field], g.time) }))}
        />
      )}
      {selected && id === 'rift' && (
        <small>
          Při současném výkonu navíc {money(income(g, selected) * services.rift.duration)} před odečtením
          ceny.
        </small>
      )}
      {id === 'kvant' && recipe && project && (
        <small>
          {recipe.title} · zbývá {left(project.until, g.time)}
        </small>
      )}
      {quote && (
        <>
          <Select
            label="Vzorky pro modul"
            data-action="target"
            value={target}
            onChange={setPicked}
            items={blueprints.map((b) => ({
              value: b.id,
              label: b.title,
              detail: money(sampleQuote(g, b.id)!.cost),
            }))}
          />
          <small>
            {quote.legs.map((l) => l.category.title).join(' + ')} · banka přidá {money(quote.discount)}.
          </small>
        </>
      )}
      {reason && readyAt <= g.time && (
        <small className="bank-condition">
          {reason}
          {((serverAction && !servers.length) || (id === 'kvant' && !project)) && (
            <button
              className="text-button"
              onClick={() => (serverAction ? go('network') : go('software', 'lab'))}
            >
              {serverAction ? 'Vybrat server' : 'Zahájit výzkum'} <ArrowRight size={13} />
            </button>
          )}
        </small>
      )}
      {id === 'bank' ? (
        <div className="bank-options">
          <button className="btn small subtle" onClick={() => fund('bank')}>
            Vklad
          </button>
          <button className="btn small subtle" onClick={() => fund('bank', 0, true)}>
            Výběr
          </button>
        </div>
      ) : !opened ? (
        <button
          className="btn small subtle"
          data-action="open"
          onClick={() => {
            if (commit(openAccount(g, id), names[id] + ' · účet otevřen.')) fund(id, required)
          }}
        >
          Otevřít účet zdarma
          <ArrowRight size={14} />
        </button>
      ) : id === 'kobalt' && (g.banking?.term || available >= required) ? (
        <Savings key={g.banking?.term?.end ?? 0} />
      ) : service && readyAt > g.time ? (
        <div className="bank-progress">
          {activeUntil > g.time && (
            <strong className="cash">Aktivní ještě {left(activeUntil, g.time)}</strong>
          )}
          <span>Další nákup za {left(readyAt, g.time)}</span>
          <div className="track">
            <i style={{ width: pct(1 - (readyAt - g.time) / services[service].cooldown) }} />
          </div>
        </div>
      ) : available < required ? (
        <button
          className="btn small subtle"
          data-action="fund"
          onClick={() => fund(id, required - available)}
        >
          Doplnit {money(required - available)}
          <ArrowRight size={14} />
        </button>
      ) : (
        service && (
          <button
            className="btn small"
            data-action="activate"
            disabled={!!reason}
            onClick={() => commit(activate(g, service, target, required), title + ' · hotovo.')}
          >
            {quote ? 'Koupit' : 'Aktivovat'} · {money(required)}
          </button>
        )
      )}
    </section>
  )
}

function History() {
  const { g } = useGame()
  const [expanded, setExpanded] = useState(false)
  const entries = ledger(g)
  return (
    <section className="panel bank-history">
      <PanelTitle
        icon={FolderClock}
        extra={
          entries.length > 5 && (
            <button className="text-button" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Sbalit' : 'Všechny pohyby'} <ChevronDown size={14} />
            </button>
          )
        }
      >
        Výpis účtů
      </PanelTitle>
      {entries.length === 0 ? (
        <p>Tady uvidíš poslední převody, poplatky a výnosy.</p>
      ) : (
        entries.slice(0, expanded ? 40 : 5).map((entry) => (
          <div className="bank-entry" key={entry.id}>
            <time>{time(entry.time)}</time>
            <span className={entry.tone}>{entry.text}</span>
          </div>
        ))
      )}
    </section>
  )
}

const modes = ['Vložit do banky', 'Vybrat z banky', 'Mezi účty']
const actions = ['Vložit', 'Vybrat', 'Převést']
const purposes: [Account, string][] = [
  ['kobalt', 'Spořit +10 %'],
  ['bastion', 'Zapnout štít'],
  ['mlha', 'Snížit stopu'],
  ['rift', 'Prodloužit těžbu'],
  ['most', 'Udržet přístup'],
  ['kvant', 'Zrychlit výzkum'],
  ['index', 'Koupit vzorky'],
]
const allBanks: Account[] = ['bank', ...partners]
export function Bank({ initialBank, initialTarget }: { initialBank?: string; initialTarget?: string } = {}) {
  const { g, commit, go, open } = useGame()
  const origin = g.targets.find((t) => !t.bot && t.id === initialTarget)
  const [search, setSearch] = useState('')
  const [mine, setMine] = useState(false)
  const [compact, setCompact] = useState(false)
  const [focus, setFocus] = useState<Account | undefined>(() => allBanks.find((id) => id === initialBank))
  const directory = useRef<HTMLDivElement>(null)
  function show(id?: Account) {
    setCompact(false)
    setFocus(id)
    setMine(false)
    setSearch('')
    if (id) requestAnimationFrame(() => directory.current?.scrollIntoView({ block: 'start' }))
  }
  useEffect(() => {
    if (!allBanks.some((id) => id === initialBank)) return
    const frame = requestAnimationFrame(() => directory.current?.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [initialBank, initialTarget])
  const matches = allBanks.filter((id) => {
    if (focus) return id === focus
    if (mine && !isOpen(g, id)) return false
    return normalize([names[id], offers[id].title, offers[id].text].join(' ')).includes(
      normalize(search.trim()),
    )
  })
  const [mode, setMode] = useState(0)
  const [amount, setAmount] = useState('')
  const [account, setAccount] = useState<Account>(
    () => allBanks.find((id) => id === initialBank && isOpen(g, id)) ?? 'bank',
  )
  const [other, setOther] = useState<Account>('bank')
  const input = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLElement>(null)
  const accounts: Account[] = ['bank', ...partners.filter((id) => isOpen(g, id))]
  const from: Purse = mode === 0 ? 'money' : account
  const to: Purse = mode === 1 ? 'money' : mode === 2 ? other : account
  const total = balance(g, from)
  const valid = Number.isSafeInteger(Number(amount)) && Number(amount) > 0 && Number(amount) <= total
  function fund(id: Account, required = 0, withdraw = false) {
    const alternative = accounts.find((other) => other !== id && balance(g, other) >= required)
    if (g.money < required && alternative) {
      setMode(2)
      setAccount(alternative)
      setOther(id)
    } else {
      setMode(withdraw ? 1 : 0)
      setAccount(id)
    }
    setAmount(required ? String(required) : '')
    form.current?.scrollIntoView({ block: 'center' })
    input.current?.focus({ preventScroll: true })
  }
  return (
    <div className="bank-page stack">
      <div className="bank-summary panel">
        <div>
          <small>
            <Wallet size={16} />
            Peněženka
          </small>
          <strong className="cash">{money(g.money)}</strong>
        </div>
        <div className="bank-central">
          <small>
            <BankMark id="bank" />
            {names.bank}
          </small>
          <strong>{money(g.bank)}</strong>
        </div>
        <div>
          <small>
            <Vault size={16} />
            Celkem v bankách
          </small>
          <strong className="steel">{money(bankTotal(g))}</strong>
        </div>
      </div>
      <div role="group" className="bank-goals" aria-label="Najít službu podle účelu">
        {purposes.map(([id, label]) => (
          <button key={id} aria-pressed={focus === id} onClick={() => show(id)}>
            {label}
            <ArrowRight size={13} />
          </button>
        ))}
      </div>
      <section className="panel bank-transfer" ref={form}>
        <PanelTitle icon={ArrowRightLeft} extra={<small className="cash">Bez poplatku</small>}>
          Převod peněz
        </PanelTitle>
        <div className="bank-form">
          <div className="tabs">
            {modes.map(
              (label, i) =>
                (i !== 2 || accounts.length > 1) && (
                  <button
                    key={i}
                    aria-pressed={i === mode}
                    className={i === mode ? 'tag selected' : 'tag'}
                    onClick={() => {
                      setMode(i)
                      setAmount('')
                      if (i === 2 && account === other) setOther(accounts.find((id) => id !== account)!)
                    }}
                  >
                    {label}
                  </button>
                ),
            )}
          </div>
          <div className="bank-route">
            {mode === 0 ? (
              <span>Peněženka</span>
            ) : (
              <Select
                label="Zdrojový účet"
                value={account}
                onChange={(v) => {
                  const id = v as Account
                  if (other === id) setOther(account)
                  setAccount(id)
                  setAmount('')
                }}
                items={accounts.map((id) => ({ value: id, label: names[id], detail: money(balance(g, id)) }))}
              />
            )}
            <ArrowRight size={15} />
            {mode === 1 ? (
              <span>Peněženka</span>
            ) : (
              <Select
                label="Cílový účet"
                value={to}
                onChange={(v) => {
                  const id = v as Account
                  if (mode === 2) setOther(id)
                  else setAccount(id)
                }}
                items={accounts.filter((id) => id !== from).map((id) => ({ value: id, label: names[id] }))}
              />
            )}
          </div>
          <form
            className="inline"
            onSubmit={(e) => {
              e.preventDefault()
              if (commit(moveFunds(g, from, to, Number(amount)), 'Převod dokončen.')) {
                setAmount('')
                if (to !== 'bank' && to !== 'money') {
                  if (!matches.includes(to) || compact) show(to)
                  else document.querySelector('[data-bank="' + to + '"]')?.scrollIntoView({ block: 'center' })
                }
              }
            }}
          >
            <input
              ref={input}
              type="number"
              placeholder="Částka v $"
              aria-label="Částka v dolarech"
              min="1"
              max={total}
              step="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <button
              type="button"
              className="btn subtle"
              disabled={!total}
              onClick={() => setAmount(String(total))}
            >
              Vše
            </button>
            <button className="btn" disabled={!valid}>
              {actions[mode]} <ArrowRight size={16} />
            </button>
          </form>
          <small className={Number(amount) > total ? 'amber' : ''}>
            {valid
              ? 'Po převodu · ' +
                names[from] +
                ' ' +
                money(total - Number(amount)) +
                ' → ' +
                names[to] +
                ' ' +
                money(balance(g, to) + Number(amount))
              : 'K dispozici · ' + money(total)}
            {!total
              ? from === 'money'
                ? ' · Peněženka je prázdná.'
                : ' · Účet je prázdný.'
              : Number(amount) > total
                ? ' · Chybí ' + money(Number(amount) - total)
                : amount && !valid
                  ? ' · Zadej celé dolary od $1.'
                  : ''}
          </small>
          <p>
            {to === 'money'
              ? 'Peníze můžeš hned utratit. V peněžence jsou zranitelné při útoku.'
              : to === 'bank'
                ? 'Peníze na všech účtech jsou v bezpečí před útoky i pokutami.'
                : to === 'kobalt'
                  ? 'Pro výnos musíš po převodu vklad ještě uzamknout.'
                  : 'Po převodu na účet ' +
                    names[to] +
                    ' můžeš zvlášť zaplatit za službu „' +
                    offers[to].title +
                    '“. '}
          </p>
        </div>
      </section>
      <Escrow bank scroll={initialBank === 'escrow'} />
      <div className="bank-directory" ref={directory}>
        <p className="bank-steps">
          <span className={focus && isOpen(g, focus) ? 'cash' : ''}>
            {focus && isOpen(g, focus) ? 'Účet otevřen' : 'Účet zdarma'}
          </span>
          <ArrowRight size={13} />
          <span className={focus && balance(g, focus) > 0 ? 'cash' : ''}>
            {focus && balance(g, focus) > 0 ? money(balance(g, focus)) : 'Vklad'}
          </span>
          <ArrowRight size={13} />
          {focus === 'kobalt' ? 'Uzamčení' : focus === 'bank' ? 'Rezerva' : 'Aktivace služby'}
        </p>
        <div className="bank-filter">
          <label>
            <Search size={16} />
            <input
              aria-label="Hledat banku nebo službu"
              type="search"
              value={search}
              placeholder="Banka nebo služba"
              onChange={(e) => {
                setFocus(undefined)
                setSearch(e.target.value)
              }}
            />
          </label>
          <div className="tabs">
            <button className={'tag' + (!mine && !focus ? ' selected' : '')} onClick={() => show()}>
              Všechny · {allBanks.length}
            </button>
            <button
              className={'tag' + (mine ? ' selected' : '')}
              onClick={() => {
                setMine(true)
                setFocus(undefined)
                setSearch('')
              }}
            >
              Moje účty · {accounts.length}
            </button>
            <button
              className={'tag' + (compact ? ' selected' : '')}
              aria-pressed={compact}
              onClick={() => {
                setCompact(!compact)
                setFocus(undefined)
              }}
            >
              <Columns3 size={14} />
              {compact ? 'Karty' : 'Porovnat'}
            </button>
          </div>
        </div>
        {focus &&
          focus === initialBank &&
          (origin ? (
            <button className="text-button bank-return" onClick={() => open(origin.id)}>
              ← Zpět na {origin.name}
            </button>
          ) : focus === 'kvant' || focus === 'index' ? (
            <button className="text-button bank-return" onClick={() => go('software', 'lab')}>
              ← Zpět k výzkumu
            </button>
          ) : null)}
        <div className={compact ? 'bank-compare panel' : 'bank-partners'}>
          {matches.map((id) => (
            <AccountCard
              key={id + (id === initialBank ? (initialTarget ?? '') : '')}
              id={id}
              fund={fund}
              compact={compact}
              show={() => show(id)}
              initialTarget={id === initialBank ? initialTarget : undefined}
            />
          ))}
          {!matches.length && (
            <p>
              Žádná banka neodpovídá hledání.{' '}
              <button className="text-button" onClick={() => show()}>
                Zrušit filtr
              </button>
            </p>
          )}
        </div>
      </div>
      <History />
    </div>
  )
}
