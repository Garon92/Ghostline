import {
  around,
  blink,
  cool,
  cover,
  draw,
  free,
  gain,
  reach,
  status,
  still,
  wound,
} from './dive.ts'
import { decoy, door, miner } from './cards.ts'
import { isFused } from './fuse.ts'
import { ICE, MODS } from './registry.ts'
import type { Dive, ModDef } from './types.ts'

// `who` limits a module to one character. Modules without hooks are read by the engine or by the ride.
const mods: Record<string, ModDef> = {
  // ---------------------------------------------------------------- the first one of every character
  kapuce: {
    name: 'Kapuce',
    text: 'První zásah v každém ponoru tě mine.',
    lore: 'Pod ní tě nepoznala ani kamera, která zná celé město.',
    rare: 'start',
    who: 'zero',
    icon: 'VenetianMask',
    start: (d) => {
      d.p.minuti++
    },
  },
  respirator: {
    name: 'Respirátor',
    text: 'Všechno ICE začíná každý ponor s Virem 2.',
    lore: 'Filtr z prádelny pod Jasanem. Voní po aviváži.',
    rare: 'start',
    who: 'koi',
    icon: 'Biohazard',
    start: (d) => d.ice.slice().forEach((i) => (i.st.vir = (i.st.vir ?? 0) + 2)),
  },
  podrazky: {
    name: 'Měkké podrážky',
    text: 'Každý skok dá tvému příštímu útoku o 2 větší zásah.',
    lore: 'Na střechách po nich nezůstává nic. Ani otisk, ani kočka.',
    rare: 'start',
    who: 'panther',
    icon: 'Footprints',
    jump: (d) => {
      d.p.rozbeh += 2
    },
  },
  kazetak: {
    name: 'Kazeťák',
    text: 'První dva programy v každém ponoru se přehrají dvakrát.',
    lore: 'Na štítku je tužkou napsáno: nemazat, je na tom máma.',
    rare: 'start',
    who: 'echo',
    icon: 'CassetteTape',
  },

  // ---------------------------------------------------------------- common
  zeton: {
    name: 'Žeton na konečnou',
    text: 'V prvním tahu každého ponoru máš o 1 takt víc.',
    lore: 'Vhoď ho do automatu. Zazní jméno řidiče.',
    rare: 1,
    icon: 'Coins',
    turn: (d) => {
      if (d.turn === 1) gain(d, 1)
    },
  },
  klic404: {
    name: 'Domovní klíč 404',
    text: 'První stažení v každém ponoru nestojí takt.',
    lore: 'Na patře vedou všechny dveře na totéž schodiště.',
    rare: 1,
    icon: 'KeyRound',
    start: (d) => {
      d.mem.klic404 = 0
    },
  },
  vinuti: {
    name: 'Budicí vinutí',
    text: 'Každý ponor začínáš s 9 krytí.',
    lore: 'Na mědi je vidět, kam při povodni dosáhla voda.',
    rare: 1,
    icon: 'Torus',
    start: (d) => cover(d, 9),
  },
  hlas: {
    name: 'Hlas z věže',
    text: 'V prvním tahu každého ponoru lízneš o 2 programy víc.',
    lore: 'Po půlnoci někdo čte pořadí zmizelých ulic.',
    rare: 1,
    icon: 'RadioTower',
    turn: (d) => {
      if (d.turn === 1) draw(d, 2)
    },
  },
  celnik: {
    name: 'Odznak celníka',
    text: 'Za každý splněný ponor +12 $.',
    lore: 'Na rubu je vyrytý čas příštího přílivu.',
    rare: 1,
    icon: 'BadgeCheck',
    win: (d) => {
      d.loot.money += 12
    },
  },
  sluzbab: {
    name: 'Služba B',
    text: 'Po každém splněném ponoru −4 % stopy.',
    lore: 'Zdravotníků bylo dvanáct. Odznaků třináct.',
    rare: 1,
    icon: 'Cross',
    win: (d) => {
      blink(d, 'sluzbab')
      cool(d, 4)
    },
  },
  hutni: {
    name: 'Hutní stráž',
    text: 'Když v jednom tahu zaútočíš třikrát, 7 krytí.',
    lore: 'Páté písmeno na štítku shořelo i s pecí.',
    rare: 1,
    icon: 'Flame',
    card: (d, _n, _c, def) => {
      if (def.type !== 'utok' || d.now.utoky !== 3) return
      blink(d, 'hutni')
      cover(d, 7)
    },
  },
  scena: {
    name: 'Vyřazená scéna',
    text: 'Kdykoli se zamíchá zásobník, 7 krytí.',
    lore: 'Pod hudbou z titulků jsou slyšet kroky v sále.',
    rare: 1,
    icon: 'Clapperboard',
    shuffle: (d) => {
      blink(d, 'scena')
      cover(d, 7)
    },
  },
  polysom: {
    name: 'Polysomnografie',
    text: 'Útok na nepoškozené ICE má zásah o 5 větší.',
    lore: 'Dvacet sedm spáčů promluvilo jediným hlasem.',
    rare: 1,
    icon: 'Activity',
    dmg: (_d, _n, amount, i) => (i.hp >= i.max ? amount + 5 : amount),
  },
  pruzor: {
    name: 'Průzor Sutura',
    text: 'Hackeři a bossové začínají s Trhlinou 3.',
    lore: 'V odlesku jsou dvě věže. Jedna ještě stojí.',
    rare: 1,
    icon: 'ScanEye',
    start: (d) => {
      for (const i of d.ice) if (ICE[i.k].rank) i.st.trhlina = (i.st.trhlina ?? 0) + 3
    },
  },
  schranka13: {
    name: 'Schránka 13',
    text: 'Každá stanice Vysílání ti sníží stopu o 6 %.',
    lore: 'Uvnitř na tebe čeká dopis s dnešním razítkem.',
    rare: 1,
    icon: 'Mailbox',
  },
  drat: {
    name: 'Ostnatý drát',
    text: 'ICE, které tě zasáhne, dostane zásah 4.',
    lore: 'Z plotu kolem domu, který už nikdo nehlídá.',
    rare: 1,
    icon: 'Fence',
    took: (d, _n, _a, by) => {
      if (by) wound(d, by, 4, 'drat')
    },
  },
  mince: {
    name: 'Mince zaniklé čtvrti',
    text: 'Ze stažených dat máš o 50 % víc peněz.',
    lore: 'Automaty ji berou. Lidi už ne.',
    rare: 1,
    icon: 'CircleDollarSign',
  },
  termoska: {
    name: 'Termoska',
    text: 'V útočišti klesne stopa o 10 % navíc.',
    lore: 'Čaj je pořád horký. Uvařili ho před výpadkem.',
    rare: 1,
    icon: 'Coffee',
  },
  sirka: {
    name: 'Poslední sirka',
    text: 'První útok v každém ponoru má zásah o 9 větší.',
    lore: 'V krabičce byla sama. Škrtneš až na konečné.',
    rare: 1,
    icon: 'FlameKindling',
    dmg: (d, _n, amount) => (d.sum.utoky === 0 ? amount + 9 : amount),
  },

  // ---------------------------------------------------------------- uncommon
  myto: {
    name: 'Mýto Eon',
    text: 'Každý čtvrtý skok +1 takt.',
    lore: 'Skener účtuje jen za průjezd směrem z města.',
    rare: 2,
    icon: 'TrafficCone',
    count: 4,
    jump: (d) => {
      d.mem.myto = ((d.mem.myto ?? 0) + 1) % 4
      if (d.mem.myto) return
      blink(d, 'myto')
      gain(d, 1)
    },
  },
  rotor: {
    name: 'Větrný rotor',
    text: 'Když v tahu neskočíš, máš příští tah o 1 takt víc.',
    lore: 'Při západním větru se pod lakem objeví čísla.',
    rare: 2,
    not: 'panther',
    icon: 'Fan',
    end: (d) => {
      if (d.now.skoky) return
      blink(d, 'rotor')
      d.p.takty++
    },
  },
  pokoj31: {
    name: 'Pokoj 31',
    text: 'Každý desátý program se přehraje dvakrát.',
    lore: 'Na druhé straně pásku běží rozhovor pozpátku.',
    rare: 2,
    icon: 'DoorClosed',
    count: 10,
  },
  cernajizda: {
    name: 'Černá jízda',
    text: 'V prvním tahu každého ponoru máš 2 skoky zdarma navíc.',
    lore: 'Cvaknutí kleští tu znělo ještě rok po výluce.',
    rare: 2,
    icon: 'Ticket',
    turn: (d) => {
      if (d.turn === 1) d.skoky += 2
    },
  },
  oko: {
    name: 'Rostlinné oko',
    text: 'Temné uzly tě skryjí úplně, nejen napůl.',
    lore: 'Na vnitřní straně skla stále klíčí semínko.',
    rare: 3,
    icon: 'Leaf',
  },
  dozor: {
    name: 'Požární dozor',
    text: 'První posily v každém ponoru nedorazí.',
    lore: 'Hlídka se vrátila bez stínů.',
    rare: 2,
    icon: 'BellOff',
  },
  srdce: {
    name: 'Srdce čerpadla',
    text: 'Mezi tahy ti zůstane až 10 krytí.',
    lore: 'Čerpalo tři dny poté, co hladina pohltila střechu.',
    rare: 2,
    icon: 'HeartPulse',
  },
  prevoznik: {
    name: 'Převozník',
    text: 'V útočišti si můžeš odpočinout a zároveň vylepšit program.',
    lore: 'Vydán za jednu cestu přes vyschlé zdymadlo.',
    rare: 2,
    icon: 'Ship',
  },
  cocka: {
    name: 'Slepá čočka',
    text: 'Útoky na dálku (2 a víc) mají zásah o 3 větší.',
    lore: 'V hlubokém stínu začne kreslit mapu ulic.',
    rare: 2,
    icon: 'Focus',
    dmg: (_d, _n, amount, _i, far) => (far >= 2 ? amount + 3 : amount),
  },
  roleta: {
    name: 'Roleta č. 7',
    text: 'Na trhu platíš o 25 % míň.',
    lore: 'Poslední obchod v pasáži prodával déšť.',
    rare: 2,
    icon: 'Blinds',
  },
  dvojita: {
    name: 'Dvojitá expozice',
    text: 'Po ponoru si vybíráš ze 4 programů místo ze 3.',
    lore: 'Na jednom políčku jsou dva různé rozhovory u téhož stolu.',
    rare: 2,
    icon: 'GalleryHorizontalEnd',
  },
  kapsa: {
    name: 'Vnitřní kapsa',
    text: 'Uneseš o 2 skripty víc. Hned dostaneš jeden náhodný.',
    lore: 'Švadlena z Jasanu do ní přišila i cizí jméno.',
    rare: 2,
    icon: 'Backpack',
  },
  magnet: {
    name: 'Magnetická rukavice',
    text: 'Data a záznamy stahuješ i ze sousedního uzlu.',
    lore: 'Prsty po ní cinkají ještě druhý den.',
    rare: 2,
    icon: 'Magnet',
  },
  pojistka: {
    name: 'Skleněná pojistka',
    text: 'Jeden zásah ti nikdy nepřidá víc než 16 % stopy.',
    lore: 'Praskla v noc výpadku. Drží dodnes.',
    rare: 2,
    icon: 'ShieldAlert',
    hurt: (_d, _n, amount) => Math.min(16, amount),
  },
  dispecer: {
    name: 'Letový dispečer',
    text: 'Když tě v tahu nic nezasáhne, příští tah lízneš o 1 víc.',
    lore: 'Nepřesměroval jediné letadlo. Nebylo kam.',
    rare: 2,
    icon: 'PlaneTakeoff',
    end: (d) => {
      d.mem.letiste = d.sum.stopa
    },
    turn: (d) => {
      if (d.turn < 2 || d.mem.letiste !== d.sum.stopa) return
      blink(d, 'dispecer')
      draw(d, 1)
    },
  },
  // Characters only.
  petlice: {
    name: 'Petlice z třináctého patra',
    text: 'První průchod vrátky v každém tahu ti lízne 2 programy.',
    lore: 'Dům má dvanáct pater. Klíč od ní nemá nikdo.',
    rare: 2,
    who: 'zero',
    icon: 'DoorOpen',
    jump: (d, _n, _f, _t, byDoor) => {
      if (!byDoor || d.now.vratka !== 1) return
      blink(d, 'petlice')
      draw(d, 2)
    },
  },
  figurina: {
    name: 'Krejčovská figurína',
    text: 'Každý ponor začínáš s klamem vedle sebe. Vydrží 9.',
    lore: 'Má tvoje míry. Objednal ji někdo dávno před tebou.',
    rare: 1,
    who: 'zero',
    icon: 'PersonStanding',
    start: (d) => {
      const spot = around(d, d.pos).find((n) => free(d, n))
      if (spot !== undefined) decoy(d, spot, 9)
    },
  },
  ampule: {
    name: 'Ampule z kliniky',
    text: 'Když ICE padne s Virem, máš příští tah o 1 takt víc. Nejvýš jednou za tah.',
    lore: 'Na štítku je datum spotřeby. Zítřejší.',
    rare: 2,
    who: 'koi',
    icon: 'TestTubeDiagonal',
    kill: (d, _n, i) => {
      if (!i.st.vir || d.mem.ampule === d.turn) return
      d.mem.ampule = d.turn
      blink(d, 'ampule')
      d.p.takty++
    },
  },
  koberec: {
    name: 'Kabelový koberec',
    text: 'Každý ponor začínáš s těžákem na vstupním uzlu i na jednom sousedním.',
    lore: 'Pod ním je teplo jako v obýváku. Bez obýváku.',
    rare: 1,
    who: 'koi',
    icon: 'Cable',
    start: (d) => {
      miner(d, 0)
      const spot = around(d, 0).find((n) => free(d, n))
      if (spot !== undefined) miner(d, spot)
    },
  },
  zvonek: {
    name: 'Obojek se zvonkem',
    text: 'Když zničíš ICE v tahu, ve kterém už máš za sebou skok, 4 krytí.',
    lore: 'Zvonek je vycpaný vatou. Kočka si to přála.',
    rare: 1,
    who: 'panther',
    icon: 'Bell',
    kill: (d) => {
      if (d.now.skoky) cover(d, 4)
    },
  },
  ocas: {
    name: 'Protiváha',
    text: 'Třetí skok v tahu ti dá +1 takt a lízne 1.',
    lore: 'Olovo ve lemu kabátu. Na římse se hodí.',
    rare: 2,
    who: 'panther',
    icon: 'Scale',
    jump: (d) => {
      if (d.now.skoky !== 3) return
      blink(d, 'ocas')
      gain(d, 1)
      draw(d, 1)
    },
  },
  civka: {
    name: 'Zpětná cívka',
    text: 'Kdykoli se program přehraje podruhé, lízni 1. Nejvýš dvakrát za tah.',
    lore: 'Přetáčí se sama. Vždycky zpátky na začátek hovoru.',
    rare: 2,
    who: 'echo',
    icon: 'Rewind',
    turn: (d) => {
      d.mem.civka = 0
    },
    card: (d) => {
      const fresh = Math.min(2, d.now.znovu) - (d.mem.civka ?? 0)
      if (fresh <= 0) return
      d.mem.civka = (d.mem.civka ?? 0) + fresh
      blink(d, 'civka')
      draw(d, fresh)
    },
  },
  mikrofon: {
    name: 'Prasklý mikrofon',
    text: 'Každý ponor začínáš s nahrávkou náhodného programu z balíčku.',
    lore: 'Zachytí i věty, které nakonec nikdo neřekl.',
    rare: 1,
    who: 'echo',
    icon: 'Mic',
    start: (d) => {
      const c = d.draw.find((x) => x.k !== 'ozvena' && x.k !== 'nahravka')
      if (c) d.tape.push([c.k, c.up])
    },
  },

  // ---------------------------------------------------------------- rare
  matrika: {
    name: 'Matrika nula',
    text: 'Jednou za jízdu: místo odhalení klesne tvoje stopa na 70 %.',
    lore: 'Otevírá zásuvku se jmény nenarozených.',
    rare: 3,
    icon: 'Baby',
  },
  klec: {
    name: 'Motor klece',
    text: 'Za každé zničené ICE +1 takt a lízni 1. Nejvýš dvakrát za tah.',
    lore: 'Na samém dně čeká druhý výtah.',
    rare: 3,
    icon: 'Cog',
    kill: (d) => {
      if (d.now.zabito > 2) return
      blink(d, 'klec')
      gain(d, 1)
      draw(d, 1)
    },
  },
  polova: {
    name: 'Pólová smyčka',
    text: 'Každý tah máš o 1 skok zdarma víc.',
    lore: 'Přivedla k zemi poslední družici.',
    rare: 3,
    icon: 'Satellite',
    start: (d) => {
      d.skokyMax++
    },
  },
  rubin: {
    name: 'Rubín ciferníku',
    text: 'Každý čtvrtý tah máš o 2 takty víc.',
    lore: 'Při úderu půlnoci na okamžik zmodrá.',
    rare: 3,
    icon: 'Gem',
    count: 4,
    turn: (d) => {
      d.mem.rubin = d.turn % 4
      if (d.turn % 4) return
      blink(d, 'rubin')
      gain(d, 2)
    },
  },
  klicnam: {
    name: 'Klíč k náměstí',
    text: 'Poražení hackeři ti nechají dva moduly místo jednoho.',
    lore: 'Ze zřícené radnice se vrátil jen tenhle klíč.',
    rare: 3,
    icon: 'KeySquare',
  },
  kompas: {
    name: 'Rozbitý kompas',
    text: 'Každý ponor začínáš s vrátky na vstupu i na uzlu těsně před koncem sítě.',
    lore: 'Neukazuje sever. Ukazuje domů.',
    rare: 3,
    icon: 'Compass',
    start: (d) => {
      if (d.boss) return
      const core = d.nodes.reduce((a, b) => (b.layer > a.layer ? b : a))
      const map = reach(d, core.id)
      const spot = d.nodes
        .filter((n) => free(d, n.id) && map[n.id] >= 1 && map[n.id] <= 2)
        .sort((a, b) => map[a.id] - map[b.id] || a.id - b.id)[0]
      if (!spot) return
      door(d, 0)
      door(d, spot.id)
    },
  },
  portret: {
    name: 'Rodinný portrét',
    text: 'Na začátku každého ponoru Výkon 2.',
    lore: 'Pět lidí u stolu. Šestá židle je odsunutá.',
    rare: 3,
    icon: 'Frame',
    start: (d) => status(d, 'vykon', 2),
  },
  led: {
    name: 'Led z první noci',
    text: 'Na začátku každého ponoru se zmrazí nejbližší ICE.',
    lore: 'V mrazáku vydržel devět let. Uprostřed je bublina.',
    rare: 3,
    icon: 'Snowflake',
    start: (d) => {
      const map = reach(d, d.pos)
      const i = d.ice
        .filter((x) => map[x.node] >= 0)
        .sort((a, b) => map[a.node] - map[b.node])[0]
      if (i) i.st.zmraz = (i.st.zmraz ?? 0) + 1
    },
  },

  // ---------------------------------------------------------------- from the end stations
  horizont: {
    name: 'Horizont',
    text: '+1 takt každý tah. Poplach začíná na 2.',
    lore: 'Úplně poslední záběr z okraje pokrytí.',
    rare: 'boss',
    icon: 'Sunrise',
    start: (d) => {
      d.taktyMax++
      d.poplach += 2
    },
  },
  baterie: {
    name: 'Baterie ze zimy',
    text: '+1 takt každý tah. V útočišti už nejde odpočívat.',
    lore: 'Nabíjí se teplem z ruky. Tvojí.',
    rare: 'boss',
    icon: 'BatteryFull',
    start: (d) => {
      d.taktyMax++
    },
  },
  vodic: {
    name: 'Přímý vodič',
    text: '+1 takt každý tah. Z ponorů už nemáš žádné peníze.',
    lore: 'Vede proud rovnou z trakce. Účet přijde někomu jinému.',
    rare: 'boss',
    icon: 'PlugZap',
    start: (d) => {
      d.taktyMax++
    },
  },
  rem: {
    name: 'Pásmo REM',
    text: 'Programy ti na konci tahu zůstávají v ruce.',
    lore: 'Na konci je třicet vteřin tvého vlastního dechu.',
    rare: 'boss',
    icon: 'Moon',
  },
  jizdenka: {
    name: 'Síťová jízdenka',
    text: 'Třikrát za jízdu můžeš přestoupit na kteroukoli další stanici ve sloupci.',
    lore: 'Platí na všech linkách včetně té, která na mapě není.',
    rare: 'boss',
    icon: 'TicketsPlane',
  },
  kleste: {
    name: 'Revizorské kleště',
    text: 'Smaž z balíčku 3 programy.',
    lore: 'Díra ve tvaru písmene, které už se nepoužívá.',
    rare: 'boss',
    icon: 'Scissors',
  },
  kufr: {
    name: 'Zapomenutý kufr',
    text: 'Najdeš v něm 2 vzácné programy a 90 $.',
    lore: 'Leží ve ztrátách s tvými iniciálami. Tvůj nikdy nebyl.',
    rare: 'boss',
    icon: 'BriefcaseBusiness',
  },
  strojovna: {
    name: 'Strojovna',
    text: 'Vylepši všechny Štěpy a Krytí v balíčku.',
    lore: 'Za plechovými dveřmi pořád někdo maže ložiska.',
    rare: 'boss',
    icon: 'Factory',
  },

  // ---------------------------------------------------------------- from stories
  rukavice: {
    name: 'Modrá rukavice',
    text: 'Každý ponor začínáš s klamem na svém uzlu. Vydrží 9.',
    lore: 'Řidič ji vozil na palubní desce. Teď hřeje tebe.',
    rare: 'dar',
    icon: 'Hand',
    start: (d) => decoy(d, d.pos, 9),
  },
  kompot: {
    name: 'Hruškový kompot',
    text: 'Když tah začínáš se stopou nad 70 %, 6 krytí.',
    lore: 'Na dně misky je vyryté příjmení strojvedoucího.',
    rare: 'dar',
    icon: 'CupSoda',
    turn: (d) => {
      if (d.stopa <= 70) return
      blink(d, 'kompot')
      cover(d, 6)
    },
  },
  valcik: {
    name: 'Valčík ze tří tónů',
    text: 'Každý třetí program v tahu ti dá 3 krytí.',
    lore: 'V prachu na parketu je vyšlapaný dokonalý kruh.',
    rare: 'dar',
    icon: 'Music3',
    card: (d) => {
      if (d.now.programy % 3) return
      blink(d, 'valcik')
      cover(d, 3)
    },
  },
  jehlici: {
    name: 'Hrst jehličí',
    text: 'Po každém splněném ponoru −2 % stopy a +4 $.',
    lore: 'Přívoz se vrací plný. Děti ho sbírají do kapes.',
    rare: 'dar',
    icon: 'TreePine',
    win: (d) => {
      cool(d, 2)
      d.loot.money += 4
    },
  },
  krida: {
    name: 'Kousek křídy',
    text: 'Když skočíš na uzel, který je v tomhle ponoru pro tebe nový, 2 krytí.',
    lore: 'Čára na dlažbě pokaždé končí u jiných dveří.',
    rare: 'dar',
    icon: 'Pencil',
    fresh: (d) => cover(d, 2),
  },
  prazdnaramka: {
    name: 'Prázdný rámek',
    text: 'První smazaný program v každém ponoru ti lízne 2.',
    lore: 'Stačí se dívat dost dlouho a někdo se v něm posadí.',
    rare: 'dar',
    icon: 'Frame',
    start: (d) => {
      d.mem.ramek = 0
    },
    gone: (d) => {
      if (d.mem.ramek) return
      d.mem.ramek = 1
      blink(d, 'prazdnaramka')
      draw(d, 2)
    },
  },
  dluhopis: {
    name: 'Dlužní úpis',
    text: 'Za každé zničené ICE +2 $. Na trhu platíš o 10 % víc.',
    lore: 'Podepsal ho někdo, kdo se podepisuje stejně jako ty.',
    rare: 'dar',
    icon: 'Receipt',
    kill: (d) => {
      d.loot.money += 2
    },
  },
  svicka: {
    name: 'Svíčka z výtahu',
    text: 'Na konci tahu v temném uzlu −2 % stopy.',
    lore: 'Hoří jen mezi patry.',
    rare: 'dar',
    icon: 'FlameKindling',
    end: (d) => {
      if (d.nodes[d.pos].k === 'stin') cool(d, 2)
    },
  },

  // ---------------------------------------------------------------- companions, one perk per trade
  a_tezar: {
    name: 'Společník: Těžař',
    text: 'Za každý splněný ponor +9 $.',
    rare: 'dar',
    icon: 'Pickaxe',
    win: (d) => {
      d.loot.money += 9
    },
  },
  a_kuryr: {
    name: 'Společník: Kurýr',
    text: 'V prvních dvou tazích ponoru máš o 1 skok zdarma víc.',
    rare: 'dar',
    icon: 'Bike',
    turn: (d) => {
      if (d.turn < 3) d.skoky++
    },
  },
  a_lovec: {
    name: 'Společník: Lovec',
    text: 'Nejsilnější ICE v každém ponoru začíná jako kořist s Trhlinou 1.',
    rare: 'dar',
    icon: 'Target',
    start: (d) => {
      const i = d.ice.slice().sort((a, b) => b.max - a.max)[0]
      if (!i) return
      i.st.korist = 1
      i.st.trhlina = (i.st.trhlina ?? 0) + 1
    },
  },
  a_strazce: {
    name: 'Společník: Strážce',
    text: 'Na začátku druhého a třetího tahu 5 krytí.',
    rare: 'dar',
    icon: 'Castle',
    turn: (d) => {
      if (d.turn === 2 || d.turn === 3) cover(d, 5)
    },
  },
  a_makler: {
    name: 'Společník: Makléř',
    text: 'Na trhu platíš o 15 % míň.',
    rare: 'dar',
    icon: 'HandCoins',
  },
  a_stin: {
    name: 'Společník: Stín',
    text: 'V prvním tahu každého ponoru tě ICE nevidí.',
    rare: 'dar',
    icon: 'Moon',
    start: (d) => {
      d.p.neviditelnost = Math.max(1, d.p.neviditelnost)
    },
  },
  a_archivar: {
    name: 'Společník: Archivář',
    text: 'V prvním tahu každého ponoru lízneš o 1 program víc a máš 5 krytí.',
    rare: 'dar',
    icon: 'BookOpen',
    turn: (d) => {
      if (d.turn !== 1) return
      draw(d, 1)
      cover(d, 5)
    },
  },
  a_duelant: {
    name: 'Společník: Duelant',
    text: 'První útok v každém ponoru má dvojnásobný zásah.',
    rare: 'dar',
    icon: 'Swords',
    dmg: (d, _n, amount) => (d.sum.utoky === 0 ? amount * 2 : amount),
  },
}

// ---------------------------------------------------------------- things lent by the people on the platform
// Every one of them comes in two versions, the second one is a thank-you for a wish.
const ripe = (d: Dive) => d.stopa > 60 && !d.mem.pomeranc
const keeps: Record<string, [Omit<ModDef, 'rare'>, Partial<ModDef>]> = {
  v_klika: [
    {
      name: 'Klika od vozu',
      text: 'V každém sudém tahu máš o 1 skok zdarma víc.',
      lore: 'Půjčuje Oldřich. Bez ní by dveře drželi cestující.',
      icon: 'DoorOpen',
      turn: (d) => {
        if (d.turn % 2 === 0) d.skoky++
      },
    },
    {
      text: 'Každý tah máš o 1 skok zdarma víc.',
      turn: (d) => {
        d.skoky++
      },
    },
  ],
  v_kapky: [
    { name: 'Kapky na spaní', text: 'Za každou vyhranou sázku −5 % stopy.', lore: 'Půjčuje Magda. Na štítku: neřídit, nesázet.', icon: 'Pill' },
    { text: 'Za každou vyhranou sázku −9 % stopy.' },
  ],
  v_mec: [
    { name: 'Papírový meč', text: 'Krytí, které ti po tahu ICE zbude, praskne a stejný zásah dá všemu sousednímu ICE.', lore: 'Půjčuje Rytíř. Režisér o tom neví.', icon: 'Sword' },
    { text: 'Krytí, které ti po tahu ICE zbude, praskne a stejný zásah dá všemu ICE do vzdálenosti 2.' },
  ],
  v_pomeranc: [
    {
      name: 'Pomeranč',
      text: 'Jednou na každé lince: když stopa přeleze 60 %, klesne o 12 %.',
      lore: 'Půjčuje Dominik. Vrátit celý.',
      icon: 'Citrus',
      took: (d) => {
        if (!ripe(d)) return
        d.mem.pomeranc = 1
        blink(d, 'v_pomeranc')
        cool(d, 12)
      },
    },
    {
      text: 'Jednou na každé lince: když stopa přeleze 60 %, klesne o 22 %.',
      took: (d) => {
        if (!ripe(d)) return
        d.mem.pomeranc = 1
        blink(d, 'v_pomeranc2')
        cool(d, 22)
      },
    },
  ],
  v_hodinky: [
    {
      name: 'Kapesní hodinky',
      text: 'V každém pátém tahu ICE nehraje.',
      lore: 'Půjčuje Evžen. Jdou přesně, jen občas zaváhají.',
      icon: 'Watch',
      turn: (d) => {
        if (d.turn % 5) return
        blink(d, 'v_hodinky')
        still(d)
      },
    },
    {
      text: 'V každém čtvrtém tahu ICE nehraje.',
      turn: (d) => {
        if (d.turn % 4) return
        blink(d, 'v_hodinky2')
        still(d)
      },
    },
  ],
  v_prukaz: [
    { name: 'Prázdný průkaz', text: 'První 2 tahy každého ponoru poplach sám neroste.', lore: 'Půjčuje ta, co nemá jméno. Fotka se mění.', icon: 'IdCard' },
    { text: 'První 4 tahy každého ponoru poplach sám neroste.' },
  ],
  v_lanko: [
    {
      name: 'Kotevní lanko',
      text: 'Kdykoli v ponoru poprvé vkročíš na uzel, 2 krytí.',
      lore: 'Půjčuje Nina. Druhý konec je pořád někde nahoře.',
      icon: 'Anchor',
      fresh: (d) => cover(d, 2),
    },
    { text: 'Kdykoli v ponoru poprvé vkročíš na uzel, 4 krytí.', fresh: (d) => cover(d, 4) },
  ],
  v_vydreva: [
    { name: 'Výdřeva', text: 'Když stojíš na uzlu, kam míří posila, nic tě to nestojí a příští tah máš +1 takt.', lore: 'Půjčuje Bedřich. Drží strop i dveře.', icon: 'Fence' },
    { text: 'Když stojíš na uzlu, kam míří posila, nic tě to nestojí a příští tah máš +2 takty.' },
  ],
  v_kelimek: [
    {
      name: 'Tavicí kelímek',
      text: 'Lis v depu naběhne dvakrát. Každý splynutý program ti dá navíc 3 krytí.',
      lore: 'Půjčuje Zikmund. Nesahat, ani když je studený.',
      icon: 'FlaskRound',
      card: (d, _n, c) => {
        if (isFused(c.k)) cover(d, 3)
      },
    },
    {
      text: 'Lis v depu naběhne dvakrát. Každý splynutý program ti dá navíc 6 krytí.',
      card: (d, _n, c) => {
        if (isFused(c.k)) cover(d, 6)
      },
    },
  ],
  v_lodicka: [
    { name: 'Papírová lodička', text: 'V ponoru jde o uzel za tebou malý stín. ICE si vás plete. Vydrží 7.', lore: 'Půjčuje Bublina. Na boku je nakreslený vlak.', icon: 'Sailboat' },
    { text: 'V ponoru jde o uzel za tebou malý stín. ICE si vás plete. Vydrží 14.', lore: 'Dala ti ji Bublina. Na boku jsi ty.' },
  ],
}
for (const [k, [base, better]] of Object.entries(keeps)) {
  mods[k] = { ...base, rare: 'vec' }
  mods[k + '2'] = { ...base, ...better, name: base.name + '\u00a0+', rare: 'vec' }
}
for (const [k, def] of Object.entries(mods)) MODS[k] = def

export const companion: Record<string, string> = {
  Těžař: 'a_tezar',
  Kurýr: 'a_kuryr',
  Lovec: 'a_lovec',
  Strážce: 'a_strazce',
  Makléř: 'a_makler',
  Stín: 'a_stin',
  Archivář: 'a_archivar',
  Duelant: 'a_duelant',
}
