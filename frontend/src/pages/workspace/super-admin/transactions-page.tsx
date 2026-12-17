import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { DataState, DetailGrid, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminOrder, AdminOrderDetail, PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, statusLabel } from '../../../features/workspace/workspace-api'
import {
  SaCard,
  SaCardHead,
  SaField,
  SaFilters,
  SaPagination,
  saButtonPrimary,
  saButtonQuiet,
  saCellStrongClass,
  saFieldGrowClass,
  saFilterActionsClass,
  saTableClass,
  saTableLinkClass,
  saTableWrapClass,
} from './shared'

const statusFilters = ['PENDING', 'PAID', 'EXPIRED', 'FAILED', 'CANCELLED', 'REFUNDED']

const detailHeadClass =
  'flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch'
const detailHeadActionsClass =
  'flex flex-none items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>*]:w-full'
const sectionTitleClass = 'my-[1em] text-[1.17em] font-bold'

export function SuperAdminTransactionsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [applied, setApplied] = useState({ status: '', q: '', from: '', to: '' })
  const [page, setPage] = useState(1)
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null)

  const params = new URLSearchParams({ page: String(page), limit: '10' })
  if (applied.status) params.set('status', applied.status)
  if (applied.q) params.set('q', applied.q)
  if (applied.from) params.set('from', applied.from)
  if (applied.to) params.set('to', applied.to)
  const listQuery = useApiQuery<PageResult<AdminOrder>>(`/admin/orders?${params.toString()}`)
  const detailQuery = useApiQuery<AdminOrderDetail>(
    selectedOrder ? `/admin/orders/${selectedOrder.id}` : null,
  )

  if (!hasPermission(user, 'order.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const orders = list?.items ?? []
  const detail = detailQuery.data

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setApplied({ status, q: search.trim(), from, to })
    setPage(1)
  }

  const resetFilters = () => {
    setStatus('')
    setSearch('')
    setFrom('')
    setTo('')
    setApplied({ status: '', q: '', from: '', to: '' })
    setPage(1)
  }

  const openOrder = (order: AdminOrder) => {
    setSelectedOrder(order)
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="TRANSAKSI"
        title="Transaction"
        description="Pantau seluruh transaksi customer, metode pembayaran, dan status order lintas event."
      />

      <SaCard>
        <SaCardHead
          title="Semua transaksi"
          description={list ? `${list.pagination.total.toLocaleString('id-ID')} transaksi sesuai filter.` : 'Riwayat transaksi seluruh event.'}
        />
        <SaFilters onSubmit={applyFilters} label="Filter transaksi">
          <SaField label="Status order">
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Semua status</option>
              {statusFilters.map((option) => (
                <option key={option} value={option}>
                  {statusLabel(option)}
                </option>
              ))}
            </select>
          </SaField>
          <SaField label="Cari" className={saFieldGrowClass}>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Kode order, nama, atau email pembeli"
            />
          </SaField>
          <SaField label="Dari tanggal">
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </SaField>
          <SaField label="Sampai tanggal">
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </SaField>
          <div className={saFilterActionsClass}>
            <button type="submit" className={saButtonPrimary}>
              Terapkan
            </button>
            {(applied.status || applied.q || applied.from || applied.to) && (
              <button type="button" className={saButtonQuiet} onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </SaFilters>

        <DataState
          loading={listQuery.loading}
          error={listQuery.error}
          empty={orders.length === 0}
          emptyText="Tidak ada transaksi pada filter ini."
        >
          <div className={saTableWrapClass}>
            <table className={saTableClass}>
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
                      <td data-label="Order">
                        <strong className={saCellStrongClass}>{order.orderCode}</strong>
                      </td>
                      <td data-label="Event">{order.event.title}</td>
                      <td data-label="Pembeli">
                        {order.buyerName}
                        <small>{order.buyerEmail}</small>
                      </td>
                      <td data-label="Metode">
                        {payment?.paymentType ?? '-'}
                        {payment && <small>{statusLabel(payment.status)}</small>}
                      </td>
                      <td data-label="Nominal">{formatCurrency(order.totalAmount)}</td>
                      <td data-label="Status">
                        <StatusPill status={order.status} />
                      </td>
                      <td data-label="Waktu">{formatDate(order.createdAt)}</td>
                      <td data-label="Aksi">
                        <button type="button" className={saTableLinkClass} onClick={() => openOrder(order)}>
                          Detail
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </DataState>

        {orders.length > 0 && list && (
          <SaPagination
            page={list.pagination.page}
            totalPages={list.pagination.totalPages}
            total={list.pagination.total}
            onPage={setPage}
          />
        )}
      </SaCard>

      {selectedOrder && (
        <SaCard>
          <div className={detailHeadClass}>
            <div>
              <span>DETAIL TRANSAKSI</span>
              <h2 className="mx-0 my-1 text-[17px] font-bold text-brand-navy">
                {detail?.orderCode ?? selectedOrder.orderCode}
              </h2>
              <p className="m-0 text-xs text-subtle">
                {(detail?.event.title ?? selectedOrder.event.title)} ·{' '}
                {detail?.event.venueName ?? 'Detail order'}
              </p>
            </div>
            <div className={detailHeadActionsClass}>
              <StatusPill status={detail?.status ?? selectedOrder.status} />
              <button
                type="button"
                className={saButtonQuiet}
                onClick={() => setSelectedOrder(null)}
              >
                Tutup
              </button>
            </div>
          </div>

          <DataState loading={detailQuery.loading} error={detailQuery.error} empty={!detail}>
            {detail && (
              <div>
                <div>
                  <h3 className={sectionTitleClass}>Informasi order</h3>
                  <DetailGrid>
                    <div><span>Pembeli</span><strong>{detail.buyerName}</strong></div>
                    <div><span>Email</span><strong>{detail.buyerEmail}</strong></div>
                    <div><span>Telepon</span><strong>{detail.buyerPhone ?? '-'}</strong></div>
                    <div><span>Event</span><strong>{detail.event.title}</strong></div>
                    <div><span>Lokasi</span><strong>{detail.event.venueName}</strong></div>
                    <div><span>Mulai event</span><strong>{formatDate(detail.event.startAt)}</strong></div>
                    <div><span>Dibuat</span><strong>{formatDate(detail.createdAt)}</strong></div>
                    <div><span>Dibayar</span><strong>{detail.paidAt ? formatDate(detail.paidAt) : 'Belum'}</strong></div>
                    <div><span>Kedaluwarsa</span><strong>{detail.expiresAt ? formatDate(detail.expiresAt) : '-'}</strong></div>
                  </DetailGrid>
                </div>

                <div>
                  <h3 className={sectionTitleClass}>Rincian pembayaran</h3>
                  <DetailGrid>
                    <div><span>Subtotal</span><strong>{formatCurrency(detail.subtotal)}</strong></div>
                    <div><span>Diskon</span><strong>{formatCurrency(detail.discountAmount)}</strong></div>
                    <div><span>Biaya layanan</span><strong>{formatCurrency(detail.serviceFeeAmount)}</strong></div>
                    <div><span>Pajak lokal</span><strong>{formatCurrency(detail.localTaxAmount)}</strong></div>
                    <div><span>Perlindungan</span><strong>{formatCurrency(detail.protectionAmount)}</strong></div>
                    <div><span>Total bayar</span><strong>{formatCurrency(detail.totalAmount)}</strong></div>
                    <div><span>Komisi platform</span><strong>{formatCurrency(detail.commissionAmount)}</strong></div>
                    <div><span>Biaya gateway</span><strong>{formatCurrency(detail.gatewayFeeAmount)}</strong></div>
                    <div><span>Bagian organizer</span><strong>{formatCurrency(detail.organizerNetAmount)}</strong></div>
                    <div><span>Refund</span><strong>{formatCurrency(detail.refundedAmount)}</strong></div>
                    <div><span>Poin dipakai</span><strong>{detail.pointsUsed.toLocaleString('id-ID')}</strong></div>
                    <div><span>Poin didapat</span><strong>{detail.pointsEarned.toLocaleString('id-ID')}</strong></div>
                  </DetailGrid>
                </div>

                <div>
                  <h3 className={sectionTitleClass}>Item tiket</h3>
                  <div className={saTableWrapClass}>
                    <table className={saTableClass}>
                      <thead>
                        <tr><th>Kategori</th><th>Jumlah</th><th>Harga satuan</th><th>Subtotal</th></tr>
                      </thead>
                      <tbody>
                        {detail.items.map((item) => (
                          <tr key={item.id}>
                            <td data-label="Kategori">{item.ticketCategory.name}</td>
                            <td data-label="Jumlah">{item.quantity}</td>
                            <td data-label="Harga satuan">{formatCurrency(item.unitPrice)}</td>
                            <td data-label="Subtotal">{formatCurrency(item.subtotal)}</td>
                          </tr>
                        ))}
                        {detail.items.length === 0 && (
                          <tr><td colSpan={4}>Tidak ada item tiket.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className={sectionTitleClass}>Pembayaran</h3>
                  <div className={saTableWrapClass}>
                    <table className={saTableClass}>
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
                            <td data-label="Midtrans order">
                              <code>{payment.midtransOrderId}</code>
                              <small>{payment.provider}</small>
                            </td>
                            <td data-label="Transaction ID">{payment.transactionId ?? '-'}</td>
                            <td data-label="Metode">{payment.paymentType ?? '-'}</td>
                            <td data-label="Nominal">{formatCurrency(payment.grossAmount)}</td>
                            <td data-label="Refund">{formatCurrency(payment.refundedAmount)}</td>
                            <td data-label="Status"><StatusPill status={payment.status} /></td>
                            <td data-label="Dibayar">{payment.paidAt ? formatDate(payment.paidAt) : '-'}</td>
                          </tr>
                        ))}
                        {detail.payments.length === 0 && (
                          <tr><td colSpan={7}>Belum ada percobaan pembayaran.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className={sectionTitleClass}>Tiket</h3>
                  <div className={saTableWrapClass}>
                    <table className={saTableClass}>
                      <thead>
                        <tr><th>Kode tiket</th><th>Kategori</th><th>Pemegang</th><th>Status</th><th>Dipakai</th></tr>
                      </thead>
                      <tbody>
                        {detail.tickets.map((ticket) => (
                          <tr key={ticket.ticketCode}>
                            <td data-label="Kode tiket"><code>{ticket.ticketCode}</code></td>
                            <td data-label="Kategori">{ticket.ticketCategory.name}</td>
                            <td data-label="Pemegang">{ticket.holderName}</td>
                            <td data-label="Status"><StatusPill status={ticket.status} /></td>
                            <td data-label="Dipakai">{ticket.usedAt ? formatDate(ticket.usedAt) : '-'}</td>
                          </tr>
                        ))}
                        {detail.tickets.length === 0 && (
                          <tr><td colSpan={5}>Belum ada tiket yang diterbitkan.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {detail.emailLogs.length > 0 && (
                  <div>
                    <h3 className={sectionTitleClass}>Riwayat email</h3>
                    <div className={saTableWrapClass}>
                      <table className={saTableClass}>
                        <thead>
                          <tr><th>Waktu</th><th>Tujuan</th><th>Subjek</th><th>Status</th></tr>
                        </thead>
                        <tbody>
                          {detail.emailLogs.map((email) => (
                            <tr key={email.id}>
                              <td data-label="Waktu">{formatDate(email.createdAt)}</td>
                              <td data-label="Tujuan">{email.toEmail}</td>
                              <td data-label="Subjek">{email.subject}</td>
                              <td data-label="Status"><StatusPill status={email.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </DataState>
        </SaCard>
      )}
    </WorkspacePage>
  )
}
