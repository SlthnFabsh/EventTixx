import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '../lib/cn'

export type WorkspaceSelectOption = {
  value: string
  label: string
}

const triggerClass =
  'inline-flex min-h-11 min-w-[170px] cursor-pointer items-center justify-between gap-3 rounded-[8px] border border-[#d6e0ec] bg-white px-[10px] py-0 text-xs font-medium text-ink hover:bg-[#f6f8fb] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55 [@media(max-width:760px)]:w-full'
const chevronClass = 'h-4 w-4 flex-none text-subtle transition-transform duration-200'
const menuClass =
  'fixed z-[400] flex max-h-[calc(100vh-16px)] flex-col overflow-y-auto rounded-[10px] border border-line bg-white p-[6px] shadow-[0_12px_32px_rgba(16,24,40,0.16)]'
const itemBaseClass =
  'flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-[6px] border-0 px-[10px] text-left text-xs font-medium no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55 [@media(max-width:760px)]:min-h-11'
const itemInactiveClass = 'bg-transparent text-secondary hover:bg-[#f1f5f9] hover:text-ink'
const itemActiveClass = 'bg-brand-light font-semibold text-brand-deep hover:bg-brand-light hover:text-brand-deep'

export function WorkspaceSelect({
  value,
  options,
  onChange,
  ariaLabel,
  className,
  disabled = false,
}: {
  value: string
  options: WorkspaceSelectOption[]
  onChange: (value: string) => void
  ariaLabel: string
  className?: string
  disabled?: boolean
}) {
  const [menu, setMenu] = useState<{ top: number; left: number; width: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menu) return
    const closeOnOutside = (pointerEvent: MouseEvent) => {
      if (!(pointerEvent.target instanceof Node)) return
      if (menuRef.current?.contains(pointerEvent.target)) return
      if (triggerRef.current?.contains(pointerEvent.target)) return
      setMenu(null)
    }
    const closeOnKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') setMenu(null)
    }
    const close = () => setMenu(null)
    window.addEventListener('mousedown', closeOnOutside)
    window.addEventListener('keydown', closeOnKey)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      window.removeEventListener('mousedown', closeOnOutside)
      window.removeEventListener('keydown', closeOnKey)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [menu])

  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return
    const rect = menuRef.current.getBoundingClientRect()
    if (rect.bottom > window.innerHeight - 8) {
      const nextTop = Math.max(8, window.innerHeight - rect.height - 12)
      menuRef.current.style.top = `${nextTop}px`
    }
    if (rect.right > window.innerWidth - 8) {
      menuRef.current.style.left = `${Math.max(8, window.innerWidth - rect.width - 8)}px`
    }
  }, [menu])

  const openMenu = (trigger: HTMLButtonElement) => {
    if (disabled) return
    if (menu) {
      setMenu(null)
      return
    }
    const rect = trigger.getBoundingClientRect()
    const width = Math.max(rect.width, 220)
    setMenu({
      top: rect.bottom + 6,
      left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
      width,
    })
  }

  const selected = options.find((option) => option.value === value) ?? options[0]

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={cn(triggerClass, className)}
        aria-haspopup="listbox"
        aria-expanded={Boolean(menu)}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={(clickEvent) => openMenu(clickEvent.currentTarget)}
      >
        <span className="truncate">{selected?.label ?? 'Pilih'}</span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
          className={cn(chevronClass, menu && 'rotate-180')}
        >
          <path d="m6 9 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {menu && (
        <div
          ref={menuRef}
          className={menuClass}
          role="listbox"
          aria-label={ariaLabel}
          style={{ top: menu.top, left: menu.left, width: menu.width }}
        >
          {options.map((option) => (
            <button
              key={option.value || 'all'}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className={cn(itemBaseClass, option.value === value ? itemActiveClass : itemInactiveClass)}
              onClick={() => {
                onChange(option.value)
                setMenu(null)
              }}
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">{option.label}</span>
              {option.value === value && (
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                  className="h-4 w-4 flex-none"
                >
                  <path d="m5 10.5 3.2 3.2L15 6.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
