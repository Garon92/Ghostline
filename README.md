# Ghostline

[**Hrát na GitHub Pages**](https://garon92.github.io/Ghostline/) · [Nápověda](https://garon92.github.io/Ghostline/#guide)

V Dolním městě jsou tři ráno. Na prázdné ulici se v dešti odrážejí neony. Terminál zachytil signál z konečné stanice. Koi tě žádá o pomoc. Panther chce převzít jeho poslední spoj na Endstopu.

Ghostline je česká hackerská strategie pro jednoho hráče. V síti je **512 serverů a 100 hackerů**. Hackeři hlídají servery, obchodují s daty a soupeří o reputaci. Sám rozhoduješ, s kým se spojíš a koho vyzveš. Hraješ bez misí a můžeš pokračovat i po dosažení prvního místa.

[![Terminál Ghostline](docs/preview.webp)](https://garon92.github.io/Ghostline/)

## Servery v Ghostline 5.2

[![Adresář se dvěma souběžnými plány](docs/servers.webp)](https://garon92.github.io/Ghostline/#network)

V [adresáři](https://garon92.github.io/Ghostline/#network) kombinuj filtry. Například **Volné** a **Plný trezor** společně ukážou dostupné servery s penězi. Počty u dalších filtrů předem ukazují, kolik výsledků zůstane. Další filtry na mobilu odkrývají čtvrť, specializaci a úroveň. Přes tlačítko s názvem aktuálního vysílání otevřeš rádio. **Mapa sítě** zobrazí stejné výsledky podle oblastí.

- **Rychlý start.** Tlačítko Průnik spustí jednu akci přímo v řádku. Kliknutím na název otevřeš celý detail. Hvězdička uloží server mezi oblíbené.
- **Více serverů.** Označ čtverečky, se Shiftem vyber rozsah. Výběr se zachová přes další stránky, změny filtrů i obnovení záložky. Přes Vybrat pro 2 procesy můžeš rovnou označit dvojici z aktuální stránky. Počet závisí na volné paměti a vhodných serverech.
- **Spustit vybrané.** Zvol třeba Data a trezor a přidej smazání otisku. Náhled ukáže odměnu, čas a celkovou stopu. Kde už přístup máš, plán průnik přeskočí. Hra spustí celé proveditelné plány v pořadí výběru. Když dojde místo nebo by hrozilo dosažení 100 % stopy, zbývající servery zůstanou vybrané. Samy se nespustí.
- **Automatizovat.** Přenese výběr do [automatiky](https://garon92.github.io/Ghostline/#city/dispatch) jako návrh. Zkontroluj vlastní plán automatiky a potvrď spuštění. S volbou **Každý server jednou** můžeš obsloužit třeba pět serverů jediným procesem. Po posledním startu se automatika vypne a spuštěné plány doběhnou. Lze také nastavit počet plánů. Do limitu se počítá spuštěný plán včetně později zrušeného. Nedostupný server počká, automatika sama nerozšíří výběr.
- **Spodní lišta.** Kliknutím na Procesy otevřeš běžící úkony. Přes jméno skočíš přímo na konkrétní server. Vedle najdeš rozpis stopy i rychlé vypnutí automatiky. Při procházení adresáře zůstane pod záhlavím ovládání výběru. V automatice tě tlačítko Stav vrátí ke spuštění a uložení pravidel.

### Celková stopa a otisky

**Celková stopa** je jedna pro celou síť. Mění se při dokončení akcí a každé čtyři sekundy klesne o bod. Rozpis v dolní liště ukazuje zvlášť aktuální hodnotu a odhad včetně front. Odhad pro jistotu počítá růst bez budoucího poklesu a mazání.

**Otisk** je značka na konkrétním serveru. Zůstává i při nulové stopě a po vypršení přístupu. Otevři [Otisky](https://garon92.github.io/Ghostline/#network/trace) a vyber server. Smazání sníží celkovou stopu o 30 bodů plus dva za každou úroveň serveru, nejníž na nulu. Například při 45 % na konci akce smazání otisku na serveru první úrovně sníží stopu na 13 %. Zavře jen zdejší přístup. Těžba, cizí záznamy i tvoje otisky na ostatních serverech zůstanou.

## Živá síť

Na mapě v [Terminálu](https://garon92.github.io/Ghostline/#home) má každá z 29 čtvrtí sedm spojů na skutečné servery ve hře. Vyber bod na mapě, zasáhni do probíhajícího sporu nebo nech místní jednat. Čára ukazuje plánovaný tah. Proběhne po 32 herních sekundách i během práce jinde. Každým vlastním tahem ho vyhodnotíš hned. Přeladění pozastaví odpočet, příjem i průchod přes hlídku v předchozí čtvrti. Dílna využije spoje ze všech čtvrtí. Kliknutím na název čtvrti otevřeš hledání.

Tlačítkem **Kde co je** pod mapou nebo nahoře na dalších obrazovkách otevřeš rozcestník. Hledej podle činnosti nebo pojmu. Zkus třeba „laskavost“ a kliknutím na vysvětlení přejdeš do Databáze. V Podsvětí vybíráš místo přímo na plánu metra.

**Bránit spoj s Koi** znamená rozdělit si Endstop napůl. Server tě pustí přes hlídku, pokud máš dost silný dekodér. Koi ti dluží krytí. Může získat další spoj, zachránit tvoji linku nebo ochránit peněženku při selhání obrany. Když se v souboji utkáš s jeho rivalem, umí ti za stejné krytí jednou prozradit jeho tah. Vybírej, kde jeho pomoc využiješ.

**Když si necháš celý výnos,** Koi může přizvat Panthera k odvetě. Přečti si, co ti Panther nabízí stranou. Zrada mezi nimi dokáže vyvolat spor v Zadní místnosti i pronásledování v Propasti. V profilu každého hackera najdeš šest posledních reakcí. Vztah ovlivňují i dohody, souboje, využití záznamů, nábory a dražby.

### Co se dá podniknout se společným spojem

- **[Propast ve dvou](https://garon92.github.io/Ghostline/#city/grid)** má tři postavy. Po tvém kroku jde parťák a pak soupeř. Parťák se rozhoduje sám nebo mu označíš další pole. Máte společné klíče, články a náklad. Při výstupu dostane čtvrtinu dolarů. Z velkého balíku může na každém patře vynést jeden vzorek podle typu vašeho spoje. Před vstupem ho můžeš vybavit modulem z laboratoře.
- **[Přímé dohody](https://garon92.github.io/Ghostline/#market)** umožňují vyjednávat se všemi 100 hackery o ceně, termínu, směně vzorků nebo pozvánce na jejich server. Obě strany musí mít potřebné peníze a zásoby. Vyber peněženku nebo účet v jedné z osmi bank. Ve [správě úschov](https://garon92.github.io/Ghostline/#bank/escrow) najdeš termíny, možnost zrušení a podmínky dřívějšího doručení přes spoj, přátelství nebo laskavost. Veřejný trh funguje okamžitě.
- **[Dílna Páteře](https://garon92.github.io/Ghostline/#city/backbone)** odebírá signál z vlastní nebo sdílené linky. Recepty určuje sousední připojená čtvrť, povolání parťáka a zapojené programy. Spojka, Dohoda a Zásilka dovolí na mapě obsadit prázdný spoj, rozdělit si cizí nebo doručit software na disk. Výroba běží sama nebo ji dokončíš za dolary či herní BTC. Služby ústředen rozšíří místní dodávky na celé město.
- **[Klany](https://garon92.github.io/Ghostline/#city/clans)** přičítají za místní spoje vliv při každé vlně. Nasazený přítel se společným spojem má ve své čtvrti větší sílu. Za krytí či laskavost můžeš jednou za kolo vyslat konkrétního člověka. Může změnit stranu, usmířit se s rivalem nebo podpořit svou stranu ve volbách. Za dřívější pomoc mu můžeš svěřit zastupování přímo za $180. Při výhře se vrací s dalším krytím.
- **[Směny sbírek](https://garon92.github.io/Ghostline/#city/auction)** převádějí předměty mezi tvou vitrínou a sbírkami hackerů. Pro lepší nabídku pomůže společný spoj, přátelství, záznam z rádia či dořešený příběh dané čtvrti.

## Podsvětí v Ghostline 5.1

[![Plán nočního metra v Podsvětí](docs/metro.webp)](https://garon92.github.io/Ghostline/#city)

V [Podsvětí](https://garon92.github.io/Ghostline/#city) vyber stanici na jedné ze tří linek. **Kontakty** spojují lidi a politiku, **Provoz** počítače a výrobu, **Město** výpravy, sbírky a obnovu čtvrtí. Pruh pod plánem nabízí další krok podle dění ve hře. Dvojitá šipka nahoře plán zmenší. Při čtení delší stránky tě tlačítko **Plán metra** v záhlaví vrátí ke stanicím.

### Jedna čtvrť, několik cest

1. Na mapě se rozděl o spoj. Zkus třeba Sídliště Jasan. Z detailu spoje otevři **Vysílání**. Jestli už někdo čeká na tvoji druhou odpověď, nejdřív dořeš jeho příběh. Místní příběh můžeš otevřít i přes uloženou ozvěnu v Logu.
2. Vyber odpověď. Kontakt ti otevře místní server. Jestli na něm utajíš jeho záznam, uslyšíš pokračování hned. Závěrečná volba určí, s čím ti místní pomohou v Propasti a jakou stavbu podpoří.
3. V [Propasti](https://garon92.github.io/Ghostline/#city/grid) vyraz s parťákem pro předmět čtvrti. Patro určuje jeho vzácnost. U diamantu obětuješ klíč nebo dva tahy. Paměť umožní dosáhnout na sousední pole, Azyl ušetří tah a Trh dovolí použít výbavu. Stejné možnosti přidávají odpovídající místní budovy. Předmět musíš vynést k východu a vybrat kořist. Pak jej můžeš vystavit v [Dražbách](https://garon92.github.io/Ghostline/#city/auction/collection).
4. Na stanici [Obnova](https://garon92.github.io/Ghostline/#city/dawn) si můžeš místo dolarů nechat zaplatit první stavbu ve čtvrti za jednu laskavost od volajícího. Potřebuješ s ním sdílený spoj nebo jeho utajený záznam ve čtvrti. Stejně poslouží místní předmět nebo nahrávka. O ty nepřijdeš.

[Automatizaci](https://garon92.github.io/Ghostline/#city/dispatch) můžeš nasměrovat na vlastní spoje, pozvánky a naladěné frekvence nebo na pomoc klanu. Ze stránky výzkumu a z dílny lze přímo zadat sběr chybějících vzorků či programu pro konkrétní recept. Odkaz připraví plán. Prohlédni si důvod výběru příštího serveru a rozhodni, jestli ho spustíš. Po získání potřebných materiálů se sběr zastaví.

### Další možnosti

Začni u [Vozu bez čísla](https://garon92.github.io/Ghostline/#city). Na tvoji jízdenku jel autobus přes zastávky, které už devět let neexistují. Koi nabízí záznam. Co s ním uděláš?

- **Lidé a jejich minulost.** Každá z 29 čtvrtí má vlastní záhadu. Na odpovědi závisí další zpráva, odměna i politický vliv. Příběhy se po dočtení uloží do archivu. Na rozuzlení stačí počkat nebo mezitím provést tři akce na otevřených serverech. Tvoje spojka v Zadní místnosti dál jedná samostatně. Při každém vlastním tahu tě podpoří podle své specializace a získá 15 REP. Vybírat můžeš i podle toho, jak rychle se daný hacker dostává na tah.
- **[Databáze](https://garon92.github.io/Ghostline/#city/db).** Průnik zanechá záznam se jménem člověka. Můžeš ho jednou prodat, zveřejnit nebo krýt kontakt. Laskavost vyměníš za ochranu, příměří nebo pozvání na hlídaný server.
- **[Páteř](https://garon92.github.io/Ghostline/#city/backbone).** Stavěj z dostupných čtvrtí a otáčej přípojky. Střed napájí sousední budovy, pokud jsou cesty propojené. Smyčky urychlí provoz. Kombinacemi čtyř typů budov odemkneš šest služeb. Nové čtvrti získáš průnikem, zachycením vysílání, dražbou i přes klan.
- **[Propast](https://garon92.github.io/Ghostline/#city/grid).** Tahová výprava do pěti pater. Pozoruj další tah soupeře a vyber si mezi sejfem, balíkem nebo cestou ven. U výstupu vezmi dolary, sestup níž nebo riskuj Expres. Vstup je zdarma. [Pravidla a výsledky průchodů](docs/propast.md).
- **[Klany](https://garon92.github.io/Ghostline/#city/clans).** Vstup do jednoho ze čtyř klanů nebo založ vlastní za $300. Najímej i od konkurence. Jednou za minutu se připíše vliv ve třech čtvrtích. Rozhoduje útok, obrana nebo rychlost. Průnik na místním serveru přidá tři body. Po šesti vlnách vítěz ovládne čtvrť a získá 25 % navíc za průniky, data a trezory.
- **[Disk a univerzita](https://garon92.github.io/Ghostline/#city/drive).** Každý server má vlastní program. Rozhoduje verze, edice, velikost na disku a kombinace aktivních programů. Dvě odpovídající verze můžeš sloučit, přebytečné přesunout do archivu. Studium odemyká nové vlastnosti.
- **[Ústředny](https://garon92.github.io/Ghostline/#city/estate).** Nádraží, ledárna a vysílací věž mají různé přednosti. Rozděl příkon mezi pronájem, těžbu BTC a relé. Ve čtyřminutových směnách řeš nabídky místních lidí nebo nech provoz automaticky pokračovat. Herní BTC mají vlastní kurz a směnárnu.
- **[Dražby](https://garon92.github.io/Ghostline/#city/auction).** 29 předmětů tvoří šest sérií. Soutěž se stovkou sběratelů, nastav rozpočet, sleduj chybějící kusy a vystav vybraný předmět. V jeho čtvrti získáš vyšší odměny. Další výhody dávají sady.
- **[Automatizace](https://garon92.github.io/Ghostline/#city/dispatch).** Nastav plán, prioritu, druhy serverů a rezervu na stopu. Můžeš nechat volný proces pro vlastní práci, sbírat soubory a ukládat přebytky do banky. Pokud chceš zasáhnout ručně, v detailu běžící akce rozsvěť přepínači A, S a D všech pět signálek. Akce se ihned dokončí a fronta pokračuje. Jinak proces doběhne normálně.
- **[Burza](https://garon92.github.io/Ghostline/#market).** Režim Ihned zobchoduje celou dostupnou dávku bez minutového stropu. Předem vidíš cenu v každém pásmu, průměr i součet. Limit čeká na tvoji cenu a může se plnit po částech. Prodejní Hlídač porovnává každou minutu nový základní výkup se spodní a horní hranicí. Při dosažení jedné z nich prodá rezervované kusy přes aktuální pásma. Proto se výsledná cena může lišit od spouštěcí hranice.
- **[Noční liga](https://garon92.github.io/Ghostline/#city/hall).** O pořadí rozhoduje přírůstek REP během poslední noci. Po osmi minutách začne další a celkové pořadí zůstává. Volby určí, zda pravidla příští noci ovlivní Paměť, Azyl nebo Trh. Do výsledku vstupují i hlasy lidí v ulicích. Po první, třetí a šesté noci si můžeš vybrat další pravidlo města. Podle svého stylu hry získáš až deset přepínatelných identit.
- **[Rozsviť město](https://garon92.github.io/Ghostline/#city/dawn).** První stavba z vlastní kapsy stojí $5 000. Ve čtvrti s archivem za stažení získáš dva vzorky. V azylu tě místní hlídky pustí přes kontrolu. Družstvo přidá do Centrálu pětinu výběru z trezoru. Přestavba je zdarma. Rozložení všech 29 čtvrtí ovlivní první úsvit. Příběh úsvitu zůstane zaznamenaný i po dalších přestavbách.

[Osm hodinových simulací verze 4.0](docs/night.md) ukazuje, které strategie nejrychleji vydělávají nebo přinášejí vliv. Výsledky vycházejí ze stejného počátečního stavu.

## Zvuk, ovládání a výkon

- **Hudbu a zvuk** zapneš klávesou `M` mimo textové pole nebo reproduktorem nahoře. Příkaz `mix` otevře [zvukový pult](https://garon92.github.io/Ghostline/#settings/audio) s pěti hlasitostmi, třemi předvolbami a ukázkami signálů. Prohlížeč po návratu k uložené hře čeká na první stisk klávesy nebo klepnutí.
- **Poslední spoj** doprovází noční město. Když tě chrání štít nebo spojenec, ozve se **Nad mlhou**. Souboj, hrozba útoku nebo alespoň 75 % stopy přepnou hudbu do **Červené zóny**. Do rytmu vstupují další vrstvy podle zatížení. Pokud šest sekund před útokem nestačí obrana, ozvou se tři krátké pulzy. Hudba, ruchy města a 58 herních a ovládacích zvuků vznikají přímo v prohlížeči.
- **Ozvěny města** najdeš v sekci Servery pod aktuálním vysíláním. Klepni na **Zachytit ozvěnu** a srovnej frekvenci i fázi. Při shodě obou křivek můžeš uložit útržek vysílání. Každá z 29 čtvrtí má svůj příběh i znělku. Najdeš je v Logu. Jednou za dvě minuty můžeš získat vzorek pro výzkum nebo burzu. Hraje se i bez zvuku.
- **Profily sestavy** najdeš v Hardwaru. Tichý profil omezuje stopu, Turbo zkrátí nové operace a zvedne výnos těžby. Při 94 °C ochrana sníží výkon do ochlazení na 60 °C. Režimy můžeš přepínat mezi procesy. Plánovač odhaduje teplotní omezení podle běžících operací a těžby. Budoucí kroky ostatních front se do odhadu nepočítají.
- **Soupeři** si víc všímají souběžných operací. Za hlídaný server dostávají peníze a reputaci. Cena nové dohody roste s úrovní dekodéru. [Měření osmi herních strategií](docs/balance.md) ukazuje dopad změn výnosnosti a obrany.
- V **rozbalovacích nabídkách** můžeš použít šipky a Enter, v delších i hledání bez diakritiky. V terminálu použij Tab pro doplnění a šipky pro historii posledních 20 úspěšných příkazů.

## Plány a vysílání

- **Fronta akcí** umožní přidat k průniku až tři další kroky. Na serveru `Nexus-01` vyber třeba stažení dat, těžbu a smazání otisku. Uvidíš celkový čas, odměnu a horní odhad stopy. Po spuštění můžeš panel zavřít. Odpočet v dolní liště tě vrátí na server. Přes **Minulý plán** si stejný postup připravíš na jiném serveru.
- **Frekvence na serverech** se po dvou minutách přesouvá do jiné z 29 čtvrtí. Naladíš ho zdarma. Pirátské vysílání zdvojnásobí příjem za stažení dat za cenu delšího přenosu. Noční zúčtování zvýší obsah trezorů i stopu. Vypnuté kamery pomohou se stopou za cenu pomalejších akcí. Nouzový okruh zrychlí práci a Živý přenos přinese víc reputace. Obojí zvyšuje stopu. Podmínky platí při zahájení každého kroku v dané čtvrti.
- **Riziko** se kontroluje i za běhu. Pokud se před začátkem dalšího kroku změní situace, plán se zastaví při ztrátě přístupu nebo hrozbě 100 % stopy. Právě běžící akce může pořád vyvolat pokutu. Při útoku jde přímo z varování uložit hotovost nebo aktivovat štít.
- **Burza** ukáže směr trhu, poslední zprávu, převahu kupujících či prodávajících a odhad další ceny. Odhad se mění s příchozími obchody. Před potvrzením vidíš i částku, za kterou musíš nakoupené vzorky prodat, aby ses vyhnul ztrátě.

## Osm bank

Účty jsou zdarma. Každou službu platíš z účtu příslušné banky. Přes tlačítko **Porovnat** uvidíš nabídku vedle sebe. Přímo ze serveru nebo z výzkumu se dostaneš k vybrané službě.

| Banka | Služba |
| --- | --- |
| Centrál | Výchozí účet na ukládání rezerv a rychlý vklad při útoku |
| Kobalt | +10 % za 120 s na vkladu od $200 do $5 000. Za předčasný výběr zaplatíš 5 % |
| Bastion | Okamžitý štít na 45 s za $150 |
| Mlha | O bod rychlejší útlum stopy každou sekundu po dobu 40 s za $90 |
| Rift | Dalších 35 s těžby za $165. Při stabilním výkonu se vyplatí od $5/s |
| Most | Dalších 45 s otevřeného přístupu za $80 |
| Kvant | Zkrácení běžícího výzkumu o 20 s za $180 |
| Index | Oba vzorky na vybraný modul se slevou podle rozdílu mezi nákupní a prodejní cenou |

## První připojení

- Stiskni `/`, napiš `Nexus-01` a potvrď Enterem. Po průniku máš na serveru 90 sekund. Stáhni data, vyber trezor nebo spusť těžbu. Smaž místní otisk a tím přístup uzavři. Těžba poběží dál.
- Zkus `Endstop`. Na začátku hry ho hlídá těžař Koi. Otevři jeho profil. Dohoda na dvě minuty stojí $165 a přidá 50 % k výnosu všech těžeb. Po dobu dohody tě Koi pustí ke svému serveru. Pořád potřebuješ dostatečně silný dekodér.
- Můžeš také vsadit peníze na souboj. Útok poráží klam, klam překoná kryt a kryt zastaví útok. Vyhraj tři body nebo veď po sedmi kolech. Vítězství přinese peníze, reputaci a nejméně tři minuty volného přístupu k hlídanému uzlu. Soupeř si pamatuje tvoje tahy i v odvetě.

Terminál otevřeš i pomocí `Ctrl+K`. Můžeš zadat přímo jméno hackera, název serveru nebo jeho herní IP.

| Příkaz | Co udělá |
| --- | --- |
| `mix`, `výkon` | Otevře zvukový pult nebo správu výkonu sestavy |
| `clear` | Vymaže historii příkazů |
| `help`, `helpdesk` | Vypíše příkazy nebo otevře nápovědu |
| `open Koi` | Otevře profil hackera |
| `random` | Vybere dostupný server a dá přednost dosud nenavštíveným uzlům |
| `signal`, `live` | Otevře zdroj signálu nebo servery v právě vysílající čtvrti |
| `trace`, `mining`, `access`, `fav` | Vyfiltruje vlastní otisky, běžící těžby, otevřené přístupy nebo oblíbené servery |
| `status` | Vypíše obsazenost počítače, počet průniků, digitální stopu a příjem z těžby |
| `servers`, `hackers`, `top` | Otevře servery s mapou, kontakty nebo žebříček |
| `city`, `db`, `hall`, `dawn` | Vysílání, databáze, identity a obnova města |
| `grid`, `clan`, `backbone` | Propast, klan a Páteř |
| `disk`, `btc`, `auction`, `auto` | Disk, ústředny, dražby a automatizace |
| `market`, `bank` | Otevře burzu dat nebo banky |
| `ps`, `hw`, `sw`, `log` | Otevře procesy, hardware, software nebo záznamy |

## Jak funguje město

- **Servery** mají osm úrovní. Mapa je rozděluje do 18 oblastí. Filtry adresáře platí i pro mapu. Při první návštěvě každého serveru dostaneš bonus.
- **Hackeři** mají vlastní portréty, taktiku, schopnosti i vztah k tobě. Jejich specializace určuje, co nabídnou při dohodě. Můžeš mít jednoho spojence. Pro svůj profil máš v nastavení 14 dalších portrétů.
- **Burza** obchoduje se šesti druhy vzorků. Ceny reagují na zprávy i obchody. Sleduj nabídku, poptávku a objem obchodů. Můžeš obchodovat hned nebo zadat limitní pokyn. Část pokynu se může vyřídit dřív než zbytek. Nevyřízenou část můžeš zrušit a uvolnit blokované prostředky.
- **Výzkum** spotřebuje dva různé vzorky a dolary. V softwaru si odemkneš Echo pro větší příjem z dat, Závoj pro menší stopu a Pulz pro vyšší výnos z těžby. Současně může běžet jeden modul.
- **Banky** chrání rezervy před útoky a pokutami. Centrál máš od začátku. Kobalt nabízí termínovaný vklad, Bastion okamžitý štít a Mlha rychlejší útlum stopy. Peníze převádíš mezi účty a peněženkou. Všechny částky jsou v herních dolarech.
- **Počítač** začíná s šestijádrovým procesorem, 16 GB RAM, 8 GB grafické paměti a připojením 1 Gbit/s. Silnější procesor a dekodér zlepšují i odhad soupeřova tahu v souboji.
- **Stopa** přitahuje pozornost. Na 100 % přijdeš o pětinu obsahu peněženky a o běžící těžbu. Když někdo zaútočí, pomůže firewall nebo včas spuštěný štít.

## Ukládání

Všechny adresy, finanční převody a operace jsou herní simulace. Aplikace běží na statickém hostingu bez účtu a bez herního backendu. Herní akce nevytvářejí požadavky na cílové adresy.

Hra se ukládá do `localStorage` prohlížeče. Přepnutí na jinou kartu hru pozastaví. Hraj v jedné kartě. Mezi zařízeními se postup nepřenáší a smazáním dat webu o něj přijdeš.

Ghostline 5.1 navazuje na uloženou partii z verzí 3.x, 4.x i 5.0. Nové záznamy ve starší partii získáš při další návštěvě serveru. Pozice z verzí 1 a 2 zůstávají oddělené.

## Vývoj

Použij Node.js 24 a npm. Příkaz `npm ci` nainstaluje závislosti a `npm run dev` spustí vývojový server.

| Příkaz | Výsledek |
| --- | --- |
| `npm test` | Testy simulace, front, vysílání, soubojů, burzy, bankovnictví, výzkumu a ukládání |
| `npm run build` | Typová kontrola a statická verze v adresáři `dist/` |
| `npm run preview` | Lokální náhled sestavené hry na portu 4173 |
| `npm run balance` | Osm strategií po půlhodině v pěti počátečních stavech |
| `npm run night -- 60 1` | Osm hodinových scénářů pro jeden výchozí stav |
| `npm run test:audio` | Render hudby, prostředí a zátěžového mixu, kontrola špiček, sterea a výpadků. S `WAV=ukazka.wav` uloží i 32sekundové demo |
| `npm run test:ui` | Testy ovládání proti spuštěnému náhledu v odděleném prohlížeči |

Před prvním testem rozhraní nainstaluj Chromium pomocí `npx playwright install chromium`. Případně použij místní Chrome příkazem `BROWSER_CHANNEL=chrome npm run test:ui`. Proměnná `BASE_URL` umožňuje otestovat nasazenou verzi.

Herní pravidla jsou v [src/game.ts](src/game.ts). Simulace pracuje s herním časem a ukládá i stav generátoru náhodných čísel. [GitHub Actions](.github/workflows/pages.yml) po změně větve `main` spouští testy simulace, sestavuje hru a v Chromu nebo Chromiu zkouší herní scénáře. Po úspěšné kontrole publikuje sestavenou verzi na Pages.

## Inspirace a podklady

Ghostline je samostatná hra s vlastním kódem, rozhraním, ilustracemi a pravidly soubojů. Inspirací byla hra Hacker Experience od Renata Massara. Projekt není oficiálním pokračováním původní hry.

- [Autorův archiv Hacker Experience Legacy](https://github.com/HackerExperience/legacy) popisuje historii původní hry a její ukončení.
- [Původní herní texty](https://github.com/HackerExperience/legacy/blob/master/defaults.po) zmiňují bankovní převody, klany, výzkum a obchodování s bitcoiny.
- [Renato Massaro o principech hry a časovaných procesech](https://medium.com/@renatomassaro/im-tired-so-im-selling-my-game-that-just-went-viral-99e525f99f65) a [dobový článek v Exame](https://exame.com/tecnologia/simulador-hacker-experience-e-um-gta-do-cibercrime/) popisují mise, správu počítače a práci se záznamy.
- [Ilustrace a zadání pro ImageGen](docs/art.md) · [Podklad mapy Natural Earth](docs/map.md) · [Licence písem, ikon a knihoven](public/THIRD-PARTY-NOTICES.txt)
