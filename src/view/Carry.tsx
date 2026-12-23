import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { count } from '../core/index.ts'
import { people } from '../core/meta.ts'
import { cue } from '../audio/sound.ts'
import { lineOf } from '../world/districts.ts'
import { Modal } from './bits'
import { blank, pack, unpack } from './parcel.ts'
import { Icon } from './icons'
import { install, installable, onOffer } from './offline.ts'
import { former, open, replace, say, useGame, type Save } from './store.ts'

/** One line which tells two saved games apart. */
function Gist({ save }: { save: Save }) {
  const { meta, run } = save
  if (blank(save)) return <>Nová hra, zatím bez jízdy</>
  return (
    <>
      {count(meta.rides, 'jízda', 'jízdy', 'jízd')}, svítí {count(meta.lit.length, 'čtvrť', 'čtvrti', 'čtvrtí')}
      {run ? `, ${people[run.who].name} právě jede po lince ${lineOf(run.act).code}` : ''}
    </>
  )
}
/** Moves the progress to another device, keeps a copy of it, or brings back the game which was here before. */
export function Carry({ close }: { close: () => void }) {
  const g = useGame()
  const [text, setText] = useState(() => g.parcel)
  // undefined: nothing to look at yet, null: there is no progress in it
  const [found, setFound] = useState<Save | null>()
  const file = useRef<HTMLInputElement>(null)
  const [old] = useState(former)
  useEffect(() => {
    g.parcel = ''
    let gone = false
    if (!text.trim()) setFound(undefined)
    else void unpack(text).then((x) => gone || setFound(x ?? null))
    return () => void (gone = true)
  }, [text, g])
  const swap = (save: Save) => {
    cue('gate')
    replace(save)
    say('Postup je tady.', false)
  }
  const link = async () => `${location.origin}${location.pathname}#${await pack(g.save)}`
  const copy = async () => {
    cue('press')
    try {
      // The browser of Safari lets nobody write later than right at the click, so it gets a promise.
      if (typeof ClipboardItem === 'function') await navigator.clipboard.write([new ClipboardItem({ 'text/plain': link().then((t) => new Blob([t], { type: 'text/plain' })) })])
      else await navigator.clipboard.writeText(await link())
      say('Odkaz je ve schránce. Pošli si ho a otevři na druhém zařízení.', false)
    } catch {
      say('Schránka je zavřená, ulož si radši soubor.')
    }
  }
  const keep = async () => {
    cue('press')
    const it = new File([await link()], 'ghostline-postup.txt', { type: 'text/plain' })
    if (matchMedia('(hover: none)').matches && navigator.canShare?.({ files: [it] })) return void navigator.share({ files: [it] }).catch(() => {})
    const a = document.createElement('a')
    a.href = URL.createObjectURL(it)
    a.download = it.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  return (
    <Modal title="Přenést postup" onClose={close}>
      <div className="set carry">
        {!blank(g.save) && (
          <>
            <p>Postup zůstává jen v&nbsp;tomhle prohlížeči. Odkaz ho přenese do telefonu, do jiného počítače nebo do nainstalované hry.</p>
            <p className="gist">
              <small>Tady máš</small>
              <Gist save={g.save} />
            </p>
            <div className="row">
              <button className={'btn ' + (found ? '' : 'primary')} data-go="copy-save" onClick={copy}>
                <Icon name="Copy" /> Zkopírovat odkaz
              </button>
              <button className="link" onClick={keep}>
                Uložit do souboru
              </button>
            </div>
            <hr />
          </>
        )}
        <label className="paste">
          <span>Máš odkaz nebo soubor odjinud?</span>
          <textarea rows={2} value={text} placeholder="Vlož odkaz sem" spellCheck={false} autoComplete="off" autoCapitalize="off" onChange={(e) => setText(e.target.value)} />
        </label>
        {found === null && <p className="wrong">Tohle není celý postup. Zkus ho zkopírovat znovu.</p>}
        {found ? (
          <>
            <p className="gist">
              <small>V&nbsp;odkazu je</small>
              <Gist save={found} />
            </p>
            <div className="row">
              <button className="btn primary" data-go="take-save" onClick={() => swap(found)}>
                Převzít tenhle postup
              </button>
              <small className="dim">{blank(g.save) ? '' : 'To, co je tady teď, se schová a\u00a0dá se vrátit.'}</small>
            </div>
          </>
        ) : (
          <div className="row">
            <button className="link" onClick={() => file.current?.click()}>
              Vybrat soubor
            </button>
          </div>
        )}
        <input ref={file} type="file" accept=".txt,text/plain" hidden onChange={(e) => void e.target.files?.[0]?.text().then(setText)} />
        {old && !blank(old) && (
          <>
            <hr />
            <p className="gist">
              <small>Schovaná hra</small>
              <Gist save={old} />
            </p>
            <div className="row">
              <button className="link" data-go="former-save" onClick={() => swap(old)}>
                Vrátit ji na místo téhle
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
/** The way out of the browser, wherever there is one. */
export function Install() {
  const way = useSyncExternalStore(onOffer, installable)
  if (!way) return null
  return (
    <div className="set-row">
      <span>
        <b>Hra jako aplikace</b>
        <small>
          {way === 'ios'
            ? 'V\u00a0Safari dej Sdílet a\u00a0Přidat na plochu. Hra pak běží přes celou obrazovku i\u00a0bez signálu. Postup si přenes odkazem, má tam svůj vlastní.'
            : way === 'mac'
              ? 'V\u00a0Safari dej Soubor a\u00a0Přidat do Docku. Hra pak běží ve svém okně i\u00a0bez signálu.'
              : 'Vlastní ikona, celá obrazovka a\u00a0hraní bez signálu'}
        </small>
      </span>
      {way === 'ask' && (
        <button className="btn" data-go="install" onClick={() => void install()}>
          <Icon name="Download" /> Nainstalovat
        </button>
      )}
    </div>
  )
}
export const Portable = () => (
  <button className="link" data-go="carry" onClick={() => open('carry')}>
    Přenést postup
  </button>
)
