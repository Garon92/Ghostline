# Hodina v Ghostline 4.0

Čísla zachycují osm hodinových her ze stejného počátečního stavu 42. Všechny částky jsou v herních dolarech. Časy jsou v minutách od začátku hry.

## Příjmy a postup

| Strategie | Přírůstek | Peníze | Vybavení | REP | Místo na konci | První vedení | Dekodér 8 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Archiv | 4 207 026 | 2 696 096 | 1 512 180 | 144 787 | 1 | 7,3 | 21,5 |
| Trezor | 4 420 714 | 3 186 534 | 1 235 430 | 118 470 | 1 | 9,9 | 14,8 |
| Odkrytý | 3 034 756 | 2 019 076 | 1 016 930 | 116 006 | 1 | 9,7 | 14 |
| Těžba | 2 492 293 | 622 083 | 1 871 460 | 84 595 | 1 | 13,6 | 31 |
| Prestiž | 1 687 383 | 176 453 | 1 512 180 | 265 455 | 1 | 7,7 | 39 |
| Klan | 326 926 | 49 746 | 278 430 | 75 525 | 1 | 24 | – |
| Výchozí | 69 252 | 70 502 | 0 | 5 392 | 66 | – | – |
| Propast | 156 150 | 56 750 | 100 650 | 3 907 | 73 | – | – |

Přírůstek zahrnuje peníze v peněžence, v bance a rezervované na dosud neukončené dražby. Přidává pořizovací cenu nakoupených vylepšení hardwaru a softwaru a odečítá počátečních $1 250. Výdaje za nábor, ústřednu, energie a vydražené předměty zůstávají nákladem. Neprodaným vzorkům ani dosud běžícím procesům se nepřisuzuje žádná hodnota. První vedení nastává, když má hráč více REP než každý soupeř. Pomlčka označuje nedosažený milník.

## Co se během hodiny změnilo

| Strategie | Průniky | Různé servery | Všech 29 příběhů v minutě | Vítězné volby ze 7 | Získané čtvrti ze 30 | Různé předměty | Útoky | Zásahy | Ztráty v $ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Archiv | 625 | 73 | 16 | 5 | 19 | 12 | 19 | 0 | 0 |
| Trezor | 719 | 75 | 15,5 | 4 | 21 | 12 | 17 | 0 | 0 |
| Odkrytý | 692 | 75 | 16,3 | 5 | 22 | 12 | 23 | 19 | 1 334 270 |
| Těžba | 634 | 74 | 17,3 | 5 | 22 | 12 | 25 | 0 | 0 |
| Prestiž | 570 | 67 | 17,8 | 6 | 20 | 12 | 19 | 0 | 0 |
| Klan | 1 212 | 175 | 18 | 7 | 29 | 12 | 11 | 0 | 0 |
| Výchozí | 166 | 64 | – | 0 | 0 | 0 | 6 | 0 | 0 |
| Propast | 0 | 0 | – | 0 | 0 | 0 | 0 | 0 | 0 |

Útoky zahrnují i oznámené hrozby, které před koncem hry ještě nemusely udeřit. Zásah je dokončený průnik soupeře. Ztráty sčítají ukradenou částku a pokuty za 100 % stopy. Výsledek klanů počítá i obhájená území. Ve volbách se počítá vítězství strany podporované danou strategií. Poslední dva hráči se voleb ani bojů o čtvrti neúčastní.

## Co stojí za pozornost

* Trezory přinesly o 5 % víc peněz včetně vybavení než archivy. Archiv převzal vedení nejdřív a Prestiž dosáhla nejvyššího výsledku v REP. Výchozí automatika bez dalšího zásahu po hodině zůstala na 66. místě.
* U chráněného hráče v trezorech se objevilo 17 hrozeb bez finanční ztráty. Odkrytý ztratil při 19 průnicích $1 334 270. K žádné pokutě za stopu nedošlo.
* Všechny aktivní strategie uzavřely všech 29 příběhů jednou. Při stejné volbě v každém rozhovoru jim to trvalo 15,5 až 18 minut. Do konce hry tak zůstalo přes 40 minut bez dalších nových příběhů. Vítězná strana ve volbách se u pěti z nich alespoň jednou odlišila od volby hráče.
* Hráči zaměření na jednu specializaci získali s delegovaným týmem 19 až 22 čtvrtí ze 30. Cílené návštěvy bojových čtvrtí zvýšily výsledek na 29. Soupeři rotují mezi přednostními čtvrtěmi a ve dvou posledních vlnách se snaží dohnat ztrátu do 15 bodů. Tato volba ovlivňuje jejich nasazení. Body se všem počítají stejným způsobem.
* V Propasti skončilo 32 výprav úspěšně a poslední se do limitu nevešla. Nejkratší bezpečná cesta ponechává část odměn na mapě. Tahle strategie skončila na 73. místě.

## Jak běh zopakovat

```sh
node --experimental-strip-types tests/night.mjs 60 1
node --experimental-strip-types tests/night.mjs 60 1 Archiv
```

Argumenty jsou délka hry v minutách, počet počátečních stavů a volitelně jméno strategie. První hra má seed 42, každý další je o 7 919 vyšší. Všechny strategie začínají s běžnými $1 250. Každé tři sekundy test ověřuje nezáporné celočíselné zůstatky, stopu, počet procesů a platnost jejich časů, průběh voleb a klanových kol a rezervace v dražbách. V polovině hry načte skutečný stav zpět z JSON. Všechny změny procházejí herními funkcemi.

### Kdo co dělá

| Hráč | Nastavení |
|---|---|
| Archiv | Datový plán na archivech s nejvyšším odhadovaným výnosem. Podporuje Paměť. |
| Trezor | Výběr z trezorů s nejvyšším odhadovaným výnosem. Podporuje Trh. |
| Odkrytý | Stejný cíl jako Trezor. Vypíná štít a vklady a nechává firewall na první úrovni. |
| Těžba | Upřednostňuje nejvýnosnější těžební servery, investuje i do grafické karty a podporuje Trh. |
| Prestiž | Datový plán na serverech Prestiže s nejvyšším odhadem REP. Podporuje Paměť. |
| Klan | Tichý režim, průzkum všech typů serverů s předností pro bojové čtvrti a podpora Azylu. |
| Výchozí | Pouze zapne automatizaci se základním nastavením. Vzorky dál neprodává. |
| Propast | Každé tři sekundy jeden tah s Izolací. Hledá nejkratší bezpečnou cestu k otevřenému východu podle viditelné mapy, náklad vybírá v pátém patře. Každých 15 sekund prověřuje nákup dekodéru. |

V prvních šesti strategiích hráč vstupuje do Půlnočního spoje. Svěří nasazení týmu automatice a po dosažení třetí úrovně dekodéru přibere dvě nejsilnější dostupné posily. Kupuje Vysílací věž, obnovuje směny a při prvních dvou typech událostí volí smlouvy podporující přenos a reputaci. Automat pro dražby má rozpočet $12 000 a strop $1 500 za položku. Hráč nasadí první získaný předmět.

Každých 15 sekund hráč kontroluje zprávy, hlasování, použití jednoho záznamu, nábor, ústřednu, vybavení a po návštěvě čtyř různých serverů zvolí identitu Nomád. Nakupuje nejvýše jedno vylepšení za kontrolu. U nejnižší úrovně rozhoduje pořadí dekodér, procesor, paměť, maskování, síťová karta, grafická karta a firewall. Síťovou kartu kupuje jen pro data a těžbu. Počítá se čtyřmi souběžnými plány a procesem navíc pro štít. Limit stopy je 85 %. U chráněných strategií jde hotovost nad $20 000 do Centrálu a při nákupu se podle potřeby vybírá zpět. Každou minutu hráč prodává veškeré vytěžené BTC a vzorky za nabídnutou cenu včetně vlivu objemu. Ukládá dostupné soubory na základní disk.

### Omezení

Tempo rozhodování je pravidelné. Jeden průchod nabídkami může každých 15 sekund vyřídit více věcí najednou. Čas na čtení, hledání tlačítek a přemýšlení se neměří. Propast používá jedinou jednoduchou strategii bez optimalizace kořisti. Výchozí hráč nezpeněžuje zásoby a automatické profily neinstalují získané programy. Experiment nepokrývá dohody, souboje, specializované banky, obchodování na objednávku ani všechny kombinace voleb. Výsledky nelze přisuzovat jedinému bonusu. Třeba Odkrytý mění ochranu i nákupní plán. Jeden počáteční stav nezachytí rozdíly mezi jednotlivými hrami. Zejména přepadení, pořadí soupeřů, ceny a doručené nabídky budou v jiné hře odlišné. Pro rozsáhlejší porovnání lze druhým argumentem spustit deset počátečních stavů.
