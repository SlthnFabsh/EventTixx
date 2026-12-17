import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { PayoutProofImage } from '../../components/payout-proof-image'
import { DataState, DetailGrid, DetailItem, Notice, StatusPill, Toolbar, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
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

const metricsCompactClass =
  'grid grid-cols-2 gap-[14px] [@media(max-width:680px)]:grid-cols-1'
const metricClass =
  'grid min-h-24 content-center gap-[6px] rounded-[8px] border border-line bg-white p-[16px_18px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:min-h-20'
const metricLabelClass = 'text-[11px] font-[450] text-subtle'
const metricValueClass = 'text-[22px] font-semibold tracking-[-0.02em] text-brand-navy'
const panelClass =
  'min-w-0 scroll-mt-[126px] rounded-[8px] border border-line bg-white p-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4'
const sectionHeadingClass = 'mb-[18px]'
const sectionTitleClass = 'my-1 text-[17px] font-semibold tracking-[-0.01em] text-brand-navy'
const sectionTextClass = 'm-0 text-[13px] font-normal leading-[1.5] text-subtle'
const tableWrapClass = 'w-full overflow-x-auto'
const tableClass =
  'w-full border-collapse text-left text-[11px] [@media(max-width:680px)]:min-w-[650px]'
const thClass =
  'whitespace-nowrap border-b border-[#edf1f5] px-[10px] py-3 align-middle text-[10px] font-[750] text-subtle'
const tdClass = 'border-b border-[#edf1f5] px-[10px] py-3 align-middle text-secondary'
const textButtonClass =
  'cursor-pointer border-0 bg-transparent px-1 py-[7px] text-[11px] font-[750] text-brand-deep hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const buttonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-line bg-white px-[14px] text-xs font-[650] text-secondary no-underline transition-[background-color,border-color,color] duration-150 hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const primaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#2877a8] bg-[#2877a8] px-[14px] text-xs font-[650] text-white no-underline transition-[background-color,border-color,color] duration-150 hover:border-[#1f658f] hover:bg-[#1f658f] hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const dangerButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#a63d42] bg-[#a63d42] px-[14px] text-xs font-[650] text-white no-underline transition-[background-color,border-color,color] duration-150 hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const paginationClass =
  'mt-[14px] flex items-center justify-end gap-3 text-[11px] text-subtle'
const rowActionsClass = 'flex flex-wrap items-center justify-end gap-2'
const hintClass =
  'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs leading-[1.5] text-[#345b7e]'
const messageClass = 'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs text-[#345b7e]'
const reviewNoteClass =
  'mx-0 my-[14px] grid min-w-[150px] gap-[6px] text-[11px] font-[650] text-subtle [&_input]:box-border [&_input]:min-h-11 [&_input]:w-full [&_input]:rounded-[7px] [&_input]:border [&_input]:border-line [&_input]:bg-white [&_input]:px-[10px] [&_input]:py-2 [&_input]:text-ink [&_textarea]:box-border [&_textarea]:min-h-[82px] [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-[7px] [&_textarea]:border [&_textarea]:border-line [&_textarea]:bg-white [&_textarea]:px-[10px] [&_textarea]:py-2 [&_textarea]:text-ink [&_input:focus-visible]:border-[#2877a8] [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_textarea:focus-visible]:border-[#2877a8] [&_textarea:focus-visible]:outline-3 [&_textarea:focus-visible]:outline-offset-2 [&_textarea:focus-visible]:outline-[rgba(11,98,168,0.24)]'

export function AdminPayoutsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('REQUESTED')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const [reason, setReason] = useState('')
  const [providerRef, setProviderRef] = useState('')
  const [transferProof, setTransferProof] = useState<File | null>(null)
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
    setTransferProof(null)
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
    if (!transferProof) {
      setActionError('Unggah foto bukti transfer sebelum mencatat pencairan lunas.')
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      const formData = new FormData()
      formData.append('providerRef', providerRef.trim())
      formData.append('proof', transferProof)
      await postData<PayoutSummary>(`/admin/payouts/${payout.id}/mark-paid`, formData)
      setNotice(`Transfer pencairan ${payout.payoutCode} berhasil dicatat.`)
      setProviderRef('')
      setTransferProof(null)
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
          <section className={metricsCompactClass} aria-label="Ringkasan settlement">
            <article className={metricClass}>
              <span className={metricLabelClass}>Dana ditahan</span>
              <strong className={metricValueClass}>{formatCurrency(summaryQuery.data.heldAmount)}</strong>
              <small className={metricLabelClass}>{summaryQuery.data.heldCount} pengajuan belum selesai</small>
            </article>
            <article className={metricClass}>
              <span className={metricLabelClass}>Menunggu keputusan</span>
              <strong className={metricValueClass}>{formatCurrency(summaryQuery.data.pendingAmount)}</strong>
              <small className={metricLabelClass}>{summaryQuery.data.pendingCount} pengajuan menunggu review</small>
            </article>
          </section>
        )}
      </DataState>

      <section className={panelClass}>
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
          <button className={buttonClass} type="button" onClick={() => { setQuery(search.trim()); setPage(1) }}>
            Terapkan
          </button>
        </Toolbar>

        <DataState loading={listQuery.loading} error={listQuery.error}>
          <div className={tableWrapClass}>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Kode</th>
                  <th className={thClass}>Organizer</th>
                  <th className={thClass}>Event</th>
                  <th className={thClass}>Jumlah</th>
                  <th className={thClass}>Order</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Diajukan</th>
                  <th className={thClass}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((payout) => (
                  <tr key={payout.id}>
                    <td className={tdClass}>{payout.payoutCode}</td>
                    <td className={tdClass}>{payout.organizer?.name ?? '-'}</td>
                    <td className={tdClass}>{payout.event.title}</td>
                    <td className={tdClass}>{formatCurrency(payout.netAmount)}</td>
                    <td className={tdClass}>{payout._count?.allocations ?? 0}</td>
                    <td className={tdClass}><StatusPill status={payout.status} /></td>
                    <td className={tdClass}>{formatDate(payout.createdAt)}</td>
                    <td className={tdClass}>
                      <button className={textButtonClass} type="button" onClick={() => openPayout(payout.id)}>
                        Buka
                      </button>
                    </td>
                  </tr>
                ))}
                {payouts.length === 0 && (
                  <tr><td className={tdClass} colSpan={8}>Tidak ada pencairan pada filter ini.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className={paginationClass}>
              <button className={textButtonClass} type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Sebelumnya
              </button>
              <span>Halaman {pagination.page} dari {pagination.totalPages}</span>
              <button className={textButtonClass} type="button" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>
                Berikutnya
              </button>
            </div>
          )}
        </DataState>
      </section>

      {selectedId && (
        <DataState loading={detailQuery.loading} error={detailQuery.error} empty={!detail}>
          {detail && (
            <section className={panelClass}>
              <div className={sectionHeadingClass}>
                <div>
                  <span>DETAIL PENCAIRAN</span>
                  <h2 className={sectionTitleClass}>{detail.payoutCode}</h2>
                  <p className={sectionTextClass}>{detail.organizer?.name} · {detail.event.title}</p>
                </div>
                <StatusPill status={detail.status} />
              </div>

              <DetailGrid>
                <DetailItem label="Penjualan">{formatCurrency(detail.grossSales)}</DetailItem>
                <DetailItem label="Komisi">{formatCurrency(detail.commissionTotal)}</DetailItem>
                <DetailItem label="Biaya gateway">{formatCurrency(detail.gatewayFeeTotal)}</DetailItem>
                <DetailItem label="Refund">{formatCurrency(detail.refundTotal)}</DetailItem>
                <DetailItem label="Jumlah transfer">{formatCurrency(detail.netAmount)}</DetailItem>
                <DetailItem label="Diajukan">{formatDate(detail.createdAt)}</DetailItem>
                <DetailItem label="Rekening">
                  {detail.bankAccount.bankName} {detail.bankAccount.accountNumber}
                </DetailItem>
                <DetailItem label="Pemilik rekening">{detail.bankAccount.accountHolderName ?? '-'}</DetailItem>
                <DetailItem label="Referensi transfer">{detail.providerRef ?? '-'}</DetailItem>
              </DetailGrid>

              {detail.status === 'REQUESTED' || detail.status === 'UNDER_REVIEW' ? (
                <>
                  <label className={reviewNoteClass}>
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
                  <div className={rowActionsClass}>
                    <button className={primaryButtonClass} type="button" disabled={saving} onClick={() => void approve(detail)}>
                      Setujui pencairan
                    </button>
                    <button
                      className={dangerButtonClass}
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
                  <div className={messageClass} role="status">
                    Lakukan transfer manual dari Midtrans ke rekening terverifikasi Event Organizer. Form ini hanya
                    mencatat transfer yang sudah berhasil, bukan mengirim dana.
                  </div>
                  <label className={reviewNoteClass}>
                    Referensi transfer Midtrans atau bank
                    <input
                      value={providerRef}
                      onChange={(event) => setProviderRef(event.target.value)}
                      minLength={3}
                      maxLength={100}
                      placeholder="Masukkan referensi transfer yang berhasil"
                    />
                  </label>
                  <label className={reviewNoteClass}>
                    Foto bukti transfer
                    <input
                      key={detail.id}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      required
                      disabled={saving}
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null
                        if (file && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                          setTransferProof(null)
                          setActionError('Pilih foto berformat JPG, PNG, atau WebP.')
                          event.target.value = ''
                          return
                        }
                        if (file && file.size > 5 * 1024 * 1024) {
                          setTransferProof(null)
                          setActionError('Ukuran foto bukti transfer maksimal 5 MB.')
                          event.target.value = ''
                          return
                        }
                        setTransferProof(file)
                        setActionError('')
                      }}
                    />
                    <small className={sectionTextClass}>JPG, PNG, atau WebP; maksimal 5 MB.</small>
                  </label>
                  <div className={rowActionsClass}>
                    <button
                      className={primaryButtonClass}
                      type="button"
                      disabled={saving || providerRef.trim().length < 3 || !transferProof}
                      onClick={() => void markPaid(detail)}
                    >
                      Catat transfer berhasil
                    </button>
                  </div>
                </>
              ) : detail.status === 'PAID' && detail.hasTransferProof ? (
                <PayoutProofImage key={detail.id} endpoint={`/admin/payouts/${detail.id}/transfer-proof`} />
              ) : (
                <p className={hintClass}>Pencairan ini sudah selesai diproses.</p>
              )}

              <div className={sectionHeadingClass}>
                <div>
                  <span>ALOKASI ORDER</span>
                  <h3 className="my-[1em] text-[1.17em] font-bold">Order yang dicairkan</h3>
                </div>
              </div>
              <div className={tableWrapClass}>
                <table className={tableClass}>
                  <thead>
                    <tr>
                      <th className={thClass}>Kode order</th>
                      <th className={thClass}>Pembeli</th>
                      <th className={thClass}>Total order</th>
                      <th className={thClass}>Bagian organizer</th>
                      <th className={thClass}>Dialokasikan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detail.allocations ?? []).map((allocation) => (
                      <tr key={allocation.id}>
                        <td className={tdClass}>{allocation.order.orderCode}</td>
                        <td className={tdClass}>{allocation.order.buyerName}</td>
                        <td className={tdClass}>{formatCurrency(allocation.order.totalAmount)}</td>
                        <td className={tdClass}>{formatCurrency(allocation.order.organizerNetAmount ?? 0)}</td>
                        <td className={tdClass}>{formatCurrency(allocation.amount)}</td>
                      </tr>
                    ))}
                    {(detail.allocations ?? []).length === 0 && (
                      <tr><td className={tdClass} colSpan={5}>Tidak ada alokasi.</td></tr>
                    )}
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
