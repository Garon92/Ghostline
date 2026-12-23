import type { Meta } from '../core/meta.ts'
import type { Who } from '../core/types.ts'
import type { Style } from './hackers.ts'

// The conversations of the night. The conductor at the turnstile remembers every ride,
// gives practical advice about whoever stopped the last one and slowly tells what
// happened at 2:59. The player is never addressed with a gender.

export interface Talk {
  id: string
  when: (m: Meta, who: Who) => boolean
  lines: string[]
}

const lost = (m: Meta) => !!m.last && !m.last.won
const lit = (n: number) => (m: Meta) => m.lit.length >= n

/** Told once, the first one which fits wins. */
export const talks: Talk[] = [
  {
    id: 'prvni',
    when: (m) => !m.rides,
    lines: [
      'Lístek, prosím.',
      'Žádný nemáš? Tak to jsme na tom stejně. Vezmi si něco ze ztrát a nálezů, ať nejedeš s prázdnou.',
      'A jsou tři hodiny ráno. Zeptej se mě příště znovu.',
    ],
  },
  {
    id: 'minuta',
    when: (m) => m.endings.includes('minuta'),
    lines: [
      'Tři hodiny a jedna minuta. Budu si na to muset zvyknout.',
      'Pořád jezdíš? Dobře děláš. Teď už se aspoň dá někam dojet.',
      'Já dnes končím dřív. Někdo na mě čeká u lékárny.',
    ],
  },
  {
    id: 'svetla29',
    when: lit(29),
    lines: [
      'Podívej se z okna. Svítí celé město.',
      'Až budeš za poslední lampou, neptej se ho, kam dál. Jen si sedni na svoje místo.',
      'Je to to u okna. Vždycky bylo volné.',
    ],
  },
  {
    id: 'vitez',
    when: (m) => m.wins === 1 && !!m.last?.won,
    lines: [
      'Tak přece. Až za poslední lampu.',
      'A přesto stojíš zase tady, se mnou, ve tři hodiny ráno.',
      'Nezlobím se. Jenom jsem doufala, že mi odtamtud někoho přivezeš.',
    ],
  },
  {
    id: 'koi-sama',
    when: (m, who) => who === 'koi' && !m.told.includes('koi'),
    lines: [
      'Ty budeš Koi. Poznala jsem tě po té aviváži.',
      'Kdo jel minule, nechal ti ve voze volné místo. Klidně se střídejte, já to nikomu neřeknu.',
      'Nastupte. Je tři hodiny. Ano, minule byly taky.',
    ],
  },
  {
    id: 'koi',
    when: (m, who) => m.rides >= 1 && m.chars.includes('koi') && who !== 'koi' && !m.told.includes('koi-sama'),
    lines: [
      'Nastupte. Je tři hodiny. Ano, minule byly taky.',
      'Ptala se tu po tobě jedna v masce. Říká si Koi a voní po aviváži.',
      'Pustila jsem ji na nástupiště. Můžete se střídat.',
    ],
  },
  {
    id: 'pantherka-sama',
    when: (m, who) => who === 'panther' && !m.told.includes('pantherka'),
    lines: [
      'Panther. Zblízka působíš menší než na konečné linky A.',
      'Takže teď jedeš s námi a na konci chvíli nikdo nečeká. Dobře. Ale turniketem se prochází skrz, ne vrchem.',
    ],
  },
  {
    id: 'pantherka',
    when: (m, who) => m.chars.includes('panther') && who !== 'panther' && !m.told.includes('pantherka-sama'),
    lines: [
      'Ze střech slezla Panther. Tvrdí, že konečná linky A teď chvíli nikomu nepatří.',
      'Prý s tebou radši pojede, než aby na tebe čekala. Prošla mi turniketem vrchem.',
    ],
  },
  {
    id: 'echo-samo',
    when: (m, who) => who === 'echo' && !m.told.includes('echo'),
    lines: [
      'Kazeťák, co si koupil lístek. To tu ještě nebylo.',
      'Říkáš si Echo, viď. Máš v sobě každého, kdo tu noc zavolal o pomoc.',
      'Přetoč to na 2:59. Slyšíš? Jeden hlas tam chybí. Zrovna ten, se kterým se ve voze střídáš.',
    ],
  },
  {
    id: 'echo',
    when: (m, who) => m.chars.includes('echo') && who !== 'echo' && !m.told.includes('echo-samo'),
    lines: [
      'Na lavičce zůstal kazeťák. Mluví.',
      'Říká si Echo. Pamatuje si každého, kdo tu noc zavolal o pomoc. A tebe zná po hlase.',
      'Zvláštní. Podle mých papírů od tebe tu noc žádný hovor nepřišel. Jen se ti nikdo nedovolal.',
    ],
  },
  {
    id: 'svetla1',
    when: lit(1),
    lines: [
      'Vidíš to okno? Devět let tam byla tma.',
      'Tak ono to jde. Stačí si vzpomenout.',
    ],
  },
  {
    id: 'svetla3',
    when: lit(3),
    lines: [
      'Každá čtvrť, kterou rozsvítíš, řekne jednu větu.',
      'Poslouchám je všechny. Mezi vlaky není moc co na práci.',
    ],
  },
  {
    id: 'svetla5',
    when: lit(5),
    lines: [
      'Říkají tomu Výpadek. Já u toho byla.',
      'Nejdřív zhasla přehrada. Pak čtvrť po čtvrti odspoda nahoru, jako když někdo jde po schodech a vypíná.',
    ],
  },
  {
    id: 'rukavice',
    when: (m) => m.rides >= 6,
    lines: [
      'Proč tu stojím? Čekám na spoj.',
      'Stávala jsem u lékárny v Dolní smyčce. Každý večer jel kolem a já mu mávala. Jednou mi u něj ve voze zůstala rukavice. Modrá.',
      'Vrátím se pro ni, až pojede.',
    ],
  },
  {
    id: 'svetla8',
    when: lit(8),
    lines: [
      'Tehdy tu býval dispečink. Jeden hlas na všech nástupištích.',
      'Výpravčí. Nikdy ho nikdo neslyšel zvýšit hlas. Ani tu noc.',
    ],
  },
  {
    id: 'smycka',
    when: (m) => m.lit.includes('smycka') && m.told.includes('rukavice'),
    lines: [
      'Ve Smyčce se svítí. A řidič? Říkal něco?',
      'Že už mu nemávám.',
      'Tak to musím napravit.',
    ],
  },
  {
    id: 'svetla11',
    when: lit(11),
    lines: [
      'Voda šla rychleji než vlaky. Výpravčí měl jednu minutu a spočítal si, koho stihne.',
      'Pak to spočítal znovu. A znovu. Vycházelo mu pořád totéž.',
    ],
  },
  {
    id: 'svetla14',
    when: lit(14),
    lines: [
      'Koho nestihl odvézt, toho si zapsal. Hlas, tvář, zastávku.',
      'A pak nás posadil do vlaku, který nikdy nedojede. Říká tomu záchrana.',
      'Ano. Nás.',
    ],
  },
  {
    id: 'svetla17',
    when: lit(17),
    lines: [
      'Chceš vědět, proč jsou pořád tři?',
      'Protože ve tři nula jedna už by bylo pozdě. Tak ji prostě nepustil dál.',
    ],
  },
  {
    id: 'svetla20',
    when: lit(20),
    lines: [
      'Ve 2:59 se mu někdo dostal do sítě. Zvenčí, z domácí linky. Celý dispečink na vteřinu zatuhl.',
      'V té vteřině se zastavily hodiny. Nikdy neřekl, kdo to byl.',
      'Proč se tak díváš?',
    ],
  },
  {
    id: 'svetla23',
    when: lit(23),
    lines: [
      'V jízdním řádu chybí jedno jméno. Jedno místo je celou dobu prázdné.',
      'Výpravčí ho nechává volné. Každou noc vyhlásí odjezd a každou noc čeká, jestli si někdo sedne.',
    ],
  },
  {
    id: 'svetla26',
    when: lit(26),
    lines: [
      'Já vím, kdo mu tehdy vlezl do sítě. Vím to od první noci.',
      'Myslíš si, že město zhaslo kvůli tobě. Ne. Zhaslo kvůli vodě.',
      'Kvůli tobě se zastavily hodiny. A než se zastavily, neměl šanci nikdo z nás.',
    ],
  },
  {
    id: 'svetla28',
    when: lit(28),
    lines: [
      'Zbývá poslední okno.',
      'Já se bojím taky. Ale devět let ve tři ráno je dost dlouhá noc.',
    ],
  },
  {
    id: 'vystoupit',
    when: (m) => m.endings.includes('vystoupit') && !m.endings.includes('minuta'),
    lines: [
      'Říkala jsem si, že když vystoupíš, budeš mít pokoj.',
      'Jenže spoj, kterému chybí cestující, se vrací. To je v přepravním řádu. Paragraf jedna.',
    ],
  },
  {
    id: 'zustat',
    when: (m) => m.endings.includes('zustat') && !m.endings.includes('minuta'),
    lines: [
      'Tu čepici sundej. Nesluší ti.',
      'Teď už víš, jak to vypadalo z jeho strany. A pořád mu to vychází stejně, viď.',
    ],
  },
  {
    id: 'prodat',
    when: (m) => m.endings.includes('prodat') && !m.endings.includes('minuta'),
    lines: [
      'V automatu se dají koupit minuty. Tři za padesátku. To bude tvoje práce.',
      'Kupují si je lidi, co chtějí ještě jednou dovolat domů. Nevím, jestli ti mám vynadat, nebo poděkovat.',
    ],
  },
  {
    id: 'posledni',
    when: (m) => lost(m) && m.last!.act === 3,
    lines: [
      'Červená zóna. Tak daleko se odsud dostane málokdo.',
      'Příště už budeš vědět, že tam voda a pece berou stopu i těm, na které nikdo nezaútočí.',
    ],
  },
  {
    id: 'vyluka',
    when: (m) => Object.values(m.hard).some((n) => n >= 1),
    lines: [
      'Na trati je výluka. Dá se jet i tak, jen to bude drncat.',
      'Kdo dojede s výlukou, dostane těžší. Nevím, kdo tohle pravidlo vymyslel, ale poznám ho podle smyslu pro humor.',
    ],
  },
  {
    id: 'jizda10',
    when: (m) => m.rides >= 10,
    lines: [
      'Desátá jízda. Kdybych měla věrnostní kartičku, dostaneš razítko.',
      'Vlastně mám kleště. Ukaž.',
    ],
  },
  {
    id: 'jizda25',
    when: (m) => m.rides >= 25,
    lines: [
      'Pětadvacet jízd. Ty už tu jezdíš častěji než služební vůz.',
      'Uklízečka ti nechala na sedadle deku. Nikdo jiný ji nedostal.',
    ],
  },
  {
    id: 'jizda50',
    when: (m) => m.rides >= 50,
    lines: ['Padesát. Přestala jsem ti cvakat lístek a začala jsem ti držet místo.'],
  },
]

/** Advice about whoever ended the last ride. The key is the name shown as the killer. */
export const advice: Record<string, string[]> = {
  Hlídka: [
    'Hlídka? Ta chodí pořád stejně. Dva tahy jde, třetí stojí a střílí. Stačí počítat.',
    'Hlídka dostřelí na dva uzly. Na třetí už si netroufne.',
  ],
  Ohař: [
    'Ohař doběhne na dva uzly a kousne třetí. Uteč o čtyři, nebo ho přivítej krytím.',
    'Psa utahá jen kruh. Nech ho běhat dokola a střílej, když je vedle.',
  ],
  Siréna: ['Sirény se nemusíš bát. Boj se toho, koho zavolá. Umlč ji první, nebo ji nebuď.'],
  Zrcadlo: ['Do Zrcadla se nebuší. Vir ani past ti nevrátí, na úder má paměť.'],
  Zaměřovač: [
    'Zaměřovač pálí tam, kde stojíš teď. Ne tam, kde budeš. Uhni o uzel a trefí prázdno.',
    'Dvakrát vystřelí, potom nabíjí. V tom třetím tahu je z něj jen drahá lampa.',
  ],
  Kat: ['Kat se nejdřív napřáhne. To je celý tah na to být o dva uzly dál.'],
  Pavouk: ['Pavučina bolí jen toho, kdo spěchá. Obejdi ji. Nebo zaplať takt a běž.'],
  Množitel: ['Množitele nech na potom a budeš mít Úlomky všude. Vždycky začni u něj.'],
  Úlomek: ['Tebe dostal Úlomek? Nikomu to neřeknu. Ale až jich bude příště víc, vezmi to plošně.'],
  Opravář: ['Dokud stojí Opravář, bojuješ se všemi dvakrát.'],
  Štítonoš: ['Štítonoš se kryje každý druhý tah. V tom tahu do něj nebuš. Vir pancíř nezajímá.'],
  Parazit: ['Parazit skoro nebolí. Bolí až to, co ti pak nepřijde do ruky.'],
  Stín: [
    'Když se vedle tebe objeví Stín, neptej se ho na nic a odejdi.',
    'Stín udeří až tah potom, co se ukáže. Buď pryč, nebo buď rychlejší.',
  ],
  Zámečník: ['Zámečník zavírá cestu, po které chceš jít. Mysli na dvě naráz.'],
  Beran: ['Beran tlačí ke vstupu. Postav se tak, aby za tebou nebylo nic, co ti ublíží.'],
  Pěšec: ['Pěšce nenechávej dojít na tvou stranu. Potom už to není pěšec.'],
  Věž: ['Věž vidí celou řadu. Ob řadu vedle nevidí nic.'],
  Cestující: ['Ti lidé ti nechtějí ublížit. Jen nechtějí jet sami.'],
  Teplo: ['Teplo je tvoje vlastní práce. Krytí na něj nestačí, chce to chladit včas.'],
  Voda: ['Voda stoupá od vstupu. Kdo se vrací, namočí se.'],
  Panther: ['Panther skáče dál než ty. Nesnaž se jí utéct. Snaž se stát tam, kam nedoskočí.'],
  Regent: ['Regent píchá špendlíky tam, kde už tvoje noha byla. Choď pořád někudy jinudy.'],
  Nyx: ['Nyx zhasíná dopředu. Stůj tam, kde se zrovna svítí, a měj kam ustoupit.'],
  Rook: ['Rook hraje po řadách. Pěšce ber hned, věž obcházej.'],
  Výpravčí: [
    'Vlak se hlásí tah předem. Stůj v jiné řadě a pošli do té jeho kohokoli jiného.',
    'Výpravčí ti nechce ublížit. Chce jen, aby to jedno místo přestalo být prázdné. To je na něm to nejhorší.',
  ],
}
/** Advice about hackers follows their style. */
export const styleAdvice: Record<Style, string> = {
  Těžař: 'Těžař roste. Každý třetí tah je horší než předchozí, tak ho nenech pracovat.',
  Kurýr: 'Kurýr ti chce vybrat data před nosem. Nech ho běžet pro ně a počkej si na zpáteční cestě.',
  Lovec: 'Lovec nejdřív zaměří a pak běží. Z mířidel uhni hned a klacek si nech na doběh.',
  Strážce: 'Strážce má pancíř, co přes noc nezmizí. Buď vir, nebo hodně malých ran najednou.',
  Makléř: 'Makléř krade z kapes. Jemu ber peníze ty, ne on tobě.',
  Stín: 'Tenhle Stín neumí čekat. Hned jak se objeví, bije. Měj krytí dřív, než ho uvidíš.',
  Archivář: 'Archivář kouká, čím tah končíš. Skonči trikem a dostane jen čas na papírování.',
  Duelant: 'S Duelantem se střídáš. Když se kryje, ruce pryč. Když vypadne, je otevřený.',
}
/** Lines without any condition, one after another. */
export const chatter: string[][] = [
  ['Nastupte. Je tři hodiny.'],
  ['Zase louže. Kde vy všichni pořád berete ten déšť?'],
  ['Neopírej se o dveře. Tady se občas otevřou i mezi stanicemi.'],
  ['V posledním voze někdo zapomněl deštník. Devět let ho nosím na ztráty a devět let je ráno zpátky.'],
  ['Hlášení si nevšímej. Hlásí stanici, která není na mapě, a pak ji zase odvolá.'],
  ['Dneska je klid. To mi řekli i předtím.'],
  ['Jestli potkáš v tunelu někoho s lucernou, pozdrav. Odpoví jen slušným lidem.'],
  ['Automat na kávu mluví. Kávu nedává. Ale umí poslouchat.'],
  ['Kdo má dneska službu na lince C? Nikdo. Proto je tam tak rušno.'],
  ['Držím ti dveře. Dlouho to ale nevydržím, je to těžký vlak.'],
  ['Slyšela jsem, že na trhu mají skripty za polovic. Lžou. Ale smlouvat se dá.'],
  ['Všimni si, jak voní nástupiště, když se blíží souprava. Jako déšť a horké železo.'],
  ['Kdyby ti někdo nabízel zpáteční jízdenku, neber ji. Zpátky jezdíš zadarmo.'],
  ['Jedna paní tu hledala vlak na letiště. Poslala jsem ji domů. Řekla, že doma je právě to letiště.'],
]

/** The same, but only for whoever stands in front of her. */
export const chatterFor: Record<Who, string[][]> = {
  zero: [
    ['Kamera tě zase nevidí. Já ano, tak nic nezkoušej.'],
    ['Pod kapucí nikdo. Aspoň podle papírů. Jedna jízda pro nikoho, prosím.'],
    ['Ta tvoje vrátka mi drnčí celou noc. Zavírej je za sebou.'],
  ],
  koi: [
    ['Co máš v té lahvi? Vlastně neříkej. Hlavně ať to neteče na sedačky.'],
    ['Po tvojí minulé jízdě kýchal celý vůz. I ten prázdný.'],
    ['Voní to po aviváži. Takže bude zase pršet něco, co se nemá pít.'],
  ],
  panther: [
    ['Boty máš zase od střešní krytiny. Tady se nezametá každý den.'],
    ['Kam spěcháš? Jsou tři. Tři stihneš vždycky.'],
    ['Dneska spodem? Děkuju. Turniket si toho váží.'],
  ],
  echo: [
    ['Slyšela jsem tě už minule. A pak ještě jednou, o vteřinu později.'],
    ['Nahráváš si mě? Tak ať je slyšet i ten vlak.'],
    ['Mluv potichu. Vzadu spí někdo, koho máš na pásce.'],
  ],
}

export interface Line {
  who: string
  text: string
}
/** Picks what the conductor says before this ride and marks it as told. */
export function greet(m: Meta, who: Who, styleOf: (name: string) => Style | undefined): string[] {
  const t = talks.find((x) => !m.told.includes(x.id) && x.when(m, who))
  if (t) {
    m.told.push(t.id)
    return t.lines
  }
  const killer = m.last && !m.last.won ? m.last.killer : undefined
  if (killer) {
    const pool = advice[killer] ?? (styleOf(killer) ? [styleAdvice[styleOf(killer)!]] : [])
    const next = pool.findIndex((_x, i) => !m.told.includes('rada:' + killer + i))
    if (next >= 0) {
      m.told.push('rada:' + killer + next)
      const out = [pool[next]]
      if (styleOf(killer) && m.nemesis === killer)
        out.push(`${killer} se tu chlubil, že tě má. Čeká na některé z příštích stanic. Vyřiď tam pozdrav i ode mě.`)
      return out
    }
  }
  const list = m.rides % 2 ? chatterFor[who] : chatter
  return list[((m.rides >> 1) + m.told.length) % list.length]
}

// ---------------------------------------------------------------- announcements

/** What the dispatcher says when a line starts: A, B, C and everything behind them. */
export const departures = [
  'Ukončete prosím výstup a\u00a0nástup, dveře se zavírají.',
  'Linka B. Prosíme, nemluvte s\u00a0nikým, koho vidíte poprvé podruhé.',
  'Linka C. Dál jedou jen ti, kdo nemají kde přestoupit.',
  'Tahle linka v\u00a0jízdním řádu není. A\u00a0to ho píšu já.',
]
export const announcements = [
  'Vystupujte prosím, jen pokud máte kam.',
  'Upozorňujeme cestující, že slunce má zpoždění devět let.',
  'Kdo zpozoruje závadu, ať ji pozoruje dál.',
  'Nezapomeňte si ve voze osobní věci. Ztráty a\u00a0nálezy jsou plné.',
  'Spojení s\u00a0povrchem dnes nejede. Náhradní doprava nebyla zavedena.',
  'Nedotýkejte se prosím oken. Někdo se jich dotýká z\u00a0druhé strany.',
  'Je tři hodiny. Přesný čas vám poskytl dispečink.',
  'Jízdenka platí, dokud se nevzbudíte.',
  'Vlak zastavuje ve všech stanicích kromě té vaší.',
  'Děti do šesti let a\u00a0vzpomínky cestují zdarma.',
  'Pokud uvidíte sebe na protějším nástupišti, nemávejte.',
  'Uvolněte prosím místo těm, kdo jedou déle než vy.',
  'Nahlaste každý opuštěný stín. Nedívejte se do něj.',
  'Omlouváme se za klidnou jízdu. Už na tom pracujeme.',
]

// ---------------------------------------------------------------- hackers

export const wins: Record<Style, string[]> = {
  Těžař: ['Tvoje stopa mi teď vyhřeje celý sklep.', 'Díky za proud. Zítra zase.'],
  Kurýr: ['Zásilka doručena. Tebou.', 'Příjemce zastižen. Podpis netřeba.'],
  Lovec: ['Ještě teplá stopa. Mám rád čerstvou práci.', 'Dalo se to slyšet přes tři ulice.'],
  Strážce: ['Dveře se zavírají. Z téhle strany kliku nehledej.', 'Průkaz si nech. Platil jen směrem dovnitř.'],
  Makléř: ['Uzavřeno. Poplatek jsem si vzal předem.', 'Tvoje chyba šla dneska o tři body nahoru.'],
  Stín: ['Tma tě prodala. Já jen stál opodál.', 'Teď zhasnu i to poslední okno.'],
  Archivář: ['Zapsáno. Strana sedm, dole.', 'Tvůj konec už tu jednou mám. Liší se jen datem.'],
  Duelant: ['Dobrý souboj. Fotku si nechám.', 'Poklona. A příště s větší pauzou před výpadem.'],
}
export const falls: Record<Style, string[]> = {
  Těžař: ['Pojistky. Zase pojistky.', 'Sklep zhasl. Nech mi aspoň větrák.', 'Dobře. Beru si dva dny volna od elektřiny.'],
  Kurýr: ['Zásilka se vrací odesílateli.', 'Vyřiď jim, že nikdo nebyl doma.', 'Tohle doručovat nebudu.'],
  Lovec: ['Minul jsem. To se mi nestává na druhé straně města.', 'Tvoje. Dneska.', 'Zapamatuju si, jak dýcháš.'],
  Strážce: ['Projdi. Nikoho jsem neviděl.', 'Klíče jsou na háčku. Stejně nic neodemykají.', 'Směna skončila.'],
  Makléř: ['Tak to odepíšeme.', 'Podepíšu ztrátu a zmizím z kanceláře.', 'Dobrý obchod. Škoda že můj.'],
  Stín: ['Rozsviť, ať vidím, kdo to byl.', 'Příště přijdu z druhé strany.', 'Tma tě dneska má radši.'],
  Archivář: ['Tuhle stránku vytrhnu.', 'Záznam opraven. Prohrál jsem.', 'Zajímavé. Tohle v kartotéce nebylo.'],
  Duelant: ['Zásah. Uznávám.', 'Krásný rytmus. Od koho ho máš?', 'Sundám si jednu fotku ze stěny.'],
}

/** The same words in the network and on the platform after it. */
export const lastWords = (run: { seed: number; at: number }, style: Style) => falls[style][(run.seed + run.at) % 3]

// ---------------------------------------------------------------- end stations

export interface BossTalk {
  title: string
  /** One line for the moment after the last blow. */
  gone: string
  intro: string[]
  win: string[]
  fall: string[]
}
/** The line changes with every meeting. */
export const bosses: Record<string, BossTalk> = {
  panther: {
    title: 'Paní střech',
    gone: 'Panther seskočila na vedlejší střechu a neohlédla se.',
    intro: [
      'Na téhle střeše nikdo nekončí. Buď skočíš, nebo spadneš.',
      'Zase ty. Dneska ti dám náskok jeden komín.',
      'Už tě poznám podle toho, na kterou nohu dopadáš.',
    ],
    win: ['Měkké boty nestačí. Musíš mít kam skočit.', 'Dole prší. Dávej pozor na hlavu.'],
    fall: ['Dobře. Tu římsu ti nechám.', 'Pěkný skok. Zapůjčím si ho.'],
  },
  regent: {
    title: 'Ten, kdo má plán',
    gone: 'Regent skládá plán. Tahle ulice v něm nebyla.',
    intro: [
      'Na plánu mi chyběl jeden špendlík. Teď už vím, kam ho píchnout.',
      'Minule ti chyběly dva bloky. Mám je zakreslené.',
      'Celé město znám zpaměti. A tebe už skoro taky.',
    ],
    win: ['Přesně tady jsem to čekal.', 'Špendlík drží. Plán sedí.'],
    fall: ['Tuhle uličku tu nemám. Odkud se vzala?', 'Budu to muset celé překreslit.'],
  },
  nyx: {
    title: 'Mezi lampou a úsvitem',
    gone: 'Nyx odešla se tmou. Lampy na nástupišti chytají jedna po druhé.',
    intro: [
      'Lampy už zhasly a ráno se ještě nerozhodlo. Tahle chvíle je moje.',
      'Zhasnu a budeš mi věřit po hlase. Nebo ne.',
      'Pojď blíž. Ve tmě jsou všichni stejně daleko.',
    ],
    win: ['Vidíš? Nic nevidíš.', 'Neboj se. Ráno sem stejně nechodí.'],
    fall: ['Rozsvítilo se. To se tu nestává.', 'Tak dobře. Jednu lampu nechám svítit.'],
  },
  rook: {
    title: 'Půdorysy na šachovnici',
    gone: 'Rook položil krále na bok. Domy stojí dál.',
    intro: [
      'Bílý začíná. Na tebe zbyla černá.',
      'Mezitím jsem postavil dva bloky. Stojí ti v cestě.',
      'Znám tvoje zahájení. Dneska obětuju dva pěšce navíc.',
    ],
    win: ['Mat ve třetím patře.', 'Věž bere. Další, prosím.'],
    fall: ['Nabízím remízu. Ne? Taky dobře.', 'Král padá. Domy stojí dál.'],
  },
  vypravci: {
    title: 'Hlas na všech nástupištích',
    gone: 'Rozhlas zapraskal a zmlkl. Poprvé za devět let.',
    intro: [
      'Vážení cestující, spoj do stanice Konec signálu je připraven. Jedno místo je stále volné.',
      'Vaše místo je u okna. Prosím, posaďte se. Všichni už čekají.',
      'Nechci vám ublížit. Jen potřebuji, aby to jednou sedělo.',
    ],
    win: ['Děkuji, že cestujete s námi. Odjezd ve tři hodiny.', 'Zapsáno. Nastupte, prosím. Je tři hodiny.'],
    fall: ['Rozumím. Dveře se otevírají na obou stranách.', 'Jízdní řád vám nechávám na stole.'],
  },
}

// ---------------------------------------------------------------- endings

export interface Ending {
  id: string
  name: string
  choice: string
  hint: string
  text: string[]
  last: string
}
export const endings: Ending[] = [
  {
    id: 'vystoupit',
    name: 'Vystoupit',
    choice: 'Vystoupit z vlaku',
    hint: 'Dveře jsou otevřené. Za poslední lampou začíná obyčejná silnice.',
    text: [
      'Vystoupíš na štěrk. Vlak za tebou stojí s rozsvícenými okny a nikdo v něm se neotočí.',
      'Silnice voní deštěm. V kapse máš klíče od bytu, který už nestojí, a stejně víš, kudy se k němu jde.',
      'Ráno skoro přijde. Vidíš na obzoru tu světlejší čáru, kterou má noc předtím, než povolí.',
      'Pak se za zády ozve hlášení. Jedno místo je stále volné.',
    ],
    last: 'Nastupte. Je tři hodiny.',
  },
  {
    id: 'zustat',
    name: 'Jet dál',
    choice: 'Nasadit si čepici výpravčího',
    hint: 'Někdo ten vlak řídit musí. Pult je ještě teplý.',
    text: [
      'Čepice je trochu velká. Pod ní je slyšet všechno: každý vůz, každé dveře, každé „kde jsi“.',
      'Vidíš celou síť najednou a taky vodu, jak jde ulicemi. Máš jednu minutu a dvacet devět čtvrtí.',
      'Spočítáš si, koho stihneš. Pak to spočítáš znovu.',
      'Vychází ti totéž, co jemu.',
    ],
    last: 'Zvedneš mikrofon. Je tři hodiny.',
  },
  {
    id: 'prodat',
    name: 'Prodat jízdní řád',
    choice: 'Vzít jízdní řád na trh',
    hint: 'Za poslední minutu tohohle města zaplatí kdokoli cokoli.',
    text: [
      'Na trhu ho rozstříhají na vteřiny. Každá má svou cenu a kupce, který se neptá, čí byla.',
      'Někdo si koupí polibek z kabiny promítače. Někdo cibulku ze dvanácti pater. Někdo zvonění u pece.',
      'Ráno má kapsy plné peněz celé město. Jen si nikdo nevybavuje, za co je dostal.',
      'Když doma vysypeš svůj díl na stůl, je mezi mincemi žeton. Na konečnou.',
    ],
    last: 'Hodí se. Je tři hodiny.',
  },
  {
    id: 'minuta',
    name: '3:01',
    choice: 'Sednout si na svoje místo',
    hint: 'Je u okna. Devět let na něm nikdo neseděl.',
    text: [
      'Sedadlo je studené a hned je tvoje. Za oknem stojí celé město a všude se svítí.',
      'Výpravčí odškrtne poslední jméno. Chvíli se dívá na papír, na kterém už nic nechybí. Pak sundá čepici.',
      'Na hodinách přeskočí ručička. Je to úplně malý zvuk. Slyší ho všichni.',
      'Dveře se otevřou a lidi vystupují: s kufry, s kabáty na splátky, s hrncem polévky. Nikdo nespěchá.',
      'U lékárny v Dolní smyčce zastaví autobus. Řidič má na ruce jednu modrou rukavici. Ta druhá mu mává.',
    ],
    last: 'Jsou tři hodiny a jedna minuta.',
  },
]

// ---------------------------------------------------------------- first dive

/** Koi on the radio. Each step waits until the player has seen or done the thing before it. */
/** The short words are for screens where every line covers a part of the network. */
export const lessons: Record<string, { title: string; text: string; short: string }> = {
  skok: {
    title: 'Skoč na vedlejší uzel',
    text: 'Slyšíš mě? Tady Koi. Jsi uvnitř cizí sítě. Svítící uzly vedle tebe jsou na dosah a první skok v každém tahu je zadarmo.',
    short: 'Svítící uzly jsou na dosah. První skok v tahu je zadarmo.',
  },
  zamer: {
    title: 'Čti, co se chystá',
    text: 'Nad každým ICE vidíš, co udělá, až pustíš tah. Čísla nelžou. U sousedních uzlů je napsané, kolik stopy by tě tam stál konec tahu.',
    short: 'Nad ICE vidíš, co udělá. U uzlů vidíš, kolik stopy by tě tam stál konec tahu.',
  },
  program: {
    title: 'Spusť program',
    text: 'Dole máš programy. Stojí takty a ty máš na tah tři. Štěp zasáhne ICE vedle tebe, Krytí pohltí stopu.',
    short: 'Na tah máš tři takty. Štěp zasáhne ICE vedle tebe, Krytí pohltí stopu.',
  },
  tah: {
    title: 'Pusť tah',
    text: 'Až už nic užitečného nesvedeš, pusť tah. Potom se pohne ICE a ty si lízneš novou ruku. Poplach přitom vždycky o kousek poroste.',
    short: 'Až nic užitečného nesvedeš, pusť tah. Pohne se ICE a lízneš si novou ruku.',
  },
  jadro: {
    title: 'Dostaň se k jádru',
    text: 'Na druhém konci sítě je jádro. Potřebuješ z něj čtyři části a každá stojí takt. Bojovat nemusíš. Stačí být rychlejší.',
    short: 'Potřebuješ z něj čtyři části, každá stojí takt. Bojovat nemusíš.',
  },
  stahni: {
    title: 'Stahuj',
    text: 'To je ono. Tlačítkem Stáhnout z něj vezmeš jednu část za takt.',
    short: 'Tlačítkem Stáhnout vezmeš jednu část za takt.',
  },
  // These come later, each of them once, at the moment when the thing happens for the first time.
  hodiny: {
    title: 'Hlídej si hodiny',
    text: 'Nahoře běží čas. Každý tah z něj ubere minutu a v červeném poli tě síť začne hledat doopravdy. Minuty, které ušetříš, si odneseš na trať.',
    short: 'Každý tah ubere minutu. Co ušetříš, to si odneseš na trať.',
  },
  posila: {
    title: 'Síť volá posilu',
    text: 'Vidíš ten uzel, co bliká? Tam se za chvíli někdo objeví. Můžeš mu zmizet z cesty, nebo vchod zalehnout. To ale bolí.',
    short: 'Na blikajícím uzlu se za chvíli někdo objeví. Zmiz mu z cesty.',
  },
  cara: {
    title: 'Červená je blízko',
    text: 'Za čárou přibývá stopa na konci každého tahu a krytí ji nezastaví. Dodělej, co stihneš, a zmiz.',
    short: 'Za čárou přibývá stopa každý tah a krytí ji nezastaví.',
  },
  sazka: {
    title: 'Vedle cíle je sázka',
    text: 'Není povinná. Když ji ale splníš, než se odpojíš, dostaneš navíc to, co je u ní napsané. Už na mapě vidíš, na co se kde sází.',
    short: 'Není povinná. Když ji splníš, dostaneš navíc, co je u ní napsané.',
  },
  clovek: {
    title: 'Někdo tu spí',
    text: 'Dojdi k němu, za takt ho probuď a doveď ho ke vstupu. Půjde uzel za tebou, tak ho nenechej ICE napospas.',
    short: 'Dojdi k němu, za takt ho probuď a doveď ho ke vstupu.',
  },
  klice: {
    title: 'Jádro je zamčené',
    text: 'Nejdřív najdi dva klíče. Každý sebereš za takt. Pak se klec otevře a jádro vytěžíš jako jindy.',
    short: 'Seber dva klíče, každý za takt. Pak se klec kolem jádra otevře.',
  },
  posel: {
    title: 'Ten s krabicí utíká',
    text: 'Na tebe nesáhne, ale každý tah popoběhne o uzel k východu. Zastav dva. Když ti jeden uteče, síť zpozorní a pošle dalšího.',
    short: 'Každý tah popoběhne o uzel k východu. Zastav dva, než utečou.',
  },
  zpet: {
    title: 'Přehmat jde vrátit',
    text: 'Dokud krok neukázal nic nového, vezmeš ho zpátky tlačítkem u zásobníku. Skoky, krytí, skoro všechno. Jakmile si něco lízneš, platí.',
    short: 'Krok, který neukázal nic nového, vezmeš zpátky tlačítkem u zásobníku.',
  },
  minuty: {
    title: 'Odejdi včas',
    text: 'Cíl máš. Když se odpojíš hned, zbylé minuty jsou tvoje. Koupíš za ně přestup, jiné programy nebo druhé kolo lisu.',
    short: 'Když se odpojíš hned, zbylé minuty jsou tvoje.',
  },
  odpoj: {
    title: 'Odpoj se, nebo riskuj',
    text: 'Máš, co potřebuješ. Můžeš se odpojit, nebo ještě posbírat data kolem. Jen si ohlídej, co ti to udělá se stopou.',
    short: 'Máš, co potřebuješ. Odpoj se, nebo ještě posbírej data.',
  },
  utek: {
    title: 'Když to nejde, uteč',
    text: 'Nemusíš to dohrát. Z každé sítě kromě konečné se dá utéct, jen tu zůstane kořist. Čím víc o tobě síť ví, tím víc stopy to stojí, tak dlouho neváhej.',
    short: 'Utéct můžeš odkudkoli kromě konečné. Čím déle čekáš, tím víc stopy to stojí.',
  },
}
