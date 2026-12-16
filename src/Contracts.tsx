import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowLeftRight,
  ChevronRight,
  Clock3,
  Handshake,
  Landmark,
  MapPin,
  Radio,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import { Select } from './Select'
import { Avatar, left, money, num, PanelTitle, pct, time, useGame } from './ui'
import { balance, isOpen, names, openAccount, partners, type Purse, type Partner } from './banking'
import {
  categories,
  stock,
  directQuote,
  spotDifference,
  signAgreement,
  deliverAgreement,
  cancelAgreement,
  rankedDesks,
  routes,
  shortcut,
  type Category,
  type Proposal,
  type Kind,
  type Agreement,
} from './exchange'
import { relationText } from './memories'
import './contracts.css'

const kinds: Record<Kind, string> = { buy: 'Nakoupit', sell: 'Prodat', swap: 'Směnit', pass: 'Pozvánka' }
const paths: Purse[] = ['money', 'bank', ...partners]
const sign = (n: number) => (n < 0 ? '−' : n > 0 ? '+' : '') + money(Math.abs(n))
const print = (a: Agreement) =>
  num(a.amount) +
  ' × ' +
  a.category +
  (a.kind === 'pass' ? ' → pozvánka' : a.wanted ? ' → ' + a.receive + ' × ' + a.wanted : '')
const reduced = (p: Proposal) => p.kind === 'pass' && p.amount === 1

export function DirectDesk({ c, initialDealer }: { c: Category; initialDealer?: string }) {
  const { g, commit, go, open } = useGame()
  const [kind, choose] = useState<Kind>('buy')
  const contacts = rankedDesks(g, c, kind)
  const [picked, pick] = useState(initialDealer)
  const d = contacts.find((d) => d.bot.id === picked) ?? contacts[0]
  const { bot, site } = d
  const [account, setAccount] = useState<Purse>('money')
  const [qty, setQty] = useState('1')
  const [request, setRequest] = useState('')
  const others = categories.filter((o) => o !== c)
  const [wanted, want] = useState<string>(others[0].id)
  const [signed, setSigned] = useState('')
  const amount = Number(qty)
  const proposal: Proposal = {
    dealer: bot.id,
    kind,
    account,
    amount,
    category: c.id,
    request: request && !(kind === 'pass' && amount === 1) ? Number(request) : undefined,
    wanted: kind === 'swap' ? categories.find((o) => o.id === wanted)?.id : undefined,
  }
  const q = directQuote(g, proposal)
  const buy = kind === 'buy'
  const bank = routes[account]
  const closed = !isOpen(g, account)
  const same = q.error === null && signed === q.signature
  const reasons = [
    d.skilled ? 'zaměření na ' + c.id : '',
    d.native ? 'specializace serveru' : '',
    d.nearby ? 'místní čtvrť' : '',
    d.route ? 'společné vedení' : '',
    d.friend ? 'spojenectví' : '',
    d.trust > 0 ? 'důvěra' : d.trust < 0 ? 'nedůvěra' : '',
    bank.focus === c.id ? 'podpora banky' : '',
  ].filter(Boolean)
  function select(id?: string) {
    pick(id)
    setRequest('')
    setSigned('')
  }
  return (
    <section className="panel deals">
      <PanelTitle icon={Handshake}>Dohoda · {c.id}</PanelTitle>
      <div className="deal-body">
        <div className="deal-pane">
          <Select
            label="Obchodní partner"
            value={bot.id}
            items={contacts.map(({ bot, units, site, cash }) => ({
              value: bot.id,
              label: bot.name,
              detail: (site?.district ?? bot.style) + ' · ' + (buy ? num(units) + ' ks' : money(cash)),
              searchText: bot.style + ' ' + (site?.name ?? ''),
            }))}
            onChange={(id) => select(id)}
          />
          <button className="deal-face" onClick={() => open(bot.id)}>
            <Avatar id={bot.id} />
            <span>
              <b>{bot.name}</b>
              <small>
                {bot.style} · {relationText(g, bot.id)}
              </small>
            </span>
            <ChevronRight size={17} />
          </button>
          {site && (
            <button className="text-button deal-site" onClick={() => open(site.id)}>
              <MapPin size={14} />
              {site.district} · {site.name} <ChevronRight size={14} />
            </button>
          )}
          <div className="deal-stock">
            <span>
              Zásoba<b>{num(d.units)} ks</b>
            </span>
            <span>
              Kapitál<b>{money(d.cash)}</b>
            </span>
            <span>
              Máš volné<b>{num(stock(g, c.id))} ks</b>
            </span>
          </div>
          <p>
            {reasons.length
              ? 'Podmínky ovlivňuje ' + reasons.join(', ') + '.'
              : 'Cena vychází ze zásob, velikosti dávky a zvoleného účtu.'}{' '}
            Po obchodu tě může kontakt následovat do čtvrti.
          </p>
          <div className="deal-row">
            <b>Další nabídky</b>
            <button className="text-button" onClick={() => select()}>
              Doporučit
            </button>
          </div>
          <div className="deal-peers">
            {contacts
              .filter((x) => x.bot.id !== bot.id)
              .slice(0, 3)
              .map((other) => (
                <button key={other.bot.id} onClick={() => select(other.bot.id)}>
                  <Avatar id={other.bot.id} />
                  <span>
                    {other.bot.name}
                    <small>{buy ? other.units + ' ks' : money(other.cash)}</small>
                  </span>
                </button>
              ))}
          </div>
        </div>
        <div className="deal-pane">
          <div className="deal-actions">
            {(Object.keys(kinds) as Kind[]).map((k) => (
              <button
                key={k}
                data-deal-kind={k}
                aria-pressed={kind === k}
                onClick={() => {
                  choose(k)
                  setRequest('')
                  setSigned('')
                  if (k === 'pass') setQty('1')
                }}
              >
                {kinds[k]}
              </button>
            ))}
          </div>
          {kind === 'pass' && (
            <p>
              Jeden vzorek zaplatí pozvánku na hlídaný server na 120 s. Zbytek dávky prodáš. Potřebuješ
              příslušnou úroveň dekodéru.
            </p>
          )}
          {kind === 'swap' && (
            <>
              <Select
                label="Přijmout vzorky"
                value={wanted}
                items={others.map((o) => ({ value: o.id, label: o.id, detail: o.title }))}
                onChange={(id) => {
                  want(id)
                  setSigned('')
                }}
              />
              {q.error === null && (
                <p>
                  Protistrana má {q.available} ks · {money(q.terms.otherUnit)}/ks. Dostaneš co nejvíc celých
                  vzorků a zbytek v penězích.
                </p>
              )}
            </>
          )}
          <div className="deal-fields">
            <label>
              {c.id} (ks)
              <input
                aria-label="Množství pro dohodu"
                inputMode="numeric"
                className="deal-qty"
                value={qty}
                onChange={(e) => {
                  setQty(e.target.value)
                  setSigned('')
                }}
              />
            </label>
            {!reduced(proposal) && (
              <label>
                Návrh ceny ($/ks)
                <input
                  inputMode="numeric"
                  aria-label="Návrh ceny za kus"
                  className="deal-price"
                  placeholder={q.error === null ? String(q.start) : 'Automaticky'}
                  value={request}
                  onChange={(e) => {
                    setRequest(e.target.value)
                    setSigned('')
                  }}
                />
              </label>
            )}
          </div>
          <small>
            {buy ? 'Zaplatíš z účtu' : 'Účet pro vypořádání'} ·{' '}
            {closed ? 'bez účtu' : 'zůstatek ' + money(balance(g, account))}
          </small>
          <Select
            label="Účet pro vypořádání"
            data-action="direct-route"
            value={account}
            onChange={(v) => {
              setAccount(v as Purse)
              setSigned('')
            }}
            items={paths.map((k) => ({
              value: k,
              label: names[k],
              detail:
                (isOpen(g, k) ? money(balance(g, k)) : 'Otevřít zdarma') +
                ' · ' +
                routes[k].seconds +
                ' s' +
                (routes[k].focus ? ' · ' + routes[k].focus : ''),
            }))}
          />
          {account !== 'money' && (
            <div className="deal-row">
              {closed ? (
                <button
                  className="text-button"
                  onClick={() => commit(openAccount(g, account as Partner), 'Účet otevřen.')}
                >
                  Otevřít zdarma
                </button>
              ) : (
                <button className="text-button" onClick={() => go('bank', account)}>
                  Převody <ArrowRight size={13} />
                </button>
              )}
            </div>
          )}
          {q.error !== null ? (
            <div className="amber">{q.error}</div>
          ) : (
            <>
              {!reduced(proposal) && (
                <div className="deal-row">
                  <span>První nabídka {money(q.start)}/ks</span>
                  <button
                    className="text-button deal-counter"
                    onClick={() => {
                      setRequest(String(q.best))
                      setSigned('')
                    }}
                    disabled={q.start === q.best}
                  >
                    Vyjednat {money(q.best)} · +35 s
                  </button>
                </div>
              )}
              <div className="deal-answer">
                <div className="deal-row">
                  <b>{bot.name}</b>
                  <span>
                    <Clock3 size={14} /> {q.terms.wait} s
                  </span>
                </div>
                <p>
                  {reduced(proposal)
                    ? site
                      ? 'Za jeden vzorek ti zařídím pozvánku na ' + site.name + '.'
                      : 'Nemám server, kam tě pozvat.'
                    : request && q.terms.unit !== Number(request)
                      ? 'Na tu cenu nepřistoupím. Můžu nabídnout ' + money(q.terms.unit) + ' za kus.'
                      : q.terms.extra
                        ? 'Platí. Za ' +
                          money(q.terms.unit) +
                          ' za kus potřebuju na dodání dalších ' +
                          q.terms.extra +
                          ' s.'
                        : (buy ? 'Prodám ti kus za ' : 'Vykoupím kus za ') + money(q.terms.unit) + '.'}
                </p>
                <div className="deal-flow">
                  <div>
                    <small>Teď do úschovy</small>
                    <b>{buy ? money(q.terms.cash) : num(amount) + ' × ' + c.id}</b>
                  </div>
                  <ArrowRight size={16} />
                  <div>
                    <small>Za {q.terms.wait} s dostaneš</small>
                    <b>
                      {buy
                        ? num(amount) + ' × ' + c.id
                        : [
                            kind === 'pass'
                              ? 'Pozvánka'
                              : q.terms.receive
                                ? q.terms.receive + ' × ' + wanted
                                : '',
                            q.terms.cash ? money(q.terms.cash) : '',
                          ]
                            .filter(Boolean)
                            .join(' + ')}
                    </b>
                  </div>
                </div>
                {!reduced(proposal) && (
                  <small>
                    Proti burze {sign(q.gain)} za dávku · vliv na odhad {sign(q.impact)}/ks
                  </small>
                )}
              </div>
              {q.blocked ? (
                <span className="amber">{q.blocked}</span>
              ) : (
                <>
                  {signed && !same && (
                    <span className="amber">Podmínky se změnily. Zkontroluj novou nabídku.</span>
                  )}
                  {same && (
                    <p>
                      Obě strany uloží prostředky do úschovy. Zrušení je možné do dodání nebo nejbližšího
                      přecenění podle toho, co přijde dřív.
                    </p>
                  )}
                  <button
                    className="btn deal-sign"
                    onClick={() => {
                      if (!same) {
                        setSigned(q.signature)
                        return
                      }
                      if (commit(signAgreement(g, proposal, signed), 'Dohoda v úschově.')) {
                        setSigned('')
                        setRequest('')
                      }
                    }}
                  >
                    {same ? 'Potvrdit úschovu' : 'Zkontrolovat dohodu'}
                    <ChevronRight size={16} />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
      <details className="deal-rules">
        <summary>Jak vyjednávat a urychlit dodání</summary>
        <p>
          Uprav cenu za kus. Čím větší ústupek žádáš, tím déle trvá dodání. Lepší vztah, dostatek zásob,
          místní server nebo společný spoj pomohou získat lepší cenu. Nabídky pro 3 a 5 kusů dostávají
          množstevní výhodu.
        </p>
        <p>
          Peněženka vyřídí dohodu za 10 s. Kobalt vyjedná lepší cenu za delší čekání. Banka se shodným
          zaměřením poskytne výhodnější kurz. Obchod mění poptávku při dodání, ale nečerpá veřejné nabídky.
        </p>
        <p>
          Po vyjednaném odkladu můžeš zbytek času přeskočit přes přítele, vlastní spoj na jeho serveru,
          sdílený signál nebo za jeho laskavost. Po přecenění je cena závazná pro obě strany.
        </p>
      </details>
    </section>
  )
}

function Active({ a }: { a: Agreement }) {
  const { g, commit, open, go } = useGame()
  const bot = g.bots.find((b) => b.id === a.dealer)!
  const via = shortcut(g, a)
  const gain = spotDifference(g, a)
  const cancellable = g.time < a.cancelUntil
  return (
    <article className="deal-active">
      <div className="deal-row">
        <button className="text-button" onClick={() => open(bot.id)}>
          <Avatar id={a.dealer} /> #{a.id} · {bot.name}
        </button>
        <b className="cash">{left(a.due, g.time)}</b>
      </div>
      {!reduced(a) && (
        <div className="deal-row">
          <small>Sjednáno {money(a.unit)}/ks</small>
          <span className={gain >= 0 ? 'cash' : 'amber'}>Proti burze nyní {sign(gain)}</span>
        </div>
      )}
      <div className="deal-meter">
        <i style={{ width: pct((g.time - a.start) / (a.due - a.start)) }} />
      </div>
      <div className="deal-row">
        <b>
          {{ buy: 'Nákup', sell: 'Prodej', swap: 'Směna', pass: 'Vstup' }[a.kind]} · {print(a)}
        </b>
        <span>
          {names[a.account]} · {a.kind === 'buy' ? '−' : '+'}
          {money(a.cash)}
        </span>
      </div>
      <div className="deal-row">
        <small>
          {a.start + a.extra > g.time
            ? 'Odklad ještě ' + left(a.start + a.extra, g.time)
            : via
              ? 'Rychlé vypořádání'
              : 'Automatické dodání'}{' '}
          · {cancellable ? 'zrušit lze ještě ' + left(a.cancelUntil, g.time) : 'cena závazná'}
        </small>
        {via ? (
          <button
            className="btn small deal-release"
            onClick={() => commit(deliverAgreement(g, a.id, via), 'Dohoda vypořádána.')}
          >
            Hned · {via === 'favor' ? '1 laskavost' : via === 'friend' ? 'spojenec' : 'společný spoj'}
          </button>
        ) : (
          <button className="text-button" onClick={() => go('home')}>
            <Radio size={13} /> Čtvrť
          </button>
        )}
        {cancellable && (
          <button
            className="btn small subtle deal-cancel"
            onClick={() => commit(cancelAgreement(g, a.id), 'Úschova vrácena.')}
          >
            Zrušit dohodu
          </button>
        )}
      </div>
    </article>
  )
}

export function Escrow({ bank = false, scroll = false }: { bank?: boolean; scroll?: boolean }) {
  const { g, go, open } = useGame()
  const list = g.exchange?.agreements ?? []
  const receipts = g.exchange?.receipts ?? []
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (scroll) {
      const id = requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start' }))
      return () => cancelAnimationFrame(id)
    }
  }, [scroll])
  if (!bank && !list.length && !receipts.length) return null
  if (bank && !list.length && !receipts.length)
    return (
      <section ref={panel} className="deal-empty panel">
        <span>Banky zajišťují úschovu při dohodách.</span>
        <button className="text-button" onClick={() => go('market', 'Archiv', g.bots[0].id)}>
          Domluvit obchod <ArrowRight size={14} />
        </button>
      </section>
    )
  const locked = list.reduce((v, a) => v + (a.kind === 'buy' ? a.cash : 0), 0)
  const goods = list.reduce((v, a) => v + (a.kind !== 'buy' ? a.amount : 0), 0)
  return (
    <section ref={panel} className="panel deals deal-escrow">
      <PanelTitle icon={bank ? Landmark : Truck}>Obchodní úschova · {list.length}</PanelTitle>
      <div className="deal-pane">
        <div className="deal-row">
          {list.length ? (
            <span className="deal-secure">
              <ShieldCheck size={16} /> Blokováno {money(locked)} · {goods} ks
            </span>
          ) : (
            <span className="muted">
              {bank ? 'Vyber si banku pro přímou dohodu na burze.' : 'Všechny dohody vyřízeny.'}
            </span>
          )}
          <button
            className="text-button"
            onClick={() =>
              bank ? go('market', 'Archiv', receipts[0]?.dealer ?? g.bots[0].id) : go('bank', 'escrow')
            }
          >
            <ArrowLeftRight size={14} />
            {bank ? 'Domluvit obchod' : 'Do banky'}
          </button>
        </div>
        {!!list.length && (
          <div className="deal-list">
            {list.map((a) => (
              <Active key={a.id} a={a} />
            ))}
          </div>
        )}
        {!!receipts.length && (
          <div className="deal-receipts">
            {receipts.slice(0, bank ? 8 : 2).map((a) => {
              const name = g.bots.find((b) => b.id === a.dealer)?.name
              const site = g.targets.find((t) => t.id === a.server)
              return (
                <div key={a.id} className="deal-row">
                  <span>
                    {time(a.time)} · {name} · {print(a)}
                  </span>
                  <b>
                    {a.outcome === 'cancel'
                      ? 'Vráceno'
                      : names[a.account] + ' ' + (a.kind === 'buy' ? '−' : '+') + money(a.cash)}
                  </b>
                  {site && a.outcome !== 'cancel' && (
                    <button className="text-button" onClick={() => open(site.id)}>
                      {site.name} · {left(site.invitedUntil ?? 0, g.time)} <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
