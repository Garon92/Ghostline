# Ghostline

[**Hrát na GitHub Pages**](https://garon92.github.io/Ghostline/) · [Nápověda](https://garon92.github.io/Ghostline/#guide)

Česká hackerská strategie pro jednoho hráče. Ve volné hře se pohybuješ mezi **48 servery a 100 boty v 18 oblastech**. Sám rozhoduješ, kam se připojíš, jestli budeš obchodovat s daty, stavět těžební síť nebo vyzývat soupeře. Hra pokračuje i po dosažení prvního místa.

[![Herní přehled Ghostline](docs/preview.webp)](https://garon92.github.io/Ghostline/)

## Jak se připojit

Stiskni v přehledu `/` a do terminálu napiš třeba `Nexus-01` nebo `Koi`. Uzel lze také vybrat přímo na mapě. Adresář umožňuje hledat podle herní IP, filtrovat podle specializace, vybírat dostupné cíle a ukládat oblíbené uzly.

| Příkaz | Co udělá |
| --- | --- |
| `help` | Vypíše příkazy terminálu |
| `open Koi` | Otevře profil soupeře |
| `random` | Vybere dostupný cíl a dá přednost dosud nenavštíveným uzlům |
| `status` | Vypíše obsazenost počítače, počet průniků, digitální stopu a příjem z těžby |
| `map`, `ps`, `top`, `log` | Otevře síť, procesy, žebříček nebo záznamy |
| `market`, `bank`, `hw`, `sw` | Otevře burzu dat, banku, hardware nebo software |

## Hra

- První návštěva každého cíle přinese vyšší odměnu. Po průniku máš na 90 sekund přístup. Můžeš vybrat trezor, získat data nebo spustit dvě minuty těžby. Smazáním stop ukončíš přístup a těžba poběží dál.
- Každé stažení dat přinese dolary a jeden vzorek. Na burze se obchoduje šest druhů vzorků. Ceny se mění každou herní minutu.
- Osm typů soupeřů se liší taktikou. Například lovci při útoku odnesou víc peněz a stíny umí zastavit nejvýnosnější těžbu. V profilu bota najdeš jeho útočnou sílu, obranu a rychlost. Dobrovolný souboj o reputaci můžeš s každým vyhrát jednou.
- Počítač začíná s šestijádrovým procesorem, 16 GB RAM, 8 GB grafické paměti a připojením 1 Gbit/s. Každá součást má osm úrovní. Výkonnější GPU zvedne výnos i u rozběhnuté těžby.
- Firewall automaticky zastaví slabší nebo stejně silné útoky. Proti silnějšímu botovi můžeš včas aktivovat štít. Při dosažení 100 % digitální stopy přijdeš o pětinu obsahu peněženky a o běžící těžbu. Peníze v bance zůstanou v bezpečí.

## Ukládání

Všechny adresy, finanční převody a operace jsou herní simulace. Aplikace běží na statickém hostingu bez účtu a bez herního backendu. Herní akce nevytvářejí požadavky na cílové adresy.

Postup je v úložišti `localStorage` prohlížeče. Přepnutí na jinou kartu hru pozastaví. Hraj vždy v jedné kartě. Mezi zařízeními se postup nepřenáší a smazáním dat webu o něj přijdeš.

První spuštění nové verze na stejné doméně načte předchozí uloženou partii, pokud existuje. Převod zachová profil, peníze, reputaci, úrovně vylepšení a probíhající procesy. Záznam nové verze se ukládá samostatně. U starších průniků nelze vždy zpětně určit navštívený uzel, proto seznam návštěv vychází z dochovaných stop a přístupů.

## Vývoj

Použij Node.js 24 a npm. Příkaz `npm ci` nainstaluje závislosti a `npm run dev` spustí vývojový server.

| Příkaz | Výsledek |
| --- | --- |
| `npm test` | Testy herní simulace včetně dohraných kampaní a všech soubojů |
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
