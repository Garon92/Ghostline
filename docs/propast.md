# Propast

Vstup je zdarma. Do hry si bereš jen jednu ze tří výbav a cenu dílu podle dekodéru. Když výpravu vzdáš nebo ti dojdou tahy, ztratíš náklad z téhle výpravy. Peněženka i předchozí výhry zůstanou beze změny.

## Jak číst mapu

Startuješ na A3. Hledej zelené dveře ve sloupci F. V prvním patře můžeš jít pětkrát rovně. Ve druhém a třetím se otevřou jen dva výstupy mimo střed. Ve čtvrtém a pátém zůstane jediný v horním nebo dolním rohu. Zorientuj se podle souřadnic dveří, najdi cestu kolem bloků a spočítej si, kolik tahů zbývá na zacházku.

Oranžová čára ukazuje stopu soupeře. Přerušovaný oranžový rámeček označuje jeho příští tah. Pohybuješ se první, takže můžeš soupeři sebrat balík před nosem. Jakmile odejde, vypnou se články a na cestu ke dveřím ti zbudou nejvýš tři tahy.

- **Skokan** dvakrát přeskočí jedno pole vodorovně nebo svisle. Přeskočit můžeš i blok nebo poruchu. Platíš jen za dopad.
- **Setrvačnost** dovolí při vlastním pohybu na dva tahy zastavit soupeře. V každém patře máš dvě použití.
- **Izolace** promění první tři poruchy na dva díly nákladu za každou. Další porucha tě stojí dva tahy navíc.

Výbava se obnovuje po každém sestupu. Klíč otevře jeden sejf ve stejném patře. K zamčenému sejfu se můžeš vrátit. Zelený článek přidá tři tahy, v Záložní síti čtyři. Převozník začíná každé patro se dvěma tahy navíc.

## U dveří

**Vzít** připíše peníze a reputaci. Jeden díl má hodnotu 10 dolarů plus 4 dolary za každou úroveň dekodéru při vstupu. Prázdný náklad nevynese reputaci.

Před sestupem uvidíš název dalšího sektoru, soupeře, souřadnice dveří a počet tahů. **Hlouběji** ponechá běžná pravidla včetně záchrany. **Expres** přidá polovinu hodnoty ke každému novému úlovku v následujícím patře, zaokrouhlenou dolů. Ceny přímo na polích už bonus obsahují. Zůstane šest tahů ve druhém a třetím patře, sedm v posledních dvou. Články a záchrana v Expresu nefungují. Do dalšího patra si opět volíš režim.

Začínáš se dvěma záchrannými signály. První průnik na každý server doplní jeden signál až do osmi. Když dojdou tahy mimo Expres, jeden signál ti dá čtyři tahy navíc. V celé výpravě se tak můžeš zachránit jednou.

## Kontrola vyvážení

Srovnání zahrnuje 600 stejných počátečních stavů na každou výbavu a způsob hry. Dekodér byl na první úrovni, bez role a bez záchrany. Tabulka udává průměrnou odměnu v dolarech za všech pět pater.

| Výbava | První bezpečná cesta | Výběr trasy podle nákladu | Expres od druhého patra |
| --- | ---: | ---: | ---: |
| Skokan | 2 530 | 3 067 | 4 342 |
| Setrvačnost | 2 629 | 3 188 | 4 342 |
| Izolace | 2 530 | 3 155 | 4 277 |

Simulace hledala trasy, které se každým krokem přibližují ke zvoleným dveřím. První sloupec vybírá první trasu bez poruch, další dva nejvýnosnější průchozí trasu včetně předvídatelných tahů soupeře. Skokan přeskočil poruchu, pokud to směr trasy dovolil. Setrvačnost brzdila při první příležitosti. Všechny tyto plánované výpravy došly do cíle. Výsledek proto popisuje odměnu za přesné plánování, nikoli odhad úspěšnosti hráčů, kteří mapu vidí poprvé.

Před úpravou šlo s Izolací projít všech 600 výprav pouhým pohybem doprava a získat průměrně 7 069 dolarů. Nyní je přímá cesta od druhého patra zavřená. Samostatný test prochází 1 920 map pomocí viditelných polí bez využití výbavy, záchrany nebo nutnosti získat článek.

```sh
node --experimental-strip-types --test tests/depth.test.ts
```
