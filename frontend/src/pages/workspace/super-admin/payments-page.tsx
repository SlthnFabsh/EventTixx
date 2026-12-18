import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRightIcon, SearchIcon } from '../../../components/icons'
import { WorkspacePagination } from '../../../components/workspace-pagination'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../../components/workspace-select'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminPayment, AdminPaymentList } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, statusLabel } from '../../../features/workspace/workspace-api'
import {
  OrganizerDetailGrid,
  OrganizerDetailItem,
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from '../event-organizer/ui-components'
import {
  eoButtonSecondary,
  eoCardClass,
  eoCardFootClass,
  eoCardListClass,
  eoCardMetaClass,
  eoCardTitleClass,
  eoCellStrongClass,
  eoCellSubClass,
  eoHintClass,
  eoMetricClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTableClass,
  eoTableWrapClass,
  eoTextLinkClass,
} from '../event-organizer/ui'
import {
  financeDateInputClass,
  financeDateRangeClass,
  financeDateSeparatorClass,
  financeDetailHeadActionsClass,
  financeErrorWrapClass,
  financePageActionClass,
  financePaginationClass,
  financePanelMessageClass,
  financeScrollToPanel,
  financeSearchClass,
  financeSearchIconClass,
  financeSearchInputClass,
  financeSpinnerClass,
  financeToolbarClass,
  financeToolbarRightClass,
} from './finance-ui'

const PAGE_SIZE = 10
const paymentStatuses = ['PENDING', 'SETTLEMENT', 'DENIED', 'EXPIRED', 'CANCELLED', 'FAILED', 'REFUNDED']
const statusOptions: WorkspaceSelectOption[] = [
  { value: '', label: 'Semua status' },
  ...paymentStatuses.map((option) => ({ value: option, label: statusLabel(option) })),
]

const statsGridClass =
  'grid grid-cols-4 gap-3 [@media(max-width:1024px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'

export function SuperAdminPaymentsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [selectedPayment, setSelectedPayment] = useState<AdminPayment | null>(null)
  const detailPanelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!selectedPayment) return
    financeScrollToPanel(detailPanelRef.current)
  }, [selectedPayment])

  useEffect(() => {
    const nextQuery = search.trim()
    if (nextQuery === query) return
    const timer = window.setTimeout(() => {
      setQuery(nextQuery)
      setPage(1)
      setSelectedPayment(null)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, query])

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  const listQuery = useApiQuery<AdminPaymentList>(`/admin/payments?${params.toString()}`)

  if (!hasPermission(user, 'order.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const payments = list?.items ?? []
  const summary = list?.summary
  const pagination = list?.pagination
  const initialLoading = listQuery.loading && !list
  const reloading = listQuery.loading && Boolean(list)
  const hasFilters = Boolean(status || query || from || to || search)

  const closeDetail = () => setSelectedPayment(null)

  const openPayment = (payment: AdminPayment) => {
    const alreadyOpen = selectedPayment?.id === payment.id
    setSelectedPayment(payment)
    if (alreadyOpen) {
      window.requestAnimationFrame(() => financeScrollToPanel(detailPanelRef.current))
    }
  }

  const resetFilters = () => {
    setStatus('')
    setSearch('')
    setQuery('')
    setFrom('')
    setTo('')
    setPage(1)
    setSelectedPayment(null)
  }

  const changeStatus = (nextStatus: string) => {
    setStatus(nextStatus)
    setPage(1)
    setSelectedPayment(null)
  }

  const changeDate = (setter: (value: string) => void) => (value: string) => {
    setter(value)
    setPage(1)
    setSelectedPayment(null)
  }

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    setSelectedPayment(null)
  }

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Payment Management"
        description="Pantau transaksi pembayaran dan status gateway. Status diperbarui otomatis oleh webhook, bukan diubah manual."
        action={
          <Link to="/workspace/settings#payment-gateway" className={financePageActionClass}>
            Lihat konfigurasi gateway
            <ArrowRightIcon />
          </Link>
        }
      />

      <div className={statsGridClass}>
        <article className={eoMetricClass}>
          <span>Total Pembayaran</span>
          <strong>{summary ? summary.totalPayments.toLocaleString('id-ID') : '-'}</strong>
          <small>Semua percobaan pembayaran</small>
        </article>
        <article className={eoMetricClass}>
          <span>Nilai Transaksi</span>
          <strong>{summary ? formatCurrency(summary.totalGrossAmount) : '-'}</strong>
          <small>Akumulasi nilai pembayaran</small>
        </article>
        <article className={eoMetricClass}>
          <span>Berhasil Settlement</span>
          <strong>{summary ? formatCurrency(summary.settledAmount) : '-'}</strong>
          <small>
            {summary
              ? `${(summary.statusCounts.SETTLEMENT ?? 0).toLocaleString('id-ID')} pembayaran berhasil`
              : 'Menunggu data'}
          </small>
        </article>
        <article className={eoMetricClass}>
          <span>Total Direfund</span>
          <strong>{summary ? formatCurrency(summary.refundedAmount) : '-'}</strong>
          <small>
            {summary
              ? `${(summary.statusCounts.REFUNDED ?? 0).toLocaleString('id-ID')} pembayaran direfund`
              : 'Menunggu data'}
          </small>
        </article>
      </div>

      <section className={eoPanelClass}>
        <div className={financeToolbarClass}>
          <div className={financeSearchClass}>
            <SearchIcon className={financeSearchIconClass} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari kode order, Midtrans order, nama, atau email"
              aria-label="Cari pembayaran"
              className={financeSearchInputClass}
            />
          </div>
          <div className={financeToolbarRightClass}>
            <WorkspaceSelect
              value={status}
              options={statusOptions}
              onChange={changeStatus}
              ariaLabel="Filter status pembayaran"
            />
            <div className={financeDateRangeClass}>
              <input
                type="date"
                value={from}
                onChange={(event) => changeDate(setFrom)(event.target.value)}
                aria-label="Dari tanggal"
                className={financeDateInputClass}
              />
              <span className={financeDateSeparatorClass}>s/d</span>
              <input
                type="date"
                value={to}
                onChange={(event) => changeDate(setTo)(event.target.value)}
                aria-label="Sampai tanggal"
                className={financeDateInputClass}
              />
            </div>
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
            Memuat ulang daftar pembayaran...
          </p>
        )}

        {initialLoading && <OrganizerPanelLoading message="Memuat daftar pembayaran..." />}

        {!initialLoading && !listQuery.error && payments.length === 0 && (
          <OrganizerEmptyState
            title="Tidak ada pembayaran"
            description="Belum ada pembayaran yang cocok dengan filter ini."
          />
        )}

        {!initialLoading && !listQuery.error && payments.length > 0 && (
          <>
            <div className={eoTableWrapClass}>
              <table className={eoTableClass}>
                <thead>
                  <tr>
                    <th>Pembayaran</th>
                    <th>Order</th>
                    <th>Event</th>
                    <th>Metode</th>
                    <th>Nominal</th>
                    <th>Status</th>
                    <th>Waktu</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>
                        <strong className={eoCellStrongClass}>
                          <code>{payment.midtransOrderId}</code>
                        </strong>
                        <small className={eoCellSubClass}>{payment.provider}</small>
                      </td>
                      <td>
                        {payment.order.orderCode}
                        <small className={eoCellSubClass}>{payment.order.buyerName}</small>
                      </td>
                      <td>{payment.order.event.title}</td>
                      <td>{payment.paymentType ?? '-'}</td>
                      <td>
                        {formatCurrency(payment.grossAmount)}
                        {payment.refundedAmount > 0 && (
                          <small className={eoCellSubClass}>
                            Refund {formatCurrency(payment.refundedAmount)}
                          </small>
                        )}
                      </td>
                      <td>
                        <StatusPill status={payment.status} />
                      </td>
                      <td>{formatDate(payment.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className={eoTextLinkClass}
                          aria-pressed={selectedPayment?.id === payment.id}
                          onClick={() => openPayment(payment)}
                        >
                          {selectedPayment?.id === payment.id ? (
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
              {payments.map((payment) => (
                <article key={payment.id} className={eoCardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={eoCardTitleClass}>
                      <strong>{payment.order.event.title}</strong>
                      <span>{payment.midtransOrderId}</span>
                      <span>{payment.order.buyerName}</span>
                    </div>
                    <StatusPill status={payment.status} />
                  </div>
                  <div className={eoCardMetaClass}>
                    <span>{payment.order.buyerEmail}</span>
                    <span>·</span>
                    <span>{payment.paymentType ?? '-'}</span>
                  </div>
                  <div className={eoCardFootClass}>
                    <span>{formatDate(payment.createdAt)}</span>
                    <strong className="text-xs font-semibold text-brand-navy">
                      {formatCurrency(payment.grossAmount)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className={`${eoButtonSecondary} w-full`}
                    aria-pressed={selectedPayment?.id === payment.id}
                    onClick={() => openPayment(payment)}
                  >
                    {selectedPayment?.id === payment.id ? (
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
                  {pagination.total.toLocaleString('id-ID')} pembayaran
                </span>
                <WorkspacePagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  ariaLabel="Navigasi halaman pembayaran"
                  onPage={changePage}
                />
              </div>
            )}
          </>
        )}
      </section>

      {selectedPayment && (
        <section ref={detailPanelRef} className={eoPanelClass}>
          <div className={eoPanelHeadClass}>
            <div>
              <h2 className={eoPanelTitleClass}>{selectedPayment.midtransOrderId}</h2>
              <p className={eoPanelDescClass}>
                {selectedPayment.order.orderCode} - {selectedPayment.order.event.title}
              </p>
            </div>
            <div className={financeDetailHeadActionsClass}>
              <StatusPill status={selectedPayment.status} />
              <button type="button" className={eoButtonSecondary} onClick={closeDetail}>
                Tutup
              </button>
            </div>
          </div>

          <div className={eoPanelBodyClass}>
            <OrganizerDetailGrid>
              <OrganizerDetailItem label="Order">{selectedPayment.order.orderCode}</OrganizerDetailItem>
              <OrganizerDetailItem label="Pembeli">{selectedPayment.order.buyerName}</OrganizerDetailItem>
              <OrganizerDetailItem label="Email">{selectedPayment.order.buyerEmail}</OrganizerDetailItem>
              <OrganizerDetailItem label="Event">{selectedPayment.order.event.title}</OrganizerDetailItem>
              <OrganizerDetailItem label="Status order">
                {statusLabel(selectedPayment.order.status)}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Total order">
                {formatCurrency(selectedPayment.order.totalAmount)}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Provider">{selectedPayment.provider}</OrganizerDetailItem>
              <OrganizerDetailItem label="Metode">{selectedPayment.paymentType ?? '-'}</OrganizerDetailItem>
              <OrganizerDetailItem label="Transaction ID">
                {selectedPayment.transactionId ?? '-'}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Fraud status">
                {selectedPayment.fraudStatus ?? '-'}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Nominal">
                {formatCurrency(selectedPayment.grossAmount)}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Refund">
                {formatCurrency(selectedPayment.refundedAmount)}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Jumlah refund">
                {selectedPayment._count.refunds.toLocaleString('id-ID')}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Dibuat">
                {formatDate(selectedPayment.createdAt)}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Diperbarui">
                {formatDate(selectedPayment.updatedAt)}
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Dibayar">
                {selectedPayment.paidAt ? formatDate(selectedPayment.paidAt) : '-'}
              </OrganizerDetailItem>
            </OrganizerDetailGrid>

            <p className={eoHintClass}>
              Status pembayaran diperbarui otomatis oleh webhook Midtrans. Tidak ada aksi persetujuan atau penolakan manual di halaman ini.
            </p>
          </div>
        </section>
      )}
    </div>
  )
}
