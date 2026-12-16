import { AudioPanel } from './AudioPanel'
import { RigPanel } from './RigPanel'
import { EquipmentArt } from './EquipmentArt'
import { Lab } from './ResearchPanel'
import { playerPortraits } from './storage'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CircleCheck,
  CircleHelp,
  Cpu,
  Database,
  RotateCcw,
  UserRound,
  Wallet,
} from 'lucide-react'
import { buy, rename, upgrades } from './game'
import { Avatar, Modal, PanelTitle, money, useGame } from './ui'

export function Store({ kind }: { kind: 'hardware' | 'software' }) {
  const { g, commit, go } = useGame()
  const hard = kind === 'hardware'
  useEffect(() => {
    if (!hard && location.hash === '#software/lab') {
      const id = requestAnimationFrame(() =>
        document.querySelector('.lab')?.scrollIntoView({ block: 'start' }),
      )
      return () => cancelAnimationFrame(id)
    }
  }, [hard])
  return (
    <div className="stack">
      <div className="split">
        <span className="muted">
          {hard
            ? 'Vylepšení zrychlí nové procesy a rozšíří jejich kapacitu.'
            : 'Vyšší verze otevřou nové cíle a zlepší tvoji obranu.'}
        </span>
        {!hard && (
          <button
            className="text-button"
            onClick={() => document.querySelector('.lab')?.scrollIntoView({ block: 'start' })}
          >
            Výzkum ↓
          </button>
        )}
        <button className="text-button" onClick={() => go('city', hard ? 'estate' : 'drive')}>
          {hard ? 'Ústředny a BTC' : 'Disk a univerzita'} <ArrowRight size={14} />
        </button>
        <button onClick={() => go('bank')} className="text-button cash">
          <Wallet size={16} />
          {money(g.money)}
        </button>
      </div>
      {hard && <RigPanel />}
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
    'Jak zjistím, k čemu něco je?',
    'Pod mapou a nahoře na ostatních obrazovkách otevři Kde co je. Hledej podle činnosti nebo pojmu. Třeba u laskavosti uvidíš, kde ji získat, za co ji utratit a jak přejít do Databáze. V Podsvětí jsou všechna místa přímo na třech linkách metra. Kliknutím na stanici přejdeš rovnou k její činnosti. Šipka nahoře zmenší plán.',
  ],
  [
    'Jak otevřu místní příběh?',
    'Vysílání v Podsvětí spojuje lidi a jejich příběhy. Když sdílíš spoj v jiné čtvrti nebo tam máš uloženou ozvěnu, můžeš si před první odpovědí vybrat místní linku. Rozpracovaný příběh musíš nejdřív dořešit. Utajení místního záznamu volajícího ti zajistí okamžitou odpověď.',
  ],
  [
    'Kdo zaplatí obnovu čtvrti?',
    'Odpovědí na závěr příběhu vybereš projekt. Paměť podporuje archiv, Azyl úkryt a Trh družstvo. V Obnově můžeš na první stavbu použít jednu laskavost od volajícího. Potřebuješ s ním sdílený spoj nebo jeho utajený záznam v té čtvrti. Stačí i místní nahrávka nebo předmět. Vše kromě laskavosti ti zůstane.',
  ],
  [
    'Jak vynesu předmět do sbírky?',
    'Vyber parťáka ze společného spoje. V Propasti na vyznačeném patře dojdi k diamantu. Vyzvednutí vyžaduje dva tahy nebo klíč. Archiv umožní dosáhnout na sousední pole, azyl ušetří tah a družstvo dovolí použít výbavu. Stejně působí místní příběh. Kamarád nebo volající tě může zastoupit. Po výstupu najdeš předmět v Dražbách, z každé čtvrti takto získáš jeden.',
  ],
  [
    'Jak si získám parťáka?',
    'Na mapě v Terminálu se rozděl o spoj. Přerušovaná čára ukazuje další tah. Po 32 sekundách ho hacker provede i bez tebe. V tlačítku s názvem čtvrti se dá hledat podle místa i jména místního hackera. Pod mapou najdeš zprávy, společné výpravy a obchod. Konzole otevře příkazový řádek.',
  ],
  [
    'Co má cenu jednoho krytí?',
    'Závisí na tom, komu jsi pomohl. Dlužník může zachránit spoj, vzít za tebe zásah do peněženky nebo nabídnout společný výpad. Své krytí můžeš utratit i za vyslance v klanu. V souboji se svým rivalem dokáže kontakt za jedno krytí přečíst jeho příští tah. Když ho využiješ teď, nebude ho mít pro další příležitost.',
  ],
  [
    'Kam vede společný spoj?',
    'Ve dvou v Propasti nejdřív táhneš ty, pak parťák a nakonec soupeř. Parťák má čtvrtinu dolarů a může na každém patře zachránit vzorek z velkého balíku. Typ vzorku určí váš spoj. Po návratu ho prodáš, směníš nebo spotřebuješ v laboratoři. Zapojený modul vybaví parťáka na začátku další výpravy.',
  ],
  [
    'Jak vyjednat obchod?',
    'Na burze otevři Přímou dohodu. Vyber člověka a účet. Zkus lepší cenu výměnou za delší termín, směnu za jiný vzorek nebo pozvání na hlídaný server. Nabídka závisí na zásobách, osobním vztahu, specializaci a místě. Přehled oboustranných rezervací a možnost předčasného doručení najdeš i v bankách.',
  ],
  [
    'Co umí dílna v Páteři?',
    'Spoj dvě sousední čtvrti. V jedné potřebuješ vlastní nebo sdílený spoj. Recepty otevře sousední budova, partner i program na disku. Spojka obsadí sousední volný uzel, Dohoda získá podíl na cizím a Zásilka dopraví program na disk. Na mapě je použiješ bez posunu cizího tahu. Ústředny umožní rozvoz do dalších čtvrtí.',
  ],
  [
    'Jak změním město?',
    'V Podsvětí otevři Vysílání. Každý příběh pokračuje podle tvojí volby. Po třech operacích na otevřených serverech přijde odpověď dřív. Podpora stran ovlivní příští noc. Ulice každý půlminutový takt přidávají své straně čtyři hlasy. Přínos z dalších stejných činností pro volby postupně klesá, odměny za práci zůstávají. V Síni slávy přepínáš identity a po první, třetí a šesté noci můžeš měnit zákony.',
  ],
  [
    'Co s kontakty?',
    'V Databázi najdeš navštívené servery. Každý má jedinečný záznam. Můžeš ho prodat, zveřejnit nebo krýt hackera výměnou za laskavosti. Když spotřebuješ jednu laskavost, můžeš si vyžádat ochranu, příměří nebo pozvání na hlídaný server.',
  ],
  [
    'Jak zapojit čtvrti?',
    'V Páteři propoj čtvrti s napájeným středem. Díly můžeš kdykoli přemístit a otočit. Další čtvrti zpřístupníš návštěvou serveru, vysíláním, ovládnutím území nebo získáním jeho předmětu v dražbě.',
  ],
  [
    'Jak vyhrát v Propasti?',
    'Sbírej balíky, dávej pozor na trasu soupeře a nech si dost tahů na cestu k východu. U něj můžeš vybrat odměnu nebo riskovat náklad v dalším patře. Záchranný signál získáš první návštěvou serveru.',
  ],
  [
    'Jak ovládnu území?',
    'Přidej se ke klanu nebo založ vlastní. Vyšli najaté hackery tam, kde uplatní nejsilnější vlastnost. Každý průnik v obsazované čtvrti dá tři body vlivu. Vlastní území zvyšuje výplatu za data, trezory a průnik o čtvrtinu.',
  ],
  [
    'Co nemusím dělat ručně?',
    'V Automatizaci na lince B vyber vlastní spoje, pozvánky, klan nebo sběr pro konkrétní modul či výrobek. Zkontroluj náhled a potvrď výběr. Sběr pro výzkum a dílnu se po splnění sám zastaví. Můžeš také nechat automat vybírat cíle, ukládat soubory a přesouvat volné dolary do banky. Můžeš si ponechat volný proces pro vlastní práci. U běžící akce na serveru můžeš rozsvítit všechny signálky a tím ji ihned dokončit.',
  ],
  [
    'Co získám střídáním operací?',
    'Vyzkoušej data, trezor a těžbu. Po dvou různých druzích práce má třetí o 25 % vyšší výnos, pokud už jsi třetí druh použil v posledních šesti pracích a před méně než 150 sekundami. Opakování stejné práce nesnižuje odměnu.',
  ],
  [
    'Jak obchodovat ve velkém?',
    'Přes Ihned koupíš nebo prodáš celé dostupné množství přes několik cenových pásem. Hlídej průměrnou cenu. Limit může čekat a plnit se po částech. Hlídač prodá rezervované kusy při dosažení cíle nebo spodní hranice při minutovém přecenění. Skutečná cena závisí na celé dávce.',
  ],
  [
    'Co najdu na disku a v ústřednách?',
    'Pod detaily serveru si po průniku zkopíruj program. Na disku vyber aktivní sestavu. Ve škole můžeš spojit dvě verze nebo studovat specializaci. Ústředny mají vlastní napájení. Rozlož výkon mezi BTC, pronájem a podporu svých procesů. V průběhu směny se může objevit zvláštní nabídka.',
  ],
  [
    'Jak dražit?',
    'Strop nabídky se zablokuje v peněžence. Zástupce přihazuje jen tolik, kolik je nutné. Rozdíl se po výhře vrátí. Hlídání série má vlastní rozpočet. Vystavený kus přidává reputaci a posiluje svou čtvrť, více kusů jedné série přidává další účinky.',
  ],
  [
    'Jak si vyzkouším práci na serveru?',
    'Stiskni /, napiš Nexus-01 a potvrď Enterem. Po průniku máš na serveru 90 sekund. Stáhni data, vyber trezor nebo spusť těžbu na dvě minuty. Pak smaž místní otisk. Přístup tím uzavřeš, těžba poběží dál.',
  ],
  [
    'Jak naplánovat několik akcí?',
    'Před průnikem si můžeš přidat až tři další kroky. Uvidíš celkovou dobu, odměnu a horní odhad stopy. Tlačítkem Spustit plán potvrdíš i průnik. Křížek u kroku odebere i vše za ním. Za běhu jde frontu měnit. Z dolní lišty se na server vrátíš kliknutím na odpočet. Na dalším serveru si můžeš načíst minulý plán a upravit ho.',
  ],
  [
    'Kdy se plán zastaví?',
    'Každý krok se znovu ověří těsně před spuštěním. Když přístup vyprší nebo hrozí 100 % stopy, další riziková akce se nespustí. Důvod najdeš v logu. Otisk smaž jako poslední, smazáním přístup uzavřeš. U ručně spuštěné akce můžeš riziko potvrdit.',
  ],
  [
    'Jak fungují frekvence na serverech?',
    'Každé dvě minuty zachytíš signál z jiné čtvrti. V sekci Servery nebo na serveru v dané čtvrti si vysílání můžeš zdarma naladit. Změna platí jen tam. Třeba Pirátské vysílání zdvojnásobí odměnu za data, stahování ale zabere o polovinu víc času. Rozběhnutou akci změna vysílání neovlivní. U dalších kroků fronty rozhoduje čas zahájení každého z nich.',
  ],
  [
    'Jak zachytit ozvěnu města?',
    'V sekci Servery nebo na serveru vysílající čtvrti stiskni Zachytit ozvěnu. Frekvencí vycentruj zvuk a fází zpomal pulzování. Na displeji hledej shodu obou křivek. Zvuk můžeš nechat vypnutý. Když oba posuvníky ukážou shodu, ulož záznam. Jednou za vysílání získáš vzorek pro výzkum nebo burzu. V logu najdeš útržky vysílání i znělky navštívených čtvrtí. Běžné vysílání zůstává nezávislé.',
  ],
  [
    'Kdo hlídá server?',
    'V síti je 512 serverů a 100 hackerů. Na serverech získáváš peníze a data. Za hlídaný server získávají hackeři peníze a reputaci. Obchodují a soupeří o reputaci. Na začátku hlídá Endstop těžař Koi. Otevři jeho profil přímo ze serveru a rozhodni se mezi dohodou a soubojem. Volné servery najdeš přes filtr Volné.',
  ],
  [
    'Co získám dohodou?',
    'Čím lepší dekodér máš, tím víc si za novou dohodu řeknou. Na dvě nebo pět minut si zaplatíš jednoho spojence. Přestane po tobě jít, pustí tě ke svému serveru a propůjčí ti svou výhodu. Třeba Koi přidá 50 % k výnosu všech těžeb. Pořád potřebuješ dekodér odpovídající úrovně.',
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
    'V adresáři zvol Mapa sítě, vyber jednu z 18 oblastí a procházej uzly šipkami. Filtry adresáře platí i pro mapu. Archivy platí víc za data, trezory mají vyšší zůstatek a těžební uzly vydělávají víc za sekundu. Úkryty zanechají menší stopu. Prestižní uzly přinesou víc reputace a rozcestníky platí víc za průnik.',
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
    'Která banka se mi hodí?',
    'V Bankách klikni na Porovnat. Rift přidá 35 sekund běžící těžbě za $165. Při výnosu $5 za sekundu dostaneš za prodloužení $175, pokud těžba vydrží. Most prodlouží otevřený přístup o 45 sekund za $80. Kvant za $180 zkrátí zahájený výzkum o 20 sekund. Index prodává dvojice vzorků pro výzkum se slevou podle aktuálních cen burzy.',
  ],
  [
    'Jak pracovat na více serverech?',
    'V adresáři kombinuj filtry. Čísla udávají počet shod po přidání filtru. Čtverečkem označíš server, se Shiftem rozsah nebo nahoře celou stránku. Spustit vybrané ukáže plán pro každé místo. Zaplníš jen volné procesy. Zbytek zůstane ve výběru. Automatizovat otevře návrh omezený na výběr. Spuštění potvrzuješ zvlášť. Přes spodní lištu zkontroluješ průběh i za běhu hry.',
  ],
  [
    'Jak souvisí celková stopa a otisk?',
    'Celková stopa je společná pro celou síť. Akce ji mění při dokončení. Každé čtyři sekundy klesne o bod. Otisk zůstává na serveru i při nulové stopě. Ve filtru Otisky ho můžeš odstranit i po vypršení přístupu. Smazání odečte od celkové stopy nejvýše 32 bodů na úrovni 1 až 46 bodů na úrovni 8, uzavře jen zdejší přístup a těžbu nechá běžet. Uvedený odhad počítá i s rozběhnutými plány a pro jistotu nespoléhá na pokles ani na smazání.',
  ],
  [
    'Jak se bránit?',
    'Souběžné operace poutají pozornost i při nízké stopě. Čím vyšší je tvoje stopa, tím víc pozornosti přitahuješ. Při 100 % přijdeš o pětinu peněz z peněženky a o veškerou těžbu. V sekci Servery vyber filtr Otisky a u konkrétního cíle klikni na Smazat otisk. Firewall odrazí útok své nebo nižší úrovně. Pokud ti zbývají čtyři sekundy, stihneš spustit štít. Z varování můžeš také převést obsah peněženky do Centrálu. Okamžitý štít vyžaduje předem nabitý účet u Bastionu.',
  ],
  [
    'Co vylepšovat?',
    'Dekodér zpřístupní silnější uzly a spolu s procesorem zpřesní odhad v souboji. Maskování sníží stopu. Procesor a síťová karta zkrátí trvání akcí. Paměť RAM ti umožní spustit víc procesů najednou. Grafická karta zvýší příjem i z rozběhnuté těžby.',
  ],
  [
    'Jak používat terminál?',
    'Stiskni / nebo Ctrl+K. Zadej jméno hackera, název serveru či herní IP. Příkaz random vybere volný cíl, signal otevře zdroj zachyceného signálu, status vypíše stav a help ukáže další příkazy. Zkratky trace, mining, access a fav otevřou tvoje stopy, těžby, přístupy a oblíbené servery. Příkaz live zobrazí čtvrť s vysíláním. Tab doplní návrh. Šipkami nahoru a dolů procházíš návrhy nebo 20 posledních úspěšných příkazů. Příkaz clear smaže historii.',
  ],
  [
    'Jak používat profily výkonu?',
    'Příkaz výkon otevře Hardware. Tichý profil omezí stopu za cenu delší práce a slabší těžby. Turbo zkrátí nové operace a zvedne výnos těžby. Přidává ale stopu i teplo. Těžba zahřívá sestavu i bez dalších procesů. Při 94 °C ochrana sníží výkon do ochlazení na 60 °C a pak vrátí standardní profil. Pomůže lepší chlazení. Profil lze měnit mezi procesy. Mazání stop a spuštění štítu trvá vždy stejně dlouho bez ohledu na profil.',
  ],
  [
    'Jak poznám útok podle zvuku?',
    'Klávesa M mimo textové pole zapíná nebo vypíná zvuk. Příkaz mix otevře pult s ukázkami signálů. Hrozící útok ohlásí trojí stoupající tón. Když zbývá šest sekund a obrana nestačí, ozvou se tři krátké pulzy. Při pauze nebo přepnutí karty se zvuk zastaví.',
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
  const { g, commit, avatar, setAvatar, reset } = useGame()
  const [name, setName] = useState(g.name)
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="stack">
      <AudioPanel />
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
