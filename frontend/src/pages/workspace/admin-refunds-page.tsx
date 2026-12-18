import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { ArrowRightIcon, SearchIcon } from '../../components/icons'
import { WorkspacePagination } from '../../components/workspace-pagination'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../components/workspace-select'
import { StatusPill } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { AdminRefund, PageResult } from '../../features/workspace/types'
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
  eoCellSubClass,
  eoFormActionsClass,
  eoFormLabelClass,
  eoFormTextareaClass,
  eoHintClass,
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
const statusOptions: WorkspaceSelectOption[] = [
  { value: '', label: 'Semua status' },
  { value: 'REQUESTED', label: 'Menunggu' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'REJECTED', label: 'Ditolak' },
]

export function AdminRefundsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('REQUESTED')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedRefund, setSelectedRefund] = useState<AdminRefund | null>(null)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const detailPanelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!selectedRefund) return
    financeScrollToPanel(detailPanelRef.current)
  }, [selectedRefund])

  useEffect(() => {
    const nextQuery = search.trim()
    if (nextQuery === query) return
    const timer = window.setTimeout(() => {
      setQuery(nextQuery)
      setPage(1)
      setSelectedRefund(null)
      setActionError('')
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, query])

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  const listPath = `/admin/refunds?${params.toString()}`
  const listQuery = useApiQuery<PageResult<AdminRefund>>(listPath)
  const detailQuery = useApiQuery<AdminRefund>(
    selectedRefund ? `/admin/refunds/${selectedRefund.id}` : null,
  )

  if (!hasPermission(user, 'refund.approve')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const refunds = list?.items ?? []
  const pagination = list?.pagination
  const detail = detailQuery.data
  const initialLoading = listQuery.loading && !list
  const reloading = listQuery.loading && Boolean(list)
  const activeDetail =
    selectedRefund && detail && detail.id === selectedRefund.id ? detail : null
  const hasFilters = Boolean(status || query || search)

  const closeDetail = () => {
    setSelectedRefund(null)
    setReason('')
    setActionError('')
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
    listQuery.reload()
    if (selectedRefund) detailQuery.reload()
  }

  const openRefund = (refund: AdminRefund) => {
    const alreadyOpen = selectedRefund?.id === refund.id
    setSelectedRefund(refund)
    setReason('')
    setActionError('')
    setNotice('')
    if (alreadyOpen) {
      window.requestAnimationFrame(() => financeScrollToPanel(detailPanelRef.current))
    }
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
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Refund Management"
        description="Pantau permintaan refund, tinjau pembatalan order, dan proses pengembalian dana."
      />

      {notice && (
        <p className={eoAlertSuccessClass} role="status">
          {notice}
        </p>
      )}
      {!selectedRefund && actionError && (
        <p className={eoAlertErrorClass} role="alert">
          {actionError}
        </p>
      )}

      <section className={eoPanelClass}>
        <div className={financeToolbarClass}>
          <div className={financeSearchClass}>
            <SearchIcon className={financeSearchIconClass} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari kode refund, order, atau email"
              aria-label="Cari refund"
              className={financeSearchInputClass}
            />
          </div>
          <div className={financeToolbarRightClass}>
            <WorkspaceSelect
              value={status}
              options={statusOptions}
              onChange={changeStatus}
              ariaLabel="Filter status refund"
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
            Memuat ulang daftar refund...
          </p>
        )}

        {initialLoading && <OrganizerPanelLoading message="Memuat daftar refund..." />}

        {!initialLoading && !listQuery.error && refunds.length === 0 && (
          <OrganizerEmptyState
            title="Tidak ada refund"
            description="Belum ada permintaan refund yang cocok dengan filter ini."
          />
        )}

        {!initialLoading && !listQuery.error && refunds.length > 0 && (
          <>
            <div className={eoTableWrapClass}>
              <table className={eoTableClass}>
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Order</th>
                    <th>Pembeli</th>
                    <th>Nilai</th>
                    <th>Komisi dibalik</th>
                    <th>Status</th>
                    <th>Diajukan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((refund) => (
                    <tr key={refund.id}>
                      <td>
                        <strong className={eoCellStrongClass}>{refund.refundCode}</strong>
                      </td>
                      <td>
                        {refund.order.orderCode}
                        <small className={eoCellSubClass}>{refund.event.title}</small>
                      </td>
                      <td>{refund.order.buyerEmail}</td>
                      <td>{formatCurrency(refund.amount)}</td>
                      <td>{formatCurrency(refund.commissionReversalAmount)}</td>
                      <td>
                        <StatusPill status={refund.status} />
                      </td>
                      <td>{formatDate(refund.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className={eoTextLinkClass}
                          aria-pressed={selectedRefund?.id === refund.id}
                          onClick={() => openRefund(refund)}
                        >
                          {selectedRefund?.id === refund.id ? (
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
              {refunds.map((refund) => (
                <article key={refund.id} className={eoCardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={eoCardTitleClass}>
                      <strong>{refund.event.title}</strong>
                      <span>{refund.refundCode}</span>
                      <span>{refund.order.buyerEmail}</span>
                    </div>
                    <StatusPill status={refund.status} />
                  </div>
                  <div className={eoCardMetaClass}>
                    <span>Order {refund.order.orderCode}</span>
                  </div>
                  <div className={eoCardFootClass}>
                    <span>{formatDate(refund.createdAt)}</span>
                    <strong className="text-xs font-semibold text-brand-navy">
                      {formatCurrency(refund.amount)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className={`${eoButtonSecondary} w-full`}
                    aria-pressed={selectedRefund?.id === refund.id}
                    onClick={() => openRefund(refund)}
                  >
                    {selectedRefund?.id === refund.id ? (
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
                  {pagination.total.toLocaleString('id-ID')} refund
                </span>
                <WorkspacePagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  ariaLabel="Navigasi halaman refund"
                  onPage={changePage}
                />
              </div>
            )}
          </>
        )}
      </section>

      {selectedRefund && (
        <section ref={detailPanelRef} className={eoPanelClass}>
          <div className={eoPanelHeadClass}>
            <div>
              <h2 className={eoPanelTitleClass}>
                {activeDetail ? activeDetail.refundCode : selectedRefund.refundCode}
              </h2>
              <p className={eoPanelDescClass}>
                {activeDetail
                  ? `${activeDetail.organizer.name} - ${activeDetail.event.title}`
                  : `${selectedRefund.organizer.name} - ${selectedRefund.event.title}`}
              </p>
            </div>
            <div className={financeDetailHeadActionsClass}>
              <StatusPill status={activeDetail ? activeDetail.status : selectedRefund.status} />
              <button type="button" className={eoButtonSecondary} onClick={closeDetail}>
                Tutup
              </button>
            </div>
          </div>

          {detailQuery.loading && <OrganizerPanelLoading message="Memuat detail refund..." />}

          {!detailQuery.loading && detailQuery.error && (
            <div className={financeErrorWrapClass}>
              <OrganizerErrorState message={detailQuery.error} onRetry={detailQuery.reload} />
            </div>
          )}

          {!detailQuery.loading && !detailQuery.error && activeDetail && (
            <div className={eoPanelBodyClass}>
              <OrganizerDetailGrid>
                <OrganizerDetailItem label="Order">{activeDetail.order.orderCode}</OrganizerDetailItem>
                <OrganizerDetailItem label="Pembeli">{activeDetail.order.buyerName}</OrganizerDetailItem>
                <OrganizerDetailItem label="Total order">
                  {formatCurrency(activeDetail.order.totalAmount)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Nilai refund">
                  {formatCurrency(activeDetail.amount)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Komisi dibalik">
                  {formatCurrency(activeDetail.commissionReversalAmount)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Diajukan">
                  {formatDate(activeDetail.createdAt)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Diproses">
                  {activeDetail.processedAt ? formatDate(activeDetail.processedAt) : 'Belum'}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Status pembayaran">
                  {activeDetail.payment?.status ?? '-'}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Metode">
                  {activeDetail.payment?.paymentType ?? '-'}
                </OrganizerDetailItem>
              </OrganizerDetailGrid>

              <p className={eoHintClass}>Alasan pengajuan: {activeDetail.reason}</p>
              {activeDetail.notes && (
                <p className={eoHintClass}>Catatan admin: {activeDetail.notes}</p>
              )}

              {(activeDetail.ledgerEntries ?? []).length > 0 && (
                <div className={financeDetailSectionClass}>
                  <h3 className={financeDetailSectionTitleClass}>Mutasi ledger</h3>
                  <div className={financeNestedTableWrapClass}>
                    <table className={eoTableClass}>
                      <thead>
                        <tr>
                          <th>Jenis</th>
                          <th>Keterangan</th>
                          <th>Nilai</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(activeDetail.ledgerEntries ?? []).map((entry) => (
                          <tr key={entry.id}>
                            <td>
                              <strong className={eoCellStrongClass}>{entry.entryType}</strong>
                            </td>
                            <td>{entry.description ?? '-'}</td>
                            <td>{formatCurrency(entry.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className={financeNestedCardListClass}>
                    {(activeDetail.ledgerEntries ?? []).map((entry) => (
                      <article key={entry.id} className={eoCardClass}>
                        <div className="flex items-start justify-between gap-3">
                          <div className={eoCardTitleClass}>
                            <strong>{entry.entryType}</strong>
                            <span>{entry.description ?? '-'}</span>
                          </div>
                          <strong className="flex-none text-xs font-semibold text-brand-navy">
                            {formatCurrency(entry.amount)}
                          </strong>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {activeDetail.status === 'REQUESTED' ? (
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
                      Setujui refund penuh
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
              ) : (
                <p className={eoHintClass}>Refund ini sudah diproses.</p>
              )}

              {actionError && (
                <p className={eoAlertErrorClass} role="alert">
                  {actionError}
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
