import type { Mix } from './sound'
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import { ArrowRight, Shield, Radar, X, type LucideIcon } from 'lucide-react'
import type { Action, Game, Tone } from './game'

export const pages = {
  home: 'Terminál',
  city: 'Podsvětí',
  network: 'Servery',
  hackers: 'Hackeři',
  market: 'Burza dat',
  processes: 'Procesy',
  hardware: 'Hardware',
  software: 'Software',
  bank: 'Banky',
  log: 'Log',
  ranking: 'Žebříček',
  guide: 'Nápověda',
  settings: 'Nastavení',
} as const
export type Page = keyof typeof pages
export type UI = {
  g: Game
  go: (p: Page, section?: string, item?: string) => void
  open: (id: string) => void
  toast: (text: string, tone?: Tone) => void
  act: (action: Action) => void
  commit: (err: string | null, success?: string) => boolean
  sound: boolean
  mix: Mix
  setMix: (settings: Mix) => void
  toggleSound: (boot?: boolean) => void
  favorites: string[]
  favorite: (id: string) => void
  avatar: number
  setAvatar: (num: number) => void
  reset: () => void
  paused: boolean
  setPaused: (pause: boolean) => void
}
export const Context = createContext<UI>(null!)
export const useGame = () => useContext(Context)
export const num = (n: number) => Math.floor(n).toLocaleString('cs-CZ')
export const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const money = (n: number) => '$' + num(n)
export const time = (n: number) =>
  [n / 3600, (n / 60) % 60, n % 60].map((s) => String(Math.max(0, Math.floor(s))).padStart(2, '0')).join(':')
export const left = (end: number, now: number) =>
  Math.max(0, Math.ceil(Math.round((end - now) * 1e6) / 1e6)) + ' s'
export const pct = (n: number) => Math.min(100, Math.max(0, n * 100)) + '%'
export function Avatar({ id, index }: { id?: string; index?: number }) {
  const { avatar } = useGame()
  const bot = id?.startsWith('bot-') ? Number(id.slice(4)) : 0
  const grid = bot ? 5 : 4
  const sheet = bot ? 'identity-' + Math.ceil(bot / 25) : 'nomads'
  const i = bot ? (bot - 1) % 25 : (index ?? avatar)
  const pct = 100 / (grid - 1)
  return (
    <span
      aria-hidden
      className="avatar"
      style={{
        backgroundImage: 'url("./art/' + sheet + '.webp")',
        backgroundSize: grid * 100 + '% ' + grid * 100 + '%',
        backgroundPosition: (i % grid) * pct + '% ' + Math.floor(i / grid) * pct + '%',
      }}
    />
  )
}
export function PanelTitle({
  icon: Icon,
  children,
  to,
  label,
  extra,
}: {
  icon: LucideIcon
  children: ReactNode
  to?: Page
  label?: string
  extra?: ReactNode
}) {
  const { go } = useGame()
  return (
    <div className="panel-title">
      <h2>
        <Icon size={19} />
        {children}
      </h2>
      {to && (
        <button className="text-button" onClick={() => go(to)}>
          {label} <ArrowRight size={15} />
        </button>
      )}
      {extra}
    </div>
  )
}
export function Modal({
  title,
  onClose,
  children,
  className = '',
}: {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useEffect(() => {
    ref.current?.scrollTo(0, 0)
  }, [className])
  return (
    <dialog
      aria-label={title}
      className={className}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="inside">
        <button className="icon-btn close" aria-label="Zavřít" onClick={onClose}>
          <X size={20} />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export function StatusTag({ level }: { level: number }) {
  const { g } = useGame()
  return (
    <span className={'tag ' + (level <= g.upgrades.decoder ? 'mint' : 'amber')}>
      <Shield size={13} />
      Úr. {level}
    </span>
  )
}
export function TraceTag({ value }: { value: number }) {
  if (!value) return null
  return (
    <span className={value > 0 ? 'rust' : 'cash'} title="Změna celkové stopy v procentních bodech">
      <Radar size={14} />
      {value > 0 ? '+' : 'až −'}
      {Math.abs(value)} b.
    </span>
  )
}
