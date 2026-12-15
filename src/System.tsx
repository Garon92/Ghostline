import { playerPortraits } from './storage'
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
          return (
            <section className="panel store" key={u.id}>
              <span className="tile">
                <Icon size={28} />
              </span>
              <div>
                <div className="target-line">
                  <h2>{u.title}</h2>
                  <span className="tag steel">
                    Úr. {u.level}/{u.max}
                  </span>
                </div>
                <p>{u.description}</p>
                <div className="upgrade">
                  <span>{u.current}</span>
                  {!max && (
                    <>
                      <ArrowRight size={16} />
                      <span className="cash">{u.next}</span>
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
          <h2 className="balance steel">{money(g.bank)}</h2>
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
    'Kde začít?',
    'V síti je 512 serverů a 100 samostatných botů. Vyber si kterýkoli uzel na úrovni svého dekodéru. Můžeš také zkusit Náhodný cíl v přehledu. Po průniku máš na 90 sekund přístup. Vydělávej na datech, vybírej trezory nebo spusť těžbu.',
  ],
  [
    'Jak se vyznat v síti?',
    'Servery v každé čtvrti se připojují přes různé brány po světě. Na mapě otevři oblast a procházej její uzly šipkami. V adresáři můžeš vybrat městskou čtvrť nebo hledat i bez diakritiky podle oblasti, názvu, IP, stylu soupeře či vlastností serveru. Filtry platí i pro mapu. Zachycený signál na přehledu tě zavede na dostupný server.',
  ],
  [
    'Jak používat terminál?',
    'V přehledu stiskni / nebo klikni do příkazového řádku. Zadej jméno soupeře, název uzlu či herní IP. Příkaz random vybere cíl, signal otevře zdroj zachyceného signálu, status vypíše stav a help ukáže další příkazy. Šipkami nahoru a dolů procházíš historii.',
  ],
  [
    'Co se vyplatí hledat?',
    'Archivy platí víc za data, trezory mají vyšší zůstatek a těžební uzly vydělávají víc za sekundu. Úkryty zanechají menší stopu. Prestižní uzly vynesou víc reputace a rozcestníky platí víc za průnik. Na první návštěvě každého uzlu získáš bonus.',
  ],
  [
    'Co s daty?',
    'Po stažení dostaneš okamžitou odměnu a jeden vzorek podle typu uzlu. Vzorky můžeš prodat na burze, kde se ceny mění každou herní minutu. Přepnutí na jinou kartu čas pozastaví.',
  ],
  [
    'Kdo jsou soupeři?',
    'Boti vydělávají, stoupají v žebříčku a útočí na ostatní. V detailu soupeře vidíš jeho taktiku, sílu útoku, obranu a rychlost. Čím výraznější stopu na jeho uzlu necháš, tím větší je riziko odvety.',
  ],
  [
    'Jak fungují souboje?',
    'V detailu soupeře můžeš tlačítkem Vyzvat spustit souboj. Do vypršení času dokonči zvýrazněné kroky ve správném pořadí. Po výhře ti soupeř přenechá část reputace. Po prohře můžeš za 30 sekund zkusit odvetu. Každého bota můžeš porazit jednou. Hra pokračuje i z prvního místa.',
  ],
  [
    'Co znamená digitální stopa?',
    'Při práci v síti za sebou necháváš stopy, které lákají soupeře. Na 100 % přijdeš o pětinu peněz z peněženky a o veškerou těžbu. V síti vyber filtr Moje stopy a u příslušného cíle klikni na Smazat stopy. Přístup tím uzavřeš. Těžba poběží dál. Stopa klesá také sama o bod každé čtyři sekundy.',
  ],
  [
    'Jak se bránit?',
    'Peníze uložené v bance jsou před boty i pokutami v bezpečí. Firewall odrazí útok své nebo nižší úrovně. Když přijde varování, můžeš v procesech spustit štít. Potřebuje volný proces a čtyři sekundy na aktivaci. Potom tě ochrání na 30 sekund.',
  ],
  [
    'Co vylepšovat?',
    'Dekodér zpřístupní silnější uzly a maskování sníží stopu. Procesor a síťová karta zkrátí trvání akcí. Paměť RAM ti umožní spustit víc procesů najednou. Grafická karta zvýší příjem z těžby, která po spuštění žádný proces nezabírá.',
  ],
  [
    'Jak se hra ukládá?',
    'Postup se ukládá automaticky v tomto prohlížeči. Při smazání dat webu o něj přijdeš. Hraj vždy jen v jedné kartě. Všechny adresy, servery, dolary a akce existují jen v této hře.',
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
        <button className="btn" onClick={() => go('network')}>
          Prozkoumat síť <ArrowRight size={17} />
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
        <p>Těchto 14 portrétů je jen pro tebe. Zvol si tvář a přezdívku.</p>
        <div className="avatars">
          {playerPortraits.map((i, n) => (
            <button
              key={i}
              aria-label={'Portrét ' + (n + 1)}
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
        <button className="btn subtle rust" onClick={() => setConfirm(true)}>
          Začít znovu
        </button>
      </section>
      {confirm && (
        <Modal title="Nová hra" onClose={() => setConfirm(false)} className="center-modal">
          <RotateCcw className="rust" size={35} />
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
