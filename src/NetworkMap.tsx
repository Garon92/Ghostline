import { useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Monitor } from 'lucide-react'
import type { Game, Target } from './game'
import './map.css'

type MapProps = {
  game: Game
  onSelect: (targetId: string) => void
  expanded?: boolean
  visibleIds?: string[]
}

type Point = [longitude: number, latitude: number]
type Pin = { index: number; point: Point; name: string; members: Target[] }
const home: Point = [14, 50]
const pageSize = 9
const regions: [name: string, point: Point][] = [
  ['Kalifornie', [-121, 39]],
  ['Québec', [-73, 48]],
  ['Brazílie', [-46, -18]],
  ['Japonsko', [136, 37]],
  ['Sibiř', [86, 55]],
  ['Aljaška', [-151, 62]],
  ['Austrálie', [145, -29]],
  ['Sahara', [-5, 20]],
  ['Kongo', [17, -4]],
  ['Alberta', [-109, 67]],
  ['Egypt', [34, 24]],
  ['Grónsko', [-41, 69]],
  ['Indie', [77, 18]],
  ['Jižní Afrika', [25, -31]],
  ['Amazonie', [-66, 4]],
  ['Mexiko', [-95, 14]],
  ['Ural', [51, 60]],
  ['Borneo', [111, -3]],
]

// Distribute each tier across the map independently of sorting and search results.
function regionOf(target: Target) {
  const n = Number(target.id.split('-')[1]) - 1
  // Each district has 16 servers in ascending difficulty. These two steps
  // are coprime to 18 and distribute all tiers and specialties to each region.
  if (!target.bot && n >= 48) {
    const district = Math.floor((n - 48) / 16)
    const slot = (n - 48) % 16
    return (17 * district + 11 * slot) % regions.length
  }
  const band = (Math.floor(n / 6) + Number(target.bot)) % 3
  return band === 2 ? 12 + (n % 6) : (n % 6) * 2 + band
}

export function targetRegion(t: Target): string {
  return regions[regionOf(t)][0]
}

function position([lon, lat]: Point) {
  return { left: ((180 + lon) / 360) * 100 + '%', top: ((88 - lat) / 144) * 100 + '%' }
}

function collectPins(game: Game, targets: Target[], active: Set<string>, expanded: boolean) {
  const pins: Pin[] = regions.map(([name, point], index) => ({ name, point, index, members: [] }))
  for (const target of targets) pins[regionOf(target)].members.push(target)
  if (expanded) return pins.filter((pin) => pin.members.length)

  // On the dashboard each point opens one target. Keep every live operation in view,
  // even when two of them would otherwise be represented by the same marker.
  const priority = (t: Target) => {
    if (active.has(t.id)) return 5
    if (t.accessUntil > game.time) return 4
    if (t.linkUntil > game.time) return 3
    if (t.level > game.upgrades.decoder) return 0
    return t.visits ? 1 : 2
  }
  const extra: Target[] = []
  for (const pin of pins) {
    const preferBot = pin.index % 3 !== 0
    pin.members.sort(
      (a, b) =>
        priority(b) - priority(a) ||
        a.visits - b.visits ||
        b.level - a.level ||
        Number(b.bot === preferBot) - Number(a.bot === preferBot),
    )
    extra.push(...pin.members.splice(1).filter((t) => active.has(t.id)))
  }
  for (const target of extra) {
    const free = pins.find((pin) => !pin.members.length || !active.has(pin.members[0].id))
    if (free) free.members = [target]
  }
  return pins
    .filter((pin) => pin.members.length)
    .sort((a, b) => priority(b.members[0]) - priority(a.members[0]) || a.index - b.index)
    .slice(0, 12)
}

// Only link to a hub closer to the top of the list, so no cycles are created.
function nearbyHub(pins: Pin[], [x, y]: Point, index: number) {
  let nearest = home
  let distance = 85
  for (const pin of pins) {
    if (pin.index >= index) continue
    const d = Math.hypot(pin.point[0] - x, pin.point[1] - y)
    if (d < distance) {
      nearest = pin.point
      distance = d
    }
  }
  return nearest
}

function route([fromX, fromY]: Point, [toX, toY]: Point) {
  const arc = Math.abs(toX - fromX) > 105 ? 53 : Math.hypot(toX - fromX, toY - fromY) * 0.18
  const x = 180 + (fromX + toX) / 2 + (toY - fromY) * 0.16
  const y = Math.max(-16, 88 - (fromY + toY) / 2 - arc)
  return `M${180 + fromX} ${88 - fromY} Q${x} ${y} ${180 + toX} ${88 - toY}`
}

function description(t: Target) {
  return t.bot
    ? `Hacker ${t.name}, síla ${t.level}, ${t.ip}`
    : `Server ${t.name}, úroveň ${t.level}, ${t.ip}, ${t.specialty}`
}

// Return to the world when the filter changes, retaining the current region on re-sort.
export function NetworkMap(props: MapProps) {
  return <MapView key={props.visibleIds?.slice().sort().join(',')} {...props} />
}

function MapView({ game, onSelect, expanded = false, visibleIds }: MapProps) {
  const [highlight, setHighlight] = useState(-1)
  const [region, setRegion] = useState(-1)
  const [page, setPage] = useState(0)
  const world = useRef<HTMLDivElement>(null)
  const active = new Set(game.tasks.map((task) => task.targetId))
  if (game.duel) active.add(game.duel.botId)
  if (game.threat) active.add(game.threat.botId)
  const order = visibleIds && new Map(visibleIds.map((id, i) => [id, i]))
  const targets = order ? game.targets.filter((t) => order.has(t.id)) : game.targets
  const pins = collectPins(game, targets, active, expanded)
  const cluster = pins.find((pin) => pin.index === region && pin.members.length > 1)
  const isActive = (t: Target) => active.has(t.id)

  if (cluster) {
    const { left, top } = position(cluster.point)
    const pageCount = Math.ceil(cluster.members.length / pageSize)
    cluster.members.sort((a, b) => (order ? order.get(a.id)! - order.get(b.id)! : a.level - b.level))
    const members = cluster.members.slice(page * pageSize, (page + 1) * pageSize)
    const columns = members.length <= 2 ? members.length : members.length === 4 ? 2 : 3
    const rows = Math.ceil(members.length / columns)
    const close = () => {
      setRegion(-1)
      setPage(0)
      requestAnimationFrame(() =>
        world.current
          ?.querySelector<HTMLButtonElement>(`[data-region="${region}"]`)
          ?.focus({ preventScroll: true }),
      )
    }
    return (
      <div
        className="net-map net-zoom"
        role="group"
        aria-label={cluster.name}
        style={{ backgroundPosition: `${left} ${top}, center, center, center` }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') close()
        }}
      >
        <div className="net-title">
          <button className="net-back" type="button" aria-label="Zpět na mapu" onClick={close} autoFocus>
            <ArrowLeft size={15} /> Mapa
          </button>
          <strong>{cluster.name}</strong>
          {pageCount > 1 && (
            <div className="net-pages">
              <button
                type="button"
                className="net-prev"
                aria-label="Předchozí strana oblasti"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <span className="net-page" aria-live="polite">
                {page + 1}/{pageCount}
              </span>
              <button
                type="button"
                className="net-next"
                aria-label="Další strana oblasti"
                disabled={page === pageCount - 1}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
        <div
          className="net-endpoints"
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          }}
        >
          <svg viewBox={`0 0 ${columns * 100} ${rows * 100}`} preserveAspectRatio="none" aria-hidden="true">
            {members.slice(1).map((t, i) => {
              const x = 50 + ((i + 1) % columns) * 100
              const y = 50 + Math.floor((i + 1) / columns) * 100
              return <path key={t.id} d={`M${x} ${y} ${x === 50 ? 'v-100' : 'h-100'}`} />
            })}
          </svg>
          {members.map((t) => (
            <button
              type="button"
              key={t.id}
              title={description(t)}
              aria-label={description(t)}
              className={`net-endpoint ${t.bot ? 'is-bot' : ''} ${isActive(t) ? 'is-busy' : ''}`}
              onClick={() => onSelect(t.id)}
            >
              <b>{t.name}</b>
              <small data-specialty={t.specialty}>
                {t.bot ? 'Hacker' : 'Server'} Úr. {t.level}
              </small>
              <span>{t.ip}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      ref={world}
      className={expanded ? 'net-map net-map--expanded' : 'net-map'}
      role="group"
      aria-label="Uzly v síti"
    >
      <svg viewBox="0 0 360 144" preserveAspectRatio="none" aria-hidden="true">
        {pins.map(({ members, point, index }, order) => {
          const selected = highlight === index || members.some(isActive)
          const direct = selected || order < 6
          const path = route(direct ? home : nearbyHub(pins, point, index), point)
          return (
            <g key={index} className={selected ? 'is-selected' : direct ? 'is-direct' : ''}>
              <path d={path} />
              {direct && (
                <path
                  className="net-packet"
                  pathLength="100"
                  d={path}
                  style={{ animationDelay: `-${index * 0.45}s` }}
                />
              )}
            </g>
          )
        })}
      </svg>
      {pins.map(({ index, point, name, members }) => {
        const target = members[0]
        const grouped = members.length > 1
        const bots = members.filter((t) => t.bot).length
        const counts = `Servery ${members.length - bots} · Hackeři ${bots}`
        const type = bots === members.length ? 'is-bot' : ''
        const marker = `linear-gradient(to right, var(--bot) ${(100 * bots) / members.length}%, var(--node) 0)`
        return (
          <button
            key={index}
            data-region={index}
            type="button"
            className={`net-pin ${type} ${grouped ? 'is-cluster' : ''} ${members.some(isActive) ? 'is-busy' : ''}`}
            style={position(point)}
            aria-label={grouped ? `Otevřít oblast ${name}. ${counts}` : description(target)}
            onMouseEnter={() => setHighlight(index)}
            onMouseLeave={() => setHighlight(-1)}
            onFocus={() => setHighlight(index)}
            onBlur={() => setHighlight(-1)}
            onClick={() => (grouped ? setRegion(index) : onSelect(target.id))}
          >
            <span className="net-beacon" style={grouped ? { backgroundImage: marker } : undefined}>
              {grouped && <b>{members.length}</b>}
            </span>
            {grouped && <span className="net-city">{name}</span>}
            <span
              className={`net-hint ${point[1] > 24 ? 'below' : ''} ${point[0] > 65 ? 'west' : point[0] < -65 ? 'east' : ''}`}
              aria-hidden="true"
            >
              {grouped ? name : target.name}
              <small>
                {grouped
                  ? counts
                  : target.bot
                    ? `Hacker · ${game.bots.find((b) => b.id === target.id)?.style}`
                    : `Server · Úr. ${target.level}`}
              </small>
            </span>
          </button>
        )
      })}
      <span
        className="net-pin is-home"
        style={position(home)}
        tabIndex={0}
        role="img"
        aria-label={`Tvůj počítač, ${game.name}, ${game.ip}`}
      >
        <span className="net-beacon">
          <Monitor size={13} strokeWidth={2.25} />
        </span>
        <span className="net-hint below" aria-hidden="true">
          {game.name} · ty<small>{game.ip}</small>
        </span>
      </span>
    </div>
  )
}
