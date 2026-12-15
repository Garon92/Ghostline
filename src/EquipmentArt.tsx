import { useId, useMemo, type ReactNode } from 'react'
import type { UpgradeId } from './game'

const colors: Record<UpgradeId, string> = {
  cpu: '#6de7d1',
  ram: '#78cfa7',
  network: '#61c7ec',
  gpu: '#4de7ea',
  decoder: '#65e8c2',
  firewall: '#eca069',
  cloak: '#a8a5ff',
}
const ink = '#070f14',
  edge = '#7495a0',
  silver = '#c3d7dd',
  gold = '#ffc275'
const repeat = (n: number, draw: (i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i}>{draw(i)}</g>)
const plane = (y: number) => `matrix(.82 .42 -.72 .5 70 ${y})`

// Shared projected axes keep the port faces, fins and edge connectors seated
// against the same plane, even when the height of a component changes.
function illustration(id: UpgradeId, level: number, key: string) {
  const light = colors[id]
  const metal = `url(#${key}m)`,
    sheen = `url(#${key}s)`,
    pulse = `url(#${key}p)`,
    glow = `url(#${key}g)`
  const leds = (x: number, y: number, step = 3) =>
    repeat(8, (i) => (
      <rect x={x + i * step} y={y} width={step - 1} height="2.2" fill={i < level ? gold : '#42535b'} />
    ))
  const bolts = (x: number, y: number) =>
    [-x, x].flatMap((a) =>
      [-y, y].map((b) => (
        <g key={a + ',' + b} transform={`translate(${a} ${b})`}>
          <circle r="2" fill={ink} stroke={edge} strokeWidth=".7" />
          <path d="M-1 1L1 -1" stroke={silver} />
        </g>
      )),
    )
  function chassis(
    w: number,
    h: number,
    y: number,
    d: number,
    top: string,
    front?: ReactNode,
    side?: ReactNode,
  ) {
    return (
      <>
        <g transform={`matrix(.82 .42 0 1 ${70 - 0.36 * h} ${y + 0.25 * h})`}>
          <rect x={-w / 2} width={w} height={d} fill={metal} stroke="#486371" />
          {front}
        </g>
        <g transform={`matrix(-.72 .5 0 1 ${70 + 0.41 * w} ${y + 0.21 * w})`}>
          <rect x={-h / 2} width={h} height={d} fill="#0d1b23" stroke="#435960" />
          {side}
        </g>
        <g transform={plane(y)}>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={top} stroke={edge} />
          <path d={`M${-w / 2} ${h / 2}v${-h}h${w}`} stroke={silver} strokeWidth="1.15" fill="none" />
        </g>
      </>
    )
  }

  function cpu() {
    const contacts = repeat(19, (i) => (
      <path d={`M${i * 4 - 37} 1v7l1.5 2 1.5-2V1`} fill="#af7636" stroke="#f6c37c" strokeWidth=".8" />
    ))
    return (
      <>
        {chassis(76, 76, 51, 7, '#10252a', contacts, contacts)}
        {chassis(
          78,
          78,
          45,
          6,
          '#163c3b',
          leds(-12, 2),
          <path d="M-26 3h47" stroke={light} strokeWidth="1.6" />,
        )}
        <g transform={plane(45)}>
          {repeat(4, (i) => (
            <g transform={`rotate(${i * 90})`}>
              {repeat(12, (n) => (
                <path
                  d={`M${n * 5 - 28} -37v3l3 3v6`}
                  fill="none"
                  stroke={n % 4 ? '#5e9680' : gold}
                  strokeWidth="1.3"
                />
              ))}
            </g>
          ))}
          {bolts(34, 34)}
        </g>
        {chassis(57, 57, 38, 7, sheen)}
        <g transform={plane(38)}>
          <path d="M-25 -25h50v50h-50Z" fill={ink} stroke={silver} />
          <path d="M-22 -22h44v44h-44Z" fill={pulse} stroke={light} />
          {repeat(4, (i) => (
            <g transform={`translate(${(i % 2) * 21 - 20} ${Math.floor(i / 2) * 21 - 20})`}>
              <rect width="19" height="19" fill="#103038" />
              {repeat(4, (j) => (
                <path
                  d={`M2 ${3 + j * 4}h${j % 2 ? 10 : 15}`}
                  stroke={i === 2 ? gold : light}
                  strokeOpacity={j % 2 ? 0.95 : 0.48}
                  strokeWidth="2"
                />
              ))}
              <path d="M13 11h4v6h-4z" fill="#91ded4" />
            </g>
          ))}
          <path d="M-28 20v8h8Z" fill={gold} />
        </g>
      </>
    )
  }

  function ram() {
    return repeat(2, (i) => (
      <g transform={`matrix(.86 .4 0 1 ${i ? 52 : 84} ${i ? 66 : 44})`}>
        <path d="M-53 -17l5-6H60v34l-7 7h-106Z" fill={metal} stroke={edge} />
        <path d="M-53 -17l5-6H60l-7 6Z" fill={sheen} stroke={silver} strokeWidth=".6" />
        <path d="M-53 -17H53V16H6V12H1v4h-54Z" fill="#0d372f" stroke="#62ab94" />
        <path d="M-53 -16h106v6H28l-4 3h-48l-4-3h-25Z" fill={metal} stroke="#080f13" />
        <path d="M-49 -14h22l5 4h43l5-4h23" stroke={light} strokeWidth="2" fill="none" />
        {repeat(8, (j) => (
          <g transform={`translate(${j * 13 - 51} -5)`}>
            <rect width="11" height="13" fill={ink} stroke="#4b716c" strokeWidth=".6" />
            <path d="M1 12V1h9" fill="none" stroke={edge} />
            <path d="M3 5h5M3 8h3" stroke="#49606a" />
            <path d="M2 14v2M5 14v2M8 14v2" stroke="#94b7a0" strokeWidth="1.3" />
          </g>
        ))}
        {repeat(34, (j) =>
          j !== 17 && j !== 18 ? (
            <path d={`M${-49 + j * 3} 12v7`} stroke={j % 3 === 0 ? gold : '#c29451'} strokeWidth="2.1" />
          ) : null,
        )}
        {leds(-10, -16, 2.7)}
      </g>
    ))
  }

  function fan() {
    return (
      <>
        <circle r="21.8" fill={ink} stroke="#687e89" strokeWidth="2" />
        <circle r="19.6" fill="none" stroke={light} strokeWidth="1.3" />
        {repeat(11, (i) => (
          <path
            transform={`rotate(${(i * 360) / 11})`}
            d="M-3 -5Q-11 -10 -6 -18L1 -19Q-3 -12 1 -6Z"
            fill={metal}
            stroke="#87a6ad"
            strokeWidth=".65"
          />
        ))}
        <circle r="6.8" fill={ink} stroke="#6e858c" />
        <circle r="4.3" fill={pulse} />
        <path d="M-2 0L0 -2L2 0L0 2Z" fill={ink} />
      </>
    )
  }
  function gpu() {
    return (
      <>
        {chassis(
          106,
          50,
          45,
          14,
          metal,
          <>
            <rect x="-49" y="2" width="98" height="9" fill={ink} />
            {repeat(31, (i) => (
              <path d={`M${i * 3 - 46} 3v7`} stroke="#506b75" strokeWidth="1.4" />
            ))}
            <path d="M-42 14h72v6h-46v-3h-4v3h-22Z" fill="#143a33" />
            {repeat(22, (i) =>
              i !== 7 ? <path d={`M${i * 3 - 40} 15v5`} stroke={gold} strokeWidth="2.1" /> : null,
            )}
            <path d="M32 5h13" stroke={light} strokeWidth="2" />
          </>,
          <>
            <path d="M-19 4h19v6h-19zM4 4h16v6H4z" fill={ink} stroke={edge} />
            <path d="M-17 7h15M6 7h12" stroke={gold} />
          </>,
        )}
        <g transform={plane(45)}>
          <path d="M-50 -23h22L-7 -7V7l-21 16h-22ZM50 -23H28L7 -7V7l21 16h22Z" fill="#1e3038" />
          <path
            d="M-52 -10v-14h14M52 10v14H38M-14 -24L0 -13l14-11M-14 24L0 13l14 11"
            fill="none"
            stroke={light}
            strokeWidth="2.6"
          />
          <path d="M0 -10l4 10L0 10L-4 0Z" fill={sheen} />
          <g transform="translate(-26)">{fan()}</g>
          <g transform="translate(26)">{fan()}</g>
          {bolts(49, 21)}
          {leds(-10, 19, 2.7)}
        </g>
      </>
    )
  }
  function network() {
    return (
      <>
        {chassis(
          96,
          56,
          41,
          24,
          metal,
          <>
            <rect x="-46" y="2" width="92" height="19" fill="#13252c" stroke="#6b838d" strokeWidth=".8" />
            {repeat(6, (i) => (
              <g transform={`translate(${-43 + i * 14.6} 4)`}>
                <path d="M0 0h12v10H9v2H3v-2H0Z" fill={ink} stroke="#b0c1c7" strokeWidth=".8" />
                <path d="M2 1v3m2-3v3m2-3v3m2-3v3m2-3v3" stroke="#d7a564" strokeWidth=".9" />
                <path d="M1 14h4" stroke={i === 5 ? gold : light} strokeWidth="1.8" />
                <path d="M8 14h3" stroke="#466472" strokeWidth="1.8" />
              </g>
            ))}
          </>,
          <>
            {repeat(12, (i) => (
              <path d={`M${-22 + i * 3.5} 5v9`} stroke="#546874" strokeWidth="1.4" />
            ))}
            {leds(-19, 17, 4.7)}
          </>,
        )}
        <g transform={plane(41)}>
          <path d="M-39 -21h78v42h-78Z" fill={ink} stroke="#49606d" />
          {repeat(7, (i) => (
            <path d={`M-36 ${i * 5 - 15}h10m52 0h10`} stroke="#40555e" strokeWidth="2.4" />
          ))}
          <path d="M-17 -9H6v-6L20 -6L6 3v-6h-23ZM17 7H-6V1l-14 9 14 9v-6h23Z" fill={pulse} />
          {bolts(44, 24)}
        </g>
      </>
    )
  }

  function plinth() {
    return (
      <>
        {chassis(
          54,
          54,
          74,
          7,
          metal,
          leds(-16, 2, 4),
          <path d="M-20 3h31" stroke={light} strokeWidth="2" />,
        )}
        <g transform={plane(74)}>
          <path d="M-22 -22h44v44h-44Z" fill={ink} stroke={light} strokeWidth="1.5" />
          <path d="M-16 -16h32v32h-32Z" fill={pulse} />
          {bolts(24, 24)}
        </g>
        <ellipse cx="70" cy="68" rx="56" ry="25" fill={glow} />
      </>
    )
  }

  function decoder() {
    return (
      <>
        {plinth()}
        {chassis(
          46,
          46,
          30,
          36,
          pulse,
          <>
            <rect x="-20" y="2" width="40" height="31" fill={ink} stroke={light} />
            {repeat(4, (i) => (
              <path d={`M-18 ${6 + i * 7}h6l2 2M18 ${6 + i * 7}h-6l-2 2`} stroke="#5d8a85" fill="none" />
            ))}
            <path d="M-9 12V9a9 9 0 0 1 18 0v3H5V9a5 5 0 0 0-10 0v3Z" fill={silver} />
            <path d="M-11 12h22v17h-22Z" fill={pulse} />
            <path d="M0 15l4 4-2.5 2L3 26h-6l1.5-5L-4 19Z" fill={ink} />
          </>,
          <>
            {repeat(4, (i) => (
              <g transform={`translate(0 ${4 + i * 8})`}>
                <path d="M-19 0h38v5h-38Z" fill={metal} />
                <path d={`M-18 2h${[14, 6, 26, 17][i]}`} stroke={i === 1 ? gold : light} strokeWidth="2.5" />
                <path d="M14 2h4" stroke={edge} strokeWidth="2" />
              </g>
            ))}
          </>,
        )}
        <g transform={plane(30)}>
          <rect x="-20" y="-20" width="40" height="40" fill="#10262a" />
          <path
            d="M-16 13v-29H4v8h-12V8h16V0h9v16H0M10 -15h7v8"
            fill="none"
            stroke={light}
            strokeWidth="3.5"
          />
          <path d="M-4 -1h8v5h-8Z" fill={gold} />
          {bolts(20, 20)}
        </g>
      </>
    )
  }

  function firewall() {
    const plate = 'M0 -40L38 -26V-8Q38 22 0 42Q-38 22 -38 -8V-26Z'
    return (
      <>
        {plinth()}
        <g transform="translate(67 47) skewY(-6)">
          <path d={plate} transform="translate(7 3)" fill={metal} stroke={edge} />
          <path d={plate} fill={sheen} stroke={silver} strokeWidth="1.3" />
          <path d={plate} transform="scale(.91)" fill="#112129" stroke={ink} strokeWidth="2" />
          <path d={plate} transform="scale(.8)" fill="#281911" stroke={light} strokeWidth="2.8" />
          <path
            d="M-25 -17L-8 -24v10h-17ZM-5 -25L0 -27l20 8v5H-5ZM-25 -11h31v10h-31ZM9 -11h16v10H9ZM-24 2h12v10h-8ZM-9 2h21v10H-9ZM15 2h9l-5 10h-4ZM-17 15H0v11ZM3 15h13L3 26Z"
            fill={pulse}
          />
          <path d="M0 -38L35 -25V-9Q34 19 0 39Z" fill="#200e08" opacity=".23" />
          <path d="M-33 -22L0 -35L30 -24" stroke="#f8e4ba" fill="none" />
        </g>
      </>
    )
  }

  function cloak() {
    return (
      <>
        {plinth()}
        <path d="M69 4L105 55L73 84L34 56Z" fill="#0b1821" stroke="#99b8c6" />
        <path d="M69 4L60 57L34 56Z" fill={pulse} />
        <path d="M69 4L105 55L60 57Z" fill="#514b88" />
        <path d="M69 4L81 55L60 57Z" fill="#1d2143" />
        <path d="M34 56L60 57L73 84Z" fill="#6589aa" />
        <path d="M60 57L81 55L73 84Z" fill={light} />
        <path d="M105 55L73 84L81 55Z" fill="#38315c" />
        <path d="M13 44L43 40L60 57L108 38L126 40" stroke="#6dd3d6" fill="none" strokeWidth="2" />
        <path
          d="M18 45L42 42L60 57L106 47L128 49M60 57L109 64L122 61"
          stroke={light}
          fill="none"
          strokeWidth="1.8"
        />
        <path d="M60 57L103 56L124 55" stroke={gold} fill="none" />
        <path d="M69 4L60 57L73 84M34 56L60 57L105 55L69 4" stroke="#e0e6ff" strokeWidth="1.2" fill="none" />
        <path d="M26 30h23M89 23h18M96 73h16M8 47h18M105 68h16" stroke={light} strokeWidth="1.6" />
      </>
    )
  }

  const draw = { cpu, ram, gpu, network, decoder, firewall, cloak }
  return (
    <svg viewBox="0 0 140 110" className="equipment-art" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={key + 'm'} x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="#637a82" />
          <stop offset=".44" stopColor="#354a55" />
          <stop offset="1" stopColor="#13242d" />
        </linearGradient>
        <linearGradient id={key + 's'} x1="0" y1="0" x2=".95" y2=".6">
          <stop stopColor="#6b8895" />
          <stop offset=".34" stopColor="#d0dfde" />
          <stop offset=".6" stopColor="#7d9ca5" />
          <stop offset="1" stopColor="#395767" />
        </linearGradient>
        <linearGradient id={key + 'p'} x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor="#f4faff" />
          <stop offset=".37" stopColor={light} />
          <stop offset="1" stopColor={light} stopOpacity=".55" />
        </linearGradient>
        <radialGradient id={key + 'g'}>
          <stop stopColor={light} stopOpacity=".55" />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="70" cy="75" rx="68" ry="33" fill={glow} opacity=".35" />
      {draw[id]()}
    </svg>
  )
}

export function EquipmentArt({ id, level }: { id: UpgradeId; level: number }) {
  const key = 'equipment' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return useMemo(() => illustration(id, level, key), [id, level, key])
}
