import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { normalize } from './ui'
import './select.css'

type Option = { value: string; label: string; detail?: string; searchText?: string }
type Props = {
  label: string
  hint?: string
  value: string
  items: Option[]
  onChange: (value: string) => void
  'data-action'?: string
}

// Fixed positioning keeps the list out of the clipped, decorated panel.
// Follow the visual viewport as a mobile keyboard opens or the page zooms.
function anchor(trigger: HTMLElement, menu: HTMLElement, list: HTMLElement) {
  const view = window.visualViewport
  let preferredHeight = 0
  const place = () => {
    const rect = trigger.getBoundingClientRect()
    const { width, height, offsetLeft, offsetTop } = view ?? {
      width: document.documentElement.clientWidth,
      height: window.innerHeight,
      offsetLeft: 0,
      offsetTop: 0,
    }
    const minX = offsetLeft + 8
    const minY = offsetTop + 8
    const maxY = offsetTop + height - 8
    const w = Math.min(width - 16, Math.max(rect.width, menu.hasAttribute('data-detail') ? 364 : 240))
    menu.style.width = w + 'px'
    const above = rect.top - minY - 5
    const below = maxY - rect.bottom - 5
    const desired = Math.min(390, menu.offsetHeight - list.offsetHeight + list.scrollHeight)
    preferredHeight ||= desired
    const up = below < preferredHeight && above > below
    const max = Math.min(390, height - 16, Math.max(168, up ? above : below))
    const y = up ? rect.top - 5 - Math.min(max, desired) : rect.bottom + 5
    menu.style.left = Math.max(minX, Math.min(rect.left, offsetLeft + width - w - 8)) + 'px'
    menu.style.maxHeight = max + 'px'
    menu.style.top = Math.max(minY, Math.min(y, maxY - Math.min(max, desired))) + 'px'
    menu.dataset.side = up ? 'above' : 'below'
  }
  const scroll = (e: Event) => {
    if (!(e.target instanceof Node && menu.contains(e.target))) place()
  }
  place()
  const observer = new ResizeObserver(place)
  observer.observe(trigger)
  observer.observe(menu)
  window.addEventListener('scroll', scroll, true)
  window.addEventListener('resize', place)
  view?.addEventListener('resize', place)
  view?.addEventListener('scroll', place)
  return () => {
    observer.disconnect()
    window.removeEventListener('scroll', scroll, true)
    window.removeEventListener('resize', place)
    view?.removeEventListener('resize', place)
    view?.removeEventListener('scroll', place)
  }
}

export function Select({ label, hint, value, items, onChange, 'data-action': action }: Props) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const typeahead = useRef({ text: '', at: 0 })
  const keyboard = useRef(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(value)
  const [query, setQuery] = useState('')
  const current = items.find((o) => o.value === value)
  const filterable = items.length > 9 || query.length > 0
  const q = normalize(query.trim())
  const rows = q ? items.filter((o) => normalize(o.label + ' ' + (o.searchText ?? '')).includes(q)) : items
  const index = Math.max(
    0,
    rows.findIndex((o) => o.value === active),
  )
  const activeId = open && rows.length ? id + '-' + index : undefined

  function close(restore = true) {
    setOpen(false)
    setQuery('')
    typeahead.current.text = ''
    if (restore) trigger.current?.focus({ preventScroll: true })
  }
  function show(byKey: boolean) {
    trigger.current?.focus({ preventScroll: true })
    keyboard.current = true
    setActive(value)
    setOpen(true)
    if (byKey && filterable) queueMicrotask(() => search.current?.focus({ preventScroll: true }))
  }
  useLayoutEffect(() => {
    if (!open) return
    const stop = anchor(trigger.current!, menu.current!, list.current!)
    const outside = (e: Event) => {
      const node = e.target as Node
      if (!trigger.current?.contains(node) && !menu.current?.contains(node)) close(false)
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside, true)
    return () => {
      stop()
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside, true)
    }
  }, [open])
  useLayoutEffect(() => {
    // Scroll the list only. Scrolling the document would move the trigger.
    const box = list.current
    if (!box || !keyboard.current) return
    const row = box.children[index] as HTMLElement | undefined
    if (!row) return
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight
  }, [open, index, query])

  function keys(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
    const key = e.key
    const editing = e.target === search.current
    if (key === 'Tab') {
      if (open) close()
      return
    }
    if (!open && (key === 'Escape' || key === '/')) return
    if (
      editing &&
      !['ArrowUp', 'ArrowDown', 'Enter', 'Escape', 'PageUp', 'PageDown'].includes(key) &&
      (query || !['Home', 'End'].includes(key))
    )
      return
    const step: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -6, PageDown: 6 }
    if (key.length !== 1 && !['Enter', 'Home', 'End', 'Escape'].includes(key) && !(key in step)) return
    e.preventDefault()
    e.stopPropagation()
    keyboard.current = true
    if (key === 'Escape') return close()
    if (key === 'Enter' || key === ' ') {
      if (open) list.current?.querySelector<HTMLElement>('[data-active=true]')?.click()
      else show(true)
      return
    }
    if (!open) show(true)
    if (key.length === 1) {
      if (filterable) {
        setQuery(query + key)
        setActive('')
        search.current?.focus({ preventScroll: true })
      } else {
        const now = performance.now()
        let text = normalize(key)
        const previous = typeahead.current
        if (now - previous.at < 750 && text !== previous.text) text = previous.text + text
        typeahead.current = { text, at: now }
        const start = rows.findIndex((o) => o.value === (open ? active : value)) + 1
        const match = rows
          .slice(start)
          .concat(rows.slice(0, start))
          .find((o) => normalize(o.label).startsWith(text))
        if (match) setActive(match.value)
      }
      return
    }
    const n = key === 'Home' ? 0 : key === 'End' ? rows.length - 1 : index + step[key]
    if (rows.length && (open || key === 'Home' || key === 'End'))
      setActive(rows[Math.max(0, Math.min(n, rows.length - 1))].value)
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="gl-select"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? id : undefined}
        aria-activedescendant={activeId}
        data-action={action}
        data-value={value}
        onKeyDown={keys}
        onClick={() => (open ? close() : show(false))}
      >
        <b>{current?.label ?? label}</b>
        {current?.detail && <small>{current.detail}</small>}
        <ChevronsUpDown size={15} aria-hidden />
      </button>
      {open &&
        createPortal(
          <div
            className="gl-menu"
            data-detail={items.some((o) => o.detail) || undefined}
            ref={menu}
            onKeyDown={keys}
          >
            <div className="gl-title" aria-hidden>
              {label}
              <small>
                {rows.length}
                {q && ' / ' + items.length}
              </small>
            </div>
            {hint && <div className="gl-hint">{hint}</div>}
            {filterable && (
              <label className="gl-search">
                <Search size={15} aria-hidden />
                <input
                  ref={search}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Hledat…"
                  aria-label={'Filtrovat · ' + label}
                  aria-controls={id}
                  role="searchbox"
                  aria-activedescendant={activeId}
                  value={query}
                  onChange={(e) => {
                    keyboard.current = true
                    const text = e.target.value
                    setQuery(text)
                    setActive(
                      items.find((o) =>
                        normalize(o.label + ' ' + (o.searchText ?? '')).includes(normalize(text.trim())),
                      )?.value ?? '',
                    )
                  }}
                />
              </label>
            )}
            <div role="listbox" id={id} aria-label={label} ref={list} className="gl-options">
              {rows.map((o, i) => (
                <div
                  key={o.value}
                  id={id + '-' + i}
                  className="gl-option"
                  role="option"
                  aria-selected={value === o.value}
                  data-value={o.value}
                  data-active={index === i}
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerMove={(e) => {
                    if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) {
                      keyboard.current = false
                      setActive(o.value)
                    }
                  }}
                  onClick={() => {
                    close()
                    onChange(o.value)
                  }}
                >
                  {value === o.value ? <Check size={15} aria-hidden /> : <i aria-hidden />}
                  <span>{o.label}</span>
                  {o.detail && <small>{o.detail}</small>}
                </div>
              ))}
            </div>
            {!rows.length && (
              <div role="status" className="gl-empty">
                Žádná shoda
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  )
}
