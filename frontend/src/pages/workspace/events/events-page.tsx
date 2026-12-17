import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { apiClient, getErrorMessage, resolveAssetUrl } from '../../../api/client'
import { Modal } from '../../../components/modal'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import { formatDate, getData, statusLabel } from '../../../features/workspace/workspace-api'
import { EventWizardModal } from './event-wizard-modal'
import {
  canEditEvent,
  canEditEventCategories,
} from './event-types'
import type { GateOfficer, ManagedEvent } from './event-types'
import { GateOfficerModal } from './gate-officer-modal'

type StatusTab = {
  value: string
  label: string
}

const statusTabs: StatusTab[] = [
  { value: 'ALL', label: 'Semua' },
  { value: 'DRAFT', label: 'Draf' },
  { value: 'REJECTED', label: 'Ditolak' },
  { value: 'PENDING_REVIEW', label: 'Menunggu review' },
  { value: 'PUBLISHED', label: 'Terbit' },
  { value: 'ONGOING', label: 'Berlangsung' },
  { value: 'FINISHED', label: 'Selesai' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
]

type SortValue = 'start-asc' | 'start-desc' | 'created-desc' | 'title-asc'

const sortOptions: Array<{ value: SortValue; label: string }> = [
  { value: 'start-asc', label: 'Mulai terdekat' },
  { value: 'start-desc', label: 'Mulai terjauh' },
  { value: 'created-desc', label: 'Terbaru dibuat' },
  { value: 'title-asc', label: 'Nama A-Z' },
]

const PAGE_SIZE = 8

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
  const [cityFilter, setCityFilter] = useState('')
  const [sortBy, setSortBy] = useState<SortValue>('start-asc')
  const [page, setPage] = useState(1)
  const [wizard, setWizard] = useState<WizardState | null>(null)
  const [gateEvent, setGateEvent] = useState<ManagedEvent | null>(null)
  const [cancelEvent, setCancelEvent] = useState<ManagedEvent | null>(null)
  const [cancelError, setCancelError] = useState('')
  const [cancelBusy, setCancelBusy] = useState(false)
  const [busyEventId, setBusyEventId] = useState('')
  const [menuState, setMenuState] = useState<{ event: ManagedEvent; top: number; left: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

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

  const cities = useMemo(
    () => [...new Set(events.map((event) => event.city))].sort((a, b) => a.localeCompare(b, 'id')),
    [events],
  )

  const summary = useMemo(() => ({
    total: events.length,
    active: events.filter((event) => ['PUBLISHED', 'ONGOING'].includes(event.status)).length,
    pendingReview: events.filter((event) => event.status === 'PENDING_REVIEW').length,
    draft: events.filter((event) => event.status === 'DRAFT').length,
    vouchers: events.reduce((total, event) => total + (event._count?.vouchers ?? 0), 0),
  }), [events])

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: events.length }
    for (const event of events) {
      counts[event.status] = (counts[event.status] ?? 0) + 1
    }
    return counts
  }, [events])

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = events.filter((event) => {
      if (tab !== 'ALL' && event.status !== tab) return false
      if (cityFilter && event.city !== cityFilter) return false
      if (!query) return true
      return [event.title, event.venueName, event.city, event.slug]
        .some((value) => value.toLowerCase().includes(query))
    })
    return [...list].sort((a, b) => {
      if (sortBy === 'title-asc') return a.title.localeCompare(b.title, 'id')
      if (sortBy === 'created-desc') {
        return new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
      }
      const diff = new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
      return sortBy === 'start-desc' ? -diff : diff
    })
  }, [events, tab, cityFilter, search, sortBy])

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const visibleEvents = filteredEvents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const initialLoading = loading && events.length === 0

  const resetFilters = () => {
    setTab('ALL')
    setSearch('')
    setCityFilter('')
    setSortBy('start-asc')
    setPage(1)
  }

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

  const renderKebab = (event: ManagedEvent, className: string) => (
    <button
      type="button"
      className={className}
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
      <div className="workspace-page">
        <header className="workspace-page-heading">
          <div>
            <span className="workspace-eyebrow">OPERASIONAL EVENT</span>
            <h1>Event</h1>
          </div>
        </header>
        <div className="workspace-alert workspace-alert-error" role="alert">
          Akun ini belum memiliki izin untuk mengelola event.
        </div>
      </div>
    )
  }

  return (
    <div className="workspace-page events-page">
      <header className="workspace-page-heading events-heading">
        <div>
          <span className="workspace-eyebrow">OPERASIONAL EVENT</span>
          <h1>Event</h1>
          <p>Pantau ringkasan dan kelola seluruh event organizer Anda dari satu halaman.</p>
        </div>
        <button
          type="button"
          className="workspace-button workspace-button-primary events-create-button"
          onClick={() => openWizard({ mode: 'create', event: null })}
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M10 4v12M4 10h12" strokeLinecap="round" />
          </svg>
          Buat konser
        </button>
      </header>

      <section className="events-metrics" aria-label="Ringkasan event">
        <article className="events-metric">
          <span>Total event</span>
          <strong>{summary.total}</strong>
          <small>Semua event yang dikelola</small>
        </article>
        <article className="events-metric">
          <span>Sedang berjalan</span>
          <strong>{summary.active}</strong>
          <small>Terbit dan berlangsung</small>
        </article>
        <article className="events-metric">
          <span>Menunggu review</span>
          <strong>{summary.pendingReview}</strong>
          <small>Dalam antrean admin</small>
        </article>
        <article className="events-metric">
          <span>Draf</span>
          <strong>{summary.draft}</strong>
          <small>Siap dilengkapi</small>
        </article>
        <article className="events-metric">
          <span>Voucher</span>
          <strong>{summary.vouchers}</strong>
          <small>Total voucher event</small>
        </article>
      </section>

      <section className="workspace-panel events-panel">
        <div className="events-tabs" role="tablist" aria-label="Filter status event">
          {statusTabs.map((statusTab) => (
            <button
              key={statusTab.value}
              type="button"
              role="tab"
              aria-selected={tab === statusTab.value}
              className={`events-tab${tab === statusTab.value ? ' is-active' : ''}`}
              onClick={() => {
                setTab(statusTab.value)
                setPage(1)
              }}
            >
              {statusTab.label}
              <span className="events-tab-count">{tabCounts[statusTab.value] ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="events-toolbar">
          <div className="events-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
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
            />
          </div>
          <div className="events-toolbar-right">
            <select
              className="events-select"
              value={sortBy}
              onChange={(changeEvent) => {
                setSortBy(changeEvent.target.value as SortValue)
                setPage(1)
              }}
              aria-label="Urutkan event"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <select
              className="events-select"
              value={cityFilter}
              onChange={(changeEvent) => {
                setCityFilter(changeEvent.target.value)
                setPage(1)
              }}
              aria-label="Filter kota"
            >
              <option value="">Semua kota</option>
              {cities.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
            {(search || cityFilter || tab !== 'ALL' || sortBy !== 'start-asc') && (
              <button type="button" className="workspace-text-button events-reset" onClick={resetFilters}>
                Reset filter
              </button>
            )}
            <button
              type="button"
              className="events-icon-button"
              onClick={reloadEvents}
              aria-label="Muat ulang daftar event"
              title="Muat ulang"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M20 11a8 8 0 1 0-2.3 6.3" strokeLinecap="round" />
                <path d="M20 4v7h-7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        {actionError && <div className="workspace-alert workspace-alert-error" role="alert">{actionError}</div>}
        {notice && <div className="workspace-alert workspace-alert-success" role="status">{notice}</div>}

        {initialLoading && <p className="workspace-message" role="status">Memuat daftar event...</p>}
        {loading && events.length > 0 && (
          <p className="workspace-message" role="status">Memuat ulang data event...</p>
        )}
        {error && (
          <div className="workspace-alert workspace-alert-error events-error-row" role="alert">
            <span>{error}</span>
            <button type="button" className="workspace-button workspace-button-secondary" onClick={reloadEvents}>
              Coba lagi
            </button>
          </div>
        )}

        {!initialLoading && !error && filteredEvents.length === 0 && (
          <div className="events-empty">
            <h2>{events.length === 0 ? 'Belum ada event' : 'Tidak ada event yang cocok'}</h2>
            <p>
              {events.length === 0
                ? 'Klik Buat konser untuk membuat event pertama Anda.'
                : 'Ubah kata kunci atau reset filter untuk melihat event lainnya.'}
            </p>
            {events.length > 0 && (
              <button type="button" className="workspace-button workspace-button-secondary" onClick={resetFilters}>
                Reset filter
              </button>
            )}
          </div>
        )}

        {!initialLoading && !error && filteredEvents.length > 0 && (
          <>
            <div className="events-table-wrap">
              <table className="events-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Jadwal</th>
                    <th>Venue</th>
                    <th>Status</th>
                    <th>Kategori</th>
                    <th>Voucher</th>
                    <th className="events-actions-head"><span className="events-sr-only">Aksi</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleEvents.map((event) => (
                    <tr key={event.id}>
                      <td>
                        <div className="events-table-event">
                          {event.posterUrl ? (
                            <img
                              className="events-thumb"
                              src={resolveAssetUrl(event.posterUrl) ?? undefined}
                              alt=""
                              width="44"
                              height="56"
                              loading="lazy"
                            />
                          ) : (
                            <span className="events-thumb events-thumb-fallback" aria-hidden="true">
                              {event.title.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <strong>{event.title}</strong>
                            <small>{event.slug}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="events-date-main">{formatDate(event.startAt)}</span>
                        {event.endAt && <small>{formatDate(event.endAt)}</small>}
                      </td>
                      <td>
                        <span className="events-date-main">{event.venueName}</span>
                        <small>{event.city}</small>
                      </td>
                      <td>
                        <span className={`workspace-status status-${event.status.toLowerCase()}`}>
                          {statusLabel(event.status)}
                        </span>
                      </td>
                      <td>{event._count?.categories ?? 0}</td>
                      <td>{event._count?.vouchers ?? 0}</td>
                      <td className="events-actions-cell">
                        {renderKebab(event, 'events-kebab')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="events-card-list">
              {visibleEvents.map((event) => (
                <article className="events-card" key={event.id}>
                  <div className="events-card-head">
                    {event.posterUrl ? (
                      <img
                        className="events-thumb"
                        src={resolveAssetUrl(event.posterUrl) ?? undefined}
                        alt=""
                        width="44"
                        height="56"
                        loading="lazy"
                      />
                    ) : (
                      <span className="events-thumb events-thumb-fallback" aria-hidden="true">
                        {event.title.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="events-card-title">
                      <strong>{event.title}</strong>
                      <span>{event.venueName}, {event.city}</span>
                    </div>
                    {renderKebab(event, 'events-kebab')}
                  </div>
                  <div className="events-card-meta">
                    <span className={`workspace-status status-${event.status.toLowerCase()}`}>
                      {statusLabel(event.status)}
                    </span>
                    <span>{formatDate(event.startAt)}</span>
                  </div>
                  <div className="events-card-counts">
                    <span>{event._count?.categories ?? 0} kategori</span>
                    <span>{event._count?.vouchers ?? 0} voucher</span>
                  </div>
                </article>
              ))}
            </div>

            <div className="events-pagination">
              <span>
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1}-{Math.min(safePage * PAGE_SIZE, filteredEvents.length)} dari {filteredEvents.length} event
              </span>
              {totalPages > 1 && (
                <div className="events-pagination-actions">
                  <button
                    type="button"
                    className="workspace-button workspace-button-secondary"
                    disabled={safePage <= 1}
                    onClick={() => setPage(safePage - 1)}
                  >
                    Sebelumnya
                  </button>
                  <span>Halaman {safePage} dari {totalPages}</span>
                  <button
                    type="button"
                    className="workspace-button workspace-button-secondary"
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

      {menuState && (
        <div
          ref={menuRef}
          className="events-action-menu"
          role="menu"
          style={{ top: menuState.top, left: menuState.left, width: 220 }}
        >
          {canUpdate && canEditEvent(menuState.event.status) && (
            <button
              type="button"
              role="menuitem"
              className="events-menu-item"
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
              className="events-menu-item"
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
              className="events-menu-item"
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
              className="events-menu-item"
              onClick={() => void submitForReview(menuState.event)}
            >
              Ajukan review
            </button>
          )}
          {canUpdate && menuState.event.status === 'PUBLISHED' && (
            <button
              type="button"
              role="menuitem"
              className="events-menu-item"
              onClick={() => void changeStatus(menuState.event, 'ONGOING', 'Event ditandai sedang berlangsung.')}
            >
              Mulai event
            </button>
          )}
          {canUpdate && menuState.event.status === 'ONGOING' && (
            <button
              type="button"
              role="menuitem"
              className="events-menu-item"
              onClick={() => void changeStatus(menuState.event, 'FINISHED', 'Event ditandai selesai.')}
            >
              Selesaikan event
            </button>
          )}
          {canUpdate && (
            <button
              type="button"
              role="menuitem"
              className="events-menu-item"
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
              className="events-menu-item"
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
              className="events-menu-item is-danger"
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
          <div className="events-modal-intro">
            <strong>{cancelEvent.title}</strong>
            <span>{formatDate(cancelEvent.startAt)} · {cancelEvent.venueName}, {cancelEvent.city}</span>
          </div>
          <p>
            Event yang dibatalkan tidak dapat dipulihkan dan tidak tampil di katalog publik.
            Tindakan ini tidak dapat diurungkan.
          </p>
          {cancelError && <div className="workspace-alert workspace-alert-error" role="alert">{cancelError}</div>}
          <div className="events-confirm-actions">
            <button
              type="button"
              className="workspace-button workspace-button-secondary"
              onClick={() => setCancelEvent(null)}
              disabled={cancelBusy}
            >
              Batal
            </button>
            <button
              type="button"
              className="workspace-button events-danger-solid"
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
