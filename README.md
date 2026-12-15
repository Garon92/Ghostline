# Ghostline

[**Hrát na GitHub Pages**](https://garon92.github.io/Ghostline/) · [Nápověda](https://garon92.github.io/Ghostline/#guide)

V Dolním městě jsou tři ráno. Na prázdné ulici se v dešti odrážejí neony. Terminál zachytil signál z konečné stanice. Server Endstop hlídá Koi.

Ghostline je česká hackerská strategie pro jednoho hráče. V síti je **512 serverů a 100 hackerů**. Hackeři hlídají servery, obchodují s daty a soupeří o reputaci. Sám rozhoduješ, s kým se spojíš a koho vyzveš. Hraješ bez misí a můžeš pokračovat i po dosažení prvního místa.

[![Terminál Ghostline](docs/preview.webp)](https://garon92.github.io/Ghostline/)

## První připojení

- Stiskni `/`, napiš `Nexus-01` a potvrď Enterem. Po průniku máš na serveru 90 sekund. Stáhni data, vyber trezor nebo spusť těžbu. Smaž stopy a tím přístup uzavři. Těžba poběží dál.
- Zkus `Endstop`. Na začátku hry ho hlídá těžař Koi. Otevři jeho profil. Dohoda na dvě minuty stojí $165 a přidá 50 % k výnosu všech těžeb. Po dobu dohody tě Koi pustí ke svému serveru. Pořád potřebuješ dostatečně silný dekodér.
- Můžeš také vsadit peníze na souboj. Útok poráží klam, klam překoná kryt a kryt zastaví útok. Vyhraj tři body nebo veď po sedmi kolech. Vítězství přinese peníze, reputaci a nejméně tři minuty volného přístupu k hlídanému uzlu. Soupeř si pamatuje tvoje tahy i v odvetě.

Terminál otevřeš i pomocí `Ctrl+K`. Můžeš zadat přímo jméno hackera, název serveru nebo jeho herní IP.

| Příkaz | Co udělá |
| --- | --- |
| `help`, `helpdesk` | Vypíše příkazy nebo otevře nápovědu |
| `open Koi` | Otevře profil hackera |
| `random` | Vybere dostupný server a dá přednost dosud nenavštíveným uzlům |
| `signal` | Otevře zdroj právě zachyceného signálu |
| `status` | Vypíše obsazenost počítače, počet průniků, digitální stopu a příjem z těžby |
| `servers`, `hackers`, `top` | Otevře servery s mapou, kontakty nebo žebříček |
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

Ghostline 3 začíná novou partii a používá vlastní místo v úložišti. Starší pozice zůstávají nedotčené.

## Vývoj

Použij Node.js 24 a npm. Příkaz `npm ci` nainstaluje závislosti a `npm run dev` spustí vývojový server.

| Příkaz | Výsledek |
| --- | --- |
| `npm test` | Testy simulace, soubojů, burzy, bankovnictví, výzkumu a ukládání |
| `npm run build` | Typová kontrola a statická verze v adresáři `dist/` |
| `npm run preview` | Lokální náhled sestavené hry na portu 4173 |
| `npm run test:ui` | Testy ovládání proti spuštěnému náhledu v odděleném prohlížeči |

Před prvním testem rozhraní nainstaluj Chromium pomocí `npx playwright install chromium`. Případně použij místní Chrome příkazem `BROWSER_CHANNEL=chrome npm run test:ui`. Proměnná `BASE_URL` umožňuje otestovat nasazenou verzi.

Herní pravidla jsou v [src/game.ts](src/game.ts). Simulace pracuje s herním časem a ukládá i stav generátoru náhodných čísel. [GitHub Actions](.github/workflows/pages.yml) po změně větve `main` spouští testy simulace, sestavuje hru a publikuje ji na Pages.

## Inspirace a podklady

Ghostline je samostatná hra s vlastním kódem, rozhraním, ilustracemi a pravidly soubojů. Inspirací byla hra Hacker Experience od Renata Massara. Projekt není oficiálním pokračováním původní hry.

- [Autorův archiv Hacker Experience Legacy](https://github.com/HackerExperience/legacy) popisuje historii původní hry a její ukončení.
- [Původní herní texty](https://github.com/HackerExperience/legacy/blob/master/defaults.po) zmiňují bankovní převody, klany, výzkum a obchodování s bitcoiny.
- [Renato Massaro o principech hry a časovaných procesech](https://medium.com/@renatomassaro/im-tired-so-im-selling-my-game-that-just-went-viral-99e525f99f65) a [dobový článek v Exame](https://exame.com/tecnologia/simulador-hacker-experience-e-um-gta-do-cibercrime/) popisují mise, správu počítače a práci se záznamy.
- [Ilustrace a zadání pro ImageGen](docs/art.md) · [Podklad mapy Natural Earth](docs/map.md) · [Licence písem, ikon a knihoven](public/THIRD-PARTY-NOTICES.txt)
