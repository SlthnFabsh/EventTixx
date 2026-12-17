import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, DetailGrid, Notice, StatusPill, Toolbar, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { AdminPayoutSummary, PageResult, PayoutSummary } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatCurrency, formatDate, postData } from '../../features/workspace/workspace-api'

const statusFilters = [
  { value: 'REQUESTED', label: 'Diajukan' },
  { value: 'UNDER_REVIEW', label: 'Ditinjau' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'PROCESSING', label: 'Diproses' },
  { value: 'PAID', label: 'Lunas' },
  { value: 'REJECTED', label: 'Ditolak' },
  { value: 'FAILED', label: 'Gagal' },
  { value: '', label: 'Semua status' },
]

export function AdminPayoutsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('REQUESTED')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const [reason, setReason] = useState('')
  const [providerRef, setProviderRef] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  const listPath = `/admin/payouts?page=${page}&limit=10${status ? `&status=${status}` : ''}${query ? `&q=${encodeURIComponent(query)}` : ''}`
  const summaryQuery = useApiQuery<AdminPayoutSummary>('/admin/payouts/summary')
  const listQuery = useApiQuery<PageResult<PayoutSummary>>(listPath)
  const detailQuery = useApiQuery<PayoutSummary>(selectedId ? `/admin/payouts/${selectedId}` : null)

  if (!hasPermission(user, 'payout.approve')) {
    return <Navigate to="/workspace" replace />
  }

  const payouts = listQuery.data?.items ?? []
  const pagination = listQuery.data?.pagination
  const detail = detailQuery.data

  const refresh = () => {
    summaryQuery.reload()
    listQuery.reload()
    if (selectedId) detailQuery.reload()
  }

  const openPayout = (payoutId: string) => {
    setSelectedId(payoutId)
    setReason('')
    setProviderRef('')
    setActionError('')
    setNotice('')
  }

  const approve = async (payout: PayoutSummary) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<PayoutSummary>(`/admin/payouts/${payout.id}/approve`)
      setNotice(`Pencairan ${payout.payoutCode} disetujui.`)
      refresh()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const reject = async (payout: PayoutSummary) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<PayoutSummary>(`/admin/payouts/${payout.id}/reject`, { reason: reason.trim() })
      setNotice(`Pencairan ${payout.payoutCode} ditolak.`)
      setReason('')
      refresh()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const markPaid = async (payout: PayoutSummary) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<PayoutSummary>(`/admin/payouts/${payout.id}/mark-paid`, { providerRef: providerRef.trim() })
      setNotice(`Transfer pencairan ${payout.payoutCode} berhasil dicatat.`)
      setProviderRef('')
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
        eyebrow="KEUANGAN"
        title="Settlement"
        description="Tinjau dana yang ditahan dan kelola pengajuan pencairan Event Organizer."
      />

      <DataState loading={summaryQuery.loading} error={summaryQuery.error} empty={!summaryQuery.data}>
        {summaryQuery.data && (
          <section className="workspace-metrics workspace-metrics-compact" aria-label="Ringkasan settlement">
            <article className="workspace-metric">
              <span>Dana ditahan</span>
              <strong>{formatCurrency(summaryQuery.data.heldAmount)}</strong>
              <small>{summaryQuery.data.heldCount} pengajuan belum selesai</small>
            </article>
            <article className="workspace-metric">
              <span>Menunggu keputusan</span>
              <strong>{formatCurrency(summaryQuery.data.pendingAmount)}</strong>
              <small>{summaryQuery.data.pendingCount} pengajuan menunggu review</small>
            </article>
          </section>
        )}
      </DataState>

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
            Cari kode
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="PAY-..." />
          </label>
          <button className="workspace-button" type="button" onClick={() => { setQuery(search.trim()); setPage(1) }}>
            Terapkan
          </button>
        </Toolbar>

        <DataState loading={listQuery.loading} error={listQuery.error}>
          <div className="workspace-table-wrap">
            <table className="workspace-table">
              <thead>
                <tr><th>Kode</th><th>Organizer</th><th>Event</th><th>Jumlah</th><th>Order</th><th>Status</th><th>Diajukan</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {payouts.map((payout) => (
                  <tr key={payout.id}>
                    <td>{payout.payoutCode}</td>
                    <td>{payout.organizer?.name ?? '-'}</td>
                    <td>{payout.event.title}</td>
                    <td>{formatCurrency(payout.netAmount)}</td>
                    <td>{payout._count?.allocations ?? 0}</td>
                    <td><StatusPill status={payout.status} /></td>
                    <td>{formatDate(payout.createdAt)}</td>
                    <td>
                      <button className="workspace-text-button" type="button" onClick={() => openPayout(payout.id)}>
                        Buka
                      </button>
                    </td>
                  </tr>
                ))}
                {payouts.length === 0 && <tr><td colSpan={8}>Tidak ada pencairan pada filter ini.</td></tr>}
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
                  <span className="workspace-eyebrow">DETAIL PENCAIRAN</span>
                  <h2>{detail.payoutCode}</h2>
                  <p>{detail.organizer?.name} · {detail.event.title}</p>
                </div>
                <StatusPill status={detail.status} />
              </div>

              <DetailGrid>
                <div><span>Penjualan</span><strong>{formatCurrency(detail.grossSales)}</strong></div>
                <div><span>Komisi</span><strong>{formatCurrency(detail.commissionTotal)}</strong></div>
                <div><span>Biaya gateway</span><strong>{formatCurrency(detail.gatewayFeeTotal)}</strong></div>
                <div><span>Refund</span><strong>{formatCurrency(detail.refundTotal)}</strong></div>
                <div><span>Jumlah transfer</span><strong>{formatCurrency(detail.netAmount)}</strong></div>
                <div><span>Diajukan</span><strong>{formatDate(detail.createdAt)}</strong></div>
                <div><span>Rekening</span><strong>{detail.bankAccount.bankName} {detail.bankAccount.accountNumber}</strong></div>
                <div><span>Pemilik rekening</span><strong>{detail.bankAccount.accountHolderName ?? '-'}</strong></div>
                <div><span>Referensi transfer</span><strong>{detail.providerRef ?? '-'}</strong></div>
              </DetailGrid>

              {detail.status === 'REQUESTED' || detail.status === 'UNDER_REVIEW' ? (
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
                      Setujui pencairan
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
              ) : detail.status === 'APPROVED' || detail.status === 'PROCESSING' ? (
                <>
                  <div className="workspace-message" role="status">
                    Lakukan transfer manual dari Midtrans ke rekening terverifikasi Event Organizer. Form ini hanya
                    mencatat transfer yang sudah berhasil, bukan mengirim dana.
                  </div>
                  <label className="workspace-review-note">
                    Referensi transfer Midtrans atau bank
                    <input
                      value={providerRef}
                      onChange={(event) => setProviderRef(event.target.value)}
                      minLength={3}
                      maxLength={100}
                      placeholder="Masukkan referensi transfer yang berhasil"
                    />
                  </label>
                  <div className="workspace-row-actions">
                    <button
                      className="workspace-button workspace-button-primary"
                      type="button"
                      disabled={saving || providerRef.trim().length < 3}
                      onClick={() => void markPaid(detail)}
                    >
                      Catat transfer berhasil
                    </button>
                  </div>
                </>
              ) : (
                <p className="workspace-hint">Pencairan ini sudah selesai diproses.</p>
              )}

              <div className="workspace-section-heading">
                <div>
                  <span className="workspace-eyebrow">ALOKASI ORDER</span>
                  <h3>Order yang dicairkan</h3>
                </div>
              </div>
              <div className="workspace-table-wrap">
                <table className="workspace-table">
                  <thead><tr><th>Kode order</th><th>Pembeli</th><th>Total order</th><th>Bagian organizer</th><th>Dialokasikan</th></tr></thead>
                  <tbody>
                    {(detail.allocations ?? []).map((allocation) => (
                      <tr key={allocation.id}>
                        <td>{allocation.order.orderCode}</td>
                        <td>{allocation.order.buyerName}</td>
                        <td>{formatCurrency(allocation.order.totalAmount)}</td>
                        <td>{formatCurrency(allocation.order.organizerNetAmount ?? 0)}</td>
                        <td>{formatCurrency(allocation.amount)}</td>
                      </tr>
                    ))}
                    {(detail.allocations ?? []).length === 0 && <tr><td colSpan={5}>Tidak ada alokasi.</td></tr>}
                  </tbody>
                </table>
              </div>

              <Notice message={actionError} tone="error" />
              <Notice message={notice} />
            </section>
          )}
        </DataState>
      )}
    </WorkspacePage>
  )
}
