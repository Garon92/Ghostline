// Somebody calls from every district. The answer changes the call, and the call answers back.
// Choice 0 belongs to Memory, 1 to the Shelter and 2 to the Market. Effects are short codes:
// mem = memories, s = trace, kc = money, up / del / dup = pick a program to upgrade, erase or copy,
// pick = choose one of three programs, c = random program, m = module, x = scripts, j = junk in the deck.
export interface Letter {
  id: string
  name: string
  voice: string
  lines: string[]
  follow: string[]
  choices: string[]
  endings: string[]
  a: string[]
  b: string[]
}
export const letters: Letter[] = [
  {
    id: 'smycka',
    name: 'Vůz bez čísla',
    voice:
      'Někdo právě přejel přes město na tvoji jízdenku. Našel jsem záznam z autobusu. Uvnitř sedí třicet lidí. Zastávky, kde nastoupili, před devíti lety zbourali.',
    lines: [
      'Video pro všechny',
      'Zavřít dveře před hlídkou',
      'Prodat trasu kurýrům',
    ],
    follow: [
      'Na videu se poznalo jedenáct rodin. Teď čekají na konečné. Řidič odmítá zastavit, dokud někdo nesmaže jejich jména.',
      'Vůz projel kontrolou. Kousek za ní mi volal člověk z poslední řady. Znal naše staré přezdívky.',
      'Kurýři po cestě našli tunel. Na jeho konci stojí druhý autobus, pořád s rozsvícenými světly.',
    ],
    choices: [
      'Přečíst jména do éteru',
      'Přestěhovat konečnou',
      'Zřídit noční linku',
    ],
    endings: [
      'Na sloupech se objevily fotografie. Ráno mezi nimi chyběla jedna tvář z videa.',
      'Autobus teď končí před malou lékárnou. Každou noc tam někdo nechá rozsvíceno.',
      'Zase jezdí noční směna. Lístky mají na rubu vytištěné tvoje iniciály.',
    ],
    a: ['mem1', 's-6', 'kc28'],
    b: ['up1', 'm:rukavice s+6', 'kc42 j:dluh'],
  },
  {
    id: 'jasan',
    name: 'Okna v Jasanu',
    voice:
      'Po půlnoci se na sídlišti rozsvítí vždycky stejných šest oken. Dneska jsem stál uvnitř jednoho z bytů. Není tu elektřina.',
    lines: [
      'Porovnat s plány domů',
      'Nechat čtvrť potmě',
      'Pronajmout střechy',
    ],
    follow: [
      'Okna tvoří půdorys bytu ve třináctém patře. Domy tu mají dvanáct.',
      'Ve tmě se ozvalo klepání z výtahu. Zastavil se o patro výš, než sahají schody.',
      'První nájemník našel pod anténou výtahovou šachtu. Třinácté patro má vlastní příjem.',
    ],
    choices: [
      'Pustit přenos z výtahu',
      'Dát lidem náhradní klíče',
      'Připojit další dům',
    ],
    endings: [
      'V přenosu je slyšet snídaně. Cinkot hrnků a pak dětský smích.',
      'Na zvoncích přibylo šest jmen. Dopisy se už nevracejí.',
      'Na druhé straně města mají dnes první okno navíc.',
    ],
    a: ['mem1', 's-6', 'kc28'],
    b: ['m:svicka s+5', 'del1', 'kc45 s+6'],
  },
  {
    id: 'prehrada',
    name: 'Černá voda',
    voice:
      'Otevřeli stavidla. Na původním náměstí zase stojí telefonní budka. Zvoní. Lidi ve velínu začali sázet na to, kdo to vezme.',
    lines: [
      'Nahrát hovor',
      'Odklonit vodu',
      'Koupit celý číselník',
    ],
    follow: [
      'Hlas odříkal hladiny vody na příští týden. V pátek prý zmizí i přehrada.',
      'Podařilo se nám získat hodinu navíc. Všechna čísla v budce vedou do stejného bytu.',
      'V seznamu je zítřejší datum a účet vodárny. Už na něm leží peníze za každého obyvatele.',
    ],
    choices: [
      'Varovat spodní město',
      'Otevřít servisní hráz',
      'Vrátit peníze obci',
    ],
    endings: [
      'Lidi si večer odnesli židle na kopec. Poprvé za roky se tam svítilo.',
      'Z vody se vynořily schody. Něčí mokré stopy vedly dolů.',
      'Obec má zase účet. Včera si přes něj objednala školní autobus.',
    ],
    a: ['mem1', 's-7', 'kc-20 x2'],
    b: ['mem2', 's-12', 'kc50'],
  },
  {
    id: 'veze',
    name: 'Páska z věže',
    voice:
      'Našel jsem poslední místní předpověď počasí. V mezerách mezi slovy někdo hraje valčík. Ze tří tónů se dá složit adresa.',
    lines: [
      'Přidat ji do programu',
      'Schovat původní pásku',
      'Vydražit práva k písni',
    ],
    follow: [
      'Rádio zvedlo sto posluchačů. Všichni z jednoho pokoje nad tanečním sálem.',
      'Zastavila se hudba v celém bloku. Jen na starém parketu je slyšet kroky.',
      'Kupec zaplatil přesně tolik, kolik před lety stál sál. Chce poslední tanec.',
    ],
    choices: [
      'Ohlásit jméno zpěvačky',
      'Odemknout sál',
      'Vyplatit podíl muzikantům',
    ],
    endings: [
      'Volala mi její sestra. Prý bychom měli pustit i druhou stranu.',
      'V prachu je vyšlapaný dokonalý kruh.',
      'Peníze se vrátily. Orchestr si místo nich objednal ještě jeden večer.',
    ],
    a: ['pick1', 's-6', 'kc32'],
    b: ['m:valcik', 's-10', 'kc-30 up1 up1'],
  },
  {
    id: 'doky',
    name: 'Prázdný kontejner',
    voice:
      'Připlul náklad s nulovou váhou. Z díry ve stěně vane horký vzduch, voní po jehličí. Přístav ho vede jako kus města.',
    lines: [
      'Zapsat do katastru',
      'Pustit dovnitř dělníky',
      'Koupit podíl v přístavu',
    ],
    follow: [
      'Je to poslední nezastavěný pozemek ve městě. Na výpisu přibývají letokruhy.',
      'Dělníci se vracejí s mízou na rukou. Nikdo nechce ukázat fotky.',
      'Nový sklad vydělává každou neděli. Stovky lidí si sem chodí na chvíli sednout.',
    ],
    choices: [
      'Zakreslit stezku',
      'Schovat vchod',
      'Otevřít přívoz',
    ],
    endings: [
      'Na nábřeží přibyly zelené směrovky.',
      'Za plechem začali zpívat ptáci. Ve městě je už roky nikdo neslyšel.',
      'Přívoz se vrací plný jehličí. Děti ho sbírají do kapes.',
    ],
    a: ['mem1', 's-6', 'kc-20 x2'],
    b: ['up1', 'm:jehlici', 'kc40'],
  },
  {
    id: 'nemocnice',
    name: 'Lůžko u okna',
    voice:
      'Když kolem nemocnice projede nákladní vlak, na prázdném lůžku se na pár vteřin propadne polštář. Dneska se z něj ozvalo dost zřetelně „zase jablka“. Na stolku je kompot.',
    lines: [
      'Dohledat jídelní lístky',
      'Zatáhnout plentu',
      'Zaplatit jinou večeři',
    ],
    follow: [
      'Poslední pacient u okna žádal o hrušky. K té poznámce sestra každý den připisuje další čárku.',
      'Za plentou cinkla lžička. Na ubrousku se objevil obrázek hrušně za nádražím.',
      'Kuchařka poslala hrušky. Miska se vrátila prázdná. Na dně je vyryté příjmení strojvedoucího.',
    ],
    choices: [
      'Pustit záznam na peronu',
      'Nechat okno otevřené',
      'Domluvit dodávku hrušek',
    ],
    endings: [
      'Strojvedoucí nedojel ani na konec peronu. Zastavil, stáhl okénko a zavolal nahoru „Mami?“',
      'Ráno je na polštáři sníh z bílých okvětních lístků.',
      'Sad u trati má po letech odběratele. Za každou bednu dostane jedno čisté povlečení.',
    ],
    a: ['mem1', 's-6', 'kc-15 s-11'],
    b: ['mem2 s+6', 's-12', 'm:kompot'],
  },
  {
    id: 'pasaz',
    name: 'Křídová čára',
    voice:
      'Krejčí v pasáži umí povolit kabát ve švech tak, že se do něj vedle tebe vejde ještě někdo. Dnes si ho přišla vyzvednout paní po pohřbu. Z kabátu jí někdo pomohl do schodů.',
    lines: [
      'Vystavit střih ve výloze',
      'Skrýt knihu zákazníků',
      'Objednat druhý kabát',
    ],
    follow: [
      'Na papíře je půlka střihu prázdná. Obrys se doplní, až když před sklem stojí dva lidé.',
      'Krejčí si oddechl. V knize má u každé zakázky dvě míry ramen a jednu míru zápěstí.',
      'Hotovo. Pravá kapsa je zašitá a zevnitř mě v ní někdo drží za ruku.',
    ],
    choices: [
      'Naučit šít sousedy',
      'Ušít kabáty bez jmen',
      'Založit půjčovnu na zimu',
    ],
    endings: [
      'V neděli se sešlo devět lidí. Z kurzu odcházeli po dvojicích.',
      'Na háčcích zůstala jen čísla. Paní po pohřbu poznala svůj podle vůně tabáku.',
      'Kabáty se vracejí vyčištěné. Vždycky s dvěma jízdenkami v téže kapse.',
    ],
    a: ['pick1', 'del1', 'kc-20 dup1'],
    b: ['up1', 'm:krida', 'kc40'],
  },
  {
    id: 'eon',
    name: 'Mýtnice',
    voice:
      'Mezi kilometry 89 a 90 uběhne v autě jeden den. Venkovní hodiny ukazují třicet vteřin. Mám lístek na jednu cestu.',
    lines: [
      'Vložit dovnitř hodiny',
      'Nechat cestu otevřenou uprchlíkům',
      'Nabídnout den navíc noční směně',
    ],
    follow: [
      'Hodiny se vrátily teplé. Ze zadního víčka vypadl lístek z hotelu.',
      'K mýtnici dorazil autobus bez čísla. Cestující mají každý jiný rok na dokladech.',
      'Nikdo si nekoupil čas na práci. Všechny lístky zmizely po konci směny.',
    ],
    choices: [
      'Vydat jízdní řád',
      'Zrušit kontrolní bránu',
      'Rozdat zbytek lístků',
    ],
    endings: [
      'Někdo vytrhl neděli. V kalendáři teď následují dvě soboty.',
      'Na asfaltu zůstala namalovaná dětská hra.',
      'Třicet vteřin stačilo jednomu otci na celé narozeniny.',
    ],
    a: ['x1', 's-7', 'kc30'],
    b: ['mem2', 'del1', 'x2'],
  },
  {
    id: 'hute',
    name: 'Odlitek neděle',
    voice:
      'Ze strusky dnes vyklepli litinovou kuchyň. Na stole čtyři talíře, u jednoho nakřivo vidlička. Tuhle kuchyň znám. Bývala v domě, který uvolnil místo peci.',
    lines: [
      'Srovnat odlitek s fotkou',
      'Odvézt kuchyň pod plachtou',
      'Odkoupit první tavbu',
    ],
    follow: [
      'Na fotce u stolu sedí čtyři lidé. Pod železnou deskou jsou odlitá i jejich kolena.',
      'Na každé zatáčce zarachotil příbor. Pod plachtou už někdo roznáší polévku.',
      'Vedoucí směny se mě ptal, jestli si připlatíme za lidi. Prý jsou ještě ve formách.',
    ],
    choices: [
      'Přizvat bývalé nájemníky',
      'Zastavit pec do rána',
      'Otevřít závodní jídelnu',
    ],
    endings: [
      'Našli pod stolem důlek po stěhování. Teprve podle něj se shodli, kdo kde seděl.',
      'Ráno stála u vychladlé pece řada bosých lidí. Každý držel svou lžíci.',
      'Na jídelníčku je odteď každou směnu neděle. Pro čtyři místa u okna se nevaří.',
    ],
    a: ['mem1', 's-7', 'kc-25 m1'],
    b: ['mem2', 's-12', 'kc55 s+8'],
  },
  {
    id: 'archiv',
    name: 'Poslední inventura',
    voice:
      'Když někdo zemře, jeho číslo se uvolní. Dnes ho dostala celá ulice najednou. Každá platba i každá návštěva lékaře teď patří jedinému člověku.',
    lines: [
      'Obnovit starou knihu',
      'Ukrýt jména v depozitáři',
      'Rozdělit společný účet',
    ],
    follow: [
      'V knize je jedno jméno navíc. Před hodinou si vyzvedlo dopis.',
      'Z depozitáře přišla děkovná zpráva. Psalo ji dítě, které se má teprve narodit.',
      'Všechny účty se sečetly na nulu. Jen v jedné kolonce zbývá dluh za první nájem.',
    ],
    choices: [
      'Nechat svědčit ulici',
      'Vyhradit prázdné číslo',
      'Odkoupit dům společně',
    ],
    endings: [
      'Každý přidal na zeď svoji větu. Ulice je konečně delší než jeden řádek.',
      'Prázdnou schránku někdo každý pátek vytře.',
      'Na střechu právě vynesli první stůl.',
    ],
    a: ['mem1', 'del1', 'm:dluhopis'],
    b: ['up1', 'm:prazdnaramka', 'kc-40 m2'],
  },
  {
    id: 'hreben',
    name: 'Vítr do kapsy',
    voice:
      'Nahoře na stožáru visí dětská větrovka. Když foukne od města, z levé kapsy slyším, co zrovna říkají dole na zastávce. Z pravé přichází odpověď o hodinu dřív.',
    lines: [
      'Zapsat obě půlky rozhovoru',
      'Schovat bundu do závětří',
      'Pronajmout kapsu dispečerům',
    ],
    follow: [
      'Obě půlky do sebe zapadly. Je to hádka o to, kdo zapomněl na zastávce vyzvednout kluka.',
      'Bez větru hlas zeslábl. Pořád opakuje, že počká pod přístřeškem.',
      'Dispečer chce vrátit peníze. Pravá kapsa mu pořád dokola říká „Tati, už jedeš?“',
    ],
    choices: [
      'Ohlásit nález v rozhlase',
      'Poslat dolů teplou bundu',
      'Zaplatit poslední spoj',
    ],
    endings: [
      'Z jedenácti zastávek se přihlásil tentýž muž. Z každé o hodinu starší.',
      'Rukávy se naplnily větrem. Bunda sama sešla po pěšině až k přístřešku.',
      'Řidič přivezl spícího kluka. Schoval mu lístek do pravé kapsy.',
    ],
    a: ['mem1', 's-7', 'kc30'],
    b: ['c3 j:dluh', 's-12', 'kc-25 x2 up1'],
  },
  {
    id: 'hotel',
    name: 'Pokoj 307',
    voice:
      'Recepční mi podala klíč. V pokoji je přesně ten stůl, u kterého teď sedíš. Přes opěradlo visí mokrý kabát.',
    lines: [
      'Porovnat knihu hostů',
      'Zatáhnout závěsy',
      'Prodloužit rezervaci',
    ],
    follow: [
      'Tvůj podpis je u každého pokoje. Rukopis se řádek od řádku zhoršuje.',
      'Z druhé strany někdo závěsy narovnal. Pod dveřmi mi poslal klíč.',
      'Dostali jsme ještě jednu noc. Recepční se mě zeptala, kterou z nich chci zopakovat.',
    ],
    choices: [
      'Zanechat vzkaz dalšímu hostu',
      'Nechat klíč pod rohožkou',
      'Převzít noční recepci',
    ],
    endings: [
      'Na stole leží odpověď. „Dneska už můžeš jít domů.“',
      'Klíč zmizel. V kapsách kabátu chrastí úplně jiný svazek.',
      'Na obrazovce se poprvé objevil volný pokoj.',
    ],
    a: ['mem1', 's-6', 'kc-15 dup1'],
    b: ['del1', 'm1 s+5', 'kc45'],
  },
  {
    id: 'linka',
    name: 'Bílá dlaždice',
    voice:
      'Na nástupišti B stojí fronta na jedinou bílou dlaždici. Každý na ni na chvíli stoupne a pak jde pěšky domů. Prý se dá odtud slyšet, jak by cesta dopadla.',
    lines: [
      'Zveřejnit svědectví z fronty',
      'Zakázat snímání tváří',
      'Koupit celou řadu dlaždic',
    ],
    follow: [
      'Ve všech výpovědích skřípou brzdy. Jedna cestující se v tom hluku slyšela požádat o ruku.',
      'Lidé si sundali kapuce. Dvě ženy se uprostřed fronty poznaly po čtyřiceti letech.',
      'Přivezli mi celou paletu. Z každé dlaždice je slyšet jiná stanice, ale ten samý smích.',
    ],
    choices: [
      'Svolat setkání cestujících',
      'Vyhradit tichou hodinu',
      'Postavit druhé nástupiště',
    ],
    endings: [
      'Na společné fotce se všichni drží tyče v neviditelném vagonu.',
      'Od čtyř do pěti ráno je na dlaždici slyšet jen vlastní srdce. Fronta je v tu dobu nejdelší.',
      'Na druhé straně kolejí čekáme my. Máme o něco lepší kabáty.',
    ],
    a: ['pick1', 's-6', 'kc-20 x2'],
    b: ['mem2', 's-10', 'm1 s+6'],
  },
  {
    id: 'skleniky',
    name: 'Půda po rodičích',
    voice:
      'V sáčku se jménem našeho domu zbyla lžička hlíny. Stačilo ji zalít a už z ní trčí růžek parkety. U sousedů vyklíčila futra.',
    lines: [
      'Vyfotit první výhonky',
      'Zastínit skleněnou střechu',
      'Nakoupit další sazenice',
    ],
    follow: [
      'Na zvětšenině jsou vidět drobné vrypy ve dřevě. Roky a čárky, jak jsme rostli.',
      'Ve stínu začaly vrzat schody. Chodí po nich někdo v měkkých domácích botách.',
      'Školka omylem přivezla i sousední dvůr. Hned se chytil a už nám leze přes plot.',
    ],
    choices: [
      'Sestavit atlas domů',
      'Nechat kořeny v klidu',
      'Vyměnit řízky se sousedy',
    ],
    endings: [
      'U našeho domu je poznámka, že kvete jen v době prázdnin. Včera se otevřelo první okno.',
      'Parketa pod nohama povolila přesně tam, kde bývala schovaná krabička s klíči.',
      'Máme teď společnou verandu. Dva lidé na ní každé ráno zalévají zábradlí.',
    ],
    a: ['mem1', 's-7', 'dup1'],
    b: ['up1', 's-12', 'kc25 x1'],
  },
  {
    id: 'pole',
    name: 'Místo u stolu',
    voice:
      'Jedna z antén se každou noc sklání k přízemnímu bytu. Na obrazovce je kulatý stůl, u něj tři kosmonauti v ponožkách. Čtvrtá židle čeká.',
    lines: [
      'Najít posádku v záznamech',
      'Odklonit ostatní antény',
      'Koupit minutu vysílání',
    ],
    follow: [
      'Všichni tři zahynuli při návratu. Čtvrtý člen posádky má v kolonce povolání napsáno „host“.',
      'Obraz se vyčistil. Na prázdném talíři je vzkaz, ať přineseme sůl.',
      'Minutu jsme celou strávili tím, že jsme na sebe mávali. Pak mi jeden odsunul židli.',
    ],
    choices: [
      'Sdílet obraz s rodinami',
      'Zhasnout světlo ve studiu',
      'Poslat nahoru večeři',
    ],
    endings: [
      'Malá holka v první řadě poznala ponožky, které kdysi pletla její prababička.',
      'Ve tmě mi někdo přisunul talíř. Vidím odtud Zemi jako malou modrou pecku.',
      'Doručení potvrdili všichni čtyři. Čtvrtý podpis se až nápadně podobá tvému.',
    ],
    a: ['mem1', 'x1', 'kc-25 pick2'],
    b: ['mem2', 's-12', 'kc-35 m2'],
  },
  {
    id: 'kino',
    name: 'Sedadlo 19',
    voice:
      'Uvaděčka mě posadila zády k plátnu. Před sebou mám úzkou štěrbinu do promítací kabiny. Běží tam film o lidech, kteří v tomhle kině během let usnuli.',
    lines: [
      'Opsat titulky',
      'Zakrýt tváře spáčů',
      'Vykoupit večerní představení',
    ],
    follow: [
      'V titulcích jsou jen křestní jména. U posledního se čítač délky spánku pořád přetáčí.',
      'Za plátnem se zatím rozsvítila malá lampička. Někdo si čte a občas obrátí list.',
      'Sál máme pro sebe. Z devatenáctky je slyšet tiché „ještě pět minut“.',
    ],
    choices: [
      'Nechat doběhnout film',
      'Zhasnout až po probuzení',
      'Vyplatit spáčům honorář',
    ],
    endings: [
      'Poslední záběr ukazuje prázdný sál. Uličkou se brodí ranní slunce až po kolena.',
      'Při odchodu mě uvaděčka vzala za loket. Říkala, že už tu na mě roky čeká.',
      'Vrací se nám obálky plné drobných. Na každé je napsáno „na další lístek“.',
    ],
    a: ['mem1', 's-6', 'kc-20 up1'],
    b: ['m1 s+5', 's-10', 'kc40'],
  },
  {
    id: 'sachta',
    name: 'Hornické chleby',
    voice:
      'V kantýně se ztrácí každý druhý krajíc. Když se ráno vrátí těžní klec, na podlaze zůstane ubrousek se vzkazem. Dnes poprvé žádají chleba bez kmínu.',
    lines: [
      'Porovnat rukopis se směnami',
      'Přibalit teplé rukavice',
      'Zřídit pravidelný rozvoz',
    ],
    follow: [
      'Vzkazy píše parta, kterou ze seznamu vyškrtli po závalu. Všech sedmnáct má stejný sklon písma.',
      'Rukavice přijely zpátky zašité. Ke každé někdo přišil poutko s číslem šatní skříňky.',
      'Odbyt je přesně sedmnáct porcí. Dneska se objednávka poprvé rozrostla o narozeninový dort.',
    ],
    choices: [
      'Přečíst jména nad šachtou',
      'Nechat klec přes noc dole',
      'Poslat dort a svíčky',
    ],
    endings: [
      'Na každé jméno se z hloubky ozvalo jedno klepnutí. Na poslední jich zaznělo sedmnáct.',
      'Ráno se dveře otevřely do rozsvícené šatny. Po dlaždicích vedly mokré stopy do sprch.',
      'Prázdnou krabici vrátili rozloženou. Zevnitř je na ní nakreslená cesta na povrch.',
    ],
    a: ['mem1', 's-7', 'kc32'],
    b: ['mem2', 'm2 s+8', 'kc-30 s-18'],
  },
  {
    id: 'poplach',
    name: 'Cvičný déšť',
    voice:
      'Kdykoliv se při zkoušce sirén zvedne sluchátko na služebně, začne pod jedinou lampou pršet. Pod ní stojí žena se složeným deštníkem. Právě volá i mně.',
    lines: [
      'Spojit ji s místním rádiem',
      'Ztišit sirény kolem lampy',
      'Objednat svoz vody',
    ],
    follow: [
      'Nadiktovala jména lidí, kteří se za poslední bouřky nedostali domů. Všichni poslouchají.',
      'Najednou bylo slyšet, jak děti počítají vteřiny mezi bleskem a hromem. Pořád čekají na hrom.',
      'Cisterna přijela plná až po okraj. Na hladině plují papírové lodičky poskládané z evakuačních plánů.',
    ],
    choices: [
      'Ohlásit konec zkoušky',
      'Odemknout suchý podchod',
      'Pronajmout krytou tržnici',
    ],
    endings: [
      'Ke služebně přicházejí lidé, ždímají si rukávy a hlásí se jménem.',
      'Podchodem prošla celá školní třída. Poslední šla žena s konečně otevřeným deštníkem.',
      'Na trhu dnes dávají ke každému nákupu suché ponožky. Za výlohou se zablesklo.',
    ],
    a: ['mem1', 's-8', 'kc-20 x2'],
    b: ['up1', 's-13', 'kc50'],
  },
  {
    id: 'sutura',
    name: 'Patro mezi řádky',
    voice:
      'Výtah mi dnes nabídl patro označené tužkou. Sedí tam šest účetních a gumují z výkazů přestávky na kávu. S každou vymazanou minutou se strop o kousek sníží.',
    lines: [
      'Vyvěsit skutečné výkazy',
      'Vypnout docházkové hodiny',
      'Vykoupit ztracené minuty',
    ],
    follow: [
      'Zaměstnanci se přišli podívat na vlastní přesčasy. Do kanceláře už se dá jen po kolenou.',
      'V tichu je slyšet cinkání hrnků o patro níž. Mezi účetními se objevil sedmý člověk s konvicí.',
      'Máme jich dost na jedno celé odpoledne. Musíme ho vybrat všichni současně.',
    ],
    choices: [
      'Vyhlásit společnou pauzu',
      'Podepřít strop kartotékami',
      'Otevřít družstevní kavárnu',
    ],
    endings: [
      'Na pět minut se všechna patra srovnala do jedné roviny. Lidé od výtahů na sebe udiveně hleděli.',
      'Zásuvky už nejdou otevřít. Účetní si na ně postavili hrnky a vyzuli si boty.',
      'Za první výdělek koupili okno. Zevnitř je vidět park z doby před stavbou věže.',
    ],
    a: ['up1 s+4', 's-7', 'kc-25 up1 up1'],
    b: ['del1', 's-12', 'kc45'],
  },
  {
    id: 'potopa',
    name: 'Třídní sraz',
    voice:
      'Potápěči dnes našli pod hladinou školu. Na tabuli je pořád můj nedopsaný příklad. Když přiblížím obraz, vidím vlastní ruku, jak se hlásí z poslední lavice.',
    lines: [
      'Vysílat hodinu na břeh',
      'Spustit dolů suchý zvon',
      'Sehnat školní loď',
    ],
    follow: [
      'Začali volat spolužáci. Každý se na obrazovce vidí v téže poslední lavici.',
      'Ve zvonu zůstala suchá křída. Někdo s ní zevnitř napsal, že je čas na přestávku.',
      'Kapitán s sebou přivezl náš starý třídní výkaz. Dnes jsme výjimečně všichni přítomní.',
    ],
    choices: [
      'Dopočítat příklad veřejně',
      'Zazvonit na přestávku',
      'Zaplatit třídní výlet',
    ],
    endings: [
      'Paní učitelka výsledek odškrtla. Po proudu připlavala jednička z červeného inkoustu.',
      'Z oken školy vyplavaly stovky bublin. V každé se na okamžik zrcadlil jiný dětský obličej.',
      'Loď přistála u starého hřiště. Když všichni vystoupili, voda nám sahala sotva po kotníky.',
    ],
    a: ['mem1', 's-7', 'kc-25 m1'],
    b: ['up1 up1 s+6', 's-14', 'kc-25 mem3'],
  },
  {
    id: 'klinika',
    name: 'Náhradník za noc',
    voice:
      'Na klinice za tebe někdo může odspat směnu. Za moje poslední tři noci se přihlásil člověk, který ve snu pracuje jako pekař. Už ráno mi od mouky zbělely ruce.',
    lines: [
      'Vést deník společných snů',
      'Dopřát pekaři volnou noc',
      'Objednat první várku',
    ],
    follow: [
      'Každou noc peče o jeden rohlík víc. V deníku se pod receptem objevuje stále delší fronta jmen.',
      'Spal jsem poprvé sám. Za zdí někdo hnětl těsto a potichu si stěžoval na moje bolavá záda.',
      'Pečivo dorazilo ještě teplé. Uvnitř každého kusu je drobný papírek s časem probuzení.',
    ],
    choices: [
      'Vydat noční kuchařku',
      'Vyhradit pokoj bez snů',
      'Přestěhovat pec na denní světlo',
    ],
    endings: [
      'Všichni, kdo pekli podle první stránky, ráno vstali ve stejném bytě. Bylo nás tam devět.',
      'Na pokoji se střídáme. Jeden spí, druhý hlídá, aby se pod dveřmi zase nezačala sypat mouka.',
      'Pekař otevřel před svítáním. Na dveře si pověsil cedulku „Dnes poprvé po spánku“.',
    ],
    a: ['pick2', 's-9', 'x2 s+4'],
    b: ['up1', 'del1', 'kc-35 m2'],
  },
  {
    id: 'kotel',
    name: 'Lázeňská známka',
    voice:
      'V lázních mi dali mosaznou známku na skříňku. Pokaždé, když ji ponořím do bazénu, otevře se o kus dál na průplavu jedno zdymadlo. Za posledním čeká dřevěná vana s vesly.',
    lines: [
      'Obkreslit značky na mosazi',
      'Uzavřít bazén pro veřejnost',
      'Uhradit vaně průjezd',
    ],
    follow: [
      'Rýhy na známce tvoří plán lázní. Vana po něm pluje přesně v měřítku jedna ku stu.',
      'Z páry nad bazénem se ozvalo pískání. Ve vaně sedí plavčík z dávno zrušené ranní směny.',
      'Převozník si vzal peníze a vrátil mi stejnou částku v malých mušlích. Prý jsou na cestu zpět.',
    ],
    choices: [
      'Vyznačit plavební dráhu',
      'Pustit vanu k teplému prameni',
      'Zavést lázeňskou dopravu',
    ],
    endings: [
      'Modrá čára na dně vede pod dlažbu a po chvilce vychází z kohoutku v šatně.',
      'Nad pramenem se drží mlha. Večer z ní někdo podává příchozím vyhřáté ručníky.',
      'Do práce se teď dá dojet v županu. Na každé zastávce přidá průvodčí do vody hrnek horké.',
    ],
    a: ['x1', 's-6', 'kc-25 m1'],
    b: ['up1', 's-10', 'kc40'],
  },
  {
    id: 'stiny',
    name: 'O půl kroku',
    voice:
      'Můj stín jde už od rohu půl kroku přede mnou. U každé lampy se otočí a čeká. Teď si sedl na lavičku vedle někoho, kdo tu na chodníku nemá svůj protějšek.',
    lines: [
      'Nakreslit obě siluety',
      'Zhasnout světla kolem lavičky',
      'Koupit druhou lampu',
    ],
    follow: [
      'Kresba jde přeložit přesně napůl. Po přiložení k oknu se ti dva drží za ruce.',
      'Na lavičce zůstaly dva teplé důlky. Zpod ní se ozvalo rozpačité odkašlání.',
      'Ve světle z druhé strany se konečně objevil i člověk. Má můj obličej, jen je o dost starší.',
    ],
    choices: [
      'Vystavit kresby kolemjdoucích',
      'Nechat lavičku do rána volnou',
      'Zřídit půjčovnu světel',
    ],
    endings: [
      'Když jdeš podél plotu dost rychle, všechny postavy se rozběhnou a jedna ti zamává.',
      'Ráno mě stín dohnal. Ještě dlouho se za tou lavičkou ohlížel.',
      'Nejvíc se půjčuje lampa s dlouhou šňůrou. Někdo ji tahá k domu, kde se už nesvítí.',
    ],
    a: ['mem1', 's-7', 'kc-20 dup1'],
    b: ['pick3 s+8', 's-14', 'kc50'],
  },
  {
    id: 'posta',
    name: 'Na dobírku',
    voice:
      'Pás mi už popáté vrátil černou obálku. Uvnitř je jen poštovní známka s obrázkem naší přepážky. Pod lupou vidím sám sebe, jak ji právě zvedám k oku.',
    lines: [
      'Zvětšit známku na celou zeď',
      'Uložit obálku mezi nedoručené',
      'Zaplatit dobírku',
    ],
    follow: [
      'Ve zvětšení je za mnou vidět fronta až na ulici. Všichni drží v ruce tu samou obálku.',
      'Ze zásuvky se vysunul lístek. Pořadové číslo jedna, přepážka zevnitř.',
      'Vrátili mi drobné v měně, kterou jsme platili, když jsem tu začínal. Tenkrát tu bývaly dvě přepážky.',
    ],
    choices: [
      'Vyhlásit číslo jedna',
      'Odemknout vchod pro pošťáky',
      'Obnovit druhou přepážku',
    ],
    endings: [
      'Ke sklu přišel kluk v nové uniformě. Úplně jsem zapomněl, že jsem kdysi nosil brýle.',
      'Na dvoře zaparkovala řada žlutých kol. Všechny brašny voní čerstvým papírem.',
      'Sedíme teď zády k sobě. Co jeden z nás pošle, druhý za třicet let doručí.',
    ],
    a: ['pick1', 's-6', 'kc-20 x2'],
    b: ['c3 s+6', 'del1', 'dup1'],
  },
  {
    id: 'katedrala',
    name: 'Vteřina pro dva',
    voice:
      'Věžní hodiny před každou celou na vteřinu zaváhají. Při posledním zaváhání mě ve dveřích minul táta. Nesl v náručí spící dítě v mé pruhované čepici.',
    lines: [
      'Zachytit mezeru na filmu',
      'Zastavit kyvadlo v půli cesty',
      'Koupit hodinu u zvoníka',
    ],
    follow: [
      'Film má jediné ostré políčko. Táta se na něm dívá přímo na mě a drží si prst u pusy.',
      'Ticho se natáhlo na celé schodiště. Slyším, jak dítě pomalu oddechuje.',
      'Zvoník mi ukázal úzkou ochozenou římsu mezi dvěma číslicemi. Prý tudy chodíme už roky.',
    ],
    choices: [
      'Vepsat mezeru do ciferníku',
      'Přidržet tátovi dveře',
      'Zaplatit zvoníkovi za ticho',
    ],
    endings: [
      'Lidé na náměstí se naučili tu vteřinu počítat nahlas. Dítě se při ní pokaždé usměje.',
      'Táta kývl a prošel i s dítětem. Na kliku mi pověsil mou malou pruhovanou čepici.',
      'Zvony vynechaly poledne. Poprvé po dlouhé době se dítě vyspalo až do konce cesty.',
    ],
    a: ['mem1', 's-8', 'kc-25 up1'],
    b: ['m2 s+8', 's-12', 'kc-30 mem3'],
  },
  {
    id: 'letiste',
    name: 'Přílety z domova',
    voice:
      'Na pásu se točí modrý kufr s visačkou „Domů“. Při každém kole má o jedno kolečko míň a je o něco těžší. Uvnitř se právě převrátila sklenice s kartáčky.',
    lines: [
      'Přečíst nahlas seznam věcí',
      'Odnést kufr stranou',
      'Připlatit za nadváhu',
    ],
    follow: [
      'U třetí položky se seběhli lidé ze tří letů. Všichni tvrdí, že ta naprasklá sklenice patří k nim domů.',
      'Kufr se dál zvětšuje. Za zipem už je slyšet puštěná sprcha a přes spáru se dere pára.',
      'Přijali ho jako nadrozměrný náklad. Na váze se místo kilogramů objevilo číslo popisné.',
    ],
    choices: [
      'Vyvěsit adresu u příletů',
      'Nechat rozepnutý zip',
      'Vypravit odvoz před dům',
    ],
    endings: [
      'U tabule se utvořila malá domovní schůze. Právě zvolili předsedu a shánějí někoho na úklid schodů.',
      'Nejdřív se ven protáhla kočka. Pak se zevnitř ozvalo „zavři, táhne sem“.',
      'Když řidič vyndal kufr z auta, mezi dvěma domy mu vyrostl třetí. Už se v něm svítí.',
    ],
    a: ['mem1', 's-7', 'kc-25 m1'],
    b: ['pick2', 'del1', 'x2'],
  },
  {
    id: 'namesti',
    name: 'Hra na čáru',
    voice:
      'Pod dlažbou cvakají skleněné kuličky. Našli jsme starý důlek a v něm vzkaz od party z náměstí. Prý je pořád na mně řada. Svoji modrou kuličku mám doma v šuplíku.',
    lines: [
      'Vyhledat pravidla staré hry',
      'Obehnat důlek nízkým plůtkem',
      'Vykoupit zásobu kuliček',
    ],
    follow: [
      'V pravidlech stojí, že kdo prohraje, musí do setmění hlídat náměstí. Poslední zápis je z večera, kdy ho zasypali.',
      'Přes noc na plůtku přibyly čtyři školní aktovky. Z jedné ještě čouhá nedojedená svačina.',
      'V každé kuličce je maličké náměstí. Na všech sedí u kašny tentýž kluk a hlídá.',
    ],
    choices: [
      'Vyhlásit výsledek remízou',
      'Vystřídat kluka na hlídce',
      'Vrátit do hry modrou kuličku',
    ],
    endings: [
      'Náměstím se rozlehl nesouhlasný řev. Pak se někdo rozesmál a z hlíny vystoupila lavička.',
      'Kluk mi strčil do dlaně svazek klíčů a běžel se domů navečeřet. Na hodinkách mám zase půl šesté.',
      'Modrá cinkla o okraj kašny. Za ní se zpod dlažby vyvalila celá třpytivá řeka.',
    ],
    a: ['mem1', 's-8', 'kc-20 x2'],
    b: ['up1', 'del1', 'c3 s+6'],
  },
  {
    id: 'mury',
    name: 'Průvan v kuchyni',
    voice:
      'Dneska se nám všem zdála stejná kuchyň. Na lince sklenice mléka, okno dokořán. Každý se probudil přesně ve chvíli, kdy se zvenku na parapetu objevily prsty.',
    lines: [
      'Složit popisy do jedné kresby',
      'Zatáhnout v bytech závěsy',
      'Objednat nočního sklenáře',
    ],
    follow: [
      'Prsty se na kresbě drží zuby nehty. Až po otočení papíru jsme pochopili, že se někdo bojí pádu.',
      'Ve snu se setmělo. Teď už hlas za oknem rozeznám. Prosí, ať hlavně nerozsvěcíme.',
      'Sklenář se odtamtud vrátil bosý. Prý pod oknem visí na prádelní šňůře ještě jedna kuchyň vzhůru nohama.',
    ],
    choices: [
      'Popsat lidem druhou stranu',
      'Podat ven obě ruce',
      'Koupit žebřík mezi okny',
    ],
    endings: [
      'Příští noc se půlka města probudila na druhé straně skla. Začali jsme se navzájem poznávat.',
      'Sevření povolilo až u stolu. Mléko zmizelo na dva dlouhé doušky.',
      'Sousedé zespodu nám nosí mléko. Sklenici od nich musíme převzít dnem vzhůru.',
    ],
    a: ['pick2', 's-8', 'kc35'],
    b: ['mem2', 's-14', 'kc-35 m2'],
  },
  {
    id: 'konec',
    name: 'Za poslední tabulí',
    voice:
      'Za obchvatem je stánek, kde se dá koupit pohlednice města. Na té mojí stojím u stánku a telefonuju ti. O kus dál na silnici je ještě jedna postava. Máváš mi?',
    lines: [
      'Poslat snímek do města',
      'Sejít z osvětlené silnice',
      'Koupit rub pohlednice',
    ],
    follow: [
      'Odpovědělo všech dvacet devět čtvrtí. Každá vidí v dálce někoho svého a všechny se mě ptají, jestli dojdu blíž.',
      'V příkopu nacházím otisky bot. Vedou od města, obracejí se u stánku a končí přesně tam, kde stojím.',
      'Na rubu je kousek silnice, který se dopředu nevešel. Ta postava na něm drží druhý konec našeho hovoru.',
    ],
    choices: [
      'Nechat linku otevřenou všem',
      'Dojít zbytek cesty potmě',
      'Zaplatit cestu zpátky',
    ],
    endings: [
      'Nejdřív slyším hlasy přes sebe. Pak se po jednom ztiší. Zůstane jediná věta, na kterou celou noc čekám. „Vidím tě.“',
      'Po pár krocích mě někdo bere pod paží. Jestli mi ještě něco říkáš do telefonu, zkus to teď nahlas.',
      'Prodavač otočil pohlednici. Na druhé straně se právě rozjíždí autobus bez čísla. Nechal nám dvě místa.',
    ],
    a: ['mem1', 's-9', 'kc-35 m2'],
    b: ['mem3', 's-16', 'kc60'],
  },
]
export const letterBy = (id: string) => letters.find((l) => l.id === id)!
