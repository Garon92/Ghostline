import { useState } from 'react'
import {
  ArrowRight,
  CircleCheck,
  CircleHelp,
  Coins,
  Cpu,
  Database,
  Landmark,
  RotateCcw,
  ShieldCheck,
  UserRound,
  Volume2,
  Wallet,
} from 'lucide-react'
import { buy, deposit, rename, upgrades, withdraw } from './game'
import { Avatar, Modal, PanelTitle, money, partIcon, useGame } from './ui'

export function Store({ kind }: { kind: 'hardware' | 'software' }) {
  const { g, commit, go } = useGame()
  const hard = kind === 'hardware'
  return (
    <div className="stack">
      <div className="split">
        <span className="muted">
          {hard
            ? 'Vylepšení zrychlí nové procesy a rozšíří jejich kapacitu.'
            : 'Vyšší verze otevřou nové cíle a zlepší tvoji obranu.'}
        </span>
        <button onClick={() => go('bank')} className="text-button cash">
          <Wallet size={16} />
          {money(g.money)}
        </button>
      </div>
      {upgrades(g)
        .filter((u) => u.kind === kind)
        .map((u) => {
          const Icon = partIcon[u.id]
          const max = u.level === u.max
          const value = (n: string) => (u.id === 'ram' ? n + ' GB' : n.replace('Lv.', 'Úr.'))
          return (
            <section className="panel store" key={u.id}>
              <span className="tile">
                <Icon size={28} />
              </span>
              <div>
                <div className="target-line">
                  <h2>{u.title}</h2>
                  <span className="tag purple">
                    Úr. {u.level}/{u.max}
                  </span>
                </div>
                <p>{u.description}</p>
                <div className="upgrade">
                  <span>{value(u.current)}</span>
                  {!max && (
                    <>
                      <ArrowRight size={16} />
                      <span className="cash">{value(u.next)}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                className="btn small"
                disabled={!!u.disabled}
                onClick={() => commit(buy(g, u.id), u.title + ' · úroveň ' + (u.level + 1))}
              >
                {max ? (
                  <>
                    <CircleCheck size={16} />
                    Nejvyšší úroveň
                  </>
                ) : (
                  'Vylepšit · ' + money(u.cost)
                )}
              </button>
            </section>
          )
        })}
      {hard ? (
        <button className="text-button" onClick={() => go('software')}>
          <Database size={16} />
          Prohlédnout software <ArrowRight size={15} />
        </button>
      ) : (
        <button className="text-button" onClick={() => go('hardware')}>
          <Cpu size={16} />
          Prohlédnout hardware <ArrowRight size={15} />
        </button>
      )}
    </div>
  )
}

export function Bank() {
  const { g, commit } = useGame()
  const [amount, setAmount] = useState('')
  const [out, setOut] = useState(false)
  const total = out ? g.bank : g.money
  const transactions = g.logs.filter(
    (l) => l.text.startsWith('Vklad do banky') || l.text.startsWith('Výběr z banky'),
  )
  return (
    <div className="stack">
      <div className="duo">
        <section className="panel inset">
          <PanelTitle icon={Wallet}>Peněženka</PanelTitle>
          <h2 className="balance cash">{money(g.money)}</h2>
          <p>Odtud platíš za všechna vylepšení.</p>
        </section>
        <section className="panel inset">
          <PanelTitle icon={Landmark}>Bankovní účet</PanelTitle>
          <h2 className="balance purple">{money(g.bank)}</h2>
          <p>Peníze v bance jsou v bezpečí i po útoku.</p>
        </section>
      </div>
      <section className="panel inset">
        <PanelTitle icon={Coins}>Převod peněz</PanelTitle>
        <div className="tabs">
          {['Vložit do banky', 'Vybrat z banky'].map((l, i) => (
            <button
              onClick={() => {
                setOut(!!i)
                setAmount('')
              }}
              className={+out === i ? 'tag selected' : 'tag'}
              key={l}
            >
              {l}
            </button>
          ))}
        </div>
        <form
          className="inline"
          onSubmit={(e) => {
            e.preventDefault()
            if (commit((out ? withdraw : deposit)(g, Number(amount)), 'Převod dokončen.')) setAmount('')
          }}
        >
          <input
            type="number"
            placeholder="Částka v $"
            aria-label="Částka v dolarech"
            min="1"
            step="1"
            max={total}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <button type="button" className="btn subtle" onClick={() => setAmount(String(total))}>
            Vše
          </button>
          <button className="btn" disabled={!total || !amount}>
            {out ? 'Vybrat' : 'Vložit'}
            <ArrowRight size={16} />
          </button>
        </form>
      </section>
      <section className="panel inset">
        <PanelTitle icon={ShieldCheck}>Poslední převody</PanelTitle>
        {transactions.length ? (
          transactions.slice(0, 6).map((t) => (
            <p key={t.id} className="mono">
              {t.text}
            </p>
          ))
        ) : (
          <p>Zatím neproběhly žádné převody.</p>
        )}
      </section>
    </div>
  )
}

const guide = [
  [
    'Jak vyhrát?',
    'Získej alespoň 10 000 bodů reputace (REP) a první místo v žebříčku. Proti tobě hraje 12 botů. Kurýři rychle sbírají reputaci, lovci útočí na soupeře a těžaři hromadí peníze. Jejich pozici uvidíš v žebříčku.',
  ],
  [
    'Kde začít?',
    'Spusť misi První průnik. Po šesti sekundách máš na 90 sekund přístup k serveru Nexus-01. Najdi ho na mapě nebo v adresáři sítě. Můžeš vybrat trezor, prodat data nebo spustit těžbu. Nakonec po sobě smaž stopy.',
  ],
  [
    'Jak plnit mise?',
    'Každou akci spouštíš zvlášť. Na stránce Mise jsou vždy tři úkoly. Pořadí kroků je důležité. Akce se počítá i při spuštění přímo v síti. Když přístup vyprší, další průnik ho obnoví. Odměna přijde hned po splnění posledního kroku.',
  ],
  [
    'Jak fungují souboje?',
    'V žebříčku vyber soupeře na úrovni svého dekodéru nebo nižší. Tlačítkem Vyzvat spustíš odpočet. Na jeho uzlu proveď zvýrazněné kroky ve správném pořadí a včas je dokonči. Po výhře ti soupeř přenechá část reputace. Když čas vyprší, získá body soupeř a za 30 sekund můžeš zkusit odvetu. Každého bota můžeš porazit jednou.',
  ],
  [
    'Co znamená digitální stopa?',
    'Při práci v síti za sebou necháváš stopy, které lákají soupeře. Na 100 % přijdeš o pětinu peněz z peněženky a o veškerou těžbu. V síti vyber filtr Moje stopy a u příslušného cíle klikni na Smazat stopy. Přístup tím uzavřeš. Těžba poběží dál. Stopa klesá také sama o bod každých šest sekund.',
  ],
  [
    'Jak se bránit?',
    'Peníze uložené v bance jsou před boty i pokutami v bezpečí. Firewall odrazí útok své nebo nižší úrovně. Když přijde varování, můžeš v procesech spustit štít. Potřebuje volný proces a čtyři sekundy na aktivaci. Potom tě ochrání na 30 sekund.',
  ],
  [
    'Co vylepšovat?',
    'Dekodér zpřístupní silnější uzly a výnosnější mise. Maskování sníží stopu. Procesor a síťová karta zkrátí trvání akcí. Každý gigabajt RAM přidá jeden souběžný proces. Těžba po spuštění žádný proces nezabírá.',
  ],
  [
    'Jak se hra ukládá?',
    'Postup se ukládá automaticky v tomto prohlížeči. Přepnutí na jinou kartu hru pozastaví. Při smazání dat webu o postup přijdeš. Hraj vždy jen v jedné kartě. Všechny adresy, servery, peníze a akce existují jen v této hře.',
  ],
]
export function Guide() {
  const { go } = useGame()
  return (
    <div className="stack">
      <section className="panel inset guide">
        <PanelTitle icon={CircleHelp}>Jak hrát Ghostline</PanelTitle>
        {guide.map(([title, text]) => (
          <article key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
        <button className="btn" onClick={() => go('missions')}>
          Přejít na mise <ArrowRight size={17} />
        </button>
      </section>
    </div>
  )
}
export function SettingsPage() {
  const { g, commit, avatar, setAvatar, sound, toggleSound, reset } = useGame()
  const [name, setName] = useState(g.name)
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="stack">
      <section className="panel inset">
        <PanelTitle icon={UserRound}>Profil hackera</PanelTitle>
        <p>Vyber si portrét a přezdívku pro tuto hru.</p>
        <div className="avatars">
          {[0, 13, 14, 15].map((i) => (
            <button
              key={i}
              aria-label={'Portrét ' + (i === 0 ? 1 : i - 11)}
              aria-pressed={i === avatar}
              onClick={() => setAvatar(i)}
            >
              <Avatar index={i} />
            </button>
          ))}
        </div>
        <form
          className="inline"
          onSubmit={(e) => {
            e.preventDefault()
            commit(rename(g, name), 'Přezdívka uložena.')
          }}
        >
          <input
            aria-label="Přezdívka"
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={16}
            required
          />
          <button className="btn" disabled={name === g.name}>
            Uložit
          </button>
        </form>
      </section>
      <section className="panel inset">
        <PanelTitle
          icon={Volume2}
          extra={
            <button
              aria-label="Zvukové efekty"
              role="switch"
              aria-checked={sound}
              className="switch"
              onClick={toggleSound}
            >
              <i />
            </button>
          }
        >
          Zvukové efekty
        </PanelTitle>
        <p>Krátké tóny při spuštění a dokončení procesů i při útoku.</p>
      </section>
      <section className="panel inset">
        <PanelTitle icon={RotateCcw}>Nová hra</PanelTitle>
        <p>Postup se průběžně ukládá v tomto prohlížeči. Nová hra smaže současnou partii.</p>
        <button className="btn subtle pink" onClick={() => setConfirm(true)}>
          Začít znovu
        </button>
      </section>
      {confirm && (
        <Modal title="Nová hra" onClose={() => setConfirm(false)} className="center-modal">
          <RotateCcw className="pink" size={35} />
          <h2>Smazat současnou partii?</h2>
          <p>Přijdeš o peníze, reputaci i všechna vylepšení. Tento krok nejde vrátit.</p>
          <div className="modal-actions">
            <button className="btn subtle" onClick={() => setConfirm(false)}>
              Zrušit
            </button>
            <button className="btn reset" onClick={reset}>
              Smazat a hrát znovu
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
