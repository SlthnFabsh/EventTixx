import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { DataState, DetailGrid, DetailItem, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminPayment, AdminPaymentList } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, statusLabel } from '../../../features/workspace/workspace-api'
import {
  SaCard,
  SaCardHead,
  SaField,
  SaFilters,
  SaPagination,
  SaStatCard,
  saButtonOutline,
  saButtonPrimary,
  saButtonQuiet,
  saCellStrongClass,
  saFieldGrowClass,
  saFilterActionsClass,
  saFormHintClass,
  saTableClass,
  saTableLinkClass,
  saTableWrapClass,
} from './shared'

const paymentStatuses = ['PENDING', 'SETTLEMENT', 'DENIED', 'EXPIRED', 'CANCELLED', 'FAILED', 'REFUNDED']

const statsGridClass =
  'grid grid-cols-4 gap-[14px] [@media(max-width:1100px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'
const detailHeadClass =
  'flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch'
const detailHeadActionsClass =
  'flex flex-none items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>*]:w-full'

export function SuperAdminPaymentsPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [applied, setApplied] = useState({ status: '', q: '', from: '', to: '' })
  const [page, setPage] = useState(1)
  const [selectedPayment, setSelectedPayment] = useState<AdminPayment | null>(null)

  const params = new URLSearchParams({ page: String(page), limit: '10' })
  if (applied.status) params.set('status', applied.status)
  if (applied.q) params.set('q', applied.q)
  if (applied.from) params.set('from', applied.from)
  if (applied.to) params.set('to', applied.to)
  const listQuery = useApiQuery<AdminPaymentList>(`/admin/payments?${params.toString()}`)

  if (!hasPermission(user, 'order.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const payments = list?.items ?? []
  const summary = list?.summary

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

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="PEMBAYARAN"
        title="Payment Management"
        description="Pantau transaksi pembayaran dan status gateway. Status diperbarui otomatis oleh webhook, bukan diubah manual."
        aside={
          <Link to="/workspace/settings#payment-gateway" className={saButtonOutline}>
            Lihat konfigurasi gateway
          </Link>
        }
      />

      <div className={statsGridClass}>
        <SaStatCard
          label="Total Pembayaran"
          value={summary ? summary.totalPayments.toLocaleString('id-ID') : '-'}
          hint="Semua percobaan pembayaran"
          tone="blue"
        />
        <SaStatCard
          label="Nilai Transaksi"
          value={summary ? formatCurrency(summary.totalGrossAmount) : '-'}
          hint="Akumulasi nilai pembayaran"
          tone="green"
        />
        <SaStatCard
          label="Berhasil Settlement"
          value={summary ? formatCurrency(summary.settledAmount) : '-'}
          hint={summary ? `${(summary.statusCounts.SETTLEMENT ?? 0).toLocaleString('id-ID')} pembayaran berhasil` : 'Menunggu data'}
          tone="green"
        />
        <SaStatCard
          label="Total Direfund"
          value={summary ? formatCurrency(summary.refundedAmount) : '-'}
          hint={summary ? `${(summary.statusCounts.REFUNDED ?? 0).toLocaleString('id-ID')} pembayaran direfund` : 'Menunggu data'}
          tone="amber"
        />
      </div>

      <SaCard>
        <SaCardHead
          title="Monitor pembayaran"
          description={list ? `${list.pagination.total.toLocaleString('id-ID')} pembayaran sesuai filter.` : 'Riwayat pembayaran seluruh event.'}
        />
        <SaFilters onSubmit={applyFilters} label="Filter pembayaran">
          <SaField label="Status pembayaran">
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Semua status</option>
              {paymentStatuses.map((option) => (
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
              placeholder="Kode order, Midtrans order, nama, atau email"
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
          empty={payments.length === 0}
          emptyText="Tidak ada pembayaran pada filter ini."
        >
          <div className={saTableWrapClass}>
            <table className={saTableClass}>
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
                    <td data-label="Pembayaran">
                      <strong className={saCellStrongClass}><code>{payment.midtransOrderId}</code></strong>
                      <small>{payment.provider}</small>
                    </td>
                    <td data-label="Order">
                      {payment.order.orderCode}
                      <small>{payment.order.buyerName}</small>
                    </td>
                    <td data-label="Event">{payment.order.event.title}</td>
                    <td data-label="Metode">{payment.paymentType ?? '-'}</td>
                    <td data-label="Nominal">
                      {formatCurrency(payment.grossAmount)}
                      {payment.refundedAmount > 0 && (
                        <small>Refund {formatCurrency(payment.refundedAmount)}</small>
                      )}
                    </td>
                    <td data-label="Status">
                      <StatusPill status={payment.status} />
                    </td>
                    <td data-label="Waktu">{formatDate(payment.createdAt)}</td>
                    <td data-label="Aksi">
                      <button
                        type="button"
                        className={saTableLinkClass}
                        onClick={() => setSelectedPayment(payment)}
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataState>

        {payments.length > 0 && list && (
          <SaPagination
            page={list.pagination.page}
            totalPages={list.pagination.totalPages}
            total={list.pagination.total}
            onPage={setPage}
          />
        )}
      </SaCard>

      {selectedPayment && (
        <SaCard>
          <div className={detailHeadClass}>
            <div>
              <span>DETAIL PEMBAYARAN</span>
              <h2 className="mx-0 my-1 text-[17px] font-bold text-brand-navy">{selectedPayment.midtransOrderId}</h2>
              <p className="m-0 text-xs text-subtle">
                {selectedPayment.order.orderCode} · {selectedPayment.order.event.title}
              </p>
            </div>
            <div className={detailHeadActionsClass}>
              <StatusPill status={selectedPayment.status} />
              <button
                type="button"
                className={saButtonQuiet}
                onClick={() => setSelectedPayment(null)}
              >
                Tutup
              </button>
            </div>
          </div>

          <DetailGrid>
            <DetailItem label="Order">{selectedPayment.order.orderCode}</DetailItem>
            <DetailItem label="Pembeli">{selectedPayment.order.buyerName}</DetailItem>
            <DetailItem label="Email">{selectedPayment.order.buyerEmail}</DetailItem>
            <DetailItem label="Event">{selectedPayment.order.event.title}</DetailItem>
            <DetailItem label="Status order">{statusLabel(selectedPayment.order.status)}</DetailItem>
            <DetailItem label="Total order">{formatCurrency(selectedPayment.order.totalAmount)}</DetailItem>
            <DetailItem label="Provider">{selectedPayment.provider}</DetailItem>
            <DetailItem label="Metode">{selectedPayment.paymentType ?? '-'}</DetailItem>
            <DetailItem label="Transaction ID">{selectedPayment.transactionId ?? '-'}</DetailItem>
            <DetailItem label="Fraud status">{selectedPayment.fraudStatus ?? '-'}</DetailItem>
            <DetailItem label="Nominal">{formatCurrency(selectedPayment.grossAmount)}</DetailItem>
            <DetailItem label="Refund">{formatCurrency(selectedPayment.refundedAmount)}</DetailItem>
            <DetailItem label="Jumlah refund">{selectedPayment._count.refunds.toLocaleString('id-ID')}</DetailItem>
            <DetailItem label="Dibuat">{formatDate(selectedPayment.createdAt)}</DetailItem>
            <DetailItem label="Diperbarui">{formatDate(selectedPayment.updatedAt)}</DetailItem>
            <DetailItem label="Dibayar">{selectedPayment.paidAt ? formatDate(selectedPayment.paidAt) : '-'}</DetailItem>
          </DetailGrid>

          <p className={saFormHintClass}>
            Status pembayaran diperbarui otomatis oleh webhook Midtrans. Tidak ada aksi persetujuan atau penolakan manual di halaman ini.
          </p>
        </SaCard>
      )}
    </WorkspacePage>
  )
}
