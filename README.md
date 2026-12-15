# Ghostline

[**Hrát na GitHub Pages**](https://garon92.github.io/Ghostline/) · [Nápověda](https://garon92.github.io/Ghostline/#guide)

V Dolním městě jsou tři ráno. Na prázdné ulici se v dešti odráží červená světla. Na terminálu se objeví první signál.

Ghostline je česká hackerská strategie pro jednoho hráče. V síti najdeš **512 serverů a 100 botů**. Sám rozhoduješ, kam se připojíš, jestli budeš obchodovat s daty, stavět těžební síť nebo vyzývat soupeře. Hra pokračuje i po dosažení prvního místa.

[![Herní přehled Ghostline](docs/preview.webp)](https://garon92.github.io/Ghostline/)

## Jak se připojit

Stiskni v přehledu `/` a do terminálu napiš třeba `Nexus-01` nebo `Koi`. Každou herní minutu zachytíš v přehledu signál z dostupného serveru. Kliknutím otevřeš jeho detail.

Městské servery se připojují přes brány v 18 oblastech světa. Po výběru jedné z nich můžeš šipkami procházet jednotlivé uzly. V adresáři je 24 výsledků na stránku. Filtruj podle čtvrti, dostupnosti, úrovně a specializace nebo hledej podle IP, názvu, vlastností a oblasti. Vyhledávání funguje i bez diakritiky. Filtry se projeví i na mapě.

| Příkaz | Co udělá |
| --- | --- |
| `help` | Vypíše příkazy terminálu |
| `open Koi` | Otevře profil soupeře |
| `random` | Vybere dostupný cíl a dá přednost dosud nenavštíveným uzlům |
| `signal` | Otevře zdroj právě zachyceného signálu |
| `status` | Vypíše obsazenost počítače, počet průniků, digitální stopu a příjem z těžby |
| `map`, `ps`, `top`, `log` | Otevře síť, procesy, žebříček nebo záznamy |
| `market`, `bank`, `hw`, `sw` | Otevře burzu dat, banku, hardware nebo software |

## Hra

Na každé z osmi úrovní je 64 serverů. K původním 48 přibylo 29 městských čtvrtí po 16 uzlech. V detailu uzlu najdeš popis místa a jeho vlivu na hru.

- První návštěva každého cíle přinese vyšší odměnu. Po průniku máš na 90 sekund přístup. Můžeš vybrat trezor, získat data nebo spustit dvě minuty těžby. Smazáním stop ukončíš přístup a těžba poběží dál.
- Každé stažení dat přinese dolary a jeden vzorek. Na burze se obchoduje šest druhů vzorků. Ceny se mění každou herní minutu.
- Osm typů soupeřů se liší taktikou. Například lovci při útoku odnesou víc peněz a stíny umí zastavit nejvýnosnější těžbu. V profilu bota najdeš jeho útočnou sílu, obranu a rychlost. Dobrovolný souboj o reputaci můžeš s každým vyhrát jednou.
- Počítač začíná s šestijádrovým procesorem, 16 GB RAM, 8 GB grafické paměti a připojením 1 Gbit/s. Každá součást má osm úrovní. Výkonnější GPU zvedne výnos i u rozběhnuté těžby.
- Firewall automaticky zastaví slabší nebo stejně silné útoky. Proti silnějšímu botovi můžeš včas aktivovat štít. Při dosažení 100 % digitální stopy přijdeš o pětinu obsahu peněženky a o běžící těžbu. Peníze v bance zůstanou v bezpečí.

## Ukládání

Všechny adresy, finanční převody a operace jsou herní simulace. Aplikace běží na statickém hostingu bez účtu a bez herního backendu. Herní akce nevytvářejí požadavky na cílové adresy.

Postup je v úložišti `localStorage` prohlížeče. Přepnutí na jinou kartu hru pozastaví. Hraj vždy v jedné kartě. Mezi zařízeními se postup nepřenáší a smazáním dat webu o něj přijdeš.

Verze s 512 servery začíná novou partii a používá vlastní místo v úložišti. Starší pozice zůstávají nedotčené.

## Vývoj

Použij Node.js 24 a npm. Příkaz `npm ci` nainstaluje závislosti a `npm run dev` spustí vývojový server.

| Příkaz | Výsledek |
| --- | --- |
| `npm test` | Testy herní simulace včetně všech 512 serverů a 100 soubojů |
| `npm run build` | Typová kontrola a statická verze v adresáři `dist/` |
| `npm run preview` | Lokální náhled sestavené hry na portu 4173 |
| `npm run test:ui` | Testy ovládání proti spuštěnému náhledu v odděleném prohlížeči |

Před prvním testem rozhraní nainstaluj Chromium pomocí `npx playwright install chromium`. Případně použij místní Chrome příkazem `BROWSER_CHANNEL=chrome npm run test:ui`. Proměnná `BASE_URL` umožňuje otestovat nasazenou verzi.

Herní pravidla jsou v [src/game.ts](src/game.ts). Simulace pracuje s herním časem a ukládá i stav generátoru náhodných čísel. [GitHub Actions](.github/workflows/pages.yml) po změně větve `main` spouští testy simulace, sestavuje hru a publikuje ji na Pages.

## Inspirace a podklady

Ghostline je samostatná hra s vlastním kódem, rozhraním, ilustracemi a pravidly soubojů. Inspirací byla hra Hacker Experience od Renata Massara. Projekt není oficiálním pokračováním původní hry.

- [Autorův archiv Hacker Experience Legacy](https://github.com/HackerExperience/legacy) popisuje historii původní hry a její ukončení.
- [Renato Massaro o principech hry a časovaných procesech](https://medium.com/@renatomassaro/im-tired-so-im-selling-my-game-that-just-went-viral-99e525f99f65) a [dobový článek v Exame](https://exame.com/tecnologia/simulador-hacker-experience-e-um-gta-do-cibercrime/) popisují mise, správu počítače a práci se záznamy.
- [Ilustrace a zadání pro ImageGen](docs/art.md) · [Podklad mapy Natural Earth](docs/map.md) · [Licence písem, ikon a knihoven](public/THIRD-PARTY-NOTICES.txt)
