import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, DetailGrid, Notice, StatusPill, Toolbar, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { AdminEvent, PageResult } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatBps, formatDate, postData } from '../../features/workspace/workspace-api'

const statusTabs = [
  { value: 'PENDING_REVIEW', label: 'Menunggu review' },
  { value: 'REJECTED', label: 'Ditolak' },
  { value: 'PUBLISHED', label: 'Terbit' },
  { value: 'ONGOING', label: 'Berlangsung' },
  { value: 'FINISHED', label: 'Selesai' },
  { value: '', label: 'Semua' },
]

export function AdminEventsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('PENDING_REVIEW')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<AdminEvent | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  const listPath = `/admin/events?page=${page}&limit=10${status ? `&status=${status}` : ''}${query ? `&q=${encodeURIComponent(query)}` : ''}`
  const listQuery = useApiQuery<PageResult<AdminEvent>>(listPath)

  if (!hasPermission(user, 'event.approve')) {
    return <Navigate to="/workspace" replace />
  }

  const events = listQuery.data?.items ?? []
  const pagination = listQuery.data?.pagination

  const openEvent = (event: AdminEvent) => {
    setSelected(event)
    setReviewNote('')
    setActionError('')
    setNotice('')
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
      await postData<AdminEvent>(`/admin/events/${event.id}/reject`, { reviewNote: reviewNote.trim() })
      setNotice(`Event "${event.title}" ditolak.`)
      setSelected(null)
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
        eyebrow="KURASI EVENT"
        title="Review event"
        description="Event harus disetujui sebelum tiket dapat dijual. Komisi mengikuti aturan event atau organizer."
      />

      <section className="workspace-panel">
        <Toolbar>
          <label>
            Status
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setSelected(null) }}>
              {statusTabs.map((tab) => (
                <option key={tab.value} value={tab.value}>{tab.label}</option>
              ))}
            </select>
          </label>
          <label>
            Cari
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Judul, slug, atau organizer"
            />
          </label>
          <button className="workspace-button" type="button" onClick={() => { setQuery(search.trim()); setPage(1) }}>
            Terapkan
          </button>
        </Toolbar>

        <DataState loading={listQuery.loading} error={listQuery.error}>
          <div className="workspace-table-wrap">
            <table className="workspace-table">
              <thead>
                <tr><th>Event</th><th>Organizer</th><th>Kota</th><th>Mulai</th><th>Diajukan</th><th>Komisi</th><th>Status</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>{event.title}<small>{event._count.categories} kategori · {event._count.orders} order</small></td>
                    <td>{event.organizer.name}</td>
                    <td>{event.city}</td>
                    <td>{formatDate(event.startAt)}</td>
                    <td>{event.submittedAt ? formatDate(event.submittedAt) : '—'}</td>
                    <td>{formatBps(event.commissionRateBps)}</td>
                    <td><StatusPill status={event.status} /></td>
                    <td>
                      <button className="workspace-text-button" type="button" onClick={() => openEvent(event)}>
                        Tinjau
                      </button>
                    </td>
                  </tr>
                ))}
                {events.length === 0 && <tr><td colSpan={8}>Tidak ada event pada filter ini.</td></tr>}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="workspace-pagination">
              <button className="workspace-text-button" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Sebelumnya
              </button>
              <span>Halaman {pagination.page} dari {pagination.totalPages}</span>
              <button className="workspace-text-button" type="button" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>
                Berikutnya
              </button>
            </div>
          )}
        </DataState>

        <Notice message={actionError} tone="error" />
        <Notice message={notice} />
      </section>

      {selected && (
        <section className="workspace-panel">
          <div className="workspace-section-heading">
            <div>
              <span className="workspace-eyebrow">TINJAU EVENT</span>
              <h2>{selected.title}</h2>
              <p>{selected.organizer.name} · {selected.venueName}, {selected.city}</p>
            </div>
            <StatusPill status={selected.status} />
          </div>

          <DetailGrid>
            <div><span>Mulai</span><strong>{formatDate(selected.startAt)}</strong></div>
            <div><span>Selesai</span><strong>{selected.endAt ? formatDate(selected.endAt) : '—'}</strong></div>
            <div><span>Komisi</span><strong>{formatBps(selected.commissionRateBps)}</strong></div>
            <div><span>Kategori tiket</span><strong>{selected._count.categories}</strong></div>
            <div><span>Order</span><strong>{selected._count.orders}</strong></div>
            <div><span>Direview</span><strong>{selected.reviewedAt ? formatDate(selected.reviewedAt) : 'Belum'}</strong></div>
          </DetailGrid>

          {selected.reviewNote && (
            <p className="workspace-hint">Catatan sebelumnya: {selected.reviewNote}</p>
          )}

          {selected.status === 'PENDING_REVIEW' ? (
            <>
              <label className="workspace-review-note">
                Catatan penolakan
                <textarea
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  minLength={5}
                  maxLength={1000}
                  rows={3}
                  placeholder="Wajib diisi minimal 5 karakter bila menolak event."
                />
              </label>
              <div className="workspace-row-actions">
                <button className="workspace-button workspace-button-primary" type="button" disabled={saving} onClick={() => void approve(selected)}>
                  {saving ? 'Memproses...' : 'Setujui dan terbitkan'}
                </button>
                <button
                  className="workspace-button workspace-danger-button"
                  type="button"
                  disabled={saving || reviewNote.trim().length < 5}
                  onClick={() => void reject(selected)}
                >
                  Tolak
                </button>
              </div>
            </>
          ) : (
            <p className="workspace-hint">Event ini tidak berada dalam antrean review.</p>
          )}
        </section>
      )}
    </WorkspacePage>
  )
}
