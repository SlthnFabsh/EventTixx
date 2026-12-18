import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { ArrowRightIcon } from '../../components/icons'
import { WorkspacePagination } from '../../components/workspace-pagination'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../components/workspace-select'
import { StatusPill } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { AdminEvent, PageResult } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatBps, formatDate, postData } from '../../features/workspace/workspace-api'
import {
  OrganizerDetailGrid,
  OrganizerDetailItem,
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from './event-organizer/ui-components'
import {
  eoAlertErrorClass,
  eoAlertSuccessClass,
  eoButtonDanger,
  eoButtonPrimary,
  eoButtonSecondary,
  eoCardClass,
  eoCardFootClass,
  eoCardListClass,
  eoCardMetaClass,
  eoCardTitleClass,
  eoCellStrongClass,
  eoCellSubClass,
  eoFormActionsClass,
  eoFormHintClass,
  eoFormLabelClass,
  eoFormTextareaClass,
  eoHintClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTableClass,
  eoTableWrapClass,
  eoTextLinkClass,
} from './event-organizer/ui'
import { eventStatusLabels } from './super-admin/shared'

const PAGE_SIZE = 10

const statusFilters = [
  'PENDING_REVIEW',
  'PUBLISHED',
  'ONGOING',
  'REJECTED',
  'FINISHED',
  'CANCELLED',
  'DRAFT',
]

const statusOptions: WorkspaceSelectOption[] = [
  { value: '', label: 'Semua status' },
  ...statusFilters.map((option) => ({
    value: option,
    label: eventStatusLabels[option] ?? option,
  })),
]

const canDeactivate = (status: string) => status === 'PUBLISHED' || status === 'ONGOING'

const pageActionClass = `${eoButtonSecondary} whitespace-nowrap [@media(max-width:760px)]:w-full`
const toolbarClass =
  'flex flex-wrap items-center justify-between gap-3 px-5 py-4 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-[14px]'
const searchClass = 'relative max-w-[360px] flex-[1_1_260px] [@media(max-width:760px)]:max-w-none'
const searchIconClass = 'pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-subtle'
const searchInputClass =
  'min-h-11 w-full rounded-[8px] border border-[#d6e0ec] bg-white py-0 pr-3 pl-9 text-xs text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const toolbarRightClass = 'flex flex-wrap items-center gap-2 [@media(max-width:760px)]:w-full'
const panelMessageClass =
  'm-0 flex items-center gap-2 bg-[#f8fafc] px-5 py-3 text-xs leading-[1.5] text-subtle [@media(max-width:760px)]:px-4'
const spinnerClass = 'h-4 w-4 flex-none animate-spin text-brand-deep motion-reduce:animate-none'
const errorWrapClass = 'px-5 py-4 [@media(max-width:760px)]:px-4'
const detailHeadActionsClass =
  'flex flex-none items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:justify-between'
const detailSectionClass = 'grid gap-4 border-t border-line-light pt-4'
const confirmBoxClass =
  'flex min-h-16 items-center justify-between gap-4 rounded-[8px] border border-[#efc8ca] bg-[#fff6f6] px-[14px] py-3 [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch'
const paginationClass =
  'flex flex-wrap items-center justify-between gap-3 border-t border-line-light px-5 py-[14px] text-[11px] text-subtle [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-start [@media(max-width:760px)]:px-4'

const scrollToPanel = (panel: HTMLElement | null) => {
  if (!panel) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
}

export function AdminEventsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('PENDING_REVIEW')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<AdminEvent | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const reviewPanelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!selected) return
    scrollToPanel(reviewPanelRef.current)
  }, [selected])

  useEffect(() => {
    const nextQuery = search.trim()
    if (nextQuery === query) return
    const timer = window.setTimeout(() => {
      setQuery(nextQuery)
      setPage(1)
      setSelected(null)
      setReviewNote('')
      setConfirmingDeactivate(false)
      setActionError('')
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, query])

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  const listQuery = useApiQuery<PageResult<AdminEvent>>(`/admin/events?${params.toString()}`)

  if (!hasPermission(user, 'event.approve')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const events = list?.items ?? []
  const pagination = list?.pagination
  const initialLoading = listQuery.loading && !list
  const reloading = listQuery.loading && Boolean(list)

  const openEvent = (event: AdminEvent) => {
    const alreadyOpen = selected?.id === event.id
    setSelected(event)
    setReviewNote('')
    setConfirmingDeactivate(false)
    setActionError('')
    setNotice('')
    if (alreadyOpen) {
      window.requestAnimationFrame(() => scrollToPanel(reviewPanelRef.current))
    }
  }

  const closeEvent = () => {
    setSelected(null)
    setReviewNote('')
    setConfirmingDeactivate(false)
    setActionError('')
  }

  const changeStatus = (nextStatus: string) => {
    setStatus(nextStatus)
    setPage(1)
    closeEvent()
  }

  const approve = async (event: AdminEvent) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<AdminEvent>(`/admin/events/${event.id}/approve`)
      setNotice(`Event "${event.title}" disetujui dan diterbitkan.`)
      setSelected(null)
      listQuery.reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const reject = async (event: AdminEvent) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<AdminEvent>(`/admin/events/${event.id}/reject`, {
        reviewNote: reviewNote.trim(),
      })
      setNotice(`Event "${event.title}" ditolak.`)
      setSelected(null)
      listQuery.reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const deactivate = async (event: AdminEvent) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<AdminEvent>(`/admin/events/${event.id}/deactivate`)
      setNotice(`Event "${event.title}" berhasil dinonaktifkan.`)
      setSelected(null)
      setConfirmingDeactivate(false)
      listQuery.reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-[22px] [@media(max-width:680px)]:gap-[15px]">
      <OrganizerPageHeader
        title="Event Management"
        description="Tinjau pengajuan event, setujui atau tolak, dan nonaktifkan event yang sedang berjalan."
        action={
          <Link to="/workspace/admin/organizers" className={pageActionClass}>
            Verifikasi organizer
            <ArrowRightIcon />
          </Link>
        }
      />

      {notice && (
        <p className={eoAlertSuccessClass} role="status">
          {notice}
        </p>
      )}
      {!selected && actionError && (
        <p className={eoAlertErrorClass} role="alert">
          {actionError}
        </p>
      )}

      <section className={eoPanelClass}>
        <div className={toolbarClass}>
          <div className={searchClass}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
              className={searchIconClass}
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari judul, slug, atau organizer"
              aria-label="Cari event"
              className={searchInputClass}
            />
          </div>
          <div className={toolbarRightClass}>
            <WorkspaceSelect
              value={status}
              options={statusOptions}
              onChange={changeStatus}
              ariaLabel="Filter status event"
            />
          </div>
        </div>

        {listQuery.error && !listQuery.loading && (
          <div className={errorWrapClass}>
            <OrganizerErrorState message={listQuery.error} onRetry={listQuery.reload} />
          </div>
        )}

        {reloading && (
          <p className={panelMessageClass} role="status">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={spinnerClass}>
              <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
            </svg>
            Memuat ulang daftar event...
          </p>
        )}

        {initialLoading && <OrganizerPanelLoading message="Memuat daftar event..." />}

        {!initialLoading && !listQuery.error && events.length === 0 && (
          <OrganizerEmptyState
            title="Tidak ada event"
            description="Belum ada event yang cocok dengan filter ini."
          />
        )}

        {!initialLoading && !listQuery.error && events.length > 0 && (
          <>
            <div className={eoTableWrapClass}>
              <table className={eoTableClass}>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Organizer</th>
                    <th>Lokasi</th>
                    <th>Mulai</th>
                    <th>Diajukan</th>
                    <th>Komisi</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id}>
                      <td>
                        <strong className={eoCellStrongClass}>{event.title}</strong>
                        <small className={eoCellSubClass}>
                          {event._count.categories} kategori, {event._count.orders} order
                        </small>
                      </td>
                      <td>{event.organizer.name}</td>
                      <td>
                        {event.city}
                        <small className={eoCellSubClass}>{event.venueName}</small>
                      </td>
                      <td>{formatDate(event.startAt)}</td>
                      <td>{event.submittedAt ? formatDate(event.submittedAt) : '-'}</td>
                      <td>{formatBps(event.commissionRateBps)}</td>
                      <td>
                        <StatusPill status={event.status} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className={eoTextLinkClass}
                          aria-pressed={selected?.id === event.id}
                          onClick={() => openEvent(event)}
                        >
                          {selected?.id === event.id ? 'Sedang dibuka' : 'Tinjau'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={eoCardListClass}>
              {events.map((event) => (
                <article key={event.id} className={eoCardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={eoCardTitleClass}>
                      <strong>{event.title}</strong>
                      <span>{event.organizer.name}</span>
                    </div>
                    <StatusPill status={event.status} />
                  </div>
                  <div className={eoCardMetaClass}>
                    <span>
                      {event.venueName}, {event.city}
                    </span>
                    <span>·</span>
                    <span>{event._count.categories} kategori</span>
                    <span>·</span>
                    <span>{event._count.orders} order</span>
                  </div>
                  <div className={eoCardFootClass}>
                    <span>Mulai {formatDate(event.startAt)}</span>
                    <strong className="text-xs font-semibold text-brand-navy">
                      Komisi {formatBps(event.commissionRateBps)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className={`${eoButtonSecondary} w-full`}
                    aria-pressed={selected?.id === event.id}
                    onClick={() => openEvent(event)}
                  >
                    {selected?.id === event.id ? 'Sedang dibuka' : 'Tinjau event'}
                  </button>
                </article>
              ))}
            </div>

            {pagination && (
              <div className={paginationClass}>
                <span>
                  Menampilkan {(pagination.page - 1) * PAGE_SIZE + 1}-
                  {Math.min(pagination.page * PAGE_SIZE, pagination.total)} dari{' '}
                  {pagination.total.toLocaleString('id-ID')} event
                </span>
                <WorkspacePagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  ariaLabel="Navigasi halaman event"
                  onPage={(nextPage) => {
                    setPage(nextPage)
                    closeEvent()
                  }}
                />
              </div>
            )}
          </>
        )}
      </section>

      {selected && (
        <section ref={reviewPanelRef} className={eoPanelClass}>
          <div className={eoPanelHeadClass}>
            <div>
              <h2 className={eoPanelTitleClass}>{selected.title}</h2>
              <p className={eoPanelDescClass}>
                {selected.organizer.name} - {selected.venueName}, {selected.city}
              </p>
            </div>
            <div className={detailHeadActionsClass}>
              <StatusPill status={selected.status} />
              <button type="button" className={eoButtonSecondary} onClick={closeEvent}>
                Tutup
              </button>
            </div>
          </div>

          <div className={eoPanelBodyClass}>
            <OrganizerDetailGrid>
              <OrganizerDetailItem label="Organizer">{selected.organizer.name}</OrganizerDetailItem>
              <OrganizerDetailItem label="Slug organizer">{selected.organizer.slug}</OrganizerDetailItem>
              <OrganizerDetailItem label="Mulai">{formatDate(selected.startAt)}</OrganizerDetailItem>
              <OrganizerDetailItem label="Selesai">
                {selected.endAt ? formatDate(selected.endAt) : '-'}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Komisi">
                {formatBps(selected.commissionRateBps)}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Kategori tiket">
                {selected._count.categories}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Order">{selected._count.orders}</OrganizerDetailItem>
              <OrganizerDetailItem label="Direview">
                {selected.reviewedAt ? formatDate(selected.reviewedAt) : 'Belum'}
              </OrganizerDetailItem>
            </OrganizerDetailGrid>

            {selected.reviewNote && (
              <p className={eoHintClass}>
                Catatan review sebelumnya: {selected.reviewNote}
              </p>
            )}

            {selected.status === 'PENDING_REVIEW' && (
              <div className={detailSectionClass}>
                <label className={eoFormLabelClass}>
                  Catatan penolakan
                  <textarea
                    id="event-review-note"
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    minLength={5}
                    maxLength={1000}
                    rows={3}
                    placeholder="Wajib diisi minimal 5 karakter bila menolak event."
                    className={`${eoFormTextareaClass} font-normal`}
                  />
                </label>
                <p className={eoFormHintClass}>
                  Minimal 5 karakter. Hanya diperlukan jika event ditolak.
                </p>
                <div className={eoFormActionsClass}>
                  <button
                    type="button"
                    className={eoButtonPrimary}
                    disabled={saving}
                    onClick={() => void approve(selected)}
                  >
                    {saving ? 'Memproses...' : 'Setujui dan terbitkan'}
                  </button>
                  <button
                    type="button"
                    className={eoButtonDanger}
                    disabled={saving || reviewNote.trim().length < 5}
                    onClick={() => void reject(selected)}
                  >
                    Tolak event
                  </button>
                </div>
              </div>
            )}

            {canDeactivate(selected.status) && (
              <div className={detailSectionClass}>
                {confirmingDeactivate ? (
                  <div className={confirmBoxClass} role="alert">
                    <div>
                      <strong className="text-xs text-[#8c3036]">Nonaktifkan event ini?</strong>
                      <p className="mb-0 mt-1 text-[11px] leading-[1.45] text-[#70484b]">
                        Event akan berstatus Dibatalkan dan tidak dapat menerima penjualan baru.
                        Event dengan order lunas tidak dapat dinonaktifkan sebelum refund selesai.
                      </p>
                    </div>
                    <div className={eoFormActionsClass}>
                      <button
                        type="button"
                        className={eoButtonSecondary}
                        disabled={saving}
                        onClick={() => setConfirmingDeactivate(false)}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        className={eoButtonDanger}
                        disabled={saving}
                        onClick={() => void deactivate(selected)}
                      >
                        {saving ? 'Menonaktifkan...' : 'Ya, nonaktifkan'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={eoFormActionsClass}>
                    <button
                      type="button"
                      className={eoButtonDanger}
                      disabled={saving}
                      onClick={() => {
                        setActionError('')
                        setConfirmingDeactivate(true)
                      }}
                    >
                      Nonaktifkan event
                    </button>
                  </div>
                )}
              </div>
            )}

            {!canDeactivate(selected.status) && selected.status !== 'PENDING_REVIEW' && (
              <p className={eoHintClass}>
                Event berstatus {eventStatusLabels[selected.status] ?? selected.status} tidak
                memiliki aksi lanjutan di halaman ini.
              </p>
            )}

            {actionError && (
              <p className={eoAlertErrorClass} role="alert">
                {actionError}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
