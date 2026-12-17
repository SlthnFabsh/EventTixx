import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { apiClient, getErrorMessage, resolveAssetUrl } from '../../../api/client'
import { Modal } from '../../../components/modal'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import { formatDate, getData } from '../../../features/workspace/workspace-api'
import { cn } from '../../../lib/cn'
import { EventWizardModal } from './event-wizard-modal'
import {
  canEditEvent,
  canEditEventCategories,
} from './event-types'
import type { GateOfficer, ManagedEvent } from './event-types'
import { GateOfficerModal } from './gate-officer-modal'
import {
  eventsConfirmActionsClass,
  eventsModalIntroClass,
  wsAlertError,
  wsButtonDanger,
  wsButtonPrimary,
  wsButtonSecondary,
} from './shared'

type StatusTab = {
  value: string
  label: string
}

const statusTabs: StatusTab[] = [
  { value: 'ALL', label: 'Semua status' },
  { value: 'DRAFT', label: 'Draf' },
  { value: 'REJECTED', label: 'Ditolak' },
  { value: 'PENDING_REVIEW', label: 'Menunggu review' },
  { value: 'PUBLISHED', label: 'Terbit' },
  { value: 'ONGOING', label: 'Berlangsung' },
  { value: 'FINISHED', label: 'Selesai' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
]

const PAGE_SIZE = 8

const pageClass = 'grid gap-[22px] [@media(max-width:680px)]:gap-[15px]'
const headingClass =
  'flex scroll-mt-[130px] items-center justify-between gap-6 [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-stretch [@media(max-width:760px)]:gap-[14px] [@media(max-width:680px)]:block'
const headingTitleClass =
  'mt-[6px] mb-[6px] text-[clamp(22px,2.5vw,28px)] font-semibold tracking-[-0.02em] text-brand-navy'
const headingTextClass = 'm-0 text-[13px] leading-[1.5] font-normal text-subtle'
const createButtonClass = `${wsButtonPrimary} gap-2 whitespace-nowrap [&_svg]:h-[18px] [&_svg]:w-[18px] [&_svg]:flex-none [@media(max-width:760px)]:w-full`
const metricsClass =
  'grid grid-cols-5 gap-3 [@media(max-width:1024px)]:grid-cols-3 [@media(max-width:760px)]:grid-cols-2 [@media(max-width:760px)]:[&>article:last-child]:col-span-full'
const metricClass =
  'grid gap-[6px] rounded-[10px] border border-line bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] [&>span]:text-[11px] [&>span]:font-medium [&>span]:text-subtle [&>strong]:text-2xl [&>strong]:leading-[1.1] [&>strong]:font-[650] [&>strong]:tracking-[-0.02em] [&>strong]:text-brand-navy [&>small]:text-[10px] [&>small]:text-subtle'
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
const statusOptionClass = 'justify-between text-left'
const statusOptionActiveClass = 'bg-brand-light font-semibold text-brand-deep hover:bg-brand-light hover:text-brand-deep'
const panelAlertErrorClass =
  'mx-5 mt-0 mb-[14px] rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-[14px] py-3 text-xs text-[#9c3438] [@media(max-width:760px)]:mx-4'
const panelAlertSuccessClass =
  'mx-5 mt-0 mb-[14px] rounded-[6px] border border-[#cce8d8] bg-[#effaf4] px-[14px] py-3 text-xs text-[#236942] [@media(max-width:760px)]:mx-4'
const panelMessageClass =
  'm-0 flex items-center gap-2 bg-[#f8fafc] px-5 py-3 text-xs leading-[1.5] text-subtle [@media(max-width:760px)]:px-4'
const skeletonBlockClass = 'animate-pulse rounded-[6px] bg-[#eef2f6]'
const skeletonTableWrapClass = 'w-full overflow-hidden [@media(max-width:760px)]:hidden'
const skeletonCardWrapClass = 'hidden gap-3 px-4 pb-4 [@media(max-width:760px)]:grid'
const skeletonCardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const skeletonCountClass = 'h-3 w-7'
const skeletonLineClass = 'h-3 w-28'
const skeletonSubLineClass = 'h-2.5 w-20'
const skeletonSpinnerClass = 'h-4 w-4 flex-none animate-spin text-brand-deep'
const errorRowClass = 'flex flex-wrap items-center justify-between gap-[10px]'
const emptyClass =
  'grid justify-items-center gap-2 px-5 py-12 text-center [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-9 [&_h2]:m-0 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-brand-navy [&_p]:m-0 [&_p]:max-w-[420px] [&_p]:text-xs [&_p]:leading-[1.55] [&_p]:text-subtle'
const tableWrapClass = 'w-full overflow-x-auto [@media(max-width:760px)]:hidden'
const tableClass =
  'w-full border-collapse text-left text-xs [&_th]:border-t [&_th]:border-b [&_th]:border-line-light [&_th]:bg-[#f8fafc] [&_th]:px-[14px] [&_th]:py-[11px] [&_th]:text-left [&_th]:text-[10px] [&_th]:font-[750] [&_th]:tracking-[0.02em] [&_th]:uppercase [&_th]:whitespace-nowrap [&_th]:text-subtle [&_th:first-child]:pl-5 [&_td]:border-b [&_td]:border-[#edf1f5] [&_td]:px-[14px] [&_td]:py-3 [&_td]:align-middle [&_td]:text-secondary [&_td:first-child]:pl-5 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover_td]:bg-[#fbfdff] [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-[10px] [&_td_small]:text-subtle'
const tableEventClass =
  'flex min-w-[200px] items-center gap-[10px] [&>div]:min-w-0 [&>div>strong]:block [&>div>strong]:overflow-hidden [&>div>strong]:text-ellipsis [&>div>strong]:whitespace-nowrap [&>div>strong]:text-xs [&>div>strong]:font-semibold [&>div>strong]:text-brand-navy [&>div>small]:mt-[3px] [&>div>small]:block [&>div>small]:text-[10px] [&>div>small]:text-subtle'
const thumbClass =
  'h-14 w-11 flex-none rounded-[6px] border border-[#dce4ee] bg-[#eef2f6] object-cover'
const dateMainClass = 'block text-[11px] font-medium text-ink'
const actionsCellClass = 'pr-5 text-right'
const kebabClass =
  'inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[8px] border border-transparent bg-transparent p-0 text-subtle hover:bg-brand-light hover:text-brand-deep aria-expanded:bg-brand-light aria-expanded:text-brand-deep focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55 [&_svg]:h-[18px] [&_svg]:w-[18px] [@media(max-width:760px)]:h-11 [@media(max-width:760px)]:w-11 [@media(max-width:760px)]:flex-none'
const cardListClass =
  'hidden [@media(max-width:760px)]:grid [@media(max-width:760px)]:gap-3 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:pb-4'
const cardClass =
  'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const cardHeadClass = 'flex items-start gap-[10px]'
const cardTitleClass =
  'grid min-w-0 flex-1 gap-[2px] [&_strong]:text-xs [&_strong]:font-[650] [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_span]:text-[11px] [&_span]:text-subtle'
const cardMetaClass = 'flex flex-wrap items-center gap-2 text-[11px] text-secondary'
const cardCountsClass = 'flex gap-3 text-[10px] text-subtle'
const paginationClass =
  'flex flex-wrap items-center justify-between gap-3 border-t border-line-light px-5 py-[14px] text-[11px] text-subtle [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-start [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-[14px]'
const paginationActionsClass =
  'flex items-center gap-2 [@media(max-width:760px)]:w-full [@media(max-width:760px)]:justify-between'
const paginationButtonClass = `${wsButtonSecondary} min-h-[38px] text-[11px] [@media(max-width:760px)]:min-h-11`
const actionMenuClass =
  'fixed z-[400] flex max-h-[calc(100vh-16px)] flex-col overflow-y-auto rounded-[10px] border border-line bg-white p-[6px] shadow-[0_12px_32px_rgba(16,24,40,0.16)]'
const menuItemBaseClass =
  'flex min-h-10 w-full cursor-pointer items-center rounded-[6px] border-0 px-[10px] text-left text-xs font-medium no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55 [@media(max-width:760px)]:min-h-11'
const menuItemInactiveClass = 'bg-transparent text-secondary hover:bg-[#f1f5f9] hover:text-ink'
const menuItemClass = `${menuItemBaseClass} ${menuItemInactiveClass}`
const menuItemDangerClass = 'bg-transparent text-[#a63d42] hover:bg-[#fff3f3] hover:text-[#a63d42]'

type WizardState = {
  mode: 'create' | 'edit'
  event: ManagedEvent | null
  initialStep?: 1 | 2 | 3
}

export function EventWorkspacePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [events, setEvents] = useState<ManagedEvent[]>([])
  const [gateOfficers, setGateOfficers] = useState<GateOfficer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [tab, setTab] = useState('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [wizard, setWizard] = useState<WizardState | null>(null)
  const [gateEvent, setGateEvent] = useState<ManagedEvent | null>(null)
  const [cancelEvent, setCancelEvent] = useState<ManagedEvent | null>(null)
  const [cancelError, setCancelError] = useState('')
  const [cancelBusy, setCancelBusy] = useState(false)
  const [busyEventId, setBusyEventId] = useState('')
  const [menuState, setMenuState] = useState<{ event: ManagedEvent; top: number; left: number } | null>(null)
  const [statusMenu, setStatusMenu] = useState<{ top: number; left: number; width: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const statusMenuRef = useRef<HTMLDivElement>(null)
  const statusTriggerRef = useRef<HTMLButtonElement>(null)

  const canCreate = Boolean(user && hasPermission(user, 'event.create'))
  const canUpdate = Boolean(user && hasPermission(user, 'event.update'))
  const canManageCategories = Boolean(user && hasPermission(user, 'ticket_category.manage'))
  const canManageVouchers = Boolean(user && hasPermission(user, 'voucher.manage'))

  useEffect(() => {
    if (!user || !hasPermission(user, 'event.create')) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError('')
    Promise.all([
      getData<ManagedEvent[]>('/manage/events'),
      hasPermission(user, 'event.update')
        ? getData<GateOfficer[]>('/manage/gate-officers')
        : Promise.resolve([]),
    ])
      .then(([eventList, officers]) => {
        if (!active) return
        setEvents(eventList)
        setGateOfficers(officers)
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user, reloadKey])

  useEffect(() => {
    if (searchParams.get('create') !== '1') return
    if (!canCreate) return
    setWizard({ mode: 'create', event: null })
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('create')
    setSearchParams(nextParams, { replace: true })
  }, [canCreate, searchParams, setSearchParams])

  useEffect(() => {
    if (!menuState) return
    const closeOnOutside = (pointerEvent: MouseEvent) => {
      if (pointerEvent.target instanceof Node && menuRef.current?.contains(pointerEvent.target)) return
      setMenuState(null)
    }
    const closeOnKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') setMenuState(null)
    }
    const close = () => setMenuState(null)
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
  }, [menuState])

  useEffect(() => {
    if (!statusMenu) return
    const closeOnOutside = (pointerEvent: MouseEvent) => {
      if (!(pointerEvent.target instanceof Node)) return
      if (statusMenuRef.current?.contains(pointerEvent.target)) return
      if (statusTriggerRef.current?.contains(pointerEvent.target)) return
      setStatusMenu(null)
    }
    const closeOnKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') setStatusMenu(null)
    }
    const close = () => setStatusMenu(null)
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
  }, [statusMenu])

  useLayoutEffect(() => {
    if (!statusMenu || !statusMenuRef.current) return
    const rect = statusMenuRef.current.getBoundingClientRect()
    if (rect.bottom > window.innerHeight - 8) {
      const nextTop = Math.max(8, window.innerHeight - rect.height - 12)
      statusMenuRef.current.style.top = `${nextTop}px`
    }
    if (rect.right > window.innerWidth - 8) {
      statusMenuRef.current.style.left = `${Math.max(8, window.innerWidth - rect.width - 8)}px`
    }
  }, [statusMenu])

  const openStatusMenu = (trigger: HTMLButtonElement) => {
    if (statusMenu) {
      setStatusMenu(null)
      return
    }
    const rect = trigger.getBoundingClientRect()
    const width = Math.max(rect.width, 200)
    setStatusMenu({
      top: rect.bottom + 6,
      left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
      width,
    })
  }

  useLayoutEffect(() => {
    if (!menuState || !menuRef.current) return
    const rect = menuRef.current.getBoundingClientRect()
    if (rect.bottom > window.innerHeight - 8) {
      const nextTop = Math.max(8, window.innerHeight - rect.height - 12)
      menuRef.current.style.top = `${nextTop}px`
    }
    if (rect.right > window.innerWidth - 8) {
      menuRef.current.style.left = `${Math.max(8, window.innerWidth - rect.width - 8)}px`
    }
  }, [menuState])

  const reloadEvents = useCallback(() => {
    setReloadKey((key) => key + 1)
  }, [])

  const summary = useMemo(() => ({
    total: events.length,
    active: events.filter((event) => ['PUBLISHED', 'ONGOING'].includes(event.status)).length,
    pendingReview: events.filter((event) => event.status === 'PENDING_REVIEW').length,
    draft: events.filter((event) => event.status === 'DRAFT').length,
    vouchers: events.reduce((total, event) => total + (event._count?.vouchers ?? 0), 0),
  }), [events])

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = events.filter((event) => {
      if (tab !== 'ALL' && event.status !== tab) return false
      if (!query) return true
      return [event.title, event.venueName, event.city, event.slug]
        .some((value) => value.toLowerCase().includes(query))
    })
    return [...list].sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
  }, [events, tab, search])

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const visibleEvents = filteredEvents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const initialLoading = loading && events.length === 0

  const openWizard = (nextWizard: WizardState) => {
    setActionError('')
    setNotice('')
    setWizard(nextWizard)
  }

  const openMenu = (event: ManagedEvent, trigger: HTMLButtonElement) => {
    if (menuState?.event.id === event.id) {
      setMenuState(null)
      return
    }
    const rect = trigger.getBoundingClientRect()
    const menuWidth = 220
    setMenuState({
      event,
      top: rect.bottom + 6,
      left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
    })
  }

  const changeStatus = async (event: ManagedEvent, status: string, message: string) => {
    setMenuState(null)
    setActionError('')
    setNotice('')
    setBusyEventId(event.id)
    try {
      await apiClient.patch(`/manage/events/${event.id}`, { status })
      setNotice(message)
      reloadEvents()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setBusyEventId('')
    }
  }

  const continueActivation = (eventId: string) => {
    setWizard(null)
    navigate(`/workspace/events/${eventId}/activation`)
  }

  const openActivationPayment = (paymentId: string) => {
    setWizard(null)
    navigate(`/workspace/activation/${paymentId}`)
  }

  const submitForReview = (event: ManagedEvent) => {
    setMenuState(null)
    navigate(`/workspace/events/${event.id}/activation`)
  }

  const confirmCancel = async () => {
    if (!cancelEvent) return
    setCancelBusy(true)
    setCancelError('')
    try {
      await apiClient.patch(`/manage/events/${cancelEvent.id}`, { status: 'CANCELLED' })
      setNotice(`Event "${cancelEvent.title}" dibatalkan.`)
      setCancelEvent(null)
      reloadEvents()
    } catch (cause) {
      setCancelError(getErrorMessage(cause))
    } finally {
      setCancelBusy(false)
    }
  }

  const finishWizard = (message: string) => {
    setWizard(null)
    setNotice(message)
    setActionError('')
    reloadEvents()
  }

  const closeWizard = () => {
    setWizard(null)
    reloadEvents()
  }

  const renderKebab = (event: ManagedEvent) => (
    <button
      type="button"
      className={kebabClass}
      aria-label={`Aksi untuk ${event.title}`}
      aria-haspopup="menu"
      aria-expanded={menuState?.event.id === event.id}
      onClick={(clickEvent) => openMenu(event, clickEvent.currentTarget)}
      disabled={busyEventId === event.id}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="12" cy="5" r="1.8" />
        <circle cx="12" cy="12" r="1.8" />
        <circle cx="12" cy="19" r="1.8" />
      </svg>
    </button>
  )

  if (!canCreate) {
    return (
      <div className={pageClass}>
        <header className={headingClass}>
          <div>
            <h1 className={headingTitleClass}>Event</h1>
          </div>
        </header>
        <div className={wsAlertError} role="alert">
          Akun ini belum memiliki izin untuk mengelola event.
        </div>
      </div>
    )
  }

  return (
    <div className={pageClass}>
      <header className={headingClass}>
        <div>
          <h1 className={headingTitleClass}>Event</h1>
          <p className={headingTextClass}>Pantau ringkasan dan kelola seluruh event organizer Anda dari satu halaman.</p>
        </div>
        <button
          type="button"
          className={createButtonClass}
          onClick={() => openWizard({ mode: 'create', event: null })}
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M10 4v12M4 10h12" strokeLinecap="round" />
          </svg>
          Buat konser
        </button>
      </header>

      <section className={metricsClass} aria-label="Ringkasan event">
        <article className={metricClass}>
          <span>Total event</span>
          <strong>{summary.total}</strong>
          <small>Semua event yang dikelola</small>
        </article>
        <article className={metricClass}>
          <span>Sedang berjalan</span>
          <strong>{summary.active}</strong>
          <small>Terbit dan berlangsung</small>
        </article>
        <article className={metricClass}>
          <span>Menunggu review</span>
          <strong>{summary.pendingReview}</strong>
          <small>Dalam antrean admin</small>
        </article>
        <article className={metricClass}>
          <span>Draf</span>
          <strong>{summary.draft}</strong>
          <small>Siap dilengkapi</small>
        </article>
        <article className={metricClass}>
          <span>Voucher</span>
          <strong>{summary.vouchers}</strong>
          <small>Total voucher event</small>
        </article>
      </section>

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
              onChange={(changeEvent) => {
                setSearch(changeEvent.target.value)
                setPage(1)
              }}
              placeholder="Cari event, venue, atau kota"
              aria-label="Cari event"
              className={searchInputClass}
            />
          </div>
          <div className={toolbarRightClass}>
            <button
              ref={statusTriggerRef}
              type="button"
              className={statusTriggerClass}
              aria-haspopup="listbox"
              aria-expanded={Boolean(statusMenu)}
              onClick={(clickEvent) => openStatusMenu(clickEvent.currentTarget)}
            >
              <span>{statusTabs.find((statusTab) => statusTab.value === tab)?.label ?? 'Semua status'}</span>
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
                className={cn(statusChevronClass, statusMenu && 'rotate-180')}
              >
                <path d="m6 9 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        {actionError && <div className={panelAlertErrorClass} role="alert">{actionError}</div>}
        {notice && <div className={panelAlertSuccessClass} role="status">{notice}</div>}

        {initialLoading && (
          <div role="status" aria-live="polite">
            <span className="sr-only">Memuat daftar event...</span>
            <div className={skeletonTableWrapClass} aria-hidden="true">
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Jadwal</th>
                    <th>Venue</th>
                    <th>Status</th>
                    <th>Kategori</th>
                    <th>Voucher</th>
                    <th className={`${actionsCellClass} text-right!`}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3, 4].map((row) => (
                    <tr key={row}>
                      <td>
                        <div className="flex min-w-[200px] items-center gap-[10px]">
                          <div className={`${skeletonBlockClass} h-14 w-11 flex-none`} />
                          <div className="grid flex-1 gap-2">
                            <div className={`${skeletonBlockClass} h-3 w-[55%]`} />
                            <div className={`${skeletonBlockClass} h-2.5 w-[35%]`} />
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="grid gap-2">
                          <div className={`${skeletonBlockClass} ${skeletonLineClass}`} />
                          <div className={`${skeletonBlockClass} ${skeletonSubLineClass}`} />
                        </div>
                      </td>
                      <td>
                        <div className="grid gap-2">
                          <div className={`${skeletonBlockClass} ${skeletonLineClass}`} />
                          <div className={`${skeletonBlockClass} ${skeletonSubLineClass}`} />
                        </div>
                      </td>
                      <td>
                        <div className={`${skeletonBlockClass} h-6 w-16 rounded-full`} />
                      </td>
                      <td>
                        <div className={`${skeletonBlockClass} ${skeletonCountClass}`} />
                      </td>
                      <td>
                        <div className={`${skeletonBlockClass} ${skeletonCountClass}`} />
                      </td>
                      <td className={actionsCellClass}>
                        <div className={`${skeletonBlockClass} ml-auto h-10 w-10`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={skeletonCardWrapClass} aria-hidden="true">
              {[0, 1, 2].map((card) => (
                <div key={card} className={skeletonCardClass}>
                  <div className="flex items-start gap-[10px]">
                    <div className={`${skeletonBlockClass} h-14 w-11 flex-none`} />
                    <div className="grid flex-1 gap-2">
                      <div className={`${skeletonBlockClass} h-3 w-[60%]`} />
                      <div className={`${skeletonBlockClass} h-2.5 w-[40%]`} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`${skeletonBlockClass} h-6 w-16 rounded-full`} />
                    <div className={`${skeletonBlockClass} ${skeletonLineClass}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {loading && events.length > 0 && (
          <p className={panelMessageClass} role="status">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={skeletonSpinnerClass}>
              <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
            </svg>
            Memuat ulang data event...
          </p>
        )}
        {error && (
          <div className={`${panelAlertErrorClass} ${errorRowClass}`} role="alert">
            <span>{error}</span>
            <button type="button" className={wsButtonSecondary} onClick={reloadEvents}>
              Coba lagi
            </button>
          </div>
        )}

        {!initialLoading && !error && filteredEvents.length === 0 && (
          <div className={emptyClass}>
            <h2>{events.length === 0 ? 'Belum ada event' : 'Tidak ada event yang cocok'}</h2>
            <p>
              {events.length === 0
                ? 'Klik Buat konser untuk membuat event pertama Anda.'
                : 'Ubah kata kunci atau filter status untuk melihat event lainnya.'}
            </p>
          </div>
        )}

        {!initialLoading && !error && filteredEvents.length > 0 && (
          <>
            <div className={tableWrapClass}>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Jadwal</th>
                    <th>Venue</th>
                    <th>Status</th>
                    <th>Kategori</th>
                    <th>Voucher</th>
                    <th className={`${actionsCellClass} text-right!`}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleEvents.map((event) => (
                    <tr key={event.id}>
                      <td>
                        <div className={tableEventClass}>
                          {event.posterUrl && (
                            <img
                              className={thumbClass}
                              src={resolveAssetUrl(event.posterUrl) ?? undefined}
                              alt=""
                              width="44"
                              height="56"
                              loading="lazy"
                            />
                          )}
                          <div>
                            <strong>{event.title}</strong>
                            <small>{event.slug}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={dateMainClass}>{formatDate(event.startAt)}</span>
                        {event.endAt && <small>{formatDate(event.endAt)}</small>}
                      </td>
                      <td>
                        <span className={dateMainClass}>{event.venueName}</span>
                        <small>{event.city}</small>
                      </td>
                      <td>
                        <StatusPill status={event.status} />
                      </td>
                      <td>{event._count?.categories ?? 0}</td>
                      <td>{event._count?.vouchers ?? 0}</td>
                      <td className={actionsCellClass}>
                        {renderKebab(event)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={cardListClass}>
              {visibleEvents.map((event) => (
                <article className={cardClass} key={event.id}>
                  <div className={cardHeadClass}>
                    {event.posterUrl && (
                      <img
                        className={thumbClass}
                        src={resolveAssetUrl(event.posterUrl) ?? undefined}
                        alt=""
                        width="44"
                        height="56"
                        loading="lazy"
                      />
                    )}
                    <div className={cardTitleClass}>
                      <strong>{event.title}</strong>
                      <span>{event.venueName}, {event.city}</span>
                    </div>
                    {renderKebab(event)}
                  </div>
                  <div className={cardMetaClass}>
                    <StatusPill status={event.status} />
                    <span>{formatDate(event.startAt)}</span>
                  </div>
                  <div className={cardCountsClass}>
                    <span>{event._count?.categories ?? 0} kategori</span>
                    <span>{event._count?.vouchers ?? 0} voucher</span>
                  </div>
                </article>
              ))}
            </div>

            <div className={paginationClass}>
              <span>
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1}-{Math.min(safePage * PAGE_SIZE, filteredEvents.length)} dari {filteredEvents.length} event
              </span>
              {totalPages > 1 && (
                <div className={paginationActionsClass}>
                  <button
                    type="button"
                    className={paginationButtonClass}
                    disabled={safePage <= 1}
                    onClick={() => setPage(safePage - 1)}
                  >
                    Sebelumnya
                  </button>
                  <span>Halaman {safePage} dari {totalPages}</span>
                  <button
                    type="button"
                    className={paginationButtonClass}
                    disabled={safePage >= totalPages}
                    onClick={() => setPage(safePage + 1)}
                  >
                    Berikutnya
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {statusMenu && (
        <div
          ref={statusMenuRef}
          className={actionMenuClass}
          role="listbox"
          aria-label="Filter status event"
          style={{ top: statusMenu.top, left: statusMenu.left, width: statusMenu.width }}
        >
          {statusTabs.map((statusTab) => (
            <button
              key={statusTab.value}
              type="button"
              role="option"
              aria-selected={tab === statusTab.value}
              className={cn(
                menuItemBaseClass,
                statusOptionClass,
                tab === statusTab.value ? statusOptionActiveClass : menuItemInactiveClass,
              )}
              onClick={() => {
                setTab(statusTab.value)
                setPage(1)
                setStatusMenu(null)
              }}
            >
              <span>{statusTab.label}</span>
              {tab === statusTab.value && (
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

      {menuState && (
        <div
          ref={menuRef}
          className={actionMenuClass}
          role="menu"
          style={{ top: menuState.top, left: menuState.left, width: 220 }}
        >
          {canUpdate && canEditEvent(menuState.event.status) && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                const target = menuState.event
                setMenuState(null)
                openWizard({ mode: 'edit', event: target, initialStep: 1 })
              }}
            >
              Edit event
            </button>
          )}
          {canManageCategories && canEditEvent(menuState.event.status) && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                const target = menuState.event
                setMenuState(null)
                openWizard({ mode: 'edit', event: target, initialStep: 2 })
              }}
            >
              {canEditEventCategories(menuState.event.status) ? 'Kelola kategori' : 'Lihat kategori'}
            </button>
          )}
          {canManageVouchers && canEditEvent(menuState.event.status) && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                const target = menuState.event
                setMenuState(null)
                openWizard({ mode: 'edit', event: target, initialStep: 3 })
              }}
            >
              Kelola voucher
            </button>
          )}
          {canUpdate && ['DRAFT', 'REJECTED'].includes(menuState.event.status) && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => void submitForReview(menuState.event)}
            >
              Ajukan review
            </button>
          )}
          {canUpdate && menuState.event.status === 'PUBLISHED' && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => void changeStatus(menuState.event, 'ONGOING', 'Event ditandai sedang berlangsung.')}
            >
              Mulai event
            </button>
          )}
          {canUpdate && menuState.event.status === 'ONGOING' && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => void changeStatus(menuState.event, 'FINISHED', 'Event ditandai selesai.')}
            >
              Selesaikan event
            </button>
          )}
          {canUpdate && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                const target = menuState.event
                setMenuState(null)
                setGateEvent(target)
              }}
            >
              Atur Gate Officer
            </button>
          )}
          {['PUBLISHED', 'ONGOING'].includes(menuState.event.status) && (
            <a
              role="menuitem"
              className={menuItemClass}
              href={`/events/${menuState.event.slug}`}
              target="_blank"
              rel="noreferrer"
              onClick={() => setMenuState(null)}
            >
              Lihat halaman event
            </a>
          )}
          {canUpdate && ['DRAFT', 'PUBLISHED', 'ONGOING'].includes(menuState.event.status) && (
            <button
              type="button"
              role="menuitem"
              className={cn(menuItemBaseClass, menuItemDangerClass)}
              onClick={() => {
                const target = menuState.event
                setMenuState(null)
                setCancelError('')
                setCancelEvent(target)
              }}
            >
              Batalkan event
            </button>
          )}
        </div>
      )}

      {wizard && (
        <EventWizardModal
          key={wizard.mode === 'edit' ? `${wizard.event?.id}-${wizard.initialStep ?? 1}` : 'create'}
          mode={wizard.mode}
          event={wizard.event}
          initialStep={wizard.initialStep}
          onClose={closeWizard}
          onChanged={reloadEvents}
          onFinished={finishWizard}
          onContinueActivation={continueActivation}
          onPaymentRequired={openActivationPayment}
        />
      )}

      {gateEvent && (
        <GateOfficerModal
          key={gateEvent.id}
          event={gateEvent}
          gateOfficers={gateOfficers}
          onClose={() => {
            setGateEvent(null)
            reloadEvents()
          }}
          onChanged={reloadEvents}
        />
      )}

      {cancelEvent && (
        <Modal
          titleId="cancel-event-title"
          title="Batalkan event?"
          onClose={() => {
            if (!cancelBusy) setCancelEvent(null)
          }}
        >
          <div className={eventsModalIntroClass}>
            <strong>{cancelEvent.title}</strong>
            <span>{formatDate(cancelEvent.startAt)} · {cancelEvent.venueName}, {cancelEvent.city}</span>
          </div>
          <p>
            Event yang dibatalkan tidak dapat dipulihkan dan tidak tampil di katalog publik.
            Tindakan ini tidak dapat diurungkan.
          </p>
          {cancelError && <div className={wsAlertError} role="alert">{cancelError}</div>}
          <div className={eventsConfirmActionsClass}>
            <button
              type="button"
              className={wsButtonSecondary}
              onClick={() => setCancelEvent(null)}
              disabled={cancelBusy}
            >
              Batal
            </button>
            <button
              type="button"
              className={wsButtonDanger}
              onClick={() => void confirmCancel()}
              disabled={cancelBusy}
            >
              {cancelBusy ? 'Membatalkan...' : 'Batalkan event'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
