# Vyvážení Ghostline 3.2

**Za půl hodiny vydělaly tři hlavní ekonomické strategie 1,34 až 1,82 milionu herních dolarů včetně pořízeného vybavení.** Dříve samotná těžba přinesla 7,24 milionu. Poměr nejvyšší a nejnižší hodnoty majetku mezi těžbou, archivy a trezory klesl z 5,27 na 1,36. Při hodinovém běhu se těžba s archivy téměř srovnala na 4,00 a 4,01 milionu.

## Stejné strategie před úpravou a po ní

Průměr pěti her na 30 minut se standardním výkonem. Starší verzi představuje revize `3ab0ae2`. Všechny částky jsou v herních dolarech. Poslední sloupec ukazuje průměrný čas do prvního samostatného vedení v žebříčku. Hra pak pokračuje.

| Strategie | Majetek dříve | Majetek nyní | Přírůstek za minutu | REP nyní | Dekodér | Vedení v minutách |
|---|---:|---:|---:|---:|---:|---:|
| Archiv a Echo | 1 837 189 | 1 820 945 | 60 656 | 40 713 | 8 | 13,8 |
| Těžba a Pulz | 7 244 107 | 1 553 433 | 51 739 | 27 448 | 8 | 19,7 |
| Trezor a Makléř | 1 374 521 | 1 338 617 | 44 579 | 35 773 | 8 | 13,9 |
| Střídání specializací se Závojem | 1 636 285 | 940 864 | 31 320 | 60 202 | 7 | 10,9 |
| Totéž bez štítu a nákupů firewallu | 1 646 013 | 874 493 | 29 108 | 61 302 | 7 | 10,8 |
| Souboje a střídání specializací | 903 067 | 584 958 | 19 457 | 49 190 | 7 | 10,1 |
| Prestiž a Duelant | 424 023 | 416 144 | 13 830 | 71 068 | 6 | 7,4 |
| Pouze burza | 21 023 | 21 023 | 659 | 0 | 1 | — |

* Výnos těžby za sekundu vychází ze součtu úrovně GPU, úrovně serveru a jedničky. Nexus-01 se základní kartou stále vynáší 3 dolary. Na osmé úrovni obou složek klesl základ z 80 na 17 dolarů. Specializace, vlastnosti uzlu, modul a spojenec dál přidávají své bonusy.
* Souběžné operace přitahují pozornost i při nízké stopě. Více těžeb láká Stíny. Nechráněná kombinovaná strategie dříve ztratila při útocích průměrně 7 645 dolarů, nyní 56 486. Chráněná varianta ve stejných pěti hrách odvrátila všechny útoky.
* Držitel serveru získává každým tahem reputaci za opakovaný přístup a činnost na uzlu. Porážka ho tak připraví i o část budoucího růstu. První dohoda s Koi začíná na 165 dolarech za dvě minuty. Cenu nové dohody zvyšuje rozsah sítě odemčený dekodérem.
* Kombinace soubojů a práce na serverech přinesla průměrně 63 vyhraných soubojů. Hráč reaguje na viditelný odhad tahu. Skutečnou volbu protivníka předem nečte.
* Obchodník šest sekund před aukcí vybírá nejvyšší kladný odhad celkového zisku z dostupných nabídek. Po aukci prodává do výše poptávky. Ze 37 prodejů v průměru čtyři skončily ztrátou. Konečný majetek tvoří asi 16 597 dolarů v hotovosti a 4 426 ve vzorcích. Burza funguje i bez návštěvy serverů, sama však nezvyšuje reputaci.

## Výkon a chlazení

Průměrný majetek po 30 minutách při stejné frekvenci zadávání nových plánů. V posledních dvou sloupcích se chladiče kupují postupně nejdřív od druhé, třetí a čtvrté úrovně dekodéru. Jejich cena se započítává do majetku.

| Strategie | Standard | Tichý | Turbo bez nákupu chladiče | Turbo s chlazením | Krátké Turbo s chlazením |
|---|---:|---:|---:|---:|---:|
| Archiv | 1 820 945 | 1 738 166 | 1 375 946 | 1 738 561 | 1 045 617 |
| Těžba | 1 553 433 | 1 339 791 | 769 187 | 860 692 | 838 877 |
| Trezor | 1 338 617 | 1 372 829 | 977 435 | 1 085 179 | 764 998 |

Při pokusu udržet Turbo začíná další pokus nejdříve 90 sekund po předchozím zapnutí. Chlazení udrželo Turbo v archivu asi 94 % času při dvou přehřátích. Současné těžby vedly k 16 přehřátím i s chlazením. Krátká varianta po 15 sekundách zastaví zadávání plánů a přepne zpět až po doběhnutí rozpracovaných operací. V archivu a trezoru se obejde bez přehřátí, ale čekání na přepnutí ji stojí značnou část výdělku. U trezorů dokázal tichý režim díky menší stopě mírně překonat standard.

## Jak měření zopakovat

```sh
node --experimental-strip-types tests/balance.mjs 30 5 normal
node --experimental-strip-types tests/balance.mjs 60 5 normal
for mode in quiet boost cooled burst
do
  node --experimental-strip-types tests/balance.mjs 30 5 "$mode"
done
```

Argumenty určují herní minuty, počet počátečních stavů a režim. První stav má seed 42, každý další o 7 919 vyšší. Pro srovnání starší revize stačí spustit stejný soubor nad jejím adresářem `src` v režimu `normal`.

Model reaguje každé tři sekundy. Každých šest sekund se pokusí zadat plán na nejvyšším dostupném serveru zvolené specializace, při soubojích každých dvanáct. Po průniku následuje výdělečná akce a smazání stop. Každých 15 sekund hráč kontroluje výzkum, spojence a vybavení, každých 30 sekund prodává dostupné vzorky. Pouze burzovní strategie má vlastní rytmus obchodů. Model nezapisuje do herních dat přímo. Ruční ladění ozvěn není součástí žádné ze strategií. Může navíc přinést nejvýš 15 vzorků během prvních 30 minut.

Majetek zahrnuje peníze, banku, vybavení a výzkum v pořizovací ceně, rozběhnutou sázku a zásoby oceněné aktuální nabídkou kupců. Náklady na spotřebované vzorky se do majetku nevracejí. Přírůstek za minutu odečítá počátečních 1 250 dolarů. Okamžitý prodej celé zásoby za uvedenou cenu nemusí být možný. Výsledky popisují aktivní hráče s pravidelným tempem. Pět počátečních stavů nezachytí všechny výkyvy ani dobu, kterou lidé potřebují na první seznámení s hrou.
