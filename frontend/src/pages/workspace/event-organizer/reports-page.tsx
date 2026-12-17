import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { DataState, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { FinanceSummary, PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate } from '../../../features/workspace/workspace-api'
import type { ManagedEvent } from '../events/event-types'

type ManagerOrder = {
  id: string
  orderCode: string
  buyerName: string
  buyerEmail: string
  totalAmount: number
  status: string
  createdAt: string
  event: { id: string; title: string }
}

export function ManagerReportsPage() {
  const { user } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<'sales' | 'finance'>(
    location.pathname.endsWith('/financial-reports') ? 'finance' : 'sales',
  )
  const eventsQuery = useApiQuery<ManagedEvent[]>('/manage/events')
  const ordersQuery = useApiQuery<PageResult<ManagerOrder>>('/manage/events/orders?limit=100')
  const financeQuery = useApiQuery<FinanceSummary>('/manage/finance/summary')

  if (!hasPermission(user, 'report.view_event') && !hasPermission(user, 'finance.view_own')) {
    return <Navigate to="/workspace" replace />
  }

  const events = eventsQuery.data ?? []
  const orders = ordersQuery.data?.items ?? []
  const paidOrders = orders.filter((order) => order.status === 'PAID')
  const grossSales = paidOrders.reduce((sum, order) => sum + order.totalAmount, 0)
  const finance = financeQuery.data
  const totals = finance?.totals ?? {}
  const commission = -(totals.COMMISSION ?? 0)
  const gatewayFee = -(totals.GATEWAY_FEE ?? 0)
  const refunds = -(totals.REFUND ?? 0)

  const downloadSales = () => {
    const header = ['Order', 'Event', 'Pembeli', 'Email', 'Nominal', 'Status', 'Waktu']
    const rows = orders.map((order) => [
      order.orderCode,
      order.event.title,
      order.buyerName,
      order.buyerEmail,
      String(order.totalAmount),
      order.status,
      order.createdAt,
    ])
    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(','))
      .join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'laporan-penjualan-event.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="LAPORAN"
        title={mode === 'sales' ? 'Sales Reports' : 'Financial Reports'}
        description={
          mode === 'sales'
            ? 'Laporan penjualan tiket untuk event milik organizer Anda.'
            : 'Ringkasan pendapatan kotor, komisi, biaya gateway, refund, dan saldo bersih.'
        }
        aside={
          <div className="em-tabs" role="tablist" aria-label="Jenis laporan">
            <button type="button" role="tab" aria-selected={mode === 'sales'} className={mode === 'sales' ? 'is-active' : ''} onClick={() => setMode('sales')}>Penjualan</button>
            <button type="button" role="tab" aria-selected={mode === 'finance'} className={mode === 'finance' ? 'is-active' : ''} onClick={() => setMode('finance')}>Keuangan</button>
          </div>
        }
      />

      <DataState loading={eventsQuery.loading || ordersQuery.loading || financeQuery.loading} error={eventsQuery.error || ordersQuery.error || financeQuery.error}>
        {mode === 'sales' ? (
          <>
            <div className="em-stats em-stats-three">
              <article className="em-stat"><span>Total event</span><strong>{events.length}</strong><small>Seluruh event organizer</small></article>
              <article className="em-stat"><span>Order lunas</span><strong>{paidOrders.length}</strong><small>Dari data pemesanan terbaru</small></article>
              <article className="em-stat"><span>Penjualan lunas</span><strong>{formatCurrency(grossSales)}</strong><small>Order berstatus PAID</small></article>
            </div>
            <section className="em-card">
              <div className="em-card-head">
                <div><h2>Penjualan per order</h2><p>{orders.length} order tersedia pada laporan detail.</p></div>
                <button type="button" className="em-btn em-btn-outline" onClick={downloadSales} disabled={orders.length === 0}>Unduh CSV</button>
              </div>
              {orders.length > 0 ? (
                <div className="em-table-wrap">
                  <table className="em-table">
                    <thead><tr><th>Order</th><th>Event</th><th>Pembeli</th><th>Nominal</th><th>Status</th><th>Waktu</th></tr></thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id}>
                          <td data-label="Order"><strong>{order.orderCode}</strong></td>
                          <td data-label="Event">{order.event.title}</td>
                          <td data-label="Pembeli"><strong>{order.buyerName}</strong><small>{order.buyerEmail}</small></td>
                          <td data-label="Nominal">{formatCurrency(order.totalAmount)}</td>
                          <td data-label="Status">{order.status}</td>
                          <td data-label="Waktu">{formatDate(order.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="em-empty">Belum ada order pada event organizer.</p>}
            </section>
          </>
        ) : (
          <>
            <div className="em-stats em-stats-five">
              <article className="em-stat"><span>Penjualan kotor</span><strong>{formatCurrency(totals.SALE ?? 0)}</strong></article>
              <article className="em-stat"><span>Komisi platform</span><strong>{formatCurrency(commission)}</strong></article>
              <article className="em-stat"><span>Biaya gateway</span><strong>{formatCurrency(gatewayFee)}</strong></article>
              <article className="em-stat"><span>Refund</span><strong>{formatCurrency(refunds)}</strong></article>
              <article className="em-stat em-stat-accent"><span>Saldo tersedia</span><strong>{formatCurrency(finance?.balance ?? 0)}</strong></article>
            </div>
            <section className="em-card">
              <div className="em-card-head"><div><h2>Rincian keuangan</h2><p>Nilai dihitung dari ledger organizer, bukan dari seluruh platform.</p></div></div>
              <div className="em-finance-list">
                {[
                  ['Penjualan', totals.SALE ?? 0],
                  ['Komisi platform', commission],
                  ['Biaya gateway', gatewayFee],
                  ['Refund', refunds],
                  ['Pencairan', -(totals.PAYOUT ?? 0)],
                ].map(([label, value]) => (
                  <div key={String(label)}><span>{label}</span><strong>{formatCurrency(Number(value))}</strong></div>
                ))}
              </div>
            </section>
          </>
        )}
      </DataState>
    </WorkspacePage>
  )
}
