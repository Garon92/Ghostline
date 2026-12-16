import { useMemo, useState, useRef, useEffect } from 'react'
import {
  Archive,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircuitBoard,
  Download,
  GraduationCap,
  HardDrive,
  Layers,
  PackageOpen,
  Plus,
  Server,
  Trash2,
} from 'lucide-react'
import type { Specialty, Target } from './game'
import { owner } from './rivals'
import {
  driveSlots,
  capacity,
  used,
  size,
  effect,
  paired,
  fileName,
  fileLock,
  takeFile,
  expansionCosts,
  expandDrive,
  editFile,
  fileIssue,
  mergeIssue,
  license,
  licenseIssue,
  merge,
  fusion,
  studyIssue,
  study,
  findFile,
  studies,
  subjects,
  programs,
  families,
  editions,
  type DriveFile,
} from './drive'
import { left, money, pct, useGame } from './ui'
import { Select } from './Select'
import { formula, recipes, stock } from './logistics'
import './drive.css'

const labels = { money: 'Peníze', duration: 'Čas', rep: 'REP', heat: 'Stopa' }

// Each program has a distinct glyph cut out of its data tile.
const signs: Record<Specialty, string> = {
  Rozcestník: 'M5 7h6l6 9-6 9H5l6-9zm10 0h6l6 9-6 9h-6l6-9z',
  Archiv: 'M6 6h20v4H6zm0 8h20v4H6zm0 8h13v4H6z',
  Úkryt: 'M16 3 28 10v12l-12 7-12-7V10zm0 6-7 4v6l7 4z',
  Prestiž: 'M14 4h4v11h-4zM7 10l4 2-4 8-4-2zm18 0 4 8-4 2-4-8zm-9 7 8 11H8z',
  Těžba: 'M16 3 28 10l-6 4-6-4-5 3V7zM4 10l6 4v6l6 4-6 3-6-4zm24 3V23l-11 6v-7l5-3v-3z',
  Trezor: 'M4 7h24L16 28zm8 4 4 8 4-8z',
}
function Tile({ family }: { family: Specialty }) {
  return (
    <svg className="disk-tile" data-family={family} aria-hidden viewBox="0 0 40 40">
      <path
        d="M1 1h30l8 8v30H1Z"
        stroke="currentColor"
        fill="currentColor"
        fillOpacity=".08"
        strokeOpacity=".5"
      />
      <path d={signs[family]} transform="translate(4 4)" fill="currentColor" fillRule="evenodd" />
      <path d="M1 8V1h9M32 39h7v-7" stroke="currentColor" fill="none" strokeWidth="2" />
    </svg>
  )
}

function Effect({ file }: { file: DriveFile }) {
  const { g } = useGame()
  const e = effect(file)
  return (
    <div className="disk-effect">
      <span>{e.scope}</span>
      <b>
        {labels[e.bonus]} {e.bonus === 'duration' || e.bonus === 'heat' ? '−' : '+'}
        {e.bonusPercent} %
      </b>
      {paired(g, file) ? (
        <b>Souhra</b>
      ) : (
        <em>
          {labels[e.penalty]} +{e.penaltyPercent} %
        </em>
      )}
    </div>
  )
}

export function FindFile({ t }: { t: Target }) {
  const { g, commit, go } = useGame()
  if (t.bot) return null
  const kept = g.drive?.files.find((file) => file.id === t.id)
  const file = kept ?? findFile(t)
  const reason = fileLock(g, t)

  return (
    <div className="drive-find" data-source={t.id}>
      <Tile family={file.family} />
      <div>
        <strong>{fileName(file)}</strong>
        <small>
          {kept
            ? file.installed
              ? 'Zapojeno'
              : file.archived
                ? 'V archivu'
                : 'Na disku'
            : size(file) + ' bl. · ' + (reason ?? programs[file.family].scope)}
        </small>
      </div>
      {reason ? (
        <button className="text-button" data-drive="open" onClick={() => go('city', 'drive')}>
          Disk <ChevronRight size={14} />
        </button>
      ) : (
        <button
          className="btn small"
          data-drive="take"
          onClick={() => commit(takeFile(g, t.id), fileName(file) + ' uloženo.')}
        >
          <Download size={14} /> Uložit
        </button>
      )}
    </div>
  )
}

function Blocks({ archive = false }: { archive?: boolean }) {
  const { g } = useGame()
  const count = used(g, archive),
    total = capacity(g, archive)
  const cells =
    g.drive?.files.filter((f) => f.archived === archive).flatMap((f) => Array<DriveFile>(size(f)).fill(f)) ??
    []
  const Icon = archive ? Archive : HardDrive
  return (
    <div className="disk-blocks">
      <div>
        <Icon size={16} />
        {archive ? 'Archiv' : 'Místní disk'}{' '}
        <b>
          {count} / {total}
        </b>
      </div>
      <div
        role="meter"
        aria-label={archive ? 'Archiv' : 'Místní disk'}
        aria-valuenow={count}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        {Array.from({ length: total }, (_, i) => (
          <i key={i} data-family={cells[i]?.family} title={cells[i] ? fileName(cells[i]) : 'Volný blok'} />
        ))}
      </div>
    </div>
  )
}

function Mount({ file }: { file: DriveFile }) {
  const { g, commit } = useGame()
  const issue = fileIssue(g, file, 'install')
  return (
    <button
      className={'btn small ' + (file.installed ? 'subtle' : '')}
      data-drive="install"
      disabled={!!issue}
      title={issue ?? fileName(file)}
      onClick={() => commit(editFile(g, file.id, 'install'))}
    >
      {file.installed ? 'Odpojit' : 'Zapojit'}
    </button>
  )
}

function InventoryFile({ file: f, locate }: { file: DriveFile; locate: () => void }) {
  const { g, commit, go } = useGame()
  const [detail, setDetail] = useState<'delete' | 'fuse' | null>(null)
  const [donorId, setDonor] = useState('')
  const options = g.drive!.files.filter(
    (x) => x.family === f.family && x.version === f.version && x.id !== f.id && !x.archived,
  )
  const donor = options.find((x) => x.id === donorId) ?? options.find((x) => !x.installed) ?? options[0]
  const quote = fusion[f.version - 1]
  const issue = mergeIssue(g, f, donor)
  const licenseLock = licenseIssue(g, f)
  const move = fileIssue(g, f, 'move')
  const lock = fileIssue(g, f, 'remove')
  const mount = fileIssue(g, f, 'install')
  return (
    <article className="disk-file panel" data-file={f.id}>
      <div className="disk-name">
        <Tile family={f.family} />
        <div>
          <h3>{fileName(f)}</h3>
          <small>
            {f.source} · {size(f)} bl. · {f.archived ? 'Archiv' : f.installed ? 'Zapojeno' : 'Disk'}
          </small>
        </div>
      </div>
      <Effect file={f} />
      <button className="text-button" onClick={() => go('city', 'backbone')}>
        Dílna · {recipes[formula[f.family]].name} · {f.installed ? 'odemčeno' : 'po zapojení'}
      </button>
      <div className="disk-buttons">
        {!f.archived && <Mount file={f} />}
        {!lock && (
          <>
            {!f.archived && quote && (
              <button
                className="btn small subtle"
                data-drive="fuse"
                onClick={() => setDetail(detail === 'fuse' ? null : 'fuse')}
              >
                Vylepšit
              </button>
            )}
            <button
              className="btn small subtle"
              disabled={!!move}
              title={move ?? undefined}
              data-drive="move"
              onClick={() => {
                commit(editFile(g, f.id, 'move'))
                setDetail(null)
              }}
            >
              {f.archived ? 'Na disk' : 'Archivovat'}
            </button>
            <button
              className="disk-trash"
              aria-label={'Smazat soubor ' + f.source}
              data-drive="remove"
              onClick={() => setDetail(detail === 'delete' ? null : 'delete')}
            >
              <Trash2 size={16} />
            </button>
          </>
        )}
      </div>
      {!detail && ((mount && !f.archived) || (!lock && move)) && (
        <small>{(!f.archived && mount) || move}</small>
      )}
      {detail === 'delete' && !lock && (
        <div className="disk-confirm">
          <p>Smažeš i všechna vylepšení. Původní soubor zůstane na serveru {f.source}.</p>
          <button className="btn small subtle" onClick={() => setDetail(null)}>
            Zpět
          </button>
          <button
            className="btn small reset"
            data-drive="confirm"
            onClick={() => commit(editFile(g, f.id, 'remove'))}
          >
            Smazat
          </button>
        </div>
      )}
      {detail === 'fuse' && !lock && quote && (
        <div className="disk-confirm">
          <p>
            Nová verze si zachová edici {editions[f.edition].name} ze serveru {f.source}. Sloučení spotřebuje
            druhou kopii.
          </p>
          <Effect file={{ ...f, version: f.version + 1 }} />
          {donor ? (
            <Select
              label="Spotřebovat kopii"
              value={donor.id}
              onChange={setDonor}
              items={options.map((o) => ({ value: o.id, label: o.source, detail: editions[o.edition].name }))}
            />
          ) : (
            <button className="text-button" onClick={locate}>
              Najít druhou kopii <ArrowRight size={15} />
            </button>
          )}
          {donor && issue && <small>{issue}</small>}
          {donor && (
            <button
              className="btn small"
              data-drive="merge"
              disabled={!!issue}
              onClick={() => {
                if (donor && commit(merge(g, f.id, donor.id))) setDetail(null)
              }}
            >
              Sloučit · {money(quote.cost)} · {quote.seconds} s
            </button>
          )}
          <p>Univerzitní licence nevyžaduje druhou kopii. Zabere jeden blok navíc.</p>
          <button
            className="btn small subtle"
            data-drive="license"
            disabled={!!licenseLock}
            onClick={() => {
              if (commit(license(g, f.id))) setDetail(null)
            }}
          >
            Koupit v{f.version + 1} hned · {money(quote.license)}
          </button>
          {licenseLock && <small>{licenseLock}</small>}
        </div>
      )}
    </article>
  )
}

type Filter = { family?: Specialty; version?: number }
function Catalogue({ initial }: { initial: Filter }) {
  const { g, open } = useGame()
  const [version, setVersion] = useState(initial.version ? String(initial.version) : '')
  const [edition, setEdition] = useState('')
  const [family, setFamily] = useState<string>(initial.family ?? '')
  const [page, setPage] = useState(0)
  const files = useMemo(
    () => g.targets.filter((t) => !t.bot).map((t) => ({ t, f: findFile(t) })),
    [g.targets],
  )
  const stored = new Set(g.drive?.files.map((f) => f.id))
  const guards = new Set(g.bots.filter((b) => b.holding && b.id !== g.ally?.botId).map((b) => b.holding))
  const candidates = files.filter(
    ({ f }) =>
      !stored.has(f.id) && (!version || String(f.version) === version) && (!edition || f.edition === edition),
  )
  const rank = (t: Target) => (t.accessUntil > g.time ? -1 : t.level + (guards.has(t.id) ? 0.5 : 0))
  candidates.sort((a, b) => rank(a.t) - rank(b.t))
  const chosen = candidates.filter(({ f }) => f.family === family)
  const current = Math.min(page, Math.max(0, Math.ceil(chosen.length / 6) - 1))
  return (
    <>
      <p>
        Vyber podle účinku. Na serveru spusť Průnik, pak ulož soubor. Teprve po zapojení na disku se projeví
        zelený bonus i oranžová nevýhoda.
      </p>
      <div className="disk-filter">
        <Select
          label="Program"
          value={family}
          onChange={(v) => {
            setFamily(v)
            setPage(0)
          }}
          items={[
            { value: '', label: 'Všechny programy' },
            ...families.map((f) => ({ value: f, label: programs[f].name })),
          ]}
        />
        <Select
          label="Verze"
          value={version}
          onChange={(v) => {
            setVersion(v)
            setPage(0)
          }}
          items={[
            { value: '', label: 'Všechny verze' },
            ...['1', '2', '3'].map((v) => ({ value: v, label: 'Verze ' + v })),
          ]}
        />
        <Select
          label="Edice"
          value={edition}
          onChange={(v) => {
            setEdition(v)
            setPage(0)
          }}
          items={[
            { value: '', label: 'Všechny edice' },
            ...Object.entries(editions).map(([v, e]) => ({ value: v, label: e.name })),
          ]}
        />
      </div>
      <div className="disk-grid">
        {(family
          ? chosen.slice(current * 6, current * 6 + 6)
          : families.map((key) => candidates.find(({ f }) => f.family === key))
        ).map((item) => {
          if (!item) return null
          const { t, f } = item
          return (
            <article className="disk-file panel" key={t.id}>
              <div className="disk-name">
                <Tile family={f.family} />
                <div>
                  <h3>{fileName(f)}</h3>
                  <small>
                    {f.family} · {size(f)} bl.
                  </small>
                </div>
              </div>
              <Effect file={f} />
              <span>Recept v dílně · {recipes[formula[f.family]].name}</span>
              <button className="disk-source" data-drive="source" onClick={() => open(t.id)}>
                <Server size={15} />
                <b>{t.name}</b>
                <small>
                  {t.accessUntil > g.time
                    ? 'Přístup'
                    : (owner(g, t) ? owner(g, t)!.name + ' · ' : '') + 'Úr. ' + t.level}
                </small>
                <ChevronRight size={15} />
              </button>
              {!family && (
                <button
                  className="text-button"
                  onClick={() => {
                    setFamily(f.family)
                    setPage(0)
                  }}
                >
                  Další zdroje <ArrowRight size={14} />
                </button>
              )}
            </article>
          )
        })}
      </div>
      {!(family ? chosen : candidates).length && <p>Žádný další zdroj. Změň verzi nebo edici.</p>}
      {chosen.length > 6 && (
        <div className="disk-buttons">
          <button className="btn small subtle" disabled={!current} onClick={() => setPage(current - 1)}>
            Zpět
          </button>
          <small>
            {current + 1} / {Math.ceil(chosen.length / 6)}
          </small>
          <button
            className="btn small subtle"
            disabled={(current + 1) * 6 >= chosen.length}
            onClick={() => setPage(current + 1)}
          >
            Další
          </button>
        </div>
      )}
    </>
  )
}

function University() {
  const { g, commit } = useGame()
  return (
    <>
      <p>
        V Souborech sluč dvě kopie stejné verze nebo kup okamžitou licenci až po v4. Specializace vyžaduje oba
        programy na disku od v3, jeden ve v4. Výzkum je nespotřebuje. Po všech třech specializacích se otevře
        třetí slot.
      </p>
      <div className="disk-grid">
        {subjects.map((key) => {
          const s = studies[key],
            reason = studyIssue(g, key),
            done = g.drive?.studies.includes(key)
          return (
            <article className="disk-file panel" key={key} data-study={key}>
              <div className="disk-name">
                {done ? <Check size={23} /> : <GraduationCap size={23} />}
                <h3>{s.title}</h3>
              </div>
              {key === 'twin' ? (
                <p>Na disku měj dva různé programy. Získáš druhý slot.</p>
              ) : (
                <>
                  <div className="disk-pair">
                    {s.pair.map((f) => (
                      <span key={f}>
                        <Tile family={f} />
                        {programs[f].name}
                      </span>
                    ))}
                  </div>
                  <p>Zapoj oba programy od v3. Souhra zruší jejich nevýhody.</p>
                </>
              )}
              {done ? (
                <b className="cash">Dokončeno</b>
              ) : (
                <>
                  {reason && <small>{reason}</small>}
                  <button
                    className="btn small"
                    disabled={!!reason}
                    data-drive="study"
                    onClick={() => commit(study(g, key))}
                  >
                    Zkoumat · {money(s.cost)} · {s.seconds} s
                  </button>
                </>
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}

export function Drive() {
  const { g, commit, go, open } = useGame()
  const [tab, setTab] = useState(g.drive?.files.length ? 0 : 1)
  const count = g.drive?.files.length ?? 0
  const previous = useRef(count)
  useEffect(() => {
    if (count > previous.current) setTab(0)
    previous.current = count
  }, [count])
  const [initial, setInitial] = useState<Filter>({})
  const files = g.drive?.files ?? [],
    active = files.filter((f) => f.installed)
  const cost = expansionCosts[g.drive?.expansion ?? 0]
  const project = g.drive?.project
  const ready = g.targets.find((t) => !t.bot && t.accessUntil > g.time && !fileLock(g, t))
  const candidate = files.find((f) => !f.archived && !f.installed && !fileIssue(g, f, 'install'))
  const delivery = stock(g, 'archive').ready
  const start = g.targets.find((t) => t.id === 'node-1')!
  return (
    <div className="drive-page stack">
      <div className="disk-head panel">
        <section>
          <h2>
            <HardDrive size={19} /> Úložiště
          </h2>
          <Blocks />
          <Blocks archive />
          {cost ? (
            <button
              className="text-button"
              disabled={g.money < cost}
              data-drive="expand"
              onClick={() => commit(expandDrive(g))}
            >
              <Plus size={14} />
              Obě úložiště +4 · {money(cost)}
            </button>
          ) : (
            <small>Plná kapacita</small>
          )}
          {cost && g.money < cost && <small>V peněžence chybí {money(cost - g.money)}.</small>}
        </section>
        <section>
          <h2>
            <CircuitBoard size={19} />
            Zapojené programy{' '}
            <small>
              {active.length} / {driveSlots(g)}
            </small>
          </h2>
          {active.map((f) => (
            <div className="disk-active" key={f.id}>
              <Tile family={f.family} />
              <div>
                <b>{fileName(f)}</b>
                <Effect file={f} />
              </div>
              <Mount file={f} />
            </div>
          ))}
          {active.length < driveSlots(g) &&
            (candidate ? (
              <div className="disk-quick">
                <div>
                  <b>Volné místo · {fileName(candidate)}</b>
                  <Effect file={candidate} />
                </div>
                <button
                  className="btn small"
                  onClick={() => commit(editFile(g, candidate.id, 'install'), 'Program je aktivní.')}
                >
                  Zapojit
                </button>
              </div>
            ) : ready ? (
              <div className="disk-quick">
                <div>
                  <b>Přístup k serveru {ready.name}</b>
                  <Effect file={findFile(ready)} />
                </div>
                <button
                  className="btn small"
                  onClick={() => commit(takeFile(g, ready.id), 'Soubor je na disku.')}
                >
                  Uložit {programs[ready.specialty].name}
                </button>
              </div>
            ) : !files.length ? (
              <div className="disk-quick">
                <div>
                  <b>První program · Skok</b>
                  <p>
                    Urychlí průniky, ale zanecháš větší stopu. Na serveru zvol Průnik a po dokončení Uložit.
                  </p>
                </div>
                <button className="btn small" onClick={() => open(start.id)}>
                  Otevřít {start.name} <ArrowRight size={14} />
                </button>
              </div>
            ) : (
              <button
                className="disk-free"
                onClick={() => {
                  setTab(1)
                  setInitial({})
                  document.querySelector('.drive-page .tabs')?.scrollIntoView({ block: 'center' })
                }}
              >
                <Plus size={17} /> Najít další program
              </button>
            ))}
          {!!delivery && (
            <button className="text-button" onClick={() => go('home')}>
              Zásilka × {delivery} · vybrat soubor na mapě <ArrowRight size={14} />
            </button>
          )}
          {driveSlots(g) < 3 && (
            <button className="text-button" onClick={() => setTab(2)}>
              Zapojit více programů · Univerzita <ArrowRight size={14} />
            </button>
          )}
        </section>
      </div>
      {project && (
        <div className="disk-project panel">
          <b>
            <GraduationCap size={18} />
            {project.kind === 'study'
              ? studies[project.key].title
              : 'Sloučení · ' + files.find((f) => f.id === project.base)?.source}
          </b>
          <span>{left(project.end, g.time)}</span>
          <div className="track">
            <i style={{ width: pct((g.time - project.start) / (project.end - project.start)) }} />
          </div>
        </div>
      )}
      <div className="tabs">
        {[PackageOpen, BookOpen, Layers].map((Icon, i) => (
          <button
            key={i}
            className={'tag' + (i === tab ? ' selected' : '')}
            aria-pressed={tab === i}
            data-drive={['files', 'catalog', 'university'][i]}
            onClick={() => {
              setTab(i)
              setInitial({})
            }}
          >
            <Icon size={15} />
            {
              [
                'Soubory · ' + files.length,
                'Katalog',
                'Univerzita · ' + (g.drive?.studies.length ?? 0) + '/4',
              ][i]
            }
          </button>
        ))}
      </div>
      {tab === 2 ? (
        <University />
      ) : tab === 0 && !files.length ? (
        <div className="disk-file panel">
          <h3>Na disku zatím nic není</h3>
          <p>V katalogu vyber program. Po získání přístupu k jeho serveru ho můžeš uložit a zapojit.</p>
          <button className="text-button" onClick={() => setTab(1)}>
            Najít program <ArrowRight size={14} />
          </button>
        </div>
      ) : tab === 0 ? (
        <>
          <p>
            Zapojení působí na nové operace. Archiv uvolní místo na disku. Silnější verzi získáš sloučením
            dvou kopií nebo nákupem licence.
          </p>
          <div className="disk-grid">
            {files.map((f) => (
              <InventoryFile
                key={f.id}
                file={f}
                locate={() => {
                  setInitial({ family: f.family, version: f.version })
                  setTab(1)
                }}
              />
            ))}
          </div>
        </>
      ) : (
        <Catalogue initial={initial} />
      )}
    </div>
  )
}
