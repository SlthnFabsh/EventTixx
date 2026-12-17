import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, DetailGrid, DetailItem, Notice, StatusPill, Toolbar, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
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
const smallClass = 'mt-1 block text-[10px] text-subtle'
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
const reviewNoteClass =
  'mx-0 my-[14px] grid min-w-[150px] gap-[6px] text-[11px] font-[650] text-subtle [&_textarea]:box-border [&_textarea]:min-h-[82px] [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-[7px] [&_textarea]:border [&_textarea]:border-line [&_textarea]:bg-white [&_textarea]:px-[10px] [&_textarea]:py-2 [&_textarea]:text-ink [&_textarea:focus-visible]:border-[#2877a8] [&_textarea:focus-visible]:outline-3 [&_textarea:focus-visible]:outline-offset-2 [&_textarea:focus-visible]:outline-[rgba(11,98,168,0.24)]'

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
        eyebrow="KEUANGAN"
        title="Refund Management"
        description="Pantau permintaan refund, tinjau pembatalan order, dan proses pengembalian dana."
      />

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
            Cari
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Kode refund, order, atau email" />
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
                  <th className={thClass}>Order</th>
                  <th className={thClass}>Pembeli</th>
                  <th className={thClass}>Nilai</th>
                  <th className={thClass}>Komisi dibalik</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Diajukan</th>
                  <th className={thClass}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {refunds.map((refund) => (
                  <tr key={refund.id}>
                    <td className={tdClass}>{refund.refundCode}</td>
                    <td className={tdClass}>
                      {refund.order.orderCode}
                      <small className={smallClass}>{refund.event.title}</small>
                    </td>
                    <td className={tdClass}>{refund.order.buyerEmail}</td>
                    <td className={tdClass}>{formatCurrency(refund.amount)}</td>
                    <td className={tdClass}>{formatCurrency(refund.commissionReversalAmount)}</td>
                    <td className={tdClass}><StatusPill status={refund.status} /></td>
                    <td className={tdClass}>{formatDate(refund.createdAt)}</td>
                    <td className={tdClass}>
                      <button className={textButtonClass} type="button" onClick={() => openRefund(refund.id)}>
                        Buka
                      </button>
                    </td>
                  </tr>
                ))}
                {refunds.length === 0 && (
                  <tr><td className={tdClass} colSpan={8}>Tidak ada refund pada filter ini.</td></tr>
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
                  <span>DETAIL REFUND</span>
                  <h2 className={sectionTitleClass}>{detail.refundCode}</h2>
                  <p className={sectionTextClass}>{detail.organizer.name} · {detail.event.title}</p>
                </div>
                <StatusPill status={detail.status} />
              </div>

              <DetailGrid>
                <DetailItem label="Order">{detail.order.orderCode}</DetailItem>
                <DetailItem label="Pembeli">{detail.order.buyerName}</DetailItem>
                <DetailItem label="Total order">{formatCurrency(detail.order.totalAmount)}</DetailItem>
                <DetailItem label="Nilai refund">{formatCurrency(detail.amount)}</DetailItem>
                <DetailItem label="Komisi dibalik">{formatCurrency(detail.commissionReversalAmount)}</DetailItem>
                <DetailItem label="Diajukan">{formatDate(detail.createdAt)}</DetailItem>
                <DetailItem label="Diproses">{detail.processedAt ? formatDate(detail.processedAt) : 'Belum'}</DetailItem>
                <DetailItem label="Status pembayaran">{detail.payment?.status ?? '-'}</DetailItem>
                <DetailItem label="Metode">{detail.payment?.paymentType ?? '-'}</DetailItem>
              </DetailGrid>

              <p className={hintClass}>Alasan pengajuan: {detail.reason}</p>
              {detail.notes && <p className={hintClass}>Catatan admin: {detail.notes}</p>}

              {(detail.ledgerEntries ?? []).length > 0 && (
                <div className={tableWrapClass}>
                  <table className={tableClass}>
                    <thead>
                      <tr>
                        <th className={thClass}>Jenis</th>
                        <th className={thClass}>Keterangan</th>
                        <th className={thClass}>Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detail.ledgerEntries ?? []).map((entry) => (
                        <tr key={entry.id}>
                          <td className={tdClass}>{entry.entryType}</td>
                          <td className={tdClass}>{entry.description ?? '-'}</td>
                          <td className={tdClass}>{formatCurrency(entry.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {detail.status === 'REQUESTED' ? (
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
                      Setujui refund penuh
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
              ) : (
                <p className={hintClass}>Refund ini sudah diproses.</p>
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
