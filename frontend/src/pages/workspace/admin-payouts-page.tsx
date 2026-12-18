import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { ArrowRightIcon, SearchIcon } from '../../components/icons'
import { PayoutProofImage } from '../../components/payout-proof-image'
import { WorkspacePagination } from '../../components/workspace-pagination'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../components/workspace-select'
import { StatusPill } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { AdminPayoutSummary, PageResult, PayoutSummary } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatCurrency, formatDate, postData } from '../../features/workspace/workspace-api'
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
  eoFormActionsClass,
  eoFormHintClass,
  eoFormInputClass,
  eoFormLabelClass,
  eoFormTextareaClass,
  eoHintClass,
  eoMessageClass,
  eoMetricClass,
  eoMetricsTwoClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTableClass,
  eoTableWrapClass,
  eoTextLinkClass,
} from './event-organizer/ui'
import {
  financeDetailHeadActionsClass,
  financeDetailSectionClass,
  financeDetailSectionTitleClass,
  financeErrorWrapClass,
  financeNestedCardListClass,
  financeNestedTableWrapClass,
  financePaginationClass,
  financePanelMessageClass,
  financeScrollToPanel,
  financeSearchClass,
  financeSearchIconClass,
  financeSearchInputClass,
  financeSpinnerClass,
  financeToolbarClass,
  financeToolbarRightClass,
} from './super-admin/finance-ui'

const PAGE_SIZE = 10
const statusFilters = [
  { value: 'REQUESTED', label: 'Diajukan' },
  { value: 'UNDER_REVIEW', label: 'Ditinjau' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'PROCESSING', label: 'Diproses' },
  { value: 'PAID', label: 'Lunas' },
  { value: 'REJECTED', label: 'Ditolak' },
  { value: 'FAILED', label: 'Gagal' },
]
const statusOptions: WorkspaceSelectOption[] = [
  { value: '', label: 'Semua status' },
  ...statusFilters,
]

const fileInputClass = `${eoFormInputClass} py-2 file:mr-3 file:cursor-pointer file:rounded-[6px] file:border-0 file:bg-[#eef2f6] file:px-3 file:py-[6px] file:text-[11px] file:font-semibold file:text-secondary`

export function AdminPayoutsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('REQUESTED')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedPayout, setSelectedPayout] = useState<PayoutSummary | null>(null)
  const [reason, setReason] = useState('')
  const [providerRef, setProviderRef] = useState('')
  const [transferProof, setTransferProof] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const detailPanelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!selectedPayout) return
    financeScrollToPanel(detailPanelRef.current)
  }, [selectedPayout])

  useEffect(() => {
    const nextQuery = search.trim()
    if (nextQuery === query) return
    const timer = window.setTimeout(() => {
      setQuery(nextQuery)
      setPage(1)
      setSelectedPayout(null)
      setActionError('')
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, query])

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  const listPath = `/admin/payouts?${params.toString()}`
  const summaryQuery = useApiQuery<AdminPayoutSummary>('/admin/payouts/summary')
  const listQuery = useApiQuery<PageResult<PayoutSummary>>(listPath)
  const detailQuery = useApiQuery<PayoutSummary>(
    selectedPayout ? `/admin/payouts/${selectedPayout.id}` : null,
  )

  if (!hasPermission(user, 'payout.approve')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const payouts = list?.items ?? []
  const pagination = list?.pagination
  const summary = summaryQuery.data
  const detail = detailQuery.data
  const initialLoading = listQuery.loading && !list
  const reloading = listQuery.loading && Boolean(list)
  const activeDetail =
    selectedPayout && detail && detail.id === selectedPayout.id ? detail : null
  const hasFilters = Boolean(status || query || search)

  const closeDetail = () => {
    setSelectedPayout(null)
    setActionError('')
    setReason('')
    setProviderRef('')
    setTransferProof(null)
  }

  const resetFilters = () => {
    setStatus('')
    setSearch('')
    setQuery('')
    setPage(1)
    closeDetail()
  }

  const changeStatus = (nextStatus: string) => {
    setStatus(nextStatus)
    setPage(1)
    closeDetail()
  }

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    closeDetail()
  }

  const refresh = () => {
    summaryQuery.reload()
    listQuery.reload()
    if (selectedPayout) detailQuery.reload()
  }

  const openPayout = (payout: PayoutSummary) => {
    const alreadyOpen = selectedPayout?.id === payout.id
    setSelectedPayout(payout)
    setReason('')
    setProviderRef('')
    setTransferProof(null)
    setActionError('')
    setNotice('')
    if (alreadyOpen) {
      window.requestAnimationFrame(() => financeScrollToPanel(detailPanelRef.current))
    }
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
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Settlement"
        description="Tinjau dana yang ditahan dan kelola pengajuan pencairan Event Organizer."
      />

      {notice && (
        <p className={eoAlertSuccessClass} role="status">
          {notice}
        </p>
      )}
      {!selectedPayout && actionError && (
        <p className={eoAlertErrorClass} role="alert">
          {actionError}
        </p>
      )}

      <section className={eoMetricsTwoClass} aria-label="Ringkasan settlement" aria-busy={summaryQuery.loading}>
        <article className={eoMetricClass}>
          <span>Dana ditahan</span>
          <strong>{summary ? formatCurrency(summary.heldAmount) : '-'}</strong>
          <small>{summary ? `${summary.heldCount} pengajuan belum selesai` : 'Memuat ringkasan...'}</small>
        </article>
        <article className={eoMetricClass}>
          <span>Menunggu keputusan</span>
          <strong>{summary ? formatCurrency(summary.pendingAmount) : '-'}</strong>
          <small>{summary ? `${summary.pendingCount} pengajuan menunggu review` : 'Memuat ringkasan...'}</small>
        </article>
      </section>

      {!summaryQuery.loading && summaryQuery.error && (
        <div className={`${financeErrorWrapClass} rounded-[8px] border border-line-light bg-white`}>
          <OrganizerErrorState message={summaryQuery.error} onRetry={summaryQuery.reload} />
        </div>
      )}

      <section className={eoPanelClass}>
        <div className={financeToolbarClass}>
          <div className={financeSearchClass}>
            <SearchIcon className={financeSearchIconClass} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari kode pencairan"
              aria-label="Cari pencairan"
              className={financeSearchInputClass}
            />
          </div>
          <div className={financeToolbarRightClass}>
            <WorkspaceSelect
              value={status}
              options={statusOptions}
              onChange={changeStatus}
              ariaLabel="Filter status pencairan"
            />
            {hasFilters && (
              <button type="button" className={eoButtonSecondary} onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </div>

        {listQuery.error && !listQuery.loading && (
          <div className={financeErrorWrapClass}>
            <OrganizerErrorState message={listQuery.error} onRetry={listQuery.reload} />
          </div>
        )}

        {reloading && (
          <p className={financePanelMessageClass} role="status">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={financeSpinnerClass}>
              <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
            </svg>
            Memuat ulang daftar pencairan...
          </p>
        )}

        {initialLoading && <OrganizerPanelLoading message="Memuat daftar pencairan..." />}

        {!initialLoading && !listQuery.error && payouts.length === 0 && (
          <OrganizerEmptyState
            title="Tidak ada pencairan"
            description="Belum ada pengajuan pencairan yang cocok dengan filter ini."
          />
        )}

        {!initialLoading && !listQuery.error && payouts.length > 0 && (
          <>
            <div className={eoTableWrapClass}>
              <table className={eoTableClass}>
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Organizer</th>
                    <th>Event</th>
                    <th>Jumlah</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Diajukan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.map((payout) => (
                    <tr key={payout.id}>
                      <td>
                        <strong className={eoCellStrongClass}>{payout.payoutCode}</strong>
                      </td>
                      <td>{payout.organizer?.name ?? '-'}</td>
                      <td>{payout.event.title}</td>
                      <td>{formatCurrency(payout.netAmount)}</td>
                      <td>{payout._count?.allocations ?? 0}</td>
                      <td>
                        <StatusPill status={payout.status} />
                      </td>
                      <td>{formatDate(payout.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className={eoTextLinkClass}
                          aria-pressed={selectedPayout?.id === payout.id}
                          onClick={() => openPayout(payout)}
                        >
                          {selectedPayout?.id === payout.id ? (
                            'Sedang dibuka'
                          ) : (
                            <>
                              <span>Lihat detail</span>
                              <ArrowRightIcon />
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={eoCardListClass}>
              {payouts.map((payout) => (
                <article key={payout.id} className={eoCardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={eoCardTitleClass}>
                      <strong>{payout.event.title}</strong>
                      <span>{payout.payoutCode}</span>
                      <span>{payout.organizer?.name ?? '-'}</span>
                    </div>
                    <StatusPill status={payout.status} />
                  </div>
                  <div className={eoCardMetaClass}>
                    <span>{payout._count?.allocations ?? 0} order dialokasikan</span>
                  </div>
                  <div className={eoCardFootClass}>
                    <span>{formatDate(payout.createdAt)}</span>
                    <strong className="text-xs font-semibold text-brand-navy">
                      {formatCurrency(payout.netAmount)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className={`${eoButtonSecondary} w-full`}
                    aria-pressed={selectedPayout?.id === payout.id}
                    onClick={() => openPayout(payout)}
                  >
                    {selectedPayout?.id === payout.id ? (
                      'Sedang dibuka'
                    ) : (
                      <>
                        <span>Lihat detail</span>
                        <ArrowRightIcon />
                      </>
                    )}
                  </button>
                </article>
              ))}
            </div>

            {pagination && (
              <div className={financePaginationClass}>
                <span>
                  Menampilkan {(pagination.page - 1) * PAGE_SIZE + 1}-
                  {Math.min(pagination.page * PAGE_SIZE, pagination.total)} dari{' '}
                  {pagination.total.toLocaleString('id-ID')} pencairan
                </span>
                <WorkspacePagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  ariaLabel="Navigasi halaman pencairan"
                  onPage={changePage}
                />
              </div>
            )}
          </>
        )}
      </section>

      {selectedPayout && (
        <section ref={detailPanelRef} className={eoPanelClass}>
          <div className={eoPanelHeadClass}>
            <div>
              <h2 className={eoPanelTitleClass}>
                {activeDetail ? activeDetail.payoutCode : selectedPayout.payoutCode}
              </h2>
              <p className={eoPanelDescClass}>
                {activeDetail
                  ? `${activeDetail.organizer?.name ?? '-'} - ${activeDetail.event.title}`
                  : `${selectedPayout.organizer?.name ?? '-'} - ${selectedPayout.event.title}`}
              </p>
            </div>
            <div className={financeDetailHeadActionsClass}>
              <StatusPill status={activeDetail ? activeDetail.status : selectedPayout.status} />
              <button type="button" className={eoButtonSecondary} onClick={closeDetail}>
                Tutup
              </button>
            </div>
          </div>

          {detailQuery.loading && <OrganizerPanelLoading message="Memuat detail pencairan..." />}

          {!detailQuery.loading && detailQuery.error && (
            <div className={financeErrorWrapClass}>
              <OrganizerErrorState message={detailQuery.error} onRetry={detailQuery.reload} />
            </div>
          )}

          {!detailQuery.loading && !detailQuery.error && activeDetail && (
            <div className={eoPanelBodyClass}>
              <OrganizerDetailGrid>
                <OrganizerDetailItem label="Penjualan">
                  {formatCurrency(activeDetail.grossSales)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Komisi">
                  {formatCurrency(activeDetail.commissionTotal)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Biaya gateway">
                  {formatCurrency(activeDetail.gatewayFeeTotal)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Refund">
                  {formatCurrency(activeDetail.refundTotal)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Jumlah transfer">
                  {formatCurrency(activeDetail.netAmount)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Diajukan">
                  {formatDate(activeDetail.createdAt)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Rekening">
                  {activeDetail.bankAccount.bankName} {activeDetail.bankAccount.accountNumber}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Pemilik rekening">
                  {activeDetail.bankAccount.accountHolderName ?? '-'}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Referensi transfer">
                  {activeDetail.providerRef ?? '-'}
                </OrganizerDetailItem>
              </OrganizerDetailGrid>

              {activeDetail.status === 'REQUESTED' || activeDetail.status === 'UNDER_REVIEW' ? (
                <div className={financeDetailSectionClass}>
                  <label className={eoFormLabelClass}>
                    Alasan penolakan
                    <textarea
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      minLength={5}
                      maxLength={500}
                      rows={2}
                      placeholder="Wajib diisi minimal 5 karakter bila menolak."
                      className={`${eoFormTextareaClass} font-normal`}
                    />
                  </label>
                  <div className={eoFormActionsClass}>
                    <button
                      type="button"
                      className={eoButtonPrimary}
                      disabled={saving}
                      onClick={() => void approve(activeDetail)}
                    >
                      Setujui pencairan
                    </button>
                    <button
                      type="button"
                      className={eoButtonDanger}
                      disabled={saving || reason.trim().length < 5}
                      onClick={() => void reject(activeDetail)}
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              ) : activeDetail.status === 'APPROVED' || activeDetail.status === 'PROCESSING' ? (
                <div className={financeDetailSectionClass}>
                  <p className={eoMessageClass}>
                    Lakukan transfer manual dari Midtrans ke rekening terverifikasi Event Organizer.
                    Form ini hanya mencatat transfer yang sudah berhasil, bukan mengirim dana.
                  </p>
                  <label className={eoFormLabelClass}>
                    Referensi transfer Midtrans atau bank
                    <input
                      value={providerRef}
                      onChange={(event) => setProviderRef(event.target.value)}
                      minLength={3}
                      maxLength={100}
                      placeholder="Masukkan referensi transfer yang berhasil"
                      className={eoFormInputClass}
                    />
                  </label>
                  <label className={eoFormLabelClass}>
                    Foto bukti transfer
                    <input
                      key={activeDetail.id}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      required
                      disabled={saving}
                      className={fileInputClass}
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
                  </label>
                  <p className={eoFormHintClass}>JPG, PNG, atau WebP; maksimal 5 MB.</p>
                  <div className={eoFormActionsClass}>
                    <button
                      type="button"
                      className={eoButtonPrimary}
                      disabled={saving || providerRef.trim().length < 3 || !transferProof}
                      onClick={() => void markPaid(activeDetail)}
                    >
                      Catat transfer berhasil
                    </button>
                  </div>
                </div>
              ) : activeDetail.status === 'PAID' && activeDetail.hasTransferProof ? (
                <PayoutProofImage
                  key={activeDetail.id}
                  endpoint={`/admin/payouts/${activeDetail.id}/transfer-proof`}
                />
              ) : (
                <p className={eoHintClass}>Pencairan ini sudah selesai diproses.</p>
              )}

              {actionError && (
                <p className={eoAlertErrorClass} role="alert">
                  {actionError}
                </p>
              )}

              <div className={financeDetailSectionClass}>
                <h3 className={financeDetailSectionTitleClass}>Order yang dicairkan</h3>
                {(activeDetail.allocations ?? []).length === 0 ? (
                  <p className={eoHintClass}>Tidak ada alokasi.</p>
                ) : (
                  <>
                    <div className={financeNestedTableWrapClass}>
                      <table className={eoTableClass}>
                        <thead>
                          <tr>
                            <th>Kode order</th>
                            <th>Pembeli</th>
                            <th>Total order</th>
                            <th>Bagian organizer</th>
                            <th>Dialokasikan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(activeDetail.allocations ?? []).map((allocation) => (
                            <tr key={allocation.id}>
                              <td>
                                <strong className={eoCellStrongClass}>
                                  {allocation.order.orderCode}
                                </strong>
                              </td>
                              <td>{allocation.order.buyerName}</td>
                              <td>{formatCurrency(allocation.order.totalAmount)}</td>
                              <td>{formatCurrency(allocation.order.organizerNetAmount ?? 0)}</td>
                              <td>{formatCurrency(allocation.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className={financeNestedCardListClass}>
                      {(activeDetail.allocations ?? []).map((allocation) => (
                        <article key={allocation.id} className={eoCardClass}>
                          <div className={eoCardTitleClass}>
                            <strong>{allocation.order.orderCode}</strong>
                            <span>{allocation.order.buyerName}</span>
                          </div>
                          <div className={eoCardMetaClass}>
                            <span>Total order {formatCurrency(allocation.order.totalAmount)}</span>
                          </div>
                          <div className={eoCardFootClass}>
                            <span>Bagian organizer {formatCurrency(allocation.order.organizerNetAmount ?? 0)}</span>
                            <strong className="text-xs font-semibold text-brand-navy">
                              {formatCurrency(allocation.amount)}
                            </strong>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
