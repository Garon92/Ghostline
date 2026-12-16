import type { Bot, Game, Style } from './game.ts'

export type Recall =
  | 'share'
  | 'steal'
  | 'rescue'
  | 'pact'
  | 'beat'
  | 'lost'
  | 'trade'
  | 'visit'
  | 'cover'
  | 'expose'
  | 'recruit'
  | 'outbid'
  | 'defend'
  | 'raid'
  | 'decline'
  | 'amends'
  | 'switch'
  | 'return'
  | 'guard'
  | 'rival'
  | 'seize'
  | 'delegate'
  | 'dive'
  | 'swap'
  | 'air'
  | 'read'
export type Message = {
  id: string
  act: Recall
  subject: string
  text: string
  at: number
  seq: number
  change: number
}
type Thread = { score: number; events: Message[]; traded?: boolean }
export type Memories = {
  threads: Record<string, Thread>
  seq: number
  last: string
  dismissed?: number
}
export const memoryLabels: Record<Recall, string> = {
  share: 'Společný signál',
  steal: 'Převzatý signál',
  rescue: 'Záchrana',
  pact: 'Dohoda',
  beat: 'Tvá výhra',
  lost: 'Tvá prohra',
  trade: 'Obchod',
  visit: 'Návštěva',
  cover: 'Krytí',
  expose: 'Předání záznamu',
  recruit: 'Nábor',
  outbid: 'Dražba',
  defend: 'Obrana',
  raid: 'Útok',
  decline: 'Odmítnutí',
  amends: 'Usmíření',
  switch: 'Změna stran',
  return: 'Splacený dluh',
  guard: 'Zásah v síti',
  rival: 'Odveta',
  seize: 'Obsazení spoje',
  delegate: 'Jednání v klanu',
  dive: 'Společná výprava',
  swap: 'Směna sbírek',
  air: 'Vysílání',
  read: 'Prozrazený tah',
}
const weight: Record<Recall, number> = {
  share: 2,
  steal: -2,
  rescue: 2,
  pact: 1,
  beat: -1,
  lost: 0,
  trade: 1,
  visit: 0,
  cover: 1,
  expose: -2,
  recruit: 1,
  outbid: -1,
  defend: -1,
  raid: -1,
  decline: 0,
  amends: 2,
  switch: 1,
  return: 0,
  guard: 0,
  rival: -1,
  seize: 0,
  delegate: 1,
  dive: 1,
  swap: 1,
  air: 0,
  read: 0,
}

export function sentiment(g: Game, id: string) {
  return g.memories?.threads[id]?.score ?? 0
}
export function latest(g: Game, id?: string): Message | undefined {
  const m = g.memories
  return m?.threads[id ?? m.last]?.events?.[0]
}
export function relationText(g: Game, id: string) {
  const n = sentiment(g, id)
  return n >= 3 ? 'Přítel' : n > 0 ? 'Věří ti' : n <= -3 ? 'Rival' : n < 0 ? 'Nedůvěra' : 'Neutrální'
}

// Visits and split signals are frequent. Each profession spots a different detail.
const voices: Record<Style, [string, string, string]> = {
  Těžař: [
    'Poznávám tě podle odběru.',
    'Můj podíl už roztáčí druhý větrák.',
    'Jestli se stroje zase zastaví, volám tobě.',
  ],
  Kurýr: [
    'Tvůj podpis poznám i pod třemi razítky.',
    'Můj podíl právě dorazil. Rychlejší zásilku neznám.',
    'Dneska vezeš zprávu ty. Já hlídám čas.',
  ],
  Lovec: [
    'Tvoje stopa svítí přes půl ulice.',
    'Můj díl dorazil. Dneska se mi vyplatilo počkat.',
    'Už se mi neztratíš. Naštěstí pro tebe.',
  ],
  Strážce: ['Poznávám tě i bez průkazu.', 'Za ten podíl ti klidně podržím dveře.', 'Beru další hlídku.'],
  Makléř: [
    'Mám tvůj podpis v dnešní uzávěrce.',
    'Počítám to dvakrát. Můj podíl sedí do posledního dolaru.',
    'Podmínky sedí. Ruku na to.',
  ],
  Stín: [
    'Vidím tě. Ostatní zatím mlčí.',
    'Vidím svůj podíl. Víc o tom nikomu nepovím.',
    'Nechám mezi námi ticho.',
  ],
  Archivář: [
    'Mám tu řádek s tvým jménem a časem přístupu.',
    'Můj díl dorazil. Tuhle nahrávku si schovám.',
    'Schovám nám kopii dohody.',
  ],
  Duelant: [
    'Ten rytmus poznávám. Dva krátké tahy, pak pauza.',
    'Beru svůj díl. Dobrý tah.',
    'Tentokrát sedíme na stejné straně stolu.',
  ],
}

// Echoes from individual biographies. They only accompany actual contact.
const signatures: Record<string, string> = {
  Koi: 'Dole v prádelně mi při tvém příchodu bliklo světlo.',
  Sparrow: 'Poznávám tě. Na obálce mám tvoje jméno.',
  Blitz: 'Cítím ten pokles napětí až tady.',
  Echo: 'Tvůj hlas mám ještě v paměti. Tentokrát žádné volání o pomoc.',
  Drift: 'Tvůj příchod mi rozsvítil starý monitor z nemocnice.',
  Vanta: 'Vidím tě. V okně naproti pořád svítí.',
  Rook: 'Na své šachovnici tě teď mám dvě pole od věže.',
  Nyx: 'Vidím tě v té mezeře mezi poslední lampou a ránem.',
  Proxy: 'Tvoje jméno už znám. O tom mém se nebavme.',
  Hexborn: 'Vidím tě na monitoru mezi dvěma rodinnými snímky.',
  Cipher: 'Rozeznám tvoje jméno i s jednou chybějící slabikou.',
  Panther: 'Mám tě v záběru ze střechy. Hledám ale někoho jiného.',
  Ginger: 'Slyším tvůj příchod i za zazděným oknem. Chceš nahrávku?',
  Nautilus: 'Už tři hodiny je tu ticho. Teď slyším tebe.',
  Nebula: 'Ze čtvrti bez lidí mi přišla odpověď. S tvým podpisem.',
  Cobalt: 'Zhasni monitor. Nechávám ti tam výzvu.',
  Bandit: 'Tady ještě někdo je? Už tě škrtám ze seznamu prázdných bytů.',
  Pixie: 'Chytám tvůj signál. Můj hledej na konci titulků.',
  Lens: 'Všímám si i těch pár milisekund, kdy jsi tady.',
  Alba: 'Hlásí mi tě relé na střeše. Ta věc nikdy nespí.',
  OldRed: 'Pod stolem mi cinkla první zpráva od výpadku. Od tebe.',
  Jade: 'Nechávám roletu o kousek výš. Vidím tě i tak.',
  Ruby: 'Už tě vidím. Podruhé se tím směrem nepodívám.',
  Gloop: 'Při tvém příchodu mi zase cvakl zámek. Klíč zůstal venku.',
  Riot: 'Tvůj signál mi ruší sirény. Bereš to jako výzvu?',
  Regent: 'Přidávám na plán sídliště další špendlík. Ten tvůj.',
  Stripe: 'Už chvíli se dívám, co tu hledáš. Mám dost času.',
  Halo: 'Mezi dvěma tóny varhan slyším tvoje jméno.',
  Hop: 'Na prázdném nástupišti mám vzkaz. Prý už jsi tady.',
  Cosmo: 'Vidím tě na seznamu cestujících. Tvoje místo je u okna.',
  Lupus: 'Dneska mám na střeše společnost. Vidím tvůj odraz.',
  Morel: 'Na účtu ztracené čtvrti mi přibyl řádek s tvým jménem.',
  Ember: 'Zase mi svítí okno ve vyhořelém domě. Vidím tě.',
  Bunny: 'Už vím, komu patří poslední světlo v bloku.',
  Orbit: 'Kroužím kolem toho místa potřetí. Teď už tě vidím.',
  Reel: 'Mám tě na jednom políčku filmu. Mám ho vystřihnout?',
  Asp: 'Dva dny čekám na pohyb. Konečně jsi tady.',
  Seer: 'Už ti otvírám. Zvonek můžeš nechat být.',
  Ursa: 'Tvůj otisk nacházím až nad čárou velké vody.',
  Marlowe: 'Zakládám ti složku. Papíru mám ještě dost.',
  Kraken: 'Čtu osm stejných odběrů. Pak přijdeš ty a jeden poskočí.',
  Torque: 'Už tě vidím. Nejdřív se ale podívám, co hlásí můj stroj.',
  Wisp: 'Modré světlo právě pohaslo. Vím, že jsi blízko.',
  Pincer: 'Vidím tě z balkonu nad vodou. Celou ulici mám v zástavě.',
  Canary: 'Až dolů pod zával mi dorazilo tvoje jméno.',
  Prism: 'Vidím tě ve všech zrcadlech serverovny najednou.',
  Rio: 'V posledním hovoru mi chyběl hlas. Už ho mám. Tvůj.',
  Baron: 'Potvrzuju tvůj přílet. Můžeme začít?',
  Bamboo: 'Tvůj příchod poznám podle teploty vody pod sanatoriem.',
  Sylvan: 'Žaluzie ve skleníku spadly. Už vím, kdo se připojil.',
  Keeper: 'Vidím tě u stolu. Poslední kolo hraju i o samotě.',
  Sonar: 'Za dozvukem strojů slyším ještě tebe.',
  Platina: 'Na stříbrném okraji snímku vidím tvůj podpis.',
  Orb: 'Ze všech dveří, co tu hlídám, se právě otevřely ty tvoje.',
  Mako: 'I na druhém konci města poznám, že váháš.',
  Scarab: 'Právě mi tvůj podpis přepsal starou částku výkupného.',
  Rune: 'Na disku ze dna přehrady čtu tvé jméno. Jak dlouho tu už jsi?',
  Lynx: 'Potvrzuju tvoji polohu. Druhou souřadnici si nechám pro sebe.',
  Aurum: 'Dívám se přes výlohu zastavárny. V odrazu tě mám vedle sebe.',
  Pebble: 'Vidím tě z okna první farmy. Po stole tu zbyly jen čtyři důlky.',
  Lark: 'Zahrála mi znělka nočního rádia. Tu už znám. Vítej.',
  Dew: 'Mám na snímku okna něco nového. Tvůj odraz.',
  Thistle: 'Slyším tě u branky. Odemknout můžu jen zevnitř.',
  Copperhead: 'Vidím tu známku života. Tuhle adresu si můžu škrtnout.',
  Zip: 'Ještě prší, tak mě tu zastihneš. Už o tobě vím.',
  Clover: 'Mám pro tebe lístek na poslední vlak. Tři roky po platnosti.',
  Moxie: 'Čtu tvůj podpis. Poslední člověk tady řekl jen „znovu“.',
  Postman: 'Mám pro tebe obálku. Ulice na ní už neexistuje.',
  Boiler: 'V prázdném domě mi stoupla teplota. Takže jsi tady.',
  Chorus: 'Ve sboru zmizelých teď slyším ještě jeden hlas. Tvůj.',
  Picket: 'Na nočním seznamu mám poprvé čtvrtou přezdívku.',
  Dagger: 'Vidím tě před rozedněním. Na dlouhé řeči tu nezůstanu.',
  Porter: 'U přístavu mi hlásí tvůj příchod. Skladné počítám odteď.',
  Umbra: 'Ještě není zatmění. Dnes tě beru jen po drátě.',
  Tempo: 'Slyším tvůj příchod přesně mezi údery metronomu.',
  Yarrow: 'Na plánu domu, který už nestojí, mi svítí tvoje značka.',
  Magma: 'Vidím tě pod chladicí věží. Dej pozor na prázdné ochozy.',
  Atlas: 'Zanáším tě do mapy města, které nikdo nepostavil.',
  Bastion: 'Čekám tu na jedinou návštěvu. Že by konečně ty?',
  Flint: 'Mám tě v seznamu lidí, co se zastavili u okna.',
  Silk: 'Stačí šeptat. Tvůj příchod slyším dobře.',
  Sable: 'V prázdném vysílání už slyším dva hlasy. Můj a tvůj.',
  TempoX: 'Tvůj příchod mi rozhodil rytmus o setinu. To se mi nestává.',
  Vega: 'Podle světel nad městem tě vidím přímo pod sebou.',
  Tundra: 'Pod nádražím mi odtál kus ledu. Vítej na lince.',
  Libram: 'V zápisu z posledního dne té rodiny vidím tvoji přezdívku.',
  Tower: 'Mám výhled na celé město. A právě teď na tebe.',
  Kestrel: 'V tom bytě mi svítil jediný přístroj. Teď už vím, čí je.',
  Velvet: 'Otevírám ti účet v měně města, které už zmizelo z map.',
  Smoke: 'Na obrazovce ti nechávám proužek kouře. Vidím tě.',
  Rally: 'Mám tu jednu volnou sponku na fotku. Zůstaneš na souboj?',
  Jetstream: 'Potvrzuju příjem. Čas příletu mi tu zase chybí.',
  Titan: 'Ve staré rozvodně mi vyskočil tvůj podpis. Napětí drží.',
  NexusBook: 'Do děrného štítku vyrážím tvoje jméno. Zbývají dva řádky.',
  Citadel: 'Při tvém vstupu mi zacinkaly klíče od prázdných cel.',
  Falcon: 'Tady se potkáváme poprvé. Příště půjdu jinudy.',
  Sterling: 'Ve zhasnuté noclehárně vidím jediné světlo. Tvoje.',
  Eclipse: 'Na vteřinu mi zhaslo celé patro. Už tě vidím.',
  Champion: 'Konečně někdo na obzoru. Odtud shora tě vidím dobře.',
  Spectre: 'Chytám tvůj signál. Na účet, který už podle úřadů nemám.',
}

function line(g: Game, b: Bot, act: Recall, subject: string, thread: Thread, next: number) {
  const where = subject ? 'na serveru ' + subject : 'na serveru'
  const item = subject ? '„' + subject + '“' : 'ten kus'
  const tag = subject ? subject + ' · ' : ''
  const named = g.name + ', '
  const old = thread.events
  const prior = old.find((e) => e.act !== 'visit' && e.act !== 'trade')
  const earlier = old.find((e) => e.act === act)
  const there = prior?.subject ? ' na serveru ' + prior.subject : ''
  const voice = voices[b.style]
  // Alternate short lines without consuming shared simulation randomness.
  const actor = Number(b.id.slice(4))
  function pick(...options: string[]) {
    const n = (actor + (g.memories?.seq ?? 0)) % options.length
    const choice = options[n]
    return choice === earlier?.text ? options[(n + 1) % options.length] : choice
  }
  switch (act) {
    case 'visit':
      if (earlier?.subject === subject)
        return pick(
          'Zase tě vidím ' + where + '. Už tu znáš cestu.',
          'Tak jsme tu zas. Poznávám tě ' + where + ' i bez jména.',
        )
      if (!earlier && Math.abs(thread.score) < 3 && signatures[b.name]) return tag + signatures[b.name]
      if (thread.score >= 3) return named + 'vidím tě ' + where + '. Mám z toho radost.'
      if (thread.score <= -3) return 'Vidím tě ' + where + '. Naše poslední setkání si pamatuju.'
      return pick(
        tag + voice[0],
        'Mám tu tvůj otisk ' + where + '. Čekám, co bude dál.',
        named + 'zahlédnu tě ' + where + ' a za chvíli je zase ticho.',
      )
    case 'share':
      if (prior?.act === 'steal')
        return 'Posledně mi' + there + ' nezbylo nic. Teď se dělíš o signál ' + where + '. Vážím si toho.'
      if (prior?.act === 'rescue')
        return 'Nejdřív mi zachráníš signál' + there + ', teď se dělíš ' + where + '. To si pamatuju.'
      if (earlier)
        return pick(
          'Další společný signál ' + where + '. Na náš podíl se můžu spolehnout.',
          tag + 'Zase mi přišel podíl. Takhle se mi s tebou dobře dělá.',
        )
      return pick(tag + voice[1], named + 'mám svůj díl ze signálu ' + where + '. Díky za férový podíl.')
    case 'steal':
      if (prior?.act === 'share' || prior?.act === 'rescue')
        return 'Po tom, co pro mě děláš' + there + ', mi teď bereš celý signál ' + where + '?'
      if (earlier) return 'Zase celý výnos pro sebe? Tentokrát ' + where + '. Už s tebou nepočítám.'
      return pick(
        'Čekám u přijímače ' + where + ' a ty si necháš celý výnos? To si zapamatuju.',
        tag + 'Signál je pryč. Vím, kdo má i můj díl.',
        named + 'vidím, že ' + where + ' bereš celý signál. Na mě nezbylo nic.',
      )
    case 'rescue':
      if (prior?.act === 'steal')
        return (
          'Pamatuju si ten ztracený podíl' + there + '. Dnes mi ale ' + where + ' zachraňuješ signál. Díky.'
        )
      return pick(
        'Už mi ' + where + ' zhasínal poslední dílek. Díky tobě ten signál pořád slyším.',
        tag + 'Vteřinu před tichem mi vracíš signál. Tenhle okamžik si zapamatuju.',
        named + 'bez tebe už by můj signál ' + where + ' ztichl.',
      )
    case 'pact':
      if (prior?.act === 'beat' || prior?.act === 'lost')
        return tag + 'Ještě před chvílí proti sobě, teď spolu. Podávám ti ruku.'
      if (earlier) return tag + 'Znovu s tebou podepisuju dohodu. Oba už víme, do čeho jdeme.'
      return tag + 'Dohoda platí. ' + voice[2]
    case 'beat':
      if (prior?.act === 'lost')
        return tag + 'Minule patřil poslední bod mně. Dneska ho bereš ty. Dobrá odveta.'
      if (earlier) return tag + 'Další prohra s tebou. Přehrávám si tvoje tahy pořád dokola.'
      return pick(
        tag + 'Dneska prohrávám. Ten poslední tah si ale budu pamatovat.',
        tag + named + 'uznávám porážku. Na další kolo si nechávám něco stranou.',
      )
    case 'lost':
      if (prior?.act === 'beat') return tag + 'Minule mě dostal tvůj poslední tah. Dneska je výhra moje.'
      return pick(
        tag + 'Tohle kolo beru já. Jestli chceš odvetu, víš, kde mě najdeš.',
        tag + 'Dneska mám navrch. Tvůj další tah mě zajímá víc než výhra.',
      )
    case 'trade':
      if (earlier?.subject === subject)
        return pick(
          tag + 'Zase spolu obchodujeme. Tvoje jméno už na účtence poznám.',
          tag + 'Další obchod sedí. Ukládám si potvrzení.',
        )
      return pick(
        tag + 'Obchod potvrzený. Na účtence mám tvůj podpis.',
        tag + 'Mám vyrovnáno. Až budu zase na trhu, poznám tě.',
        tag + named + 'potvrzuju náš obchod. Bez průtahů, jak to mám nejradši.',
      )
    case 'cover':
      if (prior?.act === 'expose')
        return 'Po tom záznamu' + there + ' mě teď ' + where + ' kryješ? Překvapuješ mě.'
      return pick(
        'Díky za krytí ' + where + '. Moje jméno mohlo jít ven.',
        tag + 'Záznam zůstal mezi námi. Vážím si toho.',
      )
    case 'expose':
      if (prior?.act === 'cover')
        return 'Posledně mi kryješ záda' + there + ' a teď pouštíš ven záznam ' + where + '?'
      return pick(
        tag + 'Záznam je venku. Měli jsme si o tom nejdřív promluvit.',
        tag + 'Vím, od koho se ten záznam dostal dál. Tohle mezi námi zůstane.',
      )
    case 'recruit':
      return pick(
        tag + 'Beru místo v týmu. Kam mě pošleš na první směnu?',
        tag + 'Jdu s tebou. Chci vědět, kterou čtvrť vezmeme jako první.',
      )
    case 'outbid':
      if (earlier) return 'Zase mě přehazuješ. Pro ' + item + ' už mám doma volnou polici.'
      return pick(
        'Na ' + item + ' mám v polici prázdné místo. Tvůj příhoz už nedorovnám.',
        'Právě mě přehazuješ v dražbě o ' + item + '. Tady končím.',
      )
    case 'defend':
      if (prior?.act === 'raid') return tag + 'Posledně mě nic nezastavilo. Dnes zůstávám přede dveřmi.'
      return pick(
        tag + 'Tentokrát mě tvoje obrana zastavila. Odcházím s prázdnou.',
        tag + 'Odrážím se od tvé obrany. Dneska to vzdávám.',
      )
    case 'raid':
      if (prior?.act === 'defend') return tag + 'Posledně tvoje obrana vydržela. Dnes mám navrch.'
      return pick(
        tag + 'Mám za sebou poslední bránu. Tohle kolo vyšlo mně.',
        tag + named + 'tentokrát mě tvá obrana nezastavila. Odcházím po svých.',
      )
    case 'decline':
      return pick(
        tag + 'Beru to jako ne. Nebudu tě přemlouvat.',
        tag + 'Rozumím. Tentokrát si poradím bez tebe.',
      )
    case 'switch':
      return pick(
        tag + 'Druhou stranu jsem nechal zhasnout. Dělit se teď budu s tebou.',
        tag + 'Vyřízeno. Uvidíme, jak dlouho nám tohle spojenectví vydrží.',
      )
    case 'guard':
      return tag + 'Tuhle ránu jsem vzal za tebe. Tvoje peníze jsou v bezpečí.'
    case 'return':
      return pick(
        tag + 'Tvůj signál je zpátky na střeše. Jedno krytí si škrtám.',
        tag + 'Vyřízeno. Za tenkrát, když jsi podržel můj signál ty.',
      )
    case 'swap':
      return tag + 'Vyměněno. Prázdné místo ve vitríně teď připomíná náš obchod.'
    case 'read':
      return tag + 'Tohle gesto už znám. Na mě ten tah zkusil taky. Teď víš, co přijde.'
    case 'air':
      return tag + 'Mám tvou odpověď. Až tě příště uslyším, poznám tvůj hlas.'
    case 'dive':
      return pick(
        tag + 'Dostal jsem svůj podíl. Příště jdu do Propasti zas.',
        tag + 'Zase jsme nahoře. Až tě uvidím na střeše, poznám tě i potmě.',
      )
    case 'delegate':
      return tag + 'V klanu jsi mi dal slovo. Tohle si budu pamatovat i po příštích volbách.'
    case 'seize':
      return pick(
        tag + 'Tenhle spoj mám teď já. Přijď, když ho budeš chtít zpátky.',
        tag + 'Přepínám vysílač na svůj kanál. Tvůj signál už tu nechytám.',
      )
    case 'rival':
      return pick(
        tag + 'Už vím, kdo se s tebou domluvil za mými zády. Nejsme si kvit.',
        tag + 'Tenhle podraz si budu pamatovat. Příště jdu po vás obou.',
      )
    case 'amends':
      return next === 0
        ? 'Škrtám svůj dluh. Co bylo mezi námi, pouštím z hlavy.'
        : 'Jednu laskavost si můžu škrtnout. Ještě ti ale úplně nevěřím.'
  }
}

function add(g: Game, b: Bot, act: Recall, subject: string) {
  const m: Memories = (g.memories ??= { threads: {}, seq: 0, last: '' })
  const thread: Thread = (m.threads[b.id] ??= { score: 0, events: [] })
  const last = thread.events[0]
  const routine = act === 'trade' || act === 'visit'
  if (
    last?.act === act &&
    last.subject === subject &&
    act !== 'amends' &&
    (last.at === g.time || (routine && g.time - last.at < 30))
  )
    return
  // Only the first trade earns goodwill, regardless of split orders or repeat purchases.
  let change = weight[act]
  if (act === 'trade' && thread.traded) change = 0
  if (act === 'trade') thread.traded = true
  const score = Math.max(-5, Math.min(act === 'amends' ? 0 : 5, thread.score + change))
  const text = line(g, b, act, subject, thread, score)
  const event = { id: b.id, act, subject, at: g.time, text, seq: ++m.seq, change: score - thread.score }
  if (routine && last?.act === act && !event.change && !last.change && g.time - last.at < 15)
    thread.events.shift()
  thread.events.unshift(event)
  if (thread.events.length > 6) thread.events.pop()
  thread.score = score
  m.last = b.id
}

export function remember(g: Game, id: string, act: Recall, subject: string) {
  const b = g.bots.find((b) => b.id === id)
  if (!b || act === 'amends' || !Object.hasOwn(weight, act)) return
  add(g, b, act, subject.trim().slice(0, 80))
}
export function reconcile(g: Game, id: string, seq: number) {
  const b = g.bots.find((b) => b.id === id)
  const l = g.life
  if (!b || latest(g, id)?.seq !== seq || sentiment(g, id) >= 0) return 'Tenhle spor už není aktuální.'
  if (!l || !(l.favors[id] >= 1)) return 'Chybí laskavost od tohoto kontaktu.'
  l.favors[id]--
  l.used++
  add(g, b, 'amends', '')
  return null
}
export function dismiss(g: Game, seq: number) {
  if (g.memories && g.memories.seq === seq) g.memories.dismissed = seq
}
