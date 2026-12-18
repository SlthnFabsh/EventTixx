import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { ArrowRightIcon, SearchIcon } from '../../../components/icons'
import { WorkspacePagination } from '../../../components/workspace-pagination'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../../components/workspace-select'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminOrder, AdminOrderDetail, PageResult } from '../../../features/workspace/types'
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
} from './finance-ui'

const PAGE_SIZE = 10
const statusFilters = ['PENDING', 'PAID', 'EXPIRED', 'FAILED', 'CANCELLED', 'REFUNDED']
const statusOptions: WorkspaceSelectOption[] = [
  { value: '', label: 'Semua status' },
  ...statusFilters.map((option) => ({ value: option, label: statusLabel(option) })),
]

export function SuperAdminTransactionsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null)
  const detailPanelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!selectedOrder) return
    financeScrollToPanel(detailPanelRef.current)
  }, [selectedOrder])

  useEffect(() => {
    const nextQuery = search.trim()
    if (nextQuery === query) return
    const timer = window.setTimeout(() => {
      setQuery(nextQuery)
      setPage(1)
      setSelectedOrder(null)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, query])

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  const listQuery = useApiQuery<PageResult<AdminOrder>>(`/admin/orders?${params.toString()}`)
  const detailQuery = useApiQuery<AdminOrderDetail>(
    selectedOrder ? `/admin/orders/${selectedOrder.id}` : null,
  )

  if (!hasPermission(user, 'order.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const orders = list?.items ?? []
  const pagination = list?.pagination
  const detail = detailQuery.data
  const initialLoading = listQuery.loading && !list
  const reloading = listQuery.loading && Boolean(list)
  const hasFilters = Boolean(status || query || from || to || search)

  const closeDetail = () => setSelectedOrder(null)

  const openOrder = (order: AdminOrder) => {
    const alreadyOpen = selectedOrder?.id === order.id
    setSelectedOrder(order)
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
    setSelectedOrder(null)
  }

  const changeStatus = (nextStatus: string) => {
    setStatus(nextStatus)
    setPage(1)
    setSelectedOrder(null)
  }

  const changeDate = (setter: (value: string) => void) => (value: string) => {
    setter(value)
    setPage(1)
    setSelectedOrder(null)
  }

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    setSelectedOrder(null)
  }

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Transaction"
        description="Pantau seluruh transaksi customer, metode pembayaran, dan status order lintas event."
      />

      <section className={eoPanelClass}>
        <div className={financeToolbarClass}>
          <div className={financeSearchClass}>
            <SearchIcon className={financeSearchIconClass} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari kode order, nama, atau email pembeli"
              aria-label="Cari transaksi"
              className={financeSearchInputClass}
            />
          </div>
          <div className={financeToolbarRightClass}>
            <WorkspaceSelect
              value={status}
              options={statusOptions}
              onChange={changeStatus}
              ariaLabel="Filter status transaksi"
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
            Memuat ulang daftar transaksi...
          </p>
        )}

        {initialLoading && <OrganizerPanelLoading message="Memuat daftar transaksi..." />}

        {!initialLoading && !listQuery.error && orders.length === 0 && (
          <OrganizerEmptyState
            title="Tidak ada transaksi"
            description="Belum ada transaksi yang cocok dengan filter ini."
          />
        )}

        {!initialLoading && !listQuery.error && orders.length > 0 && (
          <>
            <div className={eoTableWrapClass}>
              <table className={eoTableClass}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Event</th>
                    <th>Pembeli</th>
                    <th>Metode</th>
                    <th>Nominal</th>
                    <th>Status</th>
                    <th>Waktu</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const payment = order.payments[0]
                    return (
                      <tr key={order.id}>
                        <td>
                          <strong className={eoCellStrongClass}>{order.orderCode}</strong>
                        </td>
                        <td>{order.event.title}</td>
                        <td>
                          {order.buyerName}
                          <small className={eoCellSubClass}>{order.buyerEmail}</small>
                        </td>
                        <td>
                          {payment?.paymentType ?? '-'}
                          {payment && <small className={eoCellSubClass}>{statusLabel(payment.status)}</small>}
                        </td>
                        <td>{formatCurrency(order.totalAmount)}</td>
                        <td>
                          <StatusPill status={order.status} />
                        </td>
                        <td>{formatDate(order.createdAt)}</td>
                        <td>
                          <button
                            type="button"
                            className={eoTextLinkClass}
                            aria-pressed={selectedOrder?.id === order.id}
                            onClick={() => openOrder(order)}
                          >
                            {selectedOrder?.id === order.id ? (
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
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className={eoCardListClass}>
              {orders.map((order) => {
                const payment = order.payments[0]
                return (
                  <article key={order.id} className={eoCardClass}>
                    <div className="flex items-start justify-between gap-3">
                      <div className={eoCardTitleClass}>
                        <strong>{order.event.title}</strong>
                        <span>{order.orderCode}</span>
                        <span>{order.buyerName}</span>
                      </div>
                      <StatusPill status={order.status} />
                    </div>
                    <div className={eoCardMetaClass}>
                      <span>{order.buyerEmail}</span>
                      <span>·</span>
                      <span>{payment?.paymentType ?? '-'}</span>
                    </div>
                    <div className={eoCardFootClass}>
                      <span>{formatDate(order.createdAt)}</span>
                      <strong className="text-xs font-semibold text-brand-navy">
                        {formatCurrency(order.totalAmount)}
                      </strong>
                    </div>
                    <button
                      type="button"
                      className={`${eoButtonSecondary} w-full`}
                      aria-pressed={selectedOrder?.id === order.id}
                      onClick={() => openOrder(order)}
                    >
                      {selectedOrder?.id === order.id ? (
                        'Sedang dibuka'
                      ) : (
                        <>
                          <span>Lihat detail</span>
                          <ArrowRightIcon />
                        </>
                      )}
                    </button>
                  </article>
                )
              })}
            </div>

            {pagination && (
              <div className={financePaginationClass}>
                <span>
                  Menampilkan {(pagination.page - 1) * PAGE_SIZE + 1}-
                  {Math.min(pagination.page * PAGE_SIZE, pagination.total)} dari{' '}
                  {pagination.total.toLocaleString('id-ID')} transaksi
                </span>
                <WorkspacePagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  ariaLabel="Navigasi halaman transaksi"
                  onPage={changePage}
                />
              </div>
            )}
          </>
        )}
      </section>

      {selectedOrder && (
        <section ref={detailPanelRef} className={eoPanelClass}>
          <div className={eoPanelHeadClass}>
            <div>
              <h2 className={eoPanelTitleClass}>{detail?.orderCode ?? selectedOrder.orderCode}</h2>
              <p className={eoPanelDescClass}>
                {detail?.event.title ?? selectedOrder.event.title} -{' '}
                {detail?.event.venueName ?? 'Detail order'}
              </p>
            </div>
            <div className={financeDetailHeadActionsClass}>
              <StatusPill status={detail?.status ?? selectedOrder.status} />
              <button type="button" className={eoButtonSecondary} onClick={closeDetail}>
                Tutup
              </button>
            </div>
          </div>

          {detailQuery.loading && <OrganizerPanelLoading message="Memuat detail transaksi..." />}

          {!detailQuery.loading && detailQuery.error && (
            <div className={financeErrorWrapClass}>
              <OrganizerErrorState message={detailQuery.error} onRetry={detailQuery.reload} />
            </div>
          )}

          {!detailQuery.loading && !detailQuery.error && detail && (
            <div className={eoPanelBodyClass}>
              <section className="grid gap-3">
                <h3 className={financeDetailSectionTitleClass}>Informasi order</h3>
                <OrganizerDetailGrid>
                  <OrganizerDetailItem label="Pembeli">{detail.buyerName}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Email">{detail.buyerEmail}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Telepon">{detail.buyerPhone ?? '-'}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Event">{detail.event.title}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Lokasi">{detail.event.venueName}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Mulai event">{formatDate(detail.event.startAt)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Dibuat">{formatDate(detail.createdAt)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Dibayar">
                    {detail.paidAt ? formatDate(detail.paidAt) : 'Belum'}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Kedaluwarsa">
                    {detail.expiresAt ? formatDate(detail.expiresAt) : '-'}
                  </OrganizerDetailItem>
                </OrganizerDetailGrid>
              </section>

              <section className={financeDetailSectionClass}>
                <h3 className={financeDetailSectionTitleClass}>Rincian pembayaran</h3>
                <OrganizerDetailGrid>
                  <OrganizerDetailItem label="Subtotal">{formatCurrency(detail.subtotal)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Diskon">{formatCurrency(detail.discountAmount)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Biaya layanan">{formatCurrency(detail.serviceFeeAmount)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Pajak lokal">{formatCurrency(detail.localTaxAmount)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Perlindungan">{formatCurrency(detail.protectionAmount)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Total bayar">{formatCurrency(detail.totalAmount)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Komisi platform">{formatCurrency(detail.commissionAmount)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Biaya gateway">{formatCurrency(detail.gatewayFeeAmount)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Bagian organizer">{formatCurrency(detail.organizerNetAmount)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Refund">{formatCurrency(detail.refundedAmount)}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Poin dipakai">{detail.pointsUsed.toLocaleString('id-ID')}</OrganizerDetailItem>
                  <OrganizerDetailItem label="Poin didapat">{detail.pointsEarned.toLocaleString('id-ID')}</OrganizerDetailItem>
                </OrganizerDetailGrid>
              </section>

              <section className={financeDetailSectionClass}>
                <h3 className={financeDetailSectionTitleClass}>Item tiket</h3>
                {detail.items.length === 0 ? (
                  <p className={eoHintClass}>Tidak ada item tiket.</p>
                ) : (
                  <>
                    <div className={financeNestedTableWrapClass}>
                      <table className={eoTableClass}>
                        <thead>
                          <tr>
                            <th>Kategori</th>
                            <th>Jumlah</th>
                            <th>Harga satuan</th>
                            <th>Subtotal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.items.map((item) => (
                            <tr key={item.id}>
                              <td>{item.ticketCategory.name}</td>
                              <td>{item.quantity}</td>
                              <td>{formatCurrency(item.unitPrice)}</td>
                              <td>{formatCurrency(item.subtotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className={financeNestedCardListClass}>
                      {detail.items.map((item) => (
                        <article key={item.id} className={eoCardClass}>
                          <div className={eoCardTitleClass}>
                            <strong>{item.ticketCategory.name}</strong>
                            <span>{item.quantity} tiket</span>
                          </div>
                          <div className={eoCardFootClass}>
                            <span>{formatCurrency(item.unitPrice)} / tiket</span>
                            <strong className="text-xs font-semibold text-brand-navy">
                              {formatCurrency(item.subtotal)}
                            </strong>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>

              <section className={financeDetailSectionClass}>
                <h3 className={financeDetailSectionTitleClass}>Pembayaran</h3>
                {detail.payments.length === 0 ? (
                  <p className={eoHintClass}>Belum ada percobaan pembayaran.</p>
                ) : (
                  <>
                    <div className={financeNestedTableWrapClass}>
                      <table className={eoTableClass}>
                        <thead>
                          <tr>
                            <th>Midtrans order</th>
                            <th>Transaction ID</th>
                            <th>Metode</th>
                            <th>Nominal</th>
                            <th>Refund</th>
                            <th>Status</th>
                            <th>Dibayar</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.payments.map((payment) => (
                            <tr key={payment.id}>
                              <td>
                                <strong className={eoCellStrongClass}>
                                  <code>{payment.midtransOrderId}</code>
                                </strong>
                                <small className={eoCellSubClass}>{payment.provider}</small>
                              </td>
                              <td>{payment.transactionId ?? '-'}</td>
                              <td>{payment.paymentType ?? '-'}</td>
                              <td>{formatCurrency(payment.grossAmount)}</td>
                              <td>{formatCurrency(payment.refundedAmount)}</td>
                              <td>
                                <StatusPill status={payment.status} />
                              </td>
                              <td>{payment.paidAt ? formatDate(payment.paidAt) : '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className={financeNestedCardListClass}>
                      {detail.payments.map((payment) => (
                        <article key={payment.id} className={eoCardClass}>
                          <div className="flex items-start justify-between gap-3">
                            <div className={eoCardTitleClass}>
                              <strong>{payment.midtransOrderId}</strong>
                              <span>{payment.provider}</span>
                              <span>{payment.paymentType ?? '-'}</span>
                            </div>
                            <StatusPill status={payment.status} />
                          </div>
                          <div className={eoCardMetaClass}>
                            <span>Refund {formatCurrency(payment.refundedAmount)}</span>
                          </div>
                          <div className={eoCardFootClass}>
                            <span>{payment.paidAt ? formatDate(payment.paidAt) : 'Belum dibayar'}</span>
                            <strong className="text-xs font-semibold text-brand-navy">
                              {formatCurrency(payment.grossAmount)}
                            </strong>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>

              <section className={financeDetailSectionClass}>
                <h3 className={financeDetailSectionTitleClass}>Tiket</h3>
                {detail.tickets.length === 0 ? (
                  <p className={eoHintClass}>Belum ada tiket yang diterbitkan.</p>
                ) : (
                  <>
                    <div className={financeNestedTableWrapClass}>
                      <table className={eoTableClass}>
                        <thead>
                          <tr>
                            <th>Kode tiket</th>
                            <th>Kategori</th>
                            <th>Pemegang</th>
                            <th>Status</th>
                            <th>Dipakai</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.tickets.map((ticket) => (
                            <tr key={ticket.ticketCode}>
                              <td>
                                <strong className={eoCellStrongClass}>
                                  <code>{ticket.ticketCode}</code>
                                </strong>
                              </td>
                              <td>{ticket.ticketCategory.name}</td>
                              <td>{ticket.holderName}</td>
                              <td>
                                <StatusPill status={ticket.status} />
                              </td>
                              <td>{ticket.usedAt ? formatDate(ticket.usedAt) : '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className={financeNestedCardListClass}>
                      {detail.tickets.map((ticket) => (
                        <article key={ticket.ticketCode} className={eoCardClass}>
                          <div className="flex items-start justify-between gap-3">
                            <div className={eoCardTitleClass}>
                              <strong>{ticket.ticketCode}</strong>
                              <span>{ticket.ticketCategory.name}</span>
                              <span>{ticket.holderName}</span>
                            </div>
                            <StatusPill status={ticket.status} />
                          </div>
                          <div className={eoCardFootClass}>
                            <span>Dipakai {ticket.usedAt ? formatDate(ticket.usedAt) : '-'}</span>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>

              {detail.emailLogs.length > 0 && (
                <section className={financeDetailSectionClass}>
                  <h3 className={financeDetailSectionTitleClass}>Riwayat email</h3>
                  <div className={financeNestedTableWrapClass}>
                    <table className={eoTableClass}>
                      <thead>
                        <tr>
                          <th>Waktu</th>
                          <th>Tujuan</th>
                          <th>Subjek</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.emailLogs.map((email) => (
                          <tr key={email.id}>
                            <td>{formatDate(email.createdAt)}</td>
                            <td>{email.toEmail}</td>
                            <td>{email.subject}</td>
                            <td>
                              <StatusPill status={email.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className={financeNestedCardListClass}>
                    {detail.emailLogs.map((email) => (
                      <article key={email.id} className={eoCardClass}>
                        <div className="flex items-start justify-between gap-3">
                          <div className={eoCardTitleClass}>
                            <strong>{email.subject}</strong>
                            <span>{email.toEmail}</span>
                          </div>
                          <StatusPill status={email.status} />
                        </div>
                        <div className={eoCardFootClass}>
                          <span>{formatDate(email.createdAt)}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
