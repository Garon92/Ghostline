import { useEffect, useState } from 'react'
import { MODS, SCRIPTS, TUNE, count, glossary, goalText, nodeName, nodeText } from '../core/index.ts'
import { finish } from '../core/meta.ts'
import { NOISE, SWEEP, type Run } from '../core/run.ts'
import { channels } from '../audio/mix.ts'
import { cue } from '../audio/sound.ts'
import { CardTip, Modal, Ticket, Times, piles, sortDeck, tipFor } from './bits'
import { Carry, Install, Portable } from './Carry'
import { Icon } from './icons'
import { bump, freshSave, game, go, open, replace, set, useGame } from './store.ts'

const channelName = { master: 'Celková', music: 'Hudba', city: 'Město', fx: 'Efekty', ui: 'Ovládání' } as const

export function Panels() {
  const g = useGame()
  const close = () => {
    cue('press')
    open('')
  }
  const run = g.save.run
  const d = run?.dive
  switch (g.panel) {
    case 'settings':
      return <SettingsPanel close={close} />
    case 'help':
      return <Help close={close} />
    case 'carry':
      return <Carry close={close} />
    case 'deck':
    case 'mods':
      return run ? <Luggage run={run} first={g.panel} close={close} /> : null
    case 'draw':
    case 'used':
    case 'gone': {
      if (!d) return null
      const title = { draw: 'Zásobník', used: 'Použité programy', gone: 'Smazané do konce ponoru' }[g.panel]
      const note = { draw: 'Seřazené podle druhu, ne podle toho, jak přijdou.', used: 'Až dojde zásobník, zamíchají se zpátky.', gone: 'Po ponoru se do balíčku vrátí.' }[g.panel]
      return (
        <Modal title={title} onClose={close} wide>
          <p className="dim">{note}</p>
          <Tickets list={sortDeck(d[g.panel])} />
        </Modal>
      )
    }
    case 'quit':
      return (
        <Modal title="Ukončit jízdu?" onClose={close}>
          <p>Jízda se uzavře tam, kde právě je. Vzpomínky a&nbsp;skóre z&nbsp;ní dostaneš, ale dál už nepojedeš.</p>
          <div className="row end-row">
            <button className="btn" onClick={close}>
              Nechat ji jet
            </button>
            <button
              className="btn danger"
              data-go="quit"
              onClick={() => {
                const r = g.save.run
                if (r) {
                  r.dive = undefined
                  r.stage = 'konec'
                  g.outcome = finish(g.save.meta, r, Date.now())
                  g.ended = r
                  g.save.run = undefined
                }
                bump()
                go('end')
              }}
            >
              Ukončit jízdu
            </button>
          </div>
        </Modal>
      )
    case 'reset':
      return (
        <Modal title="Smazat celý postup?" onClose={close}>
          <p>Zmizí světla, postavy, deník i&nbsp;rozjetá jízda. Kdyby to byl omyl, poslední hra se dá vrátit v&nbsp;nastavení pod Přenést postup.</p>
          <div className="row end-row">
            <button className="btn" onClick={close}>
              Nechat
            </button>
            <button
              className="btn danger"
              onClick={() => replace(freshSave())}
            >
              Smazat všechno
            </button>
          </div>
        </Modal>
      )
    default:
      return null
  }
}
/** Everything that rides along, with the part the player asked for on top. */
function Luggage({ run, first, close }: { run: Run; first: 'deck' | 'mods'; close: () => void }) {
  const deck = (
    <section key="deck">
      <h3>{count(run.deck.length, 'program', 'programy', 'programů')}</h3>
      <Tickets list={sortDeck(run.deck)} />
    </section>
  )
  const rows = [
    ...run.mods.map((k) => ({ k, kind: 'mod m-' + MODS[k].rare, ...MODS[k] })),
    ...run.scripts.map((k) => ({ k, kind: 'mod skript', ...SCRIPTS[k] })),
  ]
  const mods = rows.length > 0 && (
    <section key="mods">
      <h3>{[run.mods.length && count(run.mods.length, 'modul', 'moduly', 'modulů'), run.scripts.length && count(run.scripts.length, 'skript', 'skripty', 'skriptů')].filter(Boolean).join(' a\u00a0')}</h3>
      <div className="mod-list">
        {rows.map((m, i) => (
          <div key={i + m.k} className="mod-row">
            <span className={m.kind}>
              <Icon name={m.icon} size={20} />
              {!!run.mem[m.k] && <i>{run.mem[m.k]}</i>}
            </span>
            <span>
              <b>{m.name}</b>
              <small>{m.text.replaceAll('*', '')}</small>
            </span>
          </div>
        ))}
      </div>
    </section>
  )
  return (
    <Modal title="Co vezeš s&nbsp;sebou" onClose={close} wide>
      <div className="luggage">{first === 'mods' ? [mods, deck] : [deck, mods]}</div>
    </Modal>
  )
}
function Tickets({ list }: { list: { id: number; k: string; up: number }[] }) {
  if (!list.length) return <p className="dim">Nic tu není.</p>
  return (
    <div className="tickets flat">
      {piles(list).map(({ c, n }) => (
        <div key={c.id} className={n > 1 ? 'pile-of' : ''} tabIndex={0} {...tipFor(() => <CardTip k={c.k} up={c.up} />, 'right')}>
          <Ticket k={c.k} up={c.up} />
          <Times n={n} />
        </div>
      ))}
    </div>
  )
}
function Toggle({ on, onChange, label, note }: { on: boolean; onChange: (v: boolean) => void; label: string; note?: string }) {
  return (
    <button className="toggle" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span>
        <b>{label}</b>
        {note && <small>{note}</small>}
      </span>
      <i className={on ? 'on' : ''} />
    </button>
  )
}
function Pick<T extends string | number>({ label, value, list, onChange }: { label: string; value: T; list: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="pick" role="radiogroup" aria-label={label}>
      <b>{label}</b>
      <span>
        {list.map(([v, name]) => (
          <button key={v} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
            {name}
          </button>
        ))}
      </span>
    </div>
  )
}
function SettingsPanel({ close }: { close: () => void }) {
  const g = useGame()
  const s = g.save.settings
  const [full, setFull] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const look = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', look)
    return () => document.removeEventListener('fullscreenchange', look)
  }, [])
  return (
    <Modal title="Nastavení" onClose={close}>
      <div className="set">
        <Toggle on={s.sound} onChange={(sound) => set({ sound })} label="Zvuk" note="Klávesa M" />
        {s.sound &&
          channels.map((c) => (
            <label key={c} className="slider">
              <span>{channelName[c]}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={s.mix[c]}
                style={{ '--v': s.mix[c] + '%' } as React.CSSProperties}
                onChange={(e) => set({ mix: { ...s.mix, [c]: Number(e.target.value) } })}
                onPointerUp={() => cue(c === 'ui' ? 'press' : 'hit')}
              />
              <b>{s.mix[c]}</b>
            </label>
          ))}
        <hr />
        <Pick label="Tempo ICE" value={s.speed} list={[[1, 'Klidné'], [2, 'Svižné']]} onChange={(speed) => set({ speed })} />
        <Pick label="Grafika" value={s.gfx} list={[['auto', 'Automaticky'], ['vysoka', 'Vysoká'], ['usporna', 'Úsporná']]} onChange={(gfx) => set({ gfx })} />
        <Toggle on={s.still} onChange={(still) => set({ still })} label="Méně pohybu" note="Bez deště, otřesů a&nbsp;houpání kamery" />
        <Toggle on={s.hints} onChange={(hints) => set({ hints })} label="Rady od Koi" note="Provede tě prvním ponorem" />
        {document.fullscreenEnabled && (
          <Toggle
            on={full}
            onChange={(v) => void (v ? document.documentElement.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen()).catch(() => {})}
            label="Přes celou obrazovku"
          />
        )}
        <Install />
        <hr />
        <div className="row">
          {(g.screen === 'ride' || g.screen === 'gate') && (
            <button
              className="btn"
              onClick={() => {
                cue('press')
                go('hub')
              }}
            >
              <Icon name="House" /> Uložit a&nbsp;domů
            </button>
          )}
          {g.screen === 'ride' && (
            <button className="link" onClick={() => open('help')}>
              Jak se hraje
            </button>
          )}
          {g.screen === 'ride' && g.save.run && !g.save.run.finale && (
            <button className="link dim" onClick={() => open('quit')}>
              Ukončit jízdu
            </button>
          )}
          {g.screen === 'hub' && <Portable />}
          {g.screen === 'hub' && (
            <button className="link dim" onClick={() => open('reset')}>
              Smazat celý postup
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
function Help({ close }: { close: () => void }) {
  const inDive = !!game.save.run?.dive
  return (
    <Modal title="Jak se hraje" onClose={close} wide>
      <div className="help">
        <section>
          <h3>Jízda</h3>
          <p>Projíždíš tři linky a&nbsp;na konci každé někdo čeká. Mezi zastávkami si vybíráš trať: ponory do sítí, vysílání, trh, útočiště, depo a&nbsp;ztráty a&nbsp;nálezy.</p>
          <p>
            <b>Stopa</b> se táhne z&nbsp;ponoru do ponoru a&nbsp;klesne až při přestupu na další linku. Na 100 % tě město najde a&nbsp;jízda končí. Vzpomínky, které přivezeš, rozsvěcejí čtvrti a&nbsp;vracejí do hry nové programy a&nbsp;moduly.
          </p>
        </section>
        <section>
          <h3>Ponor</h3>
          <p>Hraješ na tahy. V&nbsp;každém máš takty na programy a&nbsp;jeden skok zdarma, další stojí takt. Pak pustíš tah a&nbsp;pohne se ICE.</p>
          <p>Nad každým ICE vidíš, co udělá. U&nbsp;sousedních uzlů vidíš, kolik stopy by tě tam stál konec tahu. Ta čísla vždycky platí.</p>
          <p>Splň cíl a&nbsp;odpoj se. Bojovat se vším nemusíš.</p>
          <p>
            Dokud krok neukáže nic nového, dá se <b>vzít zpět</b>. V&nbsp;prázdné síti dojdeš kamkoli jedním kliknutím a&nbsp;<b>Posbírat</b> vezme všechno, na co máš takty.
          </p>
          <p>
            Když to nejde, dá se <b>utéct</b>. Stojí to {TUNE.flee}&nbsp;% stopy za každý stupeň poplachu a&nbsp;z&nbsp;konečné se utéct nedá.
          </p>
          <p>
            <b>Hackera</b> porazit nemusíš, stačí cíl. Když ale padne, vybereš si modul, vylepšíš program a&nbsp;stopa klesne o&nbsp;{SWEEP}&nbsp;%.
          </p>
        </section>
        <section>
          <h3>Minuty a&nbsp;sázky</h3>
          <p>
            Každý ponor má hodiny. Kolik jich zbývá do <b>červené čáry</b>, když se odpojíš, tolik minut si odneseš. Kdo si po ponoru nevezme program, ušetří ještě jednu.
          </p>
          <p>Za minuty přestoupíš na jinou trať, necháš si vylosovat jiné programy, vybalit jiné zboží na trhu, stihneš v&nbsp;útočišti obojí, pustíš lis podruhé nebo jednou za ponor na tah zastavíš hodiny i&nbsp;ICE.</p>
          <p>U&nbsp;ponoru bývá <b>sázka</b>. Co se za ni dostane, vidíš už na mapě.</p>
        </section>
        <section>
          <h3>Depo a&nbsp;nástupiště</h3>
          <p>
            V&nbsp;<b>depu</b> lis spojí dva programy v&nbsp;jeden, který udělá obojí, v&nbsp;ruce zabere jedno místo a&nbsp;často ušetří takt. Některé dvojice skrývají tajný recept. Lis ale nadělá hluk, každé puštění stojí {NOISE}&nbsp;% stopy.
          </p>
          <p>
            Zlatá postava na mapě znamená, že v&nbsp;síti někdo spí. Koho vyvedeš, ten po jízdě čeká na <b>nástupišti</b>. Mluví s&nbsp;tebou, má přání a&nbsp;půjčí ti na jízdu svou věc.
          </p>
        </section>
        <section>
          <h3>Cíle</h3>
          <dl>
            {Object.values(goalText).map((x) => (
              <div key={x.name}>
                <dt>{x.name}</dt>
                <dd>{x.text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h3>Uzly</h3>
          <dl>
            {(Object.keys(nodeName) as (keyof typeof nodeName)[]).filter((k) => k !== 'vstup' && k !== 'uzel').map((k) => (
              <div key={k}>
                <dt>{nodeName[k]}</dt>
                <dd>{nodeText[k]}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="two">
          <h3>Pojmy</h3>
          <dl>
            {Object.keys(glossary).map((k) => (
              <div key={k}>
                <dt className={'t-' + k}>{glossary[k].name}</dt>
                <dd>{glossary[k].text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h3>Klávesy</h3>
          <dl className="keys">
            {[
              ['1 až 0', 'Program v ruce'],
              ['Tab, šipky, Enter', 'Výběr cíle'],
              ['E', 'Pustit tah'],
              ['S', 'Stáhnout, v prázdné síti posbírat'],
              ['Z', 'Vzít zpět'],
              ['Q', 'Odpojit se'],
              ['H', 'Zastavit hodiny'],
              ['Esc', 'Zrušit výběr, nastavení'],
              ['M', 'Zvuk'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>
                  <kbd>{k}</kbd>
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {!inDive && <p className="dim">První ponor tě provede Koi.</p>}
        </section>
      </div>
    </Modal>
  )
}
