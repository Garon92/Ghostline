import type { Meta } from '../core/meta.ts'

// Ten people who were stored during the outage. Somebody in the city still misses each of them:
// read their words next to the voices in echoes.ts. The player is never addressed with a gender.

export interface Guest {
  id: string
  name: string
  /** The name they get back together with their wish. */
  after?: string
  /** The line on which they sleep. */
  act: 1 | 2 | 3
  /** Cell in the sheet of nomads. */
  face: number
  role: string
  /** The first words after waking up, inside the network. */
  found: string
  intro: string[]
  talks: { lines: string[]; when?: (m: Meta) => boolean }[]
  wish: { text: string; need: number; now: (m: Meta) => number }
  /** Said when the wish came true. */
  done: string[]
  /** Said when the clock finally moved. */
  end: string
  /** What they lend for a ride, and what it becomes after the wish. */
  keep: [string, string]
  /** Remarks from the next seat. */
  ride: { any: string[]; elita: string; boss: string; high: string }
}
const lit = (id: string) => (m: Meta) => Number(m.lit.includes(id))
const granted = (m: Meta, id: string) => !!m.people[id]?.wish

export const guests: Guest[] = [
  {
    id: 'oldrich',
    name: 'Oldřich',
    act: 1,
    face: 4,
    role: 'Řidič vozu bez čísla',
    found: 'Já nespím. Jenom mám zavřené oči. Kolik je?',
    intro: [
      'Oldřich. Řídil jsem kyvadlovou linku v Dolní smyčce. Třiadvacet let a jednu noc.',
      'Tu jednu noc pořád jedu. Kdykoli zavřu oči, beru zatáčku u lékárny.',
    ],
    talks: [
      { lines: ['Ta paní u turniketu je mi povědomá. Asi z vozu. Z vozu jsou mi povědomí všichni.'] },
      { lines: ['Mám v kapse rukavici. Modrou. Devět let se ptám cestujících, jestli jim nechybí.', 'Nikdo se nepřihlásil. Já jsem vlastně rád.'] },
      { lines: ['Každý večer stála u lékárny jedna žena a mávala. Já zablikal. To bylo celé.', 'Víc jsme si za jedenáct let neřekli.'] },
      { lines: ['Výpravčí mi tu noc řekl: pokračujte v jízdě. Tak pokračuju.', 'V autobuse mám třicet lidí. Kdybych tenkrát zastavil, mám je na svědomí.'] },
      { lines: ['Už vím, odkud ji znám. Ale co jí mám říct? Dobrý večer, devět let vám vozím rukavici?'], when: (m) => !granted(m, 'oldrich') },
    ],
    wish: { text: 'Rozsviť Dolní smyčku, ať je vidět na zastávku u lékárny.', need: 1, now: lit('smycka') },
    done: [
      'Svítí se tam. Je vidět až na chodník.',
      'Tak jsem jí tu rukavici dal. Nic neřekla. Oblékla si ji a zamávala mi. Ze dvou metrů.',
      'A já blikl čelovkou. Nic lepšího mě nenapadlo.',
    ],
    end: 'Tři nula jedna. Končím směnu. Ona taky. Jdeme stejným směrem.',
    keep: ['v_klika', 'v_klika2'],
    ride: {
      any: ['Drž se, tady to háže.', 'Na tomhle úseku jsem vždycky přidal. Nikdo to nikdy nenahlásil.', 'Kdo vystupuje, ať se připraví. Teda, jestli někdo vystupuje.'],
      elita: 'Na příští stojí někdo bez jízdenky. Poznám to podle chůze.',
      boss: 'Konečná. Dál už řídíš ty.',
      high: 'Máš na sobě světla ze všech kamer. Sedni si radši do uličky.',
    },
  },
  {
    id: 'magda',
    name: 'Magda',
    act: 1,
    face: 10,
    role: 'Noční lékárnice',
    found: 'Máme zavřeno. A proč mám mokré boty?',
    intro: [
      'Magda. Noční služba v Dolní smyčce. Prodávala jsem kapky na spaní lidem, kteří se báli usnout.',
      'Brýle si nesundám. Devět let zářivek uvnitř záznamu, to by bolelo i tebe.',
    ],
    talks: [
      { lines: ['Já se vždycky sázela. S řidičem, jestli přijede na čas. S poštou, jestli vůbec dorazí. S doktory radši ne.'] },
      { lines: ['Přes výlohu jsem na ně viděla každý večer. On zabliká, ona mávne. Dva dospělí lidi.', 'Vsadila jsem se sama se sebou, že si nikdy neřeknou dobrý večer.'] },
      { lines: ['Hodinu před Výpadkem mi volal ten hlas z dispečinku. Ptal se, za kolik minut člověk usne.', 'Řekla jsem, že za sedm. Poděkoval.'] },
      { lines: ['Víš, co je na sázce nejlepší? Že ještě není rozhodnuto. Devět let mi nechybělo nic tak jako tohle.'] },
      { lines: ['Oldřich si přišel pro padesátku. Kvůli té rukavici. Prohrála jsem a nikdy jsem neplatila radši.'], when: (m) => granted(m, 'oldrich') },
    ],
    wish: { text: 'Vyhraj v ponorech 8 sázek. Chci zase vidět někoho vyhrávat.', need: 8, now: (m) => m.bets },
    done: ['Osm. Vedu si o tobě záznamy na rubu receptu.', 'Kdybych měla otevřeno, dám ti slevu. Takhle ti dám větší lahvičku.'],
    end: 'Otevírám v sedm. Poprvé za devět let vím, kdy to bude.',
    keep: ['v_kapky', 'v_kapky2'],
    ride: {
      any: ['Vsaď se, že se dveře otevřou na druhé straně.', 'Podle očí bych ti předepsala osm hodin tmy. Té tu máme dost.', 'Kdo kýchne v tunelu, tomu se splní přání. To jsem si vymyslela teď.'],
      elita: 'Kurz na tebe je dva ku jedné. Beru.',
      boss: 'Na konečnou se nesází. To by bylo neslušné.',
      high: 'Tohle už není horečka, to je reklama. Schovej se na chvíli.',
    },
  },
  {
    id: 'rytir',
    name: 'Rytíř',
    after: 'Kamil',
    act: 1,
    face: 15,
    role: 'Třetí stráž zleva',
    found: 'Už se točí? Klapka byla? Já ji neslyšel.',
    intro: [
      'Promiň tu helmu. Nejde sundat, klíč má rekvizitář a ten šel na oběd.',
      'Točíme velkofilm. Hraju třetí stráž zleva. Repliku zatím nemám, ale režisér říkal, že přijde.',
    ],
    talks: [
      { lines: ['Ty dekorace jsou úžasné. Ten déšť! Co to muselo stát. A komparz drží roli i o přestávce.'] },
      { lines: ['Zkouším si tu repliku. „Stůj, kdo tam?“ Nebo spíš: „Stůj. Kdo tam.“', 'Co je lepší? Mně se to v té helmě ozývá obojí.'] },
      { lines: ['Devět let je na jeden záběr dost, co? Kolega ovšem říkal, že jednou čekali na mrak celé odpoledne.'] },
      { lines: ['Včera mi někdo řekl, že tohle není film. Tak jsem se zeptal, kdo teda svítí. Neodpověděl.'] },
      { lines: ['Něco ti povím. Já tu helmu sundat umím. Jenom nevím, co bych bez ní hrál.'], when: (m) => !granted(m, 'rytir') },
    ],
    wish: { text: 'Rozsviť Kino Zmar. Chci vidět, jak to dopadlo.', need: 1, now: lit('kino') },
    done: [
      'Byl jsem v kině. Na plátně jsem na jednu vteřinu. Třetí zleva. Nikdo v sále se nesmál.',
      'Helmu si ještě nechám, prší. Ale jmenuju se Kamil. Těší mě.',
    ],
    end: 'Dostal jsem roli. Pána, co jde ráno na autobus. Hraju ho výborně.',
    keep: ['v_mec', 'v_mec2'],
    ride: {
      any: ['Tohle je jízda s kamerou, viď? Dívej se ven. Nenápadně.', 'Kdyby se někdo ptal, já jsem třetí zleva.', 'Meč je z papíru. Nikomu to neříkej, hlavně ne jim.'],
      elita: 'Teď přijde padouch. Poznám to podle hudby.',
      boss: 'Závěrečná scéna. Nekoukej do objektivu.',
      high: 'Všechny reflektory jsou na tobě. Závidím a nezávidím.',
    },
  },
  {
    id: 'dominik',
    name: 'Dominik',
    act: 2,
    face: 11,
    role: 'Lodník ze Šedých doků',
    found: 'Kde mám bednu? Dobře. A kde mám loď?',
    intro: [
      'Dominik. Vozil jsem ovoce přes mlhu. Na to nepotřebuješ kompas, na to stačí nos.',
      'Zbyla mi jedna cigareta a jeden pomeranč. Cigaretu si šetřím. Ten pomeranč je pro ni.',
    ],
    talks: [
      { lines: ['Moje žena pozná naši loď po čichu. Horký olej, pomerančová kůra a moje hrozné cigarety. To „hrozné“ je od ní.'] },
      { lines: ['Tu noc jsem se vrátil pro poslední bednu. Byly v ní pomeranče.', 'Kdo se vrací do vody pro pomeranče? No, já.'] },
      { lines: ['Pomeranč vydrží měsíc. Tenhle je tu devátý rok a pořád voní.', 'Nesahej na něj. Mohl by si všimnout.'] },
      { lines: ['Sázela pecky do čehokoli. Do konve, do bot, jednou do mojí čepice. Nikdy nic nevyrostlo a nikdy toho nenechala.'] },
      { lines: ['Voda v tunelu teče na jih. Kdybych měl vor, jsem ráno doma. Kdyby bylo ráno.'] },
    ],
    wish: { text: 'Rozsviť Opuštěné skleníky. Prý tam někdo sází pecky.', need: 1, now: lit('skleniky') },
    done: ['Kvete to. A voní to po tabáku.', 'Tak jsem ten pomeranč konečně oloupal. Půlka je tvoje. Druhou jí nesu, jen co se rozední.'],
    end: 'Loupu pomeranče. Ruce mi voní a někdo mi za to nadává. Nádhera.',
    keep: ['v_pomeranc', 'v_pomeranc2'],
    ride: {
      any: ['Cítíš? Mlha. Za chvíli budeme u vody.', 'Kývej se se mnou. Proti vlnám se kývou jenom úředníci.', 'Kdo píská ve vlaku, přivolá vítr. Tak nepískej, tady by neměl kudy ven.'],
      elita: 'Na molu někdo stojí a není to celník. Celník by mával.',
      boss: 'Poslední přístav. Vyvaž se a nekoukej dolů.',
      high: 'Tebe už je cítit přes celý přístav. Drž se po větru.',
    },
  },
  {
    id: 'evzen',
    name: 'Evžen',
    act: 2,
    face: 8,
    role: 'Nádražní hodinář',
    found: 'Pozor na prsty! Ach tak. Už jsem zase uvnitř.',
    intro: [
      'Evžen. Starám se tu o hodiny. Nejsou rozbité, jestli to chceš někomu hlásit.',
      'Jdou přesně. Jenom je někdo drží za ručičku.',
    ],
    talks: [
      { lines: ['Podívej se na ně někdy zblízka. Vteřinovka se na té dvanáctce chvěje. Ona chce.'] },
      { lines: ['Toho oka se neboj, je to jen lupa. Vidím jím ozubená kola, prach a občas i to, jak si někdo rozmýšlí, že odejde.'] },
      { lines: ['Lidi si myslí, že čas teče. Neteče. Cvaká. A mezi dvě cvaknutí se vejde celé město.'] },
      { lines: ['Spočítal jsem, kolik váží jedna minuta. Dvacet devět oken. Plus mínus jedno jméno.'] },
      { lines: ['Kdo chce pohnout hodinami, nesmí tlačit na ručičku. Musí povolit ten, kdo ji drží.'] },
    ],
    wish: { text: 'Splň cíl ponoru nejpozději ve 4. tahu. Chci zase slyšet někoho pospíchat.', need: 1, now: (m) => Number(m.fast > 0 && m.fast <= 4) },
    done: ['Slyšel jsem to až sem. Cvak, cvak, cvak, cvak. Nádhera!', 'Natáhl jsem ti je. Vydrží stejně, jen budou kousat častěji.'],
    end: 'Jdou. Skoro se na ně bojím podívat, abych jim nepřekážel.',
    keep: ['v_hodinky', 'v_hodinky2'],
    ride: {
      any: ['Jedeme přesně. Vyjeli jsme ve tři a dojedeme ve tři.', 'Neslyšíš tikat? Já taky ne. To je na tom to strašné.', 'Jízdní řád je krásná věc. Škoda, že má jen jeden řádek.'],
      elita: 'Na další zastávce čeká někdo, kdo nemá čas. Toho se dá využít.',
      boss: 'Teď už se nepočítá čas. Teď se počítají tahy.',
      high: 'Zpomal dech. Kamery počítají i ten.',
    },
  },
  {
    id: 'vlasta',
    name: 'Cestující bez jména',
    after: 'Vlasta',
    act: 2,
    face: 12,
    role: 'Chybí v kartotéce',
    found: 'Neříkej mi jménem. Nemůžeš? Já taky ne.',
    intro: ['Nevím, jak se jmenuju. Výpravčí mi to jméno vzal, aby mě měl pod čím uložit.', 'Říkej mi, jak chceš. Jenom ne „další, prosím“.'],
    talks: [
      { lines: ['Lidi si mě pletou se závěsem. Není to nepříjemné. Závěsy všechno slyší.'] },
      { lines: ['Zkouším si jména jako kabáty. Dneska jsem Božena. Je mi trochu velká.'], when: (m) => !granted(m, 'vlasta') },
      { lines: ['Pamatuju si jeden rukopis. Úzké písmo a mezi písmeny místo. Někdo mě kdysi psal hrozně opatrně.'] },
      { lines: ['Vedle mě ve voze sedí pán. Devět let mi říká „slečno“ a devět let čeká, že ho opravím.'] },
      { lines: ['Víš, co je na bezejmenných hezké? Když někdo někoho zavolá, otočíme se všichni.'], when: (m) => !granted(m, 'vlasta') },
    ],
    wish: { text: 'Rozsviť Archiv občanů. Třeba tam po mně zbyla zásuvka.', need: 1, now: lit('archiv') },
    done: [
      'Vlasta. Já jsem Vlasta!',
      'Byla jsem zastrčená za sousedovic jménem. Paní v archivu mi tam celou dobu držela místo.',
      'Řekni to ještě jednou. Děkuju.',
    ],
    end: 'Podepsala jsem se. Třikrát. Jen tak, na jízdenku.',
    keep: ['v_prukaz', 'v_prukaz2'],
    ride: {
      any: ['Kdyby se ptali, kdo tu sedí, řekni, že nikdo.', 'Můj odraz v okně vystupuje vždycky o chvilku dřív než já.', 'Někdo tu zapomněl jméno. Leželo na sedadle. Dala jsem ho průvodčí.'],
      elita: 'Ten, co na tebe čeká, má jméno vytištěné na bundě. Takoví se bojí, že ho zapomenou.',
      boss: 'Až se tě zeptá na jméno, mlč. Já mu ho řekla.',
      high: 'Už znají tvoje jméno. Půjčila bych ti to svoje, ale není co.',
    },
  },
  {
    id: 'nina',
    name: 'Nina',
    act: 2,
    face: 7,
    role: 'Čtvrté křeslo z posádky',
    found: 'Základno, slyším tě. Ty nejsi základna.',
    intro: [
      'Nina. Čtvrtá do počtu. Přistávali jsme nad městem zrovna, když zhaslo, a od té doby obíhám.',
      'Tedy myslela jsem si, že obíhám. Ono je to metro. Z okna to vypadá podobně.',
    ],
    talks: [
      { lines: ['Devět let jsem hlásila polohu. Vždycky mi někdo odpověděl: rozumím, vyčkejte.', 'Byl moc zdvořilý. Až na to, že jsem čekala devět let.'] },
      { lines: ['Zbylí tři sedí doma u stolu v ponožkách. Viděla jsem je v přenosu. Nechali mi židli.', 'A nikdo mi nechce říct, co je k večeři.'] },
      { lines: ['Říká se, že ve vesmíru je ticho. Kdepak. Pořád tam něco bzučí. Tady to bzučí o půltón níž.'] },
      { lines: ['Nejhorší na návratu není žár. Je to těch pár minut, kdy tě nikdo neslyší.', 'Já jsem v těch pár minutách pořád.'] },
      { lines: ['Přistává se podle světla. Nic jiného ze země nevypadá jako pozvání.'] },
    ],
    wish: { text: 'Rozsviť Satelitní pole. Potřebuju vidět, kam dosednout.', need: 1, now: lit('pole') },
    done: [
      'Vidím to! Bílé prostěradlo na střeše a někdo leží přesně uprostřed, aby mi ukázal střed.',
      'Jdu na přistání. Povídej mi něco, ať slyším, že tam dole někdo je.',
    ],
    end: 'Dosedla jsem. K večeři byla svíčková. Čtyři židle, osm ponožek.',
    keep: ['v_lanko', 'v_lanko2'],
    ride: {
      any: ['Přetížení dvě g! Ne, to jsme jen zabrzdili.', 'Pod námi město. Teda nad námi. Pořád si to pletu.', 'Kdyby něco, kyslík je pod sedadlem. Teda býval by.'],
      elita: 'Kontakt přímo před námi. Na volání neodpovídá.',
      boss: 'Poslední fáze. Teď na chvíli zmizíš z rádia. To je v pořádku.',
      high: 'Hoří ti štít. Ještě vydrží, ale mluv na mě.',
    },
  },
  {
    id: 'bedrich',
    name: 'Bedřich',
    act: 3,
    face: 13,
    role: 'Sedmnáctý muž ze šachty',
    found: 'Zhasni to světlo. Budíš kluky.',
    intro: [
      'Bedřich. Pod městem je nás sedmnáct. Teda teď šestnáct.',
      'Masku si nechám. Po devíti letech vzduchu z konzervy se na čerstvý musí pomalu.',
    ],
    talks: [
      { lines: ['Klepeme na trubky. Když nahoře pustí topení, myslíme si, že odpovídají.', 'Zatopili každý říjen. Měli jsme z toho vždycky svátek.'] },
      { lines: ['Někdo nám shora posílá chleba s kmínem a myslí to dobře. Devět let kmínu.', 'Jsou chvíle, kdy bych bral radši ten zával.'] },
      { lines: ['Ve štole se nekřičí. Kdo křičí, tomu dojde vzduch a ostatním trpělivost.'] },
      { lines: ['Výpravčí nás má v seznamu jako náklad. Sedmnáct kusů. To mu nezapomenu.', 'Ale taky jako jediný celou dobu věděl, že tam jsme.'] },
      { lines: ['Kdo se dostane ven první, vrací se pro ostatní. To není odvaha. To je směna.'] },
    ],
    wish: { text: 'Vyveď ze sítí ještě čtyři lidi. Kohokoli. Nevybírá se.', need: 4, now: (m) => m.rescued - (m.people.bedrich?.at ?? m.rescued) },
    done: ['Čtyři. Zapsal jsem si je křídou, jak se patří.', 'A víš, co jim dneska poslali dolů? Chleba bez kmínu. Někdo to tam nahoře konečně řekl.'],
    end: 'Vyfárali jsme. Všech sedmnáct. Slunce je ostré, ale masku už si nevezmu.',
    keep: ['v_vydreva', 'v_vydreva2'],
    ride: {
      any: ['Strop drží. Kdyby nedržel, ozve se první.', 'Klepni si na trubku. Jen tak. Ať vědí.', 'V tunelu se nepíská, nejí se kmín a neříká se „naposled“.'],
      elita: 'Vepředu někdo kope na vlastní pěst. Takoví bývají nervózní.',
      boss: 'Poslední přepážka. Za tou bývá buď uhlí, nebo voda.',
      high: 'Zadrž dech a přitiskni se ke stěně. Závaly i hlídky přejdou.',
    },
  },
  {
    id: 'zikmund',
    name: 'Zikmund',
    act: 3,
    face: 2,
    role: 'Tavič z Popelavých hutí',
    found: 'Nech mě, ještě není bílé. Cože? Jak dlouho?',
    intro: [
      'Zikmund. Tavič. Ty brýle nejsou na parádu. V železe se člověk dívá do slunce.',
      'Učil jsem kluka poznat podle barvy, kdy je čas odlévat. Snad si to pamatuje.',
    ],
    talks: [
      { lines: ['Oranžová je brzo, bílá je pozdě. Mezi nimi máš asi tak dlouho, jako trvá říct synovi, že je dobrý.', 'Já to vždycky propásl.'] },
      { lines: ['V depu stojí můj lis. Kdo popsal ty zdi okolo, nevím, ale o slitinách něco věděl.'] },
      { lines: ['Dva kovy se nespojí tím, že je k sobě přitlačíš. Musí se oba nejdřív přestat bránit.'] },
      { lines: ['Výpravčí mi nabídl místo u okna. Řekl jsem, že postojím. Taviči si nesedají, dokud se taví.'] },
      { lines: ['Pece prý za celou dobu nevychladly a nikdo neví, kdo přikládá.', 'Já to vím. Má po mně ruce.'] },
    ],
    wish: { text: 'Objev v depu tři tajné recepty. Programy, které k sobě patří.', need: 3, now: (m) => m.recipes.length },
    done: [
      'To není záplata. To je slitina. Přesně takhle jsem to chtěl vidět od kluka.',
      'Vezmi si větší kelímek. A až pojedeš kolem hutí, zablikej. On pozná barvu.',
    ],
    end: 'Kluk odléval a já stál vedle. Přesně mezi oranžovou a bílou. Tentokrát jsem mu to stihl říct.',
    keep: ['v_kelimek', 'v_kelimek2'],
    ride: {
      any: ['Slyšíš ta ložiska? Levé zadní. Do měsíce si sedne.', 'Tahle kolejnice je od nás. Poznám tavbu.', 'Kdo se bojí jisker, nemá si brát vlněný svetr.'],
      elita: 'Ten vepředu je kalený jenom na povrchu. Ťukni a uslyšíš, že je dutý.',
      boss: 'Teď už jen odlít. A nesmí se třást ruka.',
      high: 'Žhneš. Před tím se neutíká, to se musí nechat vychladnout.',
    },
  },
  {
    id: 'bublina',
    name: 'Bublina',
    act: 3,
    face: 14,
    role: 'Ten menší stín',
    found: 'S cizíma nemluvím. A s tebou jo?',
    intro: [
      'Já jsem Bublina. Kvůli té helmě. Dal mi ji ten pán v hlase, aby mi nenateklo do pusy.',
      'Domů trefím sama. Od lékárny je to sedm lamp.',
    ],
    talks: [
      { lines: ['U šesté lampy vždycky zpomalím, aby se na mě počkalo. To je taková naše hra.'] },
      { lines: ['Proč jsou pořád tři? Ve tři už mám být dávno v posteli.'] },
      { lines: ['Ten pán v hlase pořád něco počítal. Dokola a dokola, a u jednoho čísla se vždycky zasekl.', 'Já myslím, že jsem to číslo byla já.'] },
      { lines: ['Nakreslila jsem jízdní řád. Tady je vlak, tady jsi ty a tady je ráno.', 'Ráno je jenom napůl. Došla mi žlutá.'] },
      { lines: ['Když jdu za tebou, tak se nebojím. Ale nechoď moc rychle. Mám kratší stín.'] },
    ],
    wish: { text: 'Rozsviť Obvod stínů. Je tam sedm lamp. Stačila by mi i ta šestá.', need: 1, now: lit('stiny') },
    done: [
      'Svítí všech sedm! A u té šesté někdo stojí a nejde dál.',
      'Čeká. Já to vidím. Čeká se na mě!',
      'Tohle je pro tebe. Lodička. Nakreslila jsem na ni tebe, ale moc se to nepovedlo, protože nevím, jak vypadáš.',
    ],
    end: 'Sedm lamp. U té šesté jsme šli oba pomalu.',
    keep: ['v_lodicka', 'v_lodicka2'],
    ride: {
      any: ['Kdo první uvidí světlo, vyhrál. Já vidím světlo!', 'Můžu řídit?', 'Napočítala jsem dvanáct kaluží. Do dvou jsem šlápla.'],
      elita: 'Ten pán venku se mračí. Nemá hlad?',
      boss: 'Budu počítat do sta. Vrátíš se do padesáti?',
      high: 'Všichni na tebe koukají. Chceš půjčit helmu?',
    },
  },
]
export const guestBy = (id: string) => guests.find((g) => g.id === id)

/** People without a name wake up too, once everybody else has been brought out. */
export const strangers = ['Ještě chvilku. Zdálo se mi o ránu.', 'Mám jízdenku. Fakt. Někde.', 'Kde to jsme? Ne, neříkej. Hlavně že jedeme.', 'Dobré ráno. Je ráno?']

/** Overheard on the platform. Everybody named has to be there already. */
export const overheard: { id: string; who: string[]; when?: (m: Meta) => boolean; lines: [string, string][] }[] = [
  { id: 'film', who: ['rytir', 'nina'], lines: [['rytir', 'Ty hraješ kosmonautku?'], ['nina', 'Já jsem kosmonautka.'], ['rytir', 'Výborně. Zůstaň v tom.']] },
  {
    id: 'padesatka',
    who: ['magda', 'oldrich'],
    when: (m) => !granted(m, 'oldrich'),
    lines: [['magda', 'Vsadím se, že jí dneska neřekneš ani dobrý večer.'], ['oldrich', 'O kolik?'], ['magda', 'O padesátku.'], ['oldrich', 'To radši zaplatím.']],
  },
  { id: 'lampicka', who: ['bublina', 'evzen'], lines: [['bublina', 'Proč máš v oku lampičku?'], ['evzen', 'Abych viděl, co je rozbité.'], ['bublina', 'A co je rozbité?'], ['evzen', 'Zatím všechno kolem hodin.']] },
  { id: 'kmin', who: ['bedrich', 'dominik'], lines: [['bedrich', 'Cítím pomeranč.'], ['dominik', 'Nesahat.'], ['bedrich', 'Devět let cítím jenom kmín. Nech mě aspoň čichat.']] },
  {
    id: 'kdojsem',
    who: ['vlasta', 'rytir'],
    when: (m) => !granted(m, 'vlasta') && !granted(m, 'rytir'),
    lines: [['vlasta', 'Taky nevíš, kdo jsi?'], ['rytir', 'Třetí zleva.'], ['vlasta', 'To je víc, než mám já.']],
  },
  { id: 'uhli', who: ['zikmund', 'bedrich'], lines: [['zikmund', 'To uhlí bylo od vás?'], ['bedrich', 'A to železo od vás?'], ['zikmund', 'Tak to jsme si vlastně celou dobu dopisovali.']] },
  { id: 'helmy', who: ['nina', 'bublina'], lines: [['nina', 'Hezká helma.'], ['bublina', 'Tvoje má víc čudlíků.'], ['nina', 'Ale z tvojí je líp vidět.']] },
  { id: 'koleje', who: ['oldrich', 'zikmund'], lines: [['oldrich', 'Ty vaše koleje drncají.'], ['zikmund', 'Kolej nedrncá. Drncá řidič.']] },
  { id: 'kolikje', who: ['magda', 'evzen'], lines: [['magda', 'Kolik je?'], ['evzen', 'Tři.'], ['magda', 'Vsaď se.'], ['evzen', 'S tebou ne.']] },
  { id: 'ctvrtka', who: ['dominik', 'bublina'], lines: [['dominik', 'Dáš si půlku pomeranče?'], ['bublina', 'Od cizích nesmím.'], ['dominik', 'To je správně.'], ['bublina', 'A čtvrtku?']] },
  { id: 'jeste', who: ['vlasta', 'oldrich'], when: (m) => granted(m, 'vlasta'), lines: [['vlasta', 'Vlasta.'], ['oldrich', 'Těší mě, Vlasto.'], ['vlasta', 'Ještě jednou, prosím.']] },
  { id: 'najeto', who: ['nina', 'oldrich'], lines: [['nina', 'Kolik máš nalétáno?'], ['oldrich', 'Nalétáno? Najeto. Třiadvacet let a jednu noc.'], ['nina', 'Tu jednu noc mám taky.']] },
  { id: 'recept', who: ['magda', 'dominik'], lines: [['magda', 'S těmi cigaretami bych přestala.'], ['dominik', 'Mám poslední.'], ['magda', 'Devět let poslední?'], ['dominik', 'Pevná vůle.']] },
  { id: 'smena', who: ['bedrich', 'nina'], lines: [['bedrich', 'Jaké to tam nahoře je?'], ['nina', 'Tma, ticho, konzervy. A dole?'], ['bedrich', 'Tma, ticho, konzervy.']] },
]
