import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import {
  DataState,
  DetailGrid,
  DetailItem,
  Notice,
  StatusPill,
  WorkspaceHeading,
  WorkspacePage,
} from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { AdminEvent, PageResult } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatBps, formatDate, postData } from '../../features/workspace/workspace-api'
import {
  eventStatusLabels,
  SaCard,
  SaCardHead,
  SaField,
  SaFilters,
  SaPagination,
  saButtonDanger,
  saButtonOutline,
  saButtonPrimary,
  saButtonQuiet,
  saCellStrongClass,
  saFieldGrowClass,
  saFilterActionsClass,
  saFormActionsClass,
  saFormHintClass,
  saTableClass,
  saTableLinkClass,
  saTableWrapClass,
} from './super-admin/shared'

const statusFilters = [
  'PENDING_REVIEW',
  'PUBLISHED',
  'ONGOING',
  'REJECTED',
  'FINISHED',
  'CANCELLED',
  'DRAFT',
]

const canDeactivate = (status: string) => status === 'PUBLISHED' || status === 'ONGOING'

const detailHeadClass =
  'flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch'
const detailHeadActionsClass =
  'flex flex-none items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>*]:w-full'
const reviewZoneClass =
  'mx-5 mb-5 mt-[18px] border-t border-line-light pt-4'
const confirmBoxClass =
  'flex min-h-16 items-center justify-between gap-4 rounded-[8px] border border-[#efc8ca] bg-[#fff6f6] px-[14px] py-3 [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch'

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

  const params = new URLSearchParams({ page: String(page), limit: '10' })
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  const listQuery = useApiQuery<PageResult<AdminEvent>>(`/admin/events?${params.toString()}`)

  if (!hasPermission(user, 'event.approve')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const events = list?.items ?? []

  const openEvent = (event: AdminEvent) => {
    setSelected(event)
    setReviewNote('')
    setConfirmingDeactivate(false)
    setActionError('')
    setNotice('')
  }

  const closeEvent = () => {
    setSelected(null)
    setReviewNote('')
    setConfirmingDeactivate(false)
    setActionError('')
  }

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setQuery(search.trim())
    setPage(1)
    closeEvent()
  }

  const changeStatus = (nextStatus: string) => {
    setStatus(nextStatus)
    setPage(1)
    closeEvent()
  }

  const resetFilters = () => {
    setStatus('')
    setSearch('')
    setQuery('')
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
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="MANAJEMEN EVENT"
        title="Event Management"
        description="Tinjau pengajuan event, setujui atau tolak, dan nonaktifkan event yang sedang berjalan."
        aside={
          <Link to="/workspace/admin/organizers" className={saButtonOutline}>
            Verifikasi organizer
          </Link>
        }
      />

      {!selected && (
        <>
          <Notice message={notice} />
          <Notice message={actionError} tone="error" />
        </>
      )}

      <SaCard>
        <SaCardHead
          title="Daftar event"
          description={
            list
              ? `${list.pagination.total.toLocaleString('id-ID')} event sesuai filter.`
              : 'Pengajuan dan event aktif di seluruh organizer.'
          }
        />
        <SaFilters onSubmit={applyFilters} label="Filter event">
          <SaField label="Status">
            <select value={status} onChange={(event) => changeStatus(event.target.value)}>
              <option value="">Semua status</option>
              {statusFilters.map((option) => (
                <option key={option} value={option}>
                  {eventStatusLabels[option] ?? option}
                </option>
              ))}
            </select>
          </SaField>
          <SaField label="Cari" className={saFieldGrowClass}>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Judul, slug, atau organizer"
            />
          </SaField>
          <div className={saFilterActionsClass}>
            <button type="submit" className={saButtonPrimary}>
              Terapkan
            </button>
            {(status !== 'PENDING_REVIEW' || query || search) && (
              <button type="button" className={saButtonQuiet} onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </SaFilters>

        <DataState
          loading={listQuery.loading}
          error={listQuery.error}
          empty={events.length === 0}
          emptyText="Tidak ada event pada filter ini."
        >
          <div className={saTableWrapClass}>
            <table className={saTableClass}>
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
                    <td data-label="Event">
                      <strong className={saCellStrongClass}>{event.title}</strong>
                      <small>
                        {event._count.categories} kategori, {event._count.orders} order
                      </small>
                    </td>
                    <td data-label="Organizer">{event.organizer.name}</td>
                    <td data-label="Lokasi">
                      {event.city}
                      <small>{event.venueName}</small>
                    </td>
                    <td data-label="Mulai">{formatDate(event.startAt)}</td>
                    <td data-label="Diajukan">
                      {event.submittedAt ? formatDate(event.submittedAt) : '-'}
                    </td>
                    <td data-label="Komisi">{formatBps(event.commissionRateBps)}</td>
                    <td data-label="Status">
                      <StatusPill status={event.status} />
                    </td>
                    <td data-label="Aksi">
                      <button
                        type="button"
                        className={saTableLinkClass}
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
        </DataState>

        {events.length > 0 && list && (
          <SaPagination
            page={list.pagination.page}
            totalPages={list.pagination.totalPages}
            total={list.pagination.total}
            onPage={(nextPage) => {
              setPage(nextPage)
              closeEvent()
            }}
          />
        )}
      </SaCard>

      {selected && (
        <SaCard>
          <div className={detailHeadClass}>
            <div>
              <span>TINJAU EVENT</span>
              <h2 className="mx-0 my-1 text-[17px] font-bold text-brand-navy">{selected.title}</h2>
              <p className="m-0 text-xs text-subtle">
                {selected.organizer.name} - {selected.venueName}, {selected.city}
              </p>
            </div>
            <div className={detailHeadActionsClass}>
              <StatusPill status={selected.status} />
              <button type="button" className={saButtonQuiet} onClick={closeEvent}>
                Tutup
              </button>
            </div>
          </div>

          <DetailGrid>
            <DetailItem label="Organizer">{selected.organizer.name}</DetailItem>
            <DetailItem label="Slug organizer">{selected.organizer.slug}</DetailItem>
            <DetailItem label="Mulai">{formatDate(selected.startAt)}</DetailItem>
            <DetailItem label="Selesai">{selected.endAt ? formatDate(selected.endAt) : '-'}</DetailItem>
            <DetailItem label="Komisi">{formatBps(selected.commissionRateBps)}</DetailItem>
            <DetailItem label="Kategori tiket">{selected._count.categories}</DetailItem>
            <DetailItem label="Order">{selected._count.orders}</DetailItem>
            <DetailItem label="Direview">{selected.reviewedAt ? formatDate(selected.reviewedAt) : 'Belum'}</DetailItem>
          </DetailGrid>

          {selected.reviewNote && (
            <p className={saFormHintClass}>Catatan review sebelumnya: {selected.reviewNote}</p>
          )}

          {selected.status === 'PENDING_REVIEW' && (
            <div className={reviewZoneClass}>
              <SaField
                label="Catatan penolakan"
                htmlFor="event-review-note"
                className={saFieldGrowClass}
              >
                <textarea
                  id="event-review-note"
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  minLength={5}
                  maxLength={1000}
                  rows={3}
                  placeholder="Wajib diisi minimal 5 karakter bila menolak event."
                />
              </SaField>
              <div className={saFormActionsClass}>
                <button
                  type="button"
                  className={saButtonPrimary}
                  disabled={saving}
                  onClick={() => void approve(selected)}
                >
                  {saving ? 'Memproses...' : 'Setujui dan terbitkan'}
                </button>
                <button
                  type="button"
                  className={saButtonDanger}
                  disabled={saving || reviewNote.trim().length < 5}
                  onClick={() => void reject(selected)}
                >
                  Tolak event
                </button>
              </div>
            </div>
          )}

          {canDeactivate(selected.status) && (
            <div className={reviewZoneClass}>
              {confirmingDeactivate ? (
                <div className={confirmBoxClass} role="alert">
                  <div>
                    <strong className="text-xs text-[#8c3036]">Nonaktifkan event ini?</strong>
                    <p className="mb-0 mt-1 text-[11px] leading-[1.45] text-[#70484b]">
                      Event akan berstatus Dibatalkan dan tidak dapat menerima penjualan baru.
                      Event dengan order lunas tidak dapat dinonaktifkan sebelum refund selesai.
                    </p>
                  </div>
                  <div className={saFormActionsClass}>
                    <button
                      type="button"
                      className={saButtonQuiet}
                      disabled={saving}
                      onClick={() => setConfirmingDeactivate(false)}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      className={saButtonDanger}
                      disabled={saving}
                      onClick={() => void deactivate(selected)}
                    >
                      {saving ? 'Menonaktifkan...' : 'Ya, nonaktifkan'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className={saFormActionsClass}>
                  <button
                    type="button"
                    className={saButtonDanger}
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
            <p className={saFormHintClass}>
              Event berstatus {eventStatusLabels[selected.status] ?? selected.status} tidak memiliki
              aksi lanjutan di halaman ini.
            </p>
          )}

          <Notice message={actionError} tone="error" />
        </SaCard>
      )}
    </WorkspacePage>
  )
}
