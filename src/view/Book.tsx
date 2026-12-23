import { useState } from 'react'
import { CARDS, ICE, MODS, count } from '../core/index.ts'
import { RECIPES, halves } from '../core/fuse.ts'
import { eliteByStyle } from '../core/ice.ts'
import { figures } from '../gfx/figures.ts'
import { library, people, stamps, WHO } from '../core/meta.ts'
import { inLine } from '../core/run.ts'
import type { Who } from '../core/types.ts'
import { cue } from '../audio/sound.ts'
import { districtBy, districts, factions, lineOf, lines } from '../world/districts.ts'
import { hackers, type Hacker } from '../world/hackers.ts'
import { letterBy, letters } from '../world/letters.ts'
import { endings } from '../world/story.ts'
import { CardTip, Face, ModTip, Picture, Rich, Ticket, tipFor } from './bits'
import { Icon } from './icons'
import { useGlass } from './Stops'
import { go, useGame } from './store.ts'

const tabs = [
  ['programy', 'Programy', 'WalletCards'],
  ['splynuti', 'Splynutí', 'Combine'],
  ['moduly', 'Moduly', 'Cpu'],
  ['ice', 'ICE', 'Swords'],
  ['hackeri', 'Hackeři', 'Users'],
  ['dopisy', 'Vysílání', 'RadioTower'],
  ['razitka', 'Razítka', 'Stamp'],
  ['jizdy', 'Jízdy', 'ScrollText'],
] as const
type Tab = (typeof tabs)[number][0]
let last: Tab = 'programy'

export function Book() {
  const { save } = useGame()
  const { meta } = save
  const [tab, setTab] = useState<Tab>(last)
  useGlass({ art: 'neon', x: 0.22, y: 0.5, zoom: 1.4, mist: 0.75, light: 0.42 })
  const totals: Partial<Record<Tab, [number, number]>> = {
    programy: [meta.cards.filter((k) => library.cards().includes(k)).length, library.cards().length],
    splynuti: [meta.recipes.length, Object.keys(RECIPES).length],
    moduly: [meta.mods.filter((k) => library.mods().includes(k)).length, library.mods().length],
    ice: [meta.ice.length, Object.keys(ICE).length],
    hackeri: [Object.values(meta.faces).filter((f) => f.beat).length, 100],
    dopisy: [Object.keys(meta.letters).length, 29],
    razitka: [meta.stamps.length, stamps.length],
  }
  return (
    <section className="book">
      <div className="pano" style={{ backgroundImage: 'url(./art/neon.webp)' }} aria-hidden />
      <header className="page-top">
        <button className="btn" onClick={() => go('hub')}>
          <Icon name="ArrowLeft" /> Zpět
        </button>
        <h1>Deník</h1>
      </header>
      <div className="tabs" role="tablist">
        {tabs.map(([id, name, icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            data-tab={id}
            className={tab === id ? 'on' : ''}
            onClick={() => {
              cue('tab')
              last = id
              setTab(id)
            }}
          >
            <Icon name={icon} size={17} />
            {name}
            {totals[id] && (
              <small>
                {totals[id]![0]}/{totals[id]![1]}
              </small>
            )}
          </button>
        ))}
      </div>
      <div className="book-page" key={tab}>
        {tab === 'programy' && <Programs />}
        {tab === 'splynuti' && <Welds />}
        {tab === 'moduly' && <Modules />}
        {tab === 'ice' && <IceList />}
        {tab === 'hackeri' && <Hackers />}
        {tab === 'dopisy' && <Letters />}
        {tab === 'razitka' && <Stamps />}
        {tab === 'jizdy' && <Rides />}
      </div>
    </section>
  )
}
/** The district which has to be lit before the thing comes back. */
const source = (k: string) => districts.find((d) => d.mod === k || d.cards.includes(k))

function Programs() {
  const { meta } = useGame().save
  const [who, setWho] = useState<Who | '*'>('zero')
  const list = library
    .cards()
    .filter((k) => CARDS[k].who === who)
    .sort((a, b) => CARDS[a].rare - CARDS[b].rare || CARDS[a].name.localeCompare(CARDS[b].name, 'cs'))
  return (
    <>
      <div className="filters">
        {[...WHO, '*' as const].map((w) => (
          <button key={w} className={who === w ? 'on' : ''} style={{ '--c': w === '*' ? '#cfdde2' : people[w].color } as React.CSSProperties} onClick={() => setWho(w)}>
            {w === '*' ? 'Společné' : people[w].name}
          </button>
        ))}
      </div>
      <div className="library">
        {list.map((k) => {
          const known = meta.cards.includes(k)
          const d = source(k)
          const dark = d && !meta.lit.includes(d.id)
          return (
            <div key={k} className={'shelf ' + (known ? '' : 'unknown')} tabIndex={0} {...tipFor(() => (known ? <CardTip k={k} up={0} /> : <Unknown k={k} />), 'right')}>
              <Ticket k={k} up={0} />
              {dark && (
                <span className="shelf-lock">
                  <Icon name="Lock" size={14} />
                </span>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
/** Recipes from the depot: made, hinted at and those nobody has said a word about. */
function Welds() {
  const { meta } = useGame().save
  const all = Object.keys(RECIPES)
  const made = all.filter((k) => meta.recipes.includes(k))
  const heard = all.filter((k) => !made.includes(k) && meta.hints.includes(k))
  const rest = all.length - made.length - heard.length
  return (
    <>
      <p className="book-lead">V&nbsp;depu lis spojí dva programy v&nbsp;jeden. Některé dvojice skrývají něco navíc. Nápovědy jsou vyškrábané na zdech dep a&nbsp;znají je lidé z&nbsp;nástupiště.</p>
      <div className="welds">
        {made.map((k) => (
          <div key={k} className="weld-row" tabIndex={0} {...tipFor(() => <CardTip k={k} up={0} />, 'top')}>
            <Picture k={k} />
            <span>
              <b>{RECIPES[k].name}</b>
              <small>
                {halves(k)
                  .map((h) => CARDS[h.k].name)
                  .join(' + ')}
              </small>
              <span>
                Navíc: <Rich text={RECIPES[k].text} />
              </span>
            </span>
          </div>
        ))}
        {heard.map((k) => (
          <div key={k} className="weld-row heard">
            <Icon name="Combine" size={34} stroke={1.2} />
            <span>
              <small>Slyšet o&nbsp;něm už bylo</small>
              <q>{RECIPES[k].hint}</q>
            </span>
          </div>
        ))}
        {rest > 0 && (
          <div className="weld-row rest">
            <Icon name="HelpCircle" size={34} stroke={1.2} />
            <span>
              <b>{made.length + heard.length ? `Ještě ${count(rest, 'dvojice', 'dvojice', 'dvojic')}` : `${all.length} tajných dvojic`}</b>
              <small>Nikdo o&nbsp;nich zatím nemluví.</small>
            </span>
          </div>
        )}
      </div>
      {meta.fused.length > made.length && (
        <p className="dim">Z&nbsp;lisu ti zatím vyjelo {count(meta.fused.length, 'různý program', 'různé programy', 'různých programů')}.</p>
      )}
    </>
  )
}
function Unknown({ k }: { k: string }) {
  const d = source(k)
  const { meta } = useGame().save
  return (
    <div className="tip-mod">
      <b>Ještě ti neprošel rukama</b>
      <p>{d && !meta.lit.includes(d.id) ? `Vrátí se, až rozsvítíš čtvrť ${meta.seen.includes(d.id) ? d.name : 'na lince ' + lines[d.act - 1].code}.` : 'Dá se potkat po ponoru, na trhu nebo ve vysílání.'}</p>
    </div>
  )
}
function Modules() {
  const { meta } = useGame().save
  const order = { start: 0, 1: 1, 2: 2, 3: 3, boss: 4, dar: 5, vec: 6 }
  const list = library.mods().sort((a, b) => order[MODS[a].rare] - order[MODS[b].rare] || MODS[a].name.localeCompare(MODS[b].name, 'cs'))
  return (
    <div className="mod-list">
      {list.map((k) => {
        const known = meta.mods.includes(k)
        return (
          <div key={k} className={`mod-row m-${MODS[k].rare} ${known ? '' : 'unknown'}`} tabIndex={0} {...tipFor(() => (known ? <ModTip k={k} /> : <Unknown k={k} />), 'top')}>
            <span className={'mod m-' + MODS[k].rare}>
              <Icon name={known ? MODS[k].icon : 'HelpCircle'} size={20} />
            </span>
            <span>
              <b>{known ? MODS[k].name : 'Neznámý modul'}</b>
              <small>{known ? MODS[k].text : ''}</small>
            </span>
          </div>
        )
      })}
    </div>
  )
}
function IceList() {
  const { meta } = useGame().save
  return (
    <div className="mod-list wide">
      {Object.keys(ICE).map((k) => {
        const known = meta.ice.includes(k)
        const i = ICE[k]
        return (
          <div key={k} className={'mod-row ice ' + (known ? '' : 'unknown')}>
            {i.rank && known ? (
              <Face who={k === 'vypravci' ? 'vypravci' : undefined} name={i.rank === 'boss' ? i.name : hackers.find((h) => eliteByStyle[h.style] === k)?.name} size={74} />
            ) : k in figures ? (
              <span className="ice-shot">
                <img src={`./art/net/${k}.webp`} alt="" loading="lazy" />
              </span>
            ) : (
              <span className="ice-shot">
                <Icon name={known ? i.icon : 'HelpCircle'} size={26} />
              </span>
            )}
            <span>
              <b>
                {known ? i.name : 'Neznámé ICE'}
                {known && <em>{i.hp.join(' / ')} integrity</em>}
              </b>
              <small>{known ? i.desc : 'Potkáš ho v\u00a0některém z\u00a0ponorů.'}</small>
            </span>
          </div>
        )
      })}
    </div>
  )
}
function Hackers() {
  const { meta } = useGame().save
  const [who, setWho] = useState<Hacker | null>(null)
  return (
    <div className="hackers">
      <ul>
        {hackers.map((h) => {
          const f = meta.faces[h.name]
          return (
            <li key={h.name}>
              <button className={(f?.met ? 'met ' : '') + (f?.beat ? 'beat ' : '') + (who === h ? 'on ' : '') + (meta.nemesis === h.name ? 'wanted' : '')} onClick={() => setWho(h)} aria-label={f?.met ? h.name : 'Neznámý hacker'}>
                <Face name={h.name} />
              </button>
            </li>
          )
        })}
      </ul>
      <aside>
        {who && meta.faces[who.name]?.met ? (
          <>
            <Face name={who.name} size={150} />
            <h2>{who.name}</h2>
            <small>{who.style}</small>
            <p>{who.bio}</p>
            <p className="dim">
              Vzájemné skóre {meta.faces[who.name].beat} : {meta.faces[who.name].lost}
            </p>
            {meta.nemesis === who.name && <p className="foe-note">Čeká na tebe v&nbsp;některé z&nbsp;příštích jízd.</p>}
          </>
        ) : (
          <p className="dim">{who ? 'S\u00a0tímhle člověkem se vaše cesty zatím nezkřížily.' : 'Sto lidí, kteří si město rozdělili. Koho porazíš, toho můžeš na trhu přizvat ke společné jízdě.'}</p>
        )}
      </aside>
    </div>
  )
}
function Letters() {
  const { meta } = useGame().save
  const known = letters.filter((l) => meta.letters[l.id])
  const [id, setId] = useState(known[0]?.id)
  const l = id ? letterBy(id) : undefined
  const a = id ? meta.letters[id] : undefined
  return (
    <div className="letters">
      <ul>
        {[...known, ...letters.filter((x) => !known.includes(x))].map((x) => {
          const has = !!meta.letters[x.id]
          return (
            <li key={x.id}>
              <button disabled={!has} className={id === x.id ? 'on' : ''} onClick={() => setId(x.id)}>
                <b>{has ? x.name : 'Zatím nikdo nezavolal'}</b>
                <small>{districtBy(x.id).name}</small>
              </button>
            </li>
          )
        })}
      </ul>
      <article>
        {l && a ? (
          <>
            <h2>{l.name}</h2>
            <p>{l.voice}</p>
            <p className="said" style={{ color: factions[a[0]].color }}>
              {l.lines[a[0]]}
            </p>
            <p>{l.follow[a[0]]}</p>
            <p className="said" style={{ color: factions[a[1]].color }}>
              {l.choices[a[1]]}
            </p>
            <p>{l.endings[a[1]]}</p>
          </>
        ) : (
          <p className="dim">Příběhy z&nbsp;Vysílání se sem zapíšou, jakmile je doslechneš do konce.</p>
        )}
      </article>
    </div>
  )
}
function Stamps() {
  const { meta } = useGame().save
  return (
    <>
      <div className="stamps">
        {stamps.map((s, i) => {
          const has = meta.stamps.includes(s.id)
          return (
            <div key={s.id} className={'stamp ' + (has ? 'has' : '')} style={{ '--r': ((i * 37) % 9) - 4 + 'deg' } as React.CSSProperties}>
              <span className="stamp-mark">
                <Icon name={has ? 'Check' : 'Stamp'} size={24} />
              </span>
              <span>
                <b>{s.name}</b>
                <small>{s.text}</small>
              </span>
            </div>
          )
        })}
      </div>
      <h2 className="sub">Konce</h2>
      <div className="stamps">
        {endings.map((e) => {
          const has = meta.endings.includes(e.id)
          return (
            <div key={e.id} className={'stamp ' + (has ? 'has' : '')}>
              <span className="stamp-mark">
                <Icon name={has ? 'DoorOpen' : 'DoorClosed'} size={24} />
              </span>
              <span>
                <b>{has ? e.name : 'Neznámý konec'}</b>
                <small>{has ? e.hint : e.id === 'minuta' ? 'Rozsviť celé město a\u00a0poznej ostatní konce.' : 'Najdeš ho za poslední lampou.'}</small>
              </span>
            </div>
          )
        })}
      </div>
    </>
  )
}
function Rides() {
  const { meta } = useGame().save
  const sums: [string, string | number][] = [
    ['Jízd', meta.rides],
    ['Dojeto do cíle', meta.wins],
    ['Nejlepší skóre', meta.best],
    ['Zničené ICE', meta.kills],
    ['Vzpomínky celkem', meta.found],
  ]
  return (
    <>
      <dl className="sums-row">
        {sums.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {meta.log.length ? (
        <table className="log">
          <thead>
            <tr>
              <th>Kdo</th>
              <th>Kam</th>
              <th>Výluka</th>
              <th>Konec</th>
              <th>Skóre</th>
              <th>Kdy</th>
            </tr>
          </thead>
          <tbody>
            {meta.log.map((e, i) => (
              <tr key={i} className={e.won ? 'won' : ''}>
                <td style={{ color: people[e.who].color }}>{people[e.who].name}</td>
                <td>
                  {e.won ? 'Do cíle' : `Linka ${lineOf(e.act).code}, ${inLine(e.act, e.stations)}. zastávka`}
                </td>
                <td>{e.hard || '–'}</td>
                <td>{e.won ? 'Dojeto' : (e.killer ?? 'Ukončeno')}</td>
                <td>{e.score}</td>
                <td>{e.daily ? 'Denní ' + e.daily : new Date(e.at).toLocaleDateString('cs')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="dim">Zatím žádná jízda neskončila.</p>
      )}
    </>
  )
}
