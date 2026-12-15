import { EquipmentArt } from './EquipmentArt'
import { Lab } from './ResearchPanel'
import { playerPortraits } from './storage'
import { useState } from 'react'
import {
  ArrowRight,
  CircleCheck,
  CircleHelp,
  Cpu,
  Database,
  RotateCcw,
  UserRound,
  Volume2,
  Wallet,
} from 'lucide-react'
import { buy, rename, upgrades } from './game'
import { Avatar, Modal, PanelTitle, money, useGame } from './ui'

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
          const max = u.level === u.max
          return (
            <section className="panel store" data-kit={u.id} key={u.id}>
              <div className="kit-art">
                <EquipmentArt id={u.id} level={u.level} />
              </div>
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
      {!hard && <Lab />}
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

const guide = [
  [
    'Kde začít?',
    'Stiskni /, napiš Nexus-01 a potvrď Enterem. Po průniku máš na serveru 90 sekund. Stáhni data, vyber trezor nebo spusť těžbu na dvě minuty. Pak smaž stopy. Přístup tím uzavřeš, těžba poběží dál.',
  ],
  [
    'Kdo hlídá server?',
    'V síti je 512 serverů a 100 hackerů. Na serverech získáváš peníze a data. Hackeři hlídají část sítě, obchodují a soupeří o reputaci. Na začátku hlídá Endstop těžař Koi. Otevři jeho profil přímo ze serveru a rozhodni se mezi dohodou a soubojem. Volné servery najdeš přes filtr Volné.',
  ],
  [
    'Co získám dohodou?',
    'Na dvě nebo pět minut si zaplatíš jednoho spojence. Přestane po tobě jít, pustí tě ke svému serveru a propůjčí ti svou výhodu. Třeba Koi přidá 50 % k výnosu všech těžeb. Pořád potřebuješ dekodér odpovídající úrovně.',
  ],
  [
    'Jak vyhrát souboj?',
    'Vsadíš dolary a hraješ do tří bodů. Útok (1) porazí klam (3), klam překoná kryt (2) a kryt zastaví útok. Sleduj odhad soupeřova tahu. Střídej taktiku, soupeř si pamatuje čtyři poslední tahy i v odvetě. Po sedmi kolech vyhrává vyšší skóre. Při remíze se sázka vrací, po vypršení času propadá.',
  ],
  [
    'Co bude po výhře?',
    'Získáš dolary a reputaci. Pokud soupeř hlídal server, uvolní ho nejméně na tři minuty. Výhrou si ale vysloužíš jeho zášť, takže může přijít odveta. V sekci Hackeři najdeš pod filtrem Rivalové i ty, kdo ti už jdou po krku.',
  ],
  [
    'Jak se vyznat v síti?',
    'V sekci Servery vyber na mapě jednu z 18 oblastí a procházej uzly šipkami. Filtry adresáře platí i pro mapu. Archivy platí víc za data, trezory mají vyšší zůstatek a těžební uzly vydělávají víc za sekundu. Úkryty zanechají menší stopu. Prestižní uzly přinesou víc reputace a rozcestníky platí víc za průnik.',
  ],
  [
    'Co s daty?',
    'Stažením dat získáš peníze a jeden vzorek. Na burze můžeš vzorky prodat nebo přikoupit. Ceny ovlivňují zprávy i obchody hackerů. Sleduj rozdíl mezi nákupní a prodejní cenou. Limitním pokynem si určíš nejvyšší cenu nákupu nebo nejnižší cenu prodeje. Dokud čekáš na obchod, zůstávají peníze nebo vzorky blokované. Nevyřízený zbytek můžeš zrušit.',
  ],
  [
    'Jak spustit výzkum?',
    'V sekci Software vyber modul. Potřebuješ dva různé vzorky a peníze. Po dokončení výzkumu zůstane modul odemčený. Echo zvedne odměny za stažení, Závoj omezí stopu a Pulz posílí těžbu. Zapojit můžeš vždy jen jeden modul. Před výměnou počkej, až doběhnou procesy.',
  ],
  [
    'Kam ukládat dolary?',
    'Z peněženky platíš za vybavení, dohody i burzovní obchody. Rezervu převeď do banky, kde ji neohrozí útok ani pokuta. Účet u Centrálu už máš. Kobalt nabízí 10 % za dvouminutový vklad, při dřívějším výběru ztratíš 5 %. Bastion zapne okamžitý štít a Mlha urychlí pokles stopy. Službu platíš z účtu příslušné banky.',
  ],
  [
    'Jak se bránit?',
    'Čím vyšší je tvoje stopa, tím víc pozornosti přitahuješ. Při 100 % přijdeš o pětinu peněz z peněženky a o veškerou těžbu. V sekci Servery vyber filtr Moje stopy a u příslušného cíle klikni na Smazat stopy. Firewall odrazí útok své nebo nižší úrovně. Na silnější útok zareaguj štítem v Procesech. Aktivace trvá čtyři sekundy.',
  ],
  [
    'Co vylepšovat?',
    'Dekodér zpřístupní silnější uzly a spolu s procesorem zpřesní odhad v souboji. Maskování sníží stopu. Procesor a síťová karta zkrátí trvání akcí. Paměť RAM ti umožní spustit víc procesů najednou. Grafická karta zvýší příjem i z rozběhnuté těžby.',
  ],
  [
    'Jak používat terminál?',
    'Stiskni / nebo Ctrl+K. Zadej jméno hackera, název serveru či herní IP. Příkaz random vybere volný cíl, signal otevře zdroj zachyceného signálu, status vypíše stav a help ukáže další příkazy. Šipkami nahoru a dolů procházíš návrhy nebo historii.',
  ],
  [
    'Jak se hra ukládá?',
    'Postup se ukládá automaticky v tomto prohlížeči. Přepnutí na jinou kartu hru pozastaví. Hraj vždy jen v jedné kartě. Při smazání dat webu o postup přijdeš. Všechny adresy, servery, dolary a akce existují jen v této hře.',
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
