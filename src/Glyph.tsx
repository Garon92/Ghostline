import type { Page } from './ui'
import type { Op } from './game'

// Each 28-unit silhouette has an etched outline and a separate solid mark.
const marks: Record<Page | Op, [string, string]> = {
  city: [
    'M3 9l11-6 11 6v10l-11 6-11-6zM3 9l11 6 11-6m-11 6v10M8 6l12 6v6',
    'M10 9l4-2 4 2-4 3zM6 14l5 3v3l-5-3z',
  ],
  home: ['M2 5h20l4 4v14H2zM3 9h2m17 10h-8', 'M6 11h3l5 4-5 5H6l5-5zM17 7h3v2h-3z'],
  network: [
    'M3 12V6l3-3h19v9zM3 16h22v6l-3 3H3zM7 7.5h2M7 20h2',
    'M14 6h2v3h-2zm3 0h2v3h-2zm3 0h2v3h-2zM14 18.5h2v3h-2zm3 0h2v3h-2z',
  ],
  hackers: [
    'M2 11V5h5m14 0h5v6M2 18v6h6m12 0h6v-6M6 17l3-10 5-4 5 4 3 10-3 4H9zM10 24h8',
    'M7 14l4-3h6l4 3-4 3h-6zM12 19h4v4h-4z',
  ],
  market: ['M3 5v18h22M7 13l6-6 4 4 8-8M20 3h5v5', 'M7 17h3v3H7zm5-5h3v8h-3zm5 3h3v5h-3zm5-5h3v10h-3z'],
  bank: ['M3 9l5-5h17v15l-5 5H3zM3 11h22M7 20h3m8 0h1', 'M7 7h9v2H7zm12 8h7v3h-7zM7 14h6v3H7z'],
  processes: ['M2 11V5h19l5 4v8M2 18v5h24v-2', 'M1 14h6l3-6h2l3 9 2-5h2l2 3h6v2h-7l-2-2-2 5h-2l-3-9-3 5H1z'],
  software: ['M14 2l11 6-11 6L3 8zM3 13l11 6 11-6M3 18l11 6 11-6', 'M8 8l6-3 6 3-6 3zM13 18h2v7h-2z'],
  hardware: [
    'M5 5h14l4 4v14H5zM9 2v3m5-3v3m5-3v3M9 23v3m5-3v3m5-3v3M2 9h3m-3 5h3m-3 5h3m18-10h3m-3 5h3m-3 5h3',
    'M9 9h8l2 2v8H9z',
  ],
  ranking: [
    'M3 8h4l4 5m14-5h-4l-4 5M3 14l11 10 11-10M3 19l7 6m15-6-7 6',
    'M14 2l5 5-5 6-5-6zM6 13l8 4 8-4-8 8z',
  ],
  log: [
    'M4 3h15l5 5v17H4zM18 3v6h6M8 8h4',
    'M8 12h3v2H8zm5 0h7v2h-7zm-5 4h3v2H8zm5 0h7v2h-7zm-5 4h3v2H8zm5 0h5v2h-5z',
  ],
  guide: ['M3 6h7l4 3 4-3h7v16h-7l-4 3-4-3H3zM14 9v15', 'M6 10h5v2H6zm0 4h5v2H6zm11-4h5v2h-5zm0 4h4v2h-4z'],
  settings: ['M4 6h3m6 0h11M4 14h11m6 0h3M4 22h3m6 0h11', 'M7 3h6v6H7zm8 8h6v6h-6zM7 19h6v6H7z'],
  breach: ['M8 13V8l4-5h6l3 3v2M5 13h18v8l-4 4H5z', 'M12 16h4v3h-1v3h-2v-3h-1z'],
  drain: ['M4 3h20v17l-4 5H4zM14 6v3m0 8v3M7 13h3m8 0h3', 'M14 8l5 5-5 5-5-5z'],
  download: ['M3 17v7h22v-7M6 5h3m10 0h3', 'M12 2h4v11h5l-7 7-7-7h5z'],
  link: ['M12 18l-3 3H4l-2-2v-5l6-6h5l2 2m1 0 3-3h5l2 2v5l-6 6h-5l-2-2', 'M8 16l8-6 3 2-8 6z'],
  erase: ['M3 16L17 2l8 8-13 13H9zM9 10l9 9m-4 5h11', 'M6 16l4-4 6 6-4 4z'],
  shield: ['M14 2L4 6v9l3 5 7 6 7-6 3-5V6z', 'M14 6v15l6-6V8z'],
}
export function Glyph({ name, size = 24 }: { name: keyof typeof marks; size?: number }) {
  const [outline, solid] = marks[name]
  return (
    <svg className="glyph" width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <path
        d={outline}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
      <path d={solid} fill="currentColor" />
    </svg>
  )
}
