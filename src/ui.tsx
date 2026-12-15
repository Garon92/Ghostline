import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import {
  Activity,
  ArrowRight,
  BookOpen,
  Boxes,
  CircleDollarSign,
  Cpu,
  Database,
  Download,
  Eraser,
  Fingerprint,
  Globe2,
  Wifi,
  Landmark,
  LayoutDashboard,
  LockKeyholeOpen,
  MemoryStick,
  Network,
  Radar,
  Settings,
  Shield,
  ShieldCheck,
  ChartNoAxesCombined,
  Gpu,
  Terminal,
  Trophy,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { Action, Game, Op, Tone, UpgradeId } from './game'

export const pages = {
  home: ['Přehled', LayoutDashboard],
  network: ['Síť', Globe2],
  market: ['Burza dat', ChartNoAxesCombined],
  processes: ['Procesy', Activity],
  hardware: ['Hardware', Cpu],
  software: ['Software', Boxes],
  bank: ['Banka', Landmark],
  log: ['Systémový log', Terminal],
  ranking: ['Žebříček', Trophy],
  guide: ['Nápověda', BookOpen],
  settings: ['Nastavení', Settings],
} as const
export type Page = keyof typeof pages
export const opText: Record<Op, string> = {
  breach: 'Průnik',
  download: 'Stažení dat',
  drain: 'Výběr peněz',
  link: 'Těžba',
  erase: 'Smazání stop',
  shield: 'Štít',
}
export const opIcon: Record<Op, LucideIcon> = {
  breach: LockKeyholeOpen,
  download: Download,
  drain: CircleDollarSign,
  link: Network,
  erase: Eraser,
  shield: ShieldCheck,
}
export const partIcon: Record<UpgradeId, LucideIcon> = {
  cpu: Cpu,
  gpu: Gpu,
  ram: MemoryStick,
  network: Wifi,
  decoder: Database,
  firewall: Shield,
  cloak: Fingerprint,
}
export type UI = {
  g: Game
  go: (p: Page) => void
  open: (id: string) => void
  toast: (text: string, tone?: Tone) => void
  act: (action: Action) => void
  commit: (err: string | null, success?: string) => boolean
  sound: boolean
  toggleSound: () => void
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
export const money = (n: number) => '$' + num(n)
export const time = (n: number) =>
  [n / 3600, (n / 60) % 60, n % 60].map((s) => String(Math.max(0, Math.floor(s))).padStart(2, '0')).join(':')
export const left = (end: number, now: number) => Math.max(0, Math.ceil(end - now)) + ' s'
export const pct = (n: number) => Math.min(100, Math.max(0, n * 100)) + '%'
export function Avatar({ id, index }: { id?: string; index?: number }) {
  const { avatar } = useGame()
  // The original atlas reserves slots 0 and 13–15 for the player.
  const bot = id?.startsWith('bot-') ? Number(id.slice(4)) : 0
  const portrait = index ?? (bot ? (bot > 12 ? bot + 3 : bot) : avatar)
  const grid = portrait < 64 ? 4 : 5
  const sheet = portrait < 64 ? Math.floor(portrait / 16) : 4 + Math.floor((portrait - 64) / 25)
  const i = portrait < 64 ? portrait % 16 : (portrait - 64) % 25
  const pct = 100 / (grid - 1)
  return (
    <span
      aria-hidden
      className="avatar"
      style={{
        backgroundImage: sheet ? 'url("./art/rivals-' + sheet + '.webp")' : undefined,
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
    <span className={value > 0 ? 'pink' : 'cash'}>
      <Radar size={14} />
      {value > 0 ? '+' : ''}
      {value} %
    </span>
  )
}
