# Ghostline

[**Hrát na GitHub Pages**](https://garon92.github.io/Ghostline/)

Jsou tři hodiny ráno. V Dolním městě jsou tři hodiny ráno už devět let. Podzemím jezdí linka, která není na žádné mapě, a lidé v ní nevědí, že nikdy nedojeli. Na konečné sedí Výpravčí a drží hodiny.

Ghostline je česká taktická karetní hra pro jednoho hráče. Nastoupíš, vybereš si trať třemi linkami a na zastávkách se noříš do cizích sítí. Každá jízda má jinou trať, jiné soupeře i jiný balíček. Koho z paměti města vyvedeš, ten na tebe čeká na nástupišti.

[![Ponor do sítě: hacker Vega, dva kusy ICE a jádro na druhé straně](docs/preview.webp)](https://garon92.github.io/Ghostline/)

## Jak se hraje

**Ponor** se odehrává na síti uzlů. Každý tah máš takty na programy z balíčku a jeden skok zdarma. Nad každým ICE stojí, co udělá, a u každého sousedního uzlu, kolik stopy by tě tam stál konec tahu. Ta čísla vždycky platí. Rozhoduje, kam si stoupneš a v jakém pořadí hraješ. Krok, který neukázal nic nového, jde vzít zpátky.

**Cíl** je pokaždé jiný. Někde stačí vytěžit jádro, jinde je zamčené a nejdřív musíš sehnat klíče. Jindy mažeš záznamy, hlídáš přenos, zastavuješ posly na cestě ven nebo ze sítě vyvádíš člověka, který jde celou dobu o uzel za tebou.

**Hodiny** ukazují poplach. Posily hlásí předem, kdo a kudy přijde, a za červenou čárou stojí stopu každý další tah. Když splníš cíl a odpojíš se dřív, zbylé minuty ti zůstanou. Zaplatíš jimi přestup na vedlejší trať, jiné zboží na trhu nebo obojí v útočišti.

**Stopa** se táhne z ponoru do ponoru a pořádně klesne, až když přestoupíš na další linku. Na 100 % tě město najde a jízda končí. Ze sítě se dá utéct, ale čím déle o tobě ví, tím víc stopy to stojí.

**Trať** si vybíráš. Servery vynášejí peníze a programy. Za poraženého hackera je modul, vylepšení a kus stopy dolů. U každého ponoru kromě konečné předem víš, jaká je v něm sázka, třeba odejít beze stopy, a co za ni dostaneš. Na nočním trhu se dá balíček vyčistit, v útočišti snížit stopa nebo vylepšit program. Ve vysílání se ozývají lidé z města a na odpovědích záleží.

**Depo** má lis. Vložíš dva programy a vyjede jeden, který umí obojí. Některé dvojice k sobě pasují a udělají ještě něco navíc. Lis je ale slyšet přes půl města a za každé použití přidá stopu.

![Mapa první linky](docs/map.webp)

**Mezi jízdami** se vracíš na nástupiště. Zachránění lidé tu sedí ve vlaku, povídají si a mají svá přání. Na další jízdu ti půjčí věc, kterou měli celou dobu u sebe. Za přivezené vzpomínky rozsvěcíš 29 čtvrtí a s nimi nové programy, moduly a výhody. Další postavy se přidají podle toho, kam dojedeš. Lístek z každé jízdy ukáže, na které zastávce ti stopa utekla a co máš na dosah příště.

![Nástupiště: zachránění lidé sedí ve vlaku a Nina má přání](docs/platform.webp)

![Mapa města s rozsvícenými čtvrtěmi](docs/city.webp)

### Co na tebe čeká

- **Čtyři postavy**, každá hraje jinak. Zero staví vrátka a klamy, Koi nechá síť nakazit, Panther nabírá rozběh a Echo pouští programy dvakrát.
- **119 programů, 74 modulů a 14 skriptů.** Programy se dají vylepšit a v depu svařit po dvou, 35 dvojic má vlastní tajemství.
- **Deset cestujících**, které jde vyvést z paměti serverů. Každý má svůj příběh, přání a věc na půjčení.
- **32 druhů ICE** včetně pěti bossů a **100 hackerů**, kteří si pamatují, jak dopadlo poslední setkání. Kdo tě zastavil, může příště čekat na trati.
- **28 místních pravidel.** Ve sklenících neslábne Vir, na přehradě stoupá voda a u pecí roste stopa i síla útoků.
- **29 příběhů z vysílání**, tři frakce a zákony, které se mění podle tvých odpovědí.
- **Deset stupňů výluky** pro další vítězství, 36 razítek a **denní jízda**, pro všechny stejná. Lístek z ní pošleš kamarádovi jako pár řádek textu.
- **Čtyři konce.** K poslednímu vede cesta přes celé rozsvícené město. Kdo dojede, může jet dál za poslední lampu a zjistit, jak daleko koleje vedou.

### Ovládání

Hraje se myší, prstem i klávesnicí, na počítači i na telefonu v obou polohách.

| Klávesa | Akce |
| --- | --- |
| `1` až `0` | Program v ruce |
| `Tab`, šipky, `Enter` | Výběr cíle |
| `E` | Pustit tah |
| `S` | Stáhnout, co je na uzlu, v prázdné síti posbírat všechno na dosah |
| `Z` | Vzít zpět poslední krok |
| `Q` | Odpojit se |
| `H` | Zastavit hodiny za 3 minuty |
| `M` | Zvuk |
| `Esc` | Zrušit výběr, nastavení |

Krátké filmy mezi zastávkami přeskočí kliknutí nebo libovolná klávesa. V nastavení se dají zrychlit animace, omezit pohyb nebo ubrat na grafice. Když prohlížeč neumí WebGL, hra sama přejde na kreslenou verzi scén.

## Ukládání

Hra běží celá v prohlížeči, bez účtu a bez serveru. Postup i rozehraná jízda se ukládají do `localStorage`, takže jde kdykoli zavřít okno a pokračovat ve stejném tahu. Smazáním dat webu o něj přijdeš.

Na jiné zařízení ho přeneseš odkazem nebo souborem: **Nastavení → Přenést postup**. Odkaz nese celý postup v sobě a nikam se neposílá. Hra, která byla na druhém zařízení předtím, se schová a dá se vrátit.

Hru si můžeš nainstalovat jako aplikaci. Po prvním načtení běží i bez připojení a novou verzi si stáhne sama, jakmile je k dispozici celá.

Verze 6 je nová hra ve stejném městě a začíná se v ní od začátku. Uložená partie z verze 5 zůstává v prohlížeči, ale nová verze ji nečte. Zdrojové kódy verze 5.2 jsou v commitu [`3c98240`](https://github.com/Garon92/Ghostline/tree/3c98240).

## Vývoj

Použij Node.js 24 a npm. `npm ci` nainstaluje závislosti a `npm run dev` spustí vývojový server.

| Příkaz | Výsledek |
| --- | --- |
| `npm test` | Testy jádra: pravidla, cíle, programy, splynutí, sázky, nástupiště, vysílání, celé jízdy, ukládání a jeho přenos, obrázky a rozestupy popisků v síti |
| `npm run build` | Typová kontrola a statická verze v adresáři `dist/` |
| `npm run preview` | Náhled sestavené hry na portu 4173 |
| `npm run test:ui` | Testy v prohlížeči proti spuštěnému náhledu |
| `npm run balance -- 40 5` | Simulace vyváženosti: 40 jízd s každou postavou při výluce 5 |

Testy v prohlížeči mají čtyři části:

- [screens.mjs](tests/ui/screens.mjs) otevře každou obrazovku na sedmi velikostech displeje a hledá texty mimo rámeček, zakrytá místa a nedostupná tlačítka.
- [journey.mjs](tests/ui/journey.mjs) projde první večer nového hráče myší i prstem, filmy mezi zastávkami, konec linky, útěk ze sítě, lis v depu, nástupiště, všechny závěry, nastavení, přenos postupu na jiné zařízení, poškozené uložení a hru bez grafické karty.
- [ride.mjs](tests/ui/ride.mjs) nechá bota hrát myší a po každém tahu porovná stránku s jádrem hry. Se `SIZE=390x844` hraje prstem na telefonu a s `GFX=1` ve skutečných 3D scénách.
- [offline.mjs](tests/ui/offline.mjs) pustí sestavenou hru z vlastního serveru, vypne ho a zkouší, že se hraje dál, i když se nová verze stáhne jen napůl. Potřebuje adresář `dist/`.

Jen část testů spustí `CHECK=films` podle jejich názvu a `ONLY=mapa,depo` podle názvu obrazovky. Před prvním spuštěním nainstaluj Chromium přes `npx playwright install chromium`, nebo použij Chrome: `BROWSER_CHANNEL=chrome npm run test:ui`. Proměnná `BASE_URL` míří testy na nasazenou verzi, `BROWSER=webkit` a `BROWSER=firefox` je po `npx playwright install webkit firefox` pustí v jádru Safari a ve Firefoxu.

### Kde co je

| Adresář | Obsah |
| --- | --- |
| [src/core](src/core) | Pravidla nezávislá na prohlížeči. Stejný začátek a stejné tahy dají vždy stejnou jízdu |
| [src/world](src/world) | Město: čtvrti, vysílání, hackeři, rozhovory a závěry |
| [src/gfx](src/gfx) | 3D scény sítě, města a mokrého okna ve three.js a jejich kreslená verze pro prohlížeče bez WebGL |
| [src/audio](src/audio) | Hudba, ruchy města a efekty. Všechno se skládá za běhu ve Web Audio, bez nahrávek |
| [src/view](src/view) | Obrazovky v Reactu, uložená hra a přehrávání tahů |
| [tools](tools) | Kreslení obrázků a všechno, díky čemu hra běží bez připojení |

[GitHub Actions](.github/workflows/pages.yml) po změně větve `main` spustí testy, sestaví hru, zahraje ji v Chromu a potom ji publikuje na Pages.

### Vyváženost

Podíl jízd, které dokončí bot. Vidí stejná čísla jako hráč a přemýšlí jen o právě hraném tahu. V každém políčku je 400 jízd.

| Výluka | Zero | Koi | Panther | Echo |
| --- | --- | --- | --- | --- |
| 0 | 67 % | 50 % | 51 % | 58 % |
| 5 | 45 % | 28 % | 29 % | 40 % |
| 10 | 24 % | 8 % | 8 % | 16 % |

## Podklady

Ghostline má vlastní kód, ilustrace, hudbu i texty. Náladou navazuje na hry o hackerech, jako jsou Uplink a Hacker Experience, předem oznámenými tahy soupeřů na Into the Breach a stavbou balíčku na Slay the Spire. Všechny sítě jsou smyšlené a hra se nikam nepřipojuje.

[Jak vznikly obrázky](docs/art.md) · [Licence písem, ikon a knihoven](public/THIRD-PARTY-NOTICES.txt)
