# Ghostline

[**Hrát na GitHub Pages**](https://garon92.github.io/HackerExperience/) · [Nápověda](https://garon92.github.io/HackerExperience/#guide)

Česká hackerská strategie pro jednoho hráče. V síti s dvanácti servery a dvanácti boty získáváš reputaci plněním zakázek a souboji se soupeři. K vítězství potřebuješ první místo a alespoň 10 000 REP. Po výhře můžeš hrát dál.

[![Herní přehled Ghostline](docs/preview.webp)](https://garon92.github.io/HackerExperience/)

## První minuta

1. V přehledu spusť misi **První průnik**. Za šest sekund se otevře přístup k uzlu Nexus-01.
2. Vyber uzel v přehledu a spusť těžbu. Mezitím může běžet další mise. Po dokončení těžebního procesu smaž na uzlu stopy. Příjem ti zůstane do konce dvouminutové těžby.
3. Část peněz ulož do banky. Za zbytek vylepši dekodér pro náročnější cíle nebo procesor pro rychlejší průniky.
4. V žebříčku vyber soupeře. V časovém limitu souboje dokonči zvýrazněné kroky ve správném pořadí a převezmi část jeho reputace.

## Co se děje na pozadí

- Boti mají vlastní časový plán. Lovci napadají ostatní, kurýři rychle sbírají reputaci a těžaři hromadí peníze. Po návštěvě soupeřova uzlu hrozí odveta.
- Firewall automaticky zastaví slabší nebo stejně silné útoky. Proti silnějšímu botovi můžeš včas aktivovat štít. Při dosažení 100 % digitální stopy přijdeš o pětinu obsahu peněženky a o běžící těžbu.
- Veškeré adresy, finanční převody a operace jsou herní simulace. Aplikace běží na statickém hostingu bez účtu a bez herního backendu. Herní akce nevytvářejí síťové požadavky.
- Rozehraná partie je v úložišti `localStorage` tohoto prohlížeče. Přepnutí na jinou kartu hru pozastaví. Hraj vždy v jedné kartě. Mezi zařízeními se postup nepřenáší a smazáním dat webu o něj přijdeš.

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

Ghostline je samostatná hra s vlastním kódem, rozhraním, ilustracemi a pravidly soubojů. Název repozitáře odkazuje na inspiraci hrou Hacker Experience od Renata Massara. Projekt není oficiálním pokračováním původní hry.

- [Autorův archiv Hacker Experience Legacy](https://github.com/HackerExperience/legacy) popisuje historii původní hry a její ukončení.
- [Renato Massaro o principech hry a časovaných procesech](https://medium.com/@renatomassaro/im-tired-so-im-selling-my-game-that-just-went-viral-99e525f99f65) a [dobový článek v Exame](https://exame.com/tecnologia/simulador-hacker-experience-e-um-gta-do-cibercrime/) popisují mise, správu počítače a práci se záznamy.
- [Ilustrace a zadání pro ImageGen](docs/art.md) · [Podklad mapy Natural Earth](docs/map.md) · [Licence písem, ikon a knihoven](public/THIRD-PARTY-NOTICES.txt)
