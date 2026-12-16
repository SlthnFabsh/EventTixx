import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { DataState, DetailGrid, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminPayment, AdminPaymentList } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, statusLabel } from '../../../features/workspace/workspace-api'
import { SaCard, SaCardHead, SaField, SaFilters, SaPagination, SaStatCard } from './shared'

const paymentStatuses = ['PENDING', 'SETTLEMENT', 'DENIED', 'EXPIRED', 'CANCELLED', 'FAILED', 'REFUNDED']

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
          <Link to="/workspace/settings#payment-gateway" className="sa-btn sa-btn-outline">
            Lihat konfigurasi gateway
          </Link>
        }
      />

      <div className="sa-stats-grid">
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
          <SaField label="Cari" className="sa-field-grow">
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
          <div className="sa-filter-actions">
            <button type="submit" className="sa-btn sa-btn-primary">
              Terapkan
            </button>
            {(applied.status || applied.q || applied.from || applied.to) && (
              <button type="button" className="sa-btn sa-btn-quiet" onClick={resetFilters}>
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
          <div className="sa-table-wrap">
            <table className="sa-table">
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
                      <strong className="sa-cell-strong"><code>{payment.midtransOrderId}</code></strong>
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
                        className="sa-link-btn"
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
          <div className="sa-detail-head">
            <div>
              <span className="workspace-eyebrow">DETAIL PEMBAYARAN</span>
              <h2>{selectedPayment.midtransOrderId}</h2>
              <p>
                {selectedPayment.order.orderCode} · {selectedPayment.order.event.title}
              </p>
            </div>
            <div className="sa-detail-head-actions">
              <StatusPill status={selectedPayment.status} />
              <button
                type="button"
                className="sa-btn sa-btn-quiet"
                onClick={() => setSelectedPayment(null)}
              >
                Tutup
              </button>
            </div>
          </div>

          <DetailGrid>
            <div><span>Order</span><strong>{selectedPayment.order.orderCode}</strong></div>
            <div><span>Pembeli</span><strong>{selectedPayment.order.buyerName}</strong></div>
            <div><span>Email</span><strong>{selectedPayment.order.buyerEmail}</strong></div>
            <div><span>Event</span><strong>{selectedPayment.order.event.title}</strong></div>
            <div><span>Status order</span><strong>{statusLabel(selectedPayment.order.status)}</strong></div>
            <div><span>Total order</span><strong>{formatCurrency(selectedPayment.order.totalAmount)}</strong></div>
            <div><span>Provider</span><strong>{selectedPayment.provider}</strong></div>
            <div><span>Metode</span><strong>{selectedPayment.paymentType ?? '-'}</strong></div>
            <div><span>Transaction ID</span><strong>{selectedPayment.transactionId ?? '-'}</strong></div>
            <div><span>Fraud status</span><strong>{selectedPayment.fraudStatus ?? '-'}</strong></div>
            <div><span>Nominal</span><strong>{formatCurrency(selectedPayment.grossAmount)}</strong></div>
            <div><span>Refund</span><strong>{formatCurrency(selectedPayment.refundedAmount)}</strong></div>
            <div><span>Jumlah refund</span><strong>{selectedPayment._count.refunds.toLocaleString('id-ID')}</strong></div>
            <div><span>Dibuat</span><strong>{formatDate(selectedPayment.createdAt)}</strong></div>
            <div><span>Diperbarui</span><strong>{formatDate(selectedPayment.updatedAt)}</strong></div>
            <div><span>Dibayar</span><strong>{selectedPayment.paidAt ? formatDate(selectedPayment.paidAt) : '-'}</strong></div>
          </DetailGrid>

          <p className="sa-form-hint">
            Status pembayaran diperbarui otomatis oleh webhook Midtrans. Tidak ada aksi persetujuan atau penolakan manual di halaman ini.
          </p>
        </SaCard>
      )}
    </WorkspacePage>
  )
}
