import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, formatDateOnly } from '../../../features/workspace/workspace-api'
import { cn } from '../../../lib/cn'
import type { ManagedEvent } from '../events/event-types'
import { wsButtonSecondary } from '../events/shared'

type ManagerOrder = {
  id: string
  orderCode: string
  buyerName: string
  buyerEmail: string
  totalAmount: number
  status: string
  createdAt: string
  event: { id: string; title: string; startAt: string }
  payments: { status: string; paymentType: string | null; grossAmount: number }[]
  _count: { tickets: number; attendees: number }
}

type Attendee = {
  id: string
  fullName: string
  dateOfBirth: string
  gender: string
  createdAt: string
  order: {
    orderCode: string
    status: string
    buyerEmail: string
    event: { id: string; title: string; startAt: string }
  }
  orderItem: { ticketCategory: { name: string } }
  ticket: { ticketCode: string; status: string } | null
}

type DropdownOption = {
  value: string
  label: string
}

const PAGE_SIZE = 10

const orderStatusOptions: DropdownOption[] = [
  { value: '', label: 'Semua status' },
  { value: 'PAID', label: 'Lunas' },
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'EXPIRED', label: 'Kedaluwarsa' },
  { value: 'FAILED', label: 'Gagal' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
  { value: 'REFUNDED', label: 'Direfund' },
]

const formatBirthDate = (value: string) => {
  if (!value) return '-'
  const datePart = value.slice(0, 10)
  return formatDateOnly(`${datePart}T00:00:00`)
}

const pageClass = 'grid gap-[22px] [@media(max-width:680px)]:gap-[15px]'
const headingClass =
  'flex scroll-mt-[130px] items-center justify-between gap-6 [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-stretch [@media(max-width:760px)]:gap-[14px] [@media(max-width:680px)]:block'
const headingTitleClass =
  'mt-[6px] mb-[6px] text-[clamp(22px,2.5vw,28px)] font-semibold tracking-[-0.02em] text-brand-navy'
const headingTextClass = 'm-0 text-[13px] leading-[1.5] font-normal text-subtle'
const panelClass =
  'min-w-0 scroll-mt-[126px] overflow-hidden rounded-[8px] border border-line bg-white p-0 shadow-[0_1px_3px_rgba(0,0,0,0.03)]'
const toolbarClass =
  'flex flex-wrap items-center justify-between gap-3 px-5 py-4 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-[14px]'
const searchClass =
  'relative max-w-[360px] flex-[1_1_260px] [@media(max-width:760px)]:max-w-none'
const searchIconClass =
  'pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-subtle'
const searchInputClass =
  'min-h-11 w-full rounded-[8px] border border-[#d6e0ec] bg-white py-0 pr-3 pl-9 text-xs text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const toolbarRightClass = 'flex flex-wrap items-center gap-2 [@media(max-width:760px)]:w-full'
const statusTriggerClass =
  'inline-flex min-h-11 min-w-[170px] cursor-pointer items-center justify-between gap-3 rounded-[8px] border border-[#d6e0ec] bg-white px-[10px] py-0 text-xs font-medium text-ink hover:bg-[#f6f8fb] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] [@media(max-width:760px)]:w-full'
const statusChevronClass = 'h-4 w-4 flex-none text-subtle transition-transform duration-200'
const actionMenuClass =
  'fixed z-[400] flex max-h-[calc(100vh-16px)] flex-col overflow-y-auto rounded-[10px] border border-line bg-white p-[6px] shadow-[0_12px_32px_rgba(16,24,40,0.16)]'
const menuItemBaseClass =
  'flex min-h-10 w-full cursor-pointer items-center rounded-[6px] border-0 px-[10px] text-left text-xs font-medium no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55 [@media(max-width:760px)]:min-h-11'
const menuItemInactiveClass = 'bg-transparent text-secondary hover:bg-[#f1f5f9] hover:text-ink'
const statusOptionClass = 'justify-between text-left'
const statusOptionActiveClass = 'bg-brand-light font-semibold text-brand-deep hover:bg-brand-light hover:text-brand-deep'
const panelAlertErrorClass =
  'mx-5 mt-0 mb-[14px] rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-[14px] py-3 text-xs text-[#9c3438] [@media(max-width:760px)]:mx-4'
const errorRowClass = 'flex flex-wrap items-center justify-between gap-[10px]'
const panelMessageClass =
  'm-0 flex items-center gap-2 bg-[#f8fafc] px-5 py-3 text-xs leading-[1.5] text-subtle [@media(max-width:760px)]:px-4'
const skeletonSpinnerClass = 'h-4 w-4 flex-none animate-spin text-brand-deep'
const skeletonBlockClass = 'animate-pulse rounded-[6px] bg-[#eef2f6]'
const skeletonTableWrapClass = 'w-full overflow-hidden [@media(max-width:760px)]:hidden'
const skeletonCardWrapClass = 'hidden gap-3 px-4 pb-4 [@media(max-width:760px)]:grid'
const skeletonCardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const emptyClass =
  'grid justify-items-center gap-2 px-5 py-12 text-center [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-9 [&_h2]:m-0 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-brand-navy [&_p]:m-0 [&_p]:max-w-[420px] [&_p]:text-xs [&_p]:leading-[1.55] [&_p]:text-subtle'
const tableWrapClass = 'w-full overflow-x-auto [@media(max-width:760px)]:hidden'
const tableClass =
  'w-full border-collapse text-left text-xs [&_th]:border-t [&_th]:border-b [&_th]:border-line-light [&_th]:bg-[#f8fafc] [&_th]:px-[14px] [&_th]:py-[11px] [&_th]:text-left [&_th]:text-[10px] [&_th]:font-[750] [&_th]:tracking-[0.02em] [&_th]:uppercase [&_th]:whitespace-nowrap [&_th]:text-subtle [&_th:first-child]:pl-5 [&_td]:border-b [&_td]:border-[#edf1f5] [&_td]:px-[14px] [&_td]:py-3 [&_td]:align-middle [&_td]:text-secondary [&_td:first-child]:pl-5 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover_td]:bg-[#fbfdff] [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-[10px] [&_td_small]:text-subtle'
const cellStrongClass = 'block text-xs font-semibold text-brand-navy'
const cellSubClass = 'mt-[3px] block text-[10px] text-subtle'
const cardListClass =
  'hidden [@media(max-width:760px)]:grid [@media(max-width:760px)]:gap-3 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:pb-4'
const cardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const cardTitleClass =
  'grid min-w-0 flex-1 gap-[2px] [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_span]:text-[11px] [&_span]:text-subtle'
const cardMetaClass = 'flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-secondary'
const cardFootClass = 'flex items-center justify-between gap-3 text-[11px] text-secondary'
const paginationClass =
  'flex flex-wrap items-center justify-between gap-3 border-t border-line-light px-5 py-[14px] text-[11px] text-subtle [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-start [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-[14px]'
const paginationActionsClass =
  'flex items-center gap-2 [@media(max-width:760px)]:w-full [@media(max-width:760px)]:justify-between'
const paginationButtonClass = `${wsButtonSecondary} min-h-[38px] text-[11px] [@media(max-width:760px)]:min-h-11`

function FilterDropdown({
  value,
  options,
  onChange,
  ariaLabel,
  className,
}: {
  value: string
  options: DropdownOption[]
  onChange: (value: string) => void
  ariaLabel: string
  className?: string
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
        className={cn(statusTriggerClass, className)}
        aria-haspopup="listbox"
        aria-expanded={Boolean(menu)}
        aria-label={ariaLabel}
        onClick={(clickEvent) => openMenu(clickEvent.currentTarget)}
      >
        <span className="truncate">{selected?.label}</span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
          className={cn(statusChevronClass, menu && 'rotate-180')}
        >
          <path d="m6 9 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {menu && (
        <div
          ref={menuRef}
          className={actionMenuClass}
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
              className={cn(
                menuItemBaseClass,
                statusOptionClass,
                option.value === value ? statusOptionActiveClass : menuItemInactiveClass,
              )}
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

export function ManagerOrdersAttendeesPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const mode: 'orders' | 'attendees' = location.pathname.endsWith('/attendees') || searchParams.get('view') === 'attendees'
    ? 'attendees'
    : 'orders'
  const [eventId, setEventId] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
    setStatus('')
    setSearch('')
    setQuery('')
  }, [mode])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const eventsQuery = useApiQuery<ManagedEvent[]>('/manage/events')
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
  if (eventId) params.set('eventId', eventId)
  if (query) params.set('q', query)
  if (mode === 'orders' && status) params.set('status', status)
  const ordersQuery = useApiQuery<PageResult<ManagerOrder>>(mode === 'orders' ? `/manage/events/orders?${params}` : null)
  const attendeesQuery = useApiQuery<PageResult<Attendee>>(mode === 'attendees' ? `/manage/events/attendees?${params}` : null)

  if (!hasPermission(user, 'order.view_event')) {
    return <Navigate to="/workspace" replace />
  }

  const activeQuery = mode === 'orders' ? ordersQuery : attendeesQuery
  const data = activeQuery.data
  const events = eventsQuery.data ?? []
  const items = data?.items ?? []
  const total = data?.pagination.total ?? 0
  const totalPages = data?.pagination.totalPages ?? 1
  const currentPage = data?.pagination.page ?? page
  const initialLoading = activeQuery.loading && !data
  const reloading = activeQuery.loading && Boolean(data)

  const eventOptions: DropdownOption[] = [
    { value: '', label: 'Semua event' },
    ...events.map((event) => ({ value: event.id, label: event.title })),
  ]

  const listLabel = mode === 'orders' ? 'pesanan' : 'peserta'
  const itemLabel = mode === 'orders' ? 'pesanan' : 'peserta'

  return (
    <div className={pageClass}>
      <header className={headingClass}>
        <div>
          <h1 className={headingTitleClass}>{mode === 'orders' ? 'Pesanan' : 'Peserta'}</h1>
          <p className={headingTextClass}>
            {mode === 'orders'
              ? 'Daftar pemesanan tiket dari event milik organizer Anda.'
              : 'Daftar customer yang terdaftar sebagai pengunjung pada event Anda.'}
          </p>
        </div>
      </header>

      <section className={panelClass}>
        <div className={toolbarClass}>
          <div className={searchClass}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={searchIconClass}>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(changeEvent) => setSearch(changeEvent.target.value)}
              placeholder={mode === 'orders' ? 'Cari kode, nama, atau email' : 'Cari nama attendee'}
              aria-label={mode === 'orders' ? 'Cari pesanan' : 'Cari peserta'}
              className={searchInputClass}
            />
          </div>
          <div className={toolbarRightClass}>
            <FilterDropdown
              value={eventId}
              options={eventOptions}
              onChange={(value) => {
                setEventId(value)
                setPage(1)
              }}
              ariaLabel="Filter event"
              className="max-w-[280px] [@media(max-width:760px)]:max-w-none"
            />
            {mode === 'orders' && (
              <FilterDropdown
                value={status}
                options={orderStatusOptions}
                onChange={(value) => {
                  setStatus(value)
                  setPage(1)
                }}
                ariaLabel="Filter status pesanan"
              />
            )}
          </div>
        </div>

        {activeQuery.error && (
          <div className={`${panelAlertErrorClass} ${errorRowClass}`} role="alert">
            <span>{activeQuery.error}</span>
            <button type="button" className={wsButtonSecondary} onClick={activeQuery.reload}>
              Coba lagi
            </button>
          </div>
        )}
        {reloading && (
          <p className={panelMessageClass} role="status">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={skeletonSpinnerClass}>
              <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
            </svg>
            Memuat ulang data {listLabel}...
          </p>
        )}

        {initialLoading && (
          <div role="status" aria-live="polite">
            <span className="sr-only">Memuat daftar {listLabel}...</span>
            <div className={skeletonTableWrapClass} aria-hidden="true">
              <table className={tableClass}>
                <thead>
                  <tr>
                    {mode === 'orders' ? (
                      <>
                        <th>Order</th>
                        <th>Event</th>
                        <th>Pembeli</th>
                        <th>Tiket</th>
                        <th>Nominal</th>
                        <th>Status</th>
                        <th>Waktu</th>
                      </>
                    ) : (
                      <>
                        <th>Nama</th>
                        <th>Event</th>
                        <th>Kategori</th>
                        <th>Order</th>
                        <th>Kode tiket</th>
                        <th>Status</th>
                        <th>Tanggal lahir</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3, 4].map((row) => (
                    <tr key={row}>
                      <td><div className={`${skeletonBlockClass} h-3 w-28`} /></td>
                      <td><div className={`${skeletonBlockClass} h-3 w-[70%]`} /></td>
                      <td>
                        <div className="grid gap-2">
                          <div className={`${skeletonBlockClass} h-3 w-24`} />
                          <div className={`${skeletonBlockClass} h-2.5 w-32`} />
                        </div>
                      </td>
                      <td><div className={`${skeletonBlockClass} h-3 w-16`} /></td>
                      <td><div className={`${skeletonBlockClass} h-3 w-20`} /></td>
                      <td><div className={`${skeletonBlockClass} h-6 w-16 rounded-full`} /></td>
                      <td><div className={`${skeletonBlockClass} h-3 w-24`} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={skeletonCardWrapClass} aria-hidden="true">
              {[0, 1, 2].map((card) => (
                <div key={card} className={skeletonCardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid flex-1 gap-2">
                      <div className={`${skeletonBlockClass} h-3 w-[60%]`} />
                      <div className={`${skeletonBlockClass} h-2.5 w-[40%]`} />
                    </div>
                    <div className={`${skeletonBlockClass} h-6 w-16 rounded-full`} />
                  </div>
                  <div className={`${skeletonBlockClass} h-2.5 w-[75%]`} />
                  <div className="flex items-center justify-between gap-3">
                    <div className={`${skeletonBlockClass} h-3 w-16`} />
                    <div className={`${skeletonBlockClass} h-3 w-20`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!initialLoading && !activeQuery.error && items.length === 0 && (
          <div className={emptyClass}>
            <h2>Belum ada {itemLabel}</h2>
            <p>Belum ada {itemLabel} yang cocok dengan filter ini.</p>
          </div>
        )}

        {!initialLoading && !activeQuery.error && items.length > 0 && (
          <>
            {mode === 'orders' ? (
              <>
                <div className={tableWrapClass}>
                  <table className={tableClass}>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Event</th>
                        <th>Pembeli</th>
                        <th>Tiket</th>
                        <th>Nominal</th>
                        <th>Status</th>
                        <th>Waktu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(ordersQuery.data?.items ?? []).map((order) => (
                        <tr key={order.id}>
                          <td><strong className={cellStrongClass}>{order.orderCode}</strong></td>
                          <td>{order.event.title}</td>
                          <td>
                            {order.buyerName}
                            <small className={cellSubClass}>{order.buyerEmail}</small>
                          </td>
                          <td>{order._count.tickets} tiket</td>
                          <td>{formatCurrency(order.totalAmount)}</td>
                          <td><StatusPill status={order.status} /></td>
                          <td>{formatDate(order.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className={cardListClass}>
                  {(ordersQuery.data?.items ?? []).map((order) => (
                    <article className={cardClass} key={order.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className={cardTitleClass}>
                          <strong>{order.event.title}</strong>
                          <span>{order.orderCode}</span>
                        </div>
                        <StatusPill status={order.status} />
                      </div>
                      <div className={cardMetaClass}>
                        <span>{order.buyerName}</span>
                        <span>·</span>
                        <span>{order.buyerEmail}</span>
                      </div>
                      <div className={cardFootClass}>
                        <span>{order._count.tickets} tiket</span>
                        <strong className="text-xs font-semibold text-brand-navy">{formatCurrency(order.totalAmount)}</strong>
                      </div>
                      <span className="text-[10px] text-subtle">{formatDate(order.createdAt)}</span>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className={tableWrapClass}>
                  <table className={tableClass}>
                    <thead>
                      <tr>
                        <th>Nama</th>
                        <th>Event</th>
                        <th>Kategori</th>
                        <th>Order</th>
                        <th>Kode tiket</th>
                        <th>Status</th>
                        <th>Tanggal lahir</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(attendeesQuery.data?.items ?? []).map((attendee) => (
                        <tr key={attendee.id}>
                          <td>
                            <strong className={cellStrongClass}>{attendee.fullName}</strong>
                            <small className={cellSubClass}>{attendee.gender}</small>
                          </td>
                          <td>{attendee.order.event.title}</td>
                          <td>{attendee.orderItem.ticketCategory.name}</td>
                          <td>{attendee.order.orderCode}</td>
                          <td>{attendee.ticket?.ticketCode ?? '-'}</td>
                          <td><StatusPill status={attendee.ticket?.status ?? attendee.order.status} /></td>
                          <td>{formatBirthDate(attendee.dateOfBirth)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className={cardListClass}>
                  {(attendeesQuery.data?.items ?? []).map((attendee) => (
                    <article className={cardClass} key={attendee.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className={cardTitleClass}>
                          <strong>{attendee.fullName}</strong>
                          <span>{attendee.order.event.title}</span>
                        </div>
                        <StatusPill status={attendee.ticket?.status ?? attendee.order.status} />
                      </div>
                      <div className={cardMetaClass}>
                        <span>{attendee.orderItem.ticketCategory.name}</span>
                        <span>·</span>
                        <span>{attendee.order.orderCode}</span>
                      </div>
                      <div className={cardFootClass}>
                        <span>Kode tiket: {attendee.ticket?.ticketCode ?? '-'}</span>
                      </div>
                      <span className="text-[10px] text-subtle">Lahir {formatBirthDate(attendee.dateOfBirth)}</span>
                    </article>
                  ))}
                </div>
              </>
            )}

            <div className={paginationClass}>
              <span>
                Menampilkan {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, total)} dari {total} {listLabel}
              </span>
              {totalPages > 1 && (
                <div className={paginationActionsClass}>
                  <button
                    type="button"
                    className={paginationButtonClass}
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Sebelumnya
                  </button>
                  <span>Halaman {currentPage} dari {totalPages}</span>
                  <button
                    type="button"
                    className={paginationButtonClass}
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Berikutnya
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
