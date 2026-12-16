import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import {
  DataState,
  DetailGrid,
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
          <Link to="/workspace/admin/organizers" className="sa-btn sa-btn-outline">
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
          <SaField label="Cari" className="sa-field-grow">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Judul, slug, atau organizer"
            />
          </SaField>
          <div className="sa-filter-actions">
            <button type="submit" className="sa-btn sa-btn-primary">
              Terapkan
            </button>
            {(status !== 'PENDING_REVIEW' || query || search) && (
              <button type="button" className="sa-btn sa-btn-quiet" onClick={resetFilters}>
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
          <div className="sa-table-wrap">
            <table className="sa-table">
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
                      <strong className="sa-cell-strong">{event.title}</strong>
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
                        className="sa-link-btn"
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
          <div className="sa-detail-head">
            <div>
              <span className="workspace-eyebrow">TINJAU EVENT</span>
              <h2>{selected.title}</h2>
              <p>
                {selected.organizer.name} - {selected.venueName}, {selected.city}
              </p>
            </div>
            <div className="sa-detail-head-actions">
              <StatusPill status={selected.status} />
              <button type="button" className="sa-btn sa-btn-quiet" onClick={closeEvent}>
                Tutup
              </button>
            </div>
          </div>

          <DetailGrid>
            <div><span>Organizer</span><strong>{selected.organizer.name}</strong></div>
            <div><span>Slug organizer</span><strong>{selected.organizer.slug}</strong></div>
            <div><span>Mulai</span><strong>{formatDate(selected.startAt)}</strong></div>
            <div><span>Selesai</span><strong>{selected.endAt ? formatDate(selected.endAt) : '-'}</strong></div>
            <div><span>Komisi</span><strong>{formatBps(selected.commissionRateBps)}</strong></div>
            <div><span>Kategori tiket</span><strong>{selected._count.categories}</strong></div>
            <div><span>Order</span><strong>{selected._count.orders}</strong></div>
            <div><span>Direview</span><strong>{selected.reviewedAt ? formatDate(selected.reviewedAt) : 'Belum'}</strong></div>
          </DetailGrid>

          {selected.reviewNote && (
            <p className="sa-form-hint">Catatan review sebelumnya: {selected.reviewNote}</p>
          )}

          {selected.status === 'PENDING_REVIEW' && (
            <div className="sa-event-review">
              <SaField
                label="Catatan penolakan"
                htmlFor="event-review-note"
                className="sa-field-grow"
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
              <div className="sa-form-actions">
                <button
                  type="button"
                  className="sa-btn sa-btn-primary"
                  disabled={saving}
                  onClick={() => void approve(selected)}
                >
                  {saving ? 'Memproses...' : 'Setujui dan terbitkan'}
                </button>
                <button
                  type="button"
                  className="sa-btn sa-btn-danger"
                  disabled={saving || reviewNote.trim().length < 5}
                  onClick={() => void reject(selected)}
                >
                  Tolak event
                </button>
              </div>
            </div>
          )}

          {canDeactivate(selected.status) && (
            <div className="sa-deactivate-zone">
              {confirmingDeactivate ? (
                <div className="sa-confirm-box" role="alert">
                  <div>
                    <strong>Nonaktifkan event ini?</strong>
                    <p>
                      Event akan berstatus Dibatalkan dan tidak dapat menerima penjualan baru.
                      Event dengan order lunas tidak dapat dinonaktifkan sebelum refund selesai.
                    </p>
                  </div>
                  <div className="sa-form-actions">
                    <button
                      type="button"
                      className="sa-btn sa-btn-quiet"
                      disabled={saving}
                      onClick={() => setConfirmingDeactivate(false)}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      className="sa-btn sa-btn-danger"
                      disabled={saving}
                      onClick={() => void deactivate(selected)}
                    >
                      {saving ? 'Menonaktifkan...' : 'Ya, nonaktifkan'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="sa-form-actions">
                  <button
                    type="button"
                    className="sa-btn sa-btn-danger"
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
            <p className="sa-form-hint">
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
