import { useState } from 'react'
import { Monitor } from 'lucide-react'
import type { Game, Target } from './game'
import './map.css'

type MapProps = {
  game: Game
  onSelect: (targetId: string) => void
  expanded?: boolean
}

type Point = [longitude: number, latitude: number]
type Pin = { target: Target; point: Point; index: number; busy: boolean; priority: boolean }
const home: Point = [14, 50]

// Locations are stable when switching from the overview to the full map.
const servers: Point[] = [
  [-120, 38],
  [-46, -18],
  [86, 55],
  [145, -29],
  [17, -4],
  [-148, 63],
  [-70, -43],
  [36, 23],
  [116, -22],
  [-42, 70],
  [-5, 19],
  [113, 60],
]
const rivals: Point[] = [
  [-73, 46],
  [136, 37],
  [76, 18],
  [-97, 19],
  [25, -30],
  [-111, 66],
  [-67, 2],
  [46, 58],
  [47, -15],
  [106, 2],
  [148, 61],
  [106, 32],
]

function position([lon, lat]: Point) {
  return { left: ((180 + lon) / 360) * 100 + '%', top: ((88 - lat) / 144) * 100 + '%' }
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

export function NetworkMap({ game, onSelect, expanded = false }: MapProps) {
  const [highlight, setHighlight] = useState('')
  const active = new Set(game.tasks.map((task) => task.targetId))
  const mission = game.missions[0]?.targetId
  const threat = game.threat?.botId
  let bots = 0,
    nodes = 0
  const locations = game.targets.map((target) => {
    const index = target.bot ? bots++ : nodes++
    const point = (target.bot ? rivals : servers)[index]
    const busy = active.has(target.id) || target.id === threat
    const priority = busy || target.id === mission
    return { target, point, busy, priority, index }
  })

  const pins = expanded
    ? locations
    : locations.sort((a, b) => Number(b.priority) - Number(a.priority) || a.index - b.index).slice(0, 10)

  return (
    <div className={expanded ? 'net-map net-map--expanded' : 'net-map'} role="group" aria-label="Uzly v síti">
      <svg viewBox="0 0 360 144" preserveAspectRatio="none" aria-hidden="true">
        {pins.map(({ target, point, busy, priority, index }) => {
          const selected = highlight === target.id || busy
          const direct = selected || priority || index < 3
          const path = route(direct ? home : nearbyHub(pins, point, index), point)
          return (
            <g key={target.id} className={selected ? 'is-selected' : direct ? 'is-direct' : ''}>
              <path d={path} />
              {direct && (
                <path
                  className="net-packet"
                  pathLength="100"
                  d={path}
                  style={{ animationDelay: `-${index * 0.9 + (target.bot ? 0.4 : 0)}s` }}
                />
              )}
            </g>
          )
        })}
      </svg>
      {pins.map(({ target, point, busy }) => (
        <button
          key={target.id}
          type="button"
          className={`net-pin ${target.bot ? 'is-bot' : ''} ${busy ? 'is-busy' : ''}`}
          style={position(point)}
          aria-label={`${target.bot ? 'Bot' : 'Server'} ${target.name}, ${target.ip}`}
          onMouseEnter={() => setHighlight(target.id)}
          onMouseLeave={() => setHighlight('')}
          onFocus={() => setHighlight(target.id)}
          onBlur={() => setHighlight('')}
          onClick={() => onSelect(target.id)}
        >
          <span className="net-beacon" />
          <span
            className={`net-hint ${point[1] > 24 ? 'below' : ''} ${point[0] > 90 ? 'west' : point[0] < -90 ? 'east' : ''}`}
            aria-hidden="true"
          >
            {target.name}
            <small>{target.ip}</small>
          </span>
        </button>
      ))}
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
