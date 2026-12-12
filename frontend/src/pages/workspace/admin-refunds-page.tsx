import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, DetailGrid, Notice, StatusPill, Toolbar, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { AdminRefund, PageResult } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatCurrency, formatDate, postData } from '../../features/workspace/workspace-api'

const statusFilters = [
  { value: 'REQUESTED', label: 'Menunggu' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'REJECTED', label: 'Ditolak' },
  { value: '', label: 'Semua status' },
]

export function AdminRefundsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('REQUESTED')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  const listPath = `/admin/refunds?page=${page}&limit=10${status ? `&status=${status}` : ''}${query ? `&q=${encodeURIComponent(query)}` : ''}`
  const listQuery = useApiQuery<PageResult<AdminRefund>>(listPath)
  const detailQuery = useApiQuery<AdminRefund>(selectedId ? `/admin/refunds/${selectedId}` : null)

  if (!hasPermission(user, 'refund.approve')) {
    return <Navigate to="/workspace" replace />
  }

  const refunds = listQuery.data?.items ?? []
  const pagination = listQuery.data?.pagination
  const detail = detailQuery.data

  const refresh = () => {
    listQuery.reload()
    if (selectedId) detailQuery.reload()
  }

  const openRefund = (refundId: string) => {
    setSelectedId(refundId)
    setReason('')
    setActionError('')
    setNotice('')
  }

  const approve = async (refund: AdminRefund) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<AdminRefund>(`/admin/refunds/${refund.id}/approve`)
      setNotice(`Refund ${refund.refundCode} disetujui dan order dibatalkan.`)
      refresh()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const reject = async (refund: AdminRefund) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<AdminRefund>(`/admin/refunds/${refund.id}/reject`, { reason: reason.trim() })
      setNotice(`Refund ${refund.refundCode} ditolak.`)
      setReason('')
      refresh()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="PENGEMBALIAN DANA"
        title="Refund"
        description="Refund selalu penuh per order. Komisi yang sudah dicatat ikut dibalik saat refund disetujui."
      />

      <section className="workspace-panel">
        <Toolbar>
          <label>
            Status
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setSelectedId('') }}>
              {statusFilters.map((filter) => (
                <option key={filter.value} value={filter.value}>{filter.label}</option>
              ))}
            </select>
          </label>
          <label>
            Cari
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Kode refund, order, atau email" />
          </label>
          <button className="workspace-button" type="button" onClick={() => { setQuery(search.trim()); setPage(1) }}>
            Terapkan
          </button>
        </Toolbar>

        <DataState loading={listQuery.loading} error={listQuery.error}>
          <div className="workspace-table-wrap">
            <table className="workspace-table">
              <thead>
                <tr><th>Kode</th><th>Order</th><th>Pembeli</th><th>Nilai</th><th>Komisi dibalik</th><th>Status</th><th>Diajukan</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {refunds.map((refund) => (
                  <tr key={refund.id}>
                    <td>{refund.refundCode}</td>
                    <td>{refund.order.orderCode}<small>{refund.event.title}</small></td>
                    <td>{refund.order.buyerEmail}</td>
                    <td>{formatCurrency(refund.amount)}</td>
                    <td>{formatCurrency(refund.commissionReversalAmount)}</td>
                    <td><StatusPill status={refund.status} /></td>
                    <td>{formatDate(refund.createdAt)}</td>
                    <td>
                      <button className="workspace-text-button" type="button" onClick={() => openRefund(refund.id)}>
                        Buka
                      </button>
                    </td>
                  </tr>
                ))}
                {refunds.length === 0 && <tr><td colSpan={8}>Tidak ada refund pada filter ini.</td></tr>}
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
      </section>

      {selectedId && (
        <DataState loading={detailQuery.loading} error={detailQuery.error} empty={!detail}>
          {detail && (
            <section className="workspace-panel">
              <div className="workspace-section-heading">
                <div>
                  <span className="workspace-eyebrow">DETAIL REFUND</span>
                  <h2>{detail.refundCode}</h2>
                  <p>{detail.organizer.name} · {detail.event.title}</p>
                </div>
                <StatusPill status={detail.status} />
              </div>

              <DetailGrid>
                <div><span>Order</span><strong>{detail.order.orderCode}</strong></div>
                <div><span>Pembeli</span><strong>{detail.order.buyerName}</strong></div>
                <div><span>Total order</span><strong>{formatCurrency(detail.order.totalAmount)}</strong></div>
                <div><span>Nilai refund</span><strong>{formatCurrency(detail.amount)}</strong></div>
                <div><span>Komisi dibalik</span><strong>{formatCurrency(detail.commissionReversalAmount)}</strong></div>
                <div><span>Diajukan</span><strong>{formatDate(detail.createdAt)}</strong></div>
                <div><span>Diproses</span><strong>{detail.processedAt ? formatDate(detail.processedAt) : 'Belum'}</strong></div>
                <div><span>Status pembayaran</span><strong>{detail.payment?.status ?? '—'}</strong></div>
                <div><span>Metode</span><strong>{detail.payment?.paymentType ?? '—'}</strong></div>
              </DetailGrid>

              <p className="workspace-hint">Alasan pengajuan: {detail.reason}</p>
              {detail.notes && <p className="workspace-hint">Catatan admin: {detail.notes}</p>}

              {(detail.ledgerEntries ?? []).length > 0 && (
                <div className="workspace-table-wrap">
                  <table className="workspace-table">
                    <thead><tr><th>Jenis</th><th>Keterangan</th><th>Nilai</th></tr></thead>
                    <tbody>
                      {(detail.ledgerEntries ?? []).map((entry) => (
                        <tr key={entry.id}>
                          <td>{entry.entryType}</td>
                          <td>{entry.description ?? '—'}</td>
                          <td>{formatCurrency(entry.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {detail.status === 'REQUESTED' ? (
                <>
                  <label className="workspace-review-note">
                    Alasan penolakan
                    <textarea
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      minLength={5}
                      maxLength={500}
                      rows={2}
                      placeholder="Wajib diisi minimal 5 karakter bila menolak."
                    />
                  </label>
                  <div className="workspace-row-actions">
                    <button className="workspace-button workspace-button-primary" type="button" disabled={saving} onClick={() => void approve(detail)}>
                      Setujui refund penuh
                    </button>
                    <button
                      className="workspace-button workspace-danger-button"
                      type="button"
                      disabled={saving || reason.trim().length < 5}
                      onClick={() => void reject(detail)}
                    >
                      Tolak
                    </button>
                  </div>
                </>
              ) : (
                <p className="workspace-hint">Refund ini sudah diproses.</p>
              )}

              <Notice message={actionError} tone="error" />
              <Notice message={notice} />
            </section>
          )}
        </DataState>
      )}
    </WorkspacePage>
  )
}
