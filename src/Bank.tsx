import { useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowRightLeft,
  ChevronDown,
  Fingerprint,
  FolderClock,
  Hourglass,
  LockKeyhole,
  ShieldCheck,
  Vault,
  Wallet,
} from 'lucide-react'
import {
  activate,
  balance,
  bankTotal,
  blocked,
  cancelTerm,
  cooldown,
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
  type Partner,
  type Purse,
} from './banking'
import { left, money, PanelTitle, pct, time, useGame } from './ui'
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
}

const offers = {
  kobalt: {
    icon: Hourglass,
    title: 'Termínovaný vklad',
    text: `Uzamkni ${money(savings.min)} až ${money(savings.max)} na ${savings.duration} s. Získáš ${savings.bonus} % navíc. Předčasné zrušení stojí ${savings.penalty} % vkladu a přijdeš o výnos.`,
  },
  bastion: {
    icon: ShieldCheck,
    title: services.bastion.title,
    text: `Za ${money(services.bastion.cost)} odrazíš útoky hackerů na ${services.bastion.duration} s. Štít se zapne hned a nezabere proces. Další nákup za ${cooldown} s.`,
  },
  mlha: {
    icon: Fingerprint,
    title: services.mlha.title,
    text: `Za ${money(services.mlha.cost)} snížíš digitální stopu o 1 bod navíc každou sekundu po dobu ${services.mlha.duration} s. Další nákup za ${cooldown} s.`,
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

function AccountCard({ id, fund }: { id: Partner; fund: (id: Partner) => void }) {
  const { g, commit } = useGame()
  const { icon: Icon, title, text } = offers[id]
  const available = balance(g, id)
  const opened = isOpen(g, id)
  const required = id === 'kobalt' ? savings.min : services[id].cost
  const reason = id !== 'kobalt' && blocked(g, id)
  const activeUntil = id !== 'kobalt' ? serviceEnd(g, id) : 0
  const readyAt = id !== 'kobalt' ? serviceReady(g, id) : 0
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
      {!opened ? (
        <button
          className="btn small subtle"
          data-action="open"
          onClick={() => {
            if (commit(openAccount(g, id), names[id] + ' · účet otevřen.')) fund(id)
          }}
        >
          Otevřít účet zdarma
          <ArrowRight size={14} />
        </button>
      ) : id === 'kobalt' && (g.banking?.term || available >= required) ? (
        <Savings key={g.banking?.term?.end ?? 0} />
      ) : readyAt > g.time ? (
        <div className="bank-progress">
          {activeUntil > g.time && (
            <strong className="cash">Aktivní ještě {left(activeUntil, g.time)}</strong>
          )}
          <span>Další nákup za {left(readyAt, g.time)}</span>
          <div className="track">
            <i style={{ width: pct(1 - (readyAt - g.time) / cooldown) }} />
          </div>
        </div>
      ) : available < required ? (
        <button className="btn small subtle" data-action="fund" onClick={() => fund(id)}>
          Doplnit {money(required - available)}
          <ArrowRight size={14} />
        </button>
      ) : (
        id !== 'kobalt' && (
          <>
            {reason && <small>{reason}</small>}
            <button
              className="btn small"
              data-action="activate"
              disabled={!!reason}
              onClick={() => commit(activate(g, id), title + ' · aktivní.')}
            >
              Aktivovat · {money(required)}
            </button>
          </>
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
export function Bank() {
  const { g, commit } = useGame()
  const [mode, setMode] = useState(0)
  const [amount, setAmount] = useState('')
  const [account, setAccount] = useState<Account>('bank')
  const [other, setOther] = useState<Account>('bank')
  const input = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLElement>(null)
  const accounts: Account[] = ['bank', ...partners.filter((id) => isOpen(g, id))]
  const from: Purse = mode === 0 ? 'money' : account
  const to: Purse = mode === 1 ? 'money' : mode === 2 ? other : account
  const total = balance(g, from)
  const valid = Number.isSafeInteger(Number(amount)) && Number(amount) > 0 && Number(amount) <= total
  function fund(id: Partner) {
    const required = (id === 'kobalt' ? savings.min : services[id].cost) - balance(g, id)
    const alternative = accounts.find((other) => other !== id && balance(g, other) >= required)
    if (g.money < required && alternative) {
      setMode(2)
      setAccount(alternative)
      setOther(id)
    } else {
      setMode(0)
      setAccount(id)
    }
    setAmount(String(required))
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
          {bankEngravings.bank}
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
              <select
                aria-label="Zdrojový účet"
                value={account}
                onChange={(e) => {
                  const id = e.target.value as Account
                  if (other === id) setOther(account)
                  setAccount(id)
                  setAmount('')
                }}
              >
                {accounts.map((id) => (
                  <option key={id} value={id}>
                    {names[id]} · {money(balance(g, id))}
                  </option>
                ))}
              </select>
            )}
            <ArrowRight size={15} />
            {mode === 1 ? (
              <span>Peněženka</span>
            ) : (
              <select
                aria-label="Cílový účet"
                value={to}
                onChange={(e) => {
                  const id = e.target.value as Account
                  if (mode === 2) setOther(id)
                  else setAccount(id)
                }}
              >
                {accounts
                  .filter((id) => id !== from)
                  .map((id) => (
                    <option key={id} value={id}>
                      {names[id]}
                    </option>
                  ))}
              </select>
            )}
          </div>
          <form
            className="inline"
            onSubmit={(e) => {
              e.preventDefault()
              if (commit(moveFunds(g, from, to, Number(amount)), 'Převod dokončen.')) {
                setAmount('')
                if (to !== 'bank' && to !== 'money')
                  document.querySelector('[data-bank="' + to + '"]')?.scrollIntoView({ block: 'nearest' })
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
            K dispozici · {money(total)}
            {Number(amount) > total && ' · Nedostatek peněz'}
          </small>
          <p>Platíš z peněženky. Všechny účty chrání peníze před útoky i pokutami.</p>
        </div>
      </section>
      <div className="bank-partners">
        {partners.map((id) => (
          <AccountCard key={id} id={id} fund={fund} />
        ))}
      </div>
      <History />
    </div>
  )
}
