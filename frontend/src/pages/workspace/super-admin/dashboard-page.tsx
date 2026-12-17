import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { DataState, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminDashboard, AdminPayoutSummary } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, statusLabel } from '../../../features/workspace/workspace-api'
import { SaCard, SaCardHead, SaStatCard, SaTrendChart, type SaTrendPoint } from './shared'

const orderStatusOrder = ['PAID', 'PENDING', 'EXPIRED', 'CANCELLED', 'FAILED', 'REFUNDED']

const formatChartDay = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
    new Date(`${value}T00:00:00`),
  )

export function SuperAdminDashboardPage() {
  const { user } = useAuth()
  const [chartMode, setChartMode] = useState<'revenue' | 'orders'>('revenue')
  const dashboardQuery = useApiQuery<AdminDashboard>('/admin/dashboard')
  const payoutSummaryQuery = useApiQuery<AdminPayoutSummary>(
    hasPermission(user, 'payout.approve') ? '/admin/payouts/summary' : null,
  )

  if (!hasPermission(user, 'report.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const dashboard = dashboardQuery.data
  const trend = dashboard?.revenueTrend ?? []
  const chartPoints: SaTrendPoint[] = trend.map((day) => ({
    id: day.date,
    label: formatChartDay(day.date),
    value: chartMode === 'revenue' ? day.revenue : day.orders,
    detail: chartMode === 'revenue' ? `${day.orders} order` : formatCurrency(day.revenue),
  }))
  const totalTrendRevenue = trend.reduce((sum, day) => sum + day.revenue, 0)
  const totalTrendOrders = trend.reduce((sum, day) => sum + day.orders, 0)
  const topEventMax = Math.max(...(dashboard?.topEvents.map((event) => event.ticketsSold) ?? [0]), 1)

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="SUPER ADMIN"
        title="Dashboard"
        description="Ringkasan penjualan tiket, transaksi, dan pekerjaan operasional platform."
        aside={
          <Link to="/workspace/reports" className="sa-btn sa-btn-outline">
            Lihat laporan
          </Link>
        }
      />

      <DataState
        loading={dashboardQuery.loading}
        error={dashboardQuery.error}
        empty={!dashboard}
        emptyText="Ringkasan dashboard belum tersedia."
      >
        {dashboard && (
          <>
            <div className="sa-stats-grid">
              <SaStatCard
                label="Total Pendapatan"
                value={formatCurrency(dashboard.totalRevenue)}
                hint="Dari order berstatus lunas"
                tone="green"
              />
              <SaStatCard
                label="Total Event"
                value={dashboard.totalEvents.toLocaleString('id-ID')}
                hint={`${dashboard.pendingEvents} event menunggu review`}
                tone="blue"
              />
              <SaStatCard
                label="Total Customer"
                value={dashboard.totalCustomers.toLocaleString('id-ID')}
                hint="Akun customer terdaftar"
                tone="blue"
              />
              <SaStatCard
                label="Total Tiket Terjual"
                value={dashboard.ticketsSold.toLocaleString('id-ID')}
                hint={`${dashboard.orderCounts.PAID ?? 0} order lunas`}
                tone="amber"
              />
            </div>

            <div className="sa-dashboard-grid">
              <div className="sa-dashboard-main">
                <SaCard className="sa-chart-card">
                  <SaCardHead
                    title="Analitik penjualan 30 hari terakhir"
                    description={
                      chartMode === 'revenue'
                        ? `Total pendapatan ${formatCurrency(totalTrendRevenue)} dari ${totalTrendOrders} order lunas.`
                        : `Total ${totalTrendOrders} order lunas dengan pendapatan ${formatCurrency(totalTrendRevenue)}.`
                    }
                    action={
                      <div className="sa-segment" role="group" aria-label="Pilih metrik grafik">
                        <button
                          type="button"
                          className={chartMode === 'revenue' ? 'is-active' : ''}
                          aria-pressed={chartMode === 'revenue'}
                          onClick={() => setChartMode('revenue')}
                        >
                          Pendapatan
                        </button>
                        <button
                          type="button"
                          className={chartMode === 'orders' ? 'is-active' : ''}
                          aria-pressed={chartMode === 'orders'}
                          onClick={() => setChartMode('orders')}
                        >
                          Order
                        </button>
                      </div>
                    }
                  />
                  <SaTrendChart
                    points={chartPoints}
                    ariaLabel={
                      chartMode === 'revenue'
                        ? 'Grafik pendapatan harian 30 hari terakhir'
                        : 'Grafik jumlah order lunas harian 30 hari terakhir'
                    }
                    formatValue={
                      chartMode === 'revenue'
                        ? formatCurrency
                        : (value) => `${value.toLocaleString('id-ID')} order`
                    }
                  />
                </SaCard>

                <SaCard>
                  <SaCardHead
                    title="Transaksi terbaru"
                    description="Order terbaru dari seluruh event."
                    action={
                      <Link to="/workspace/transactions" className="sa-text-link">
                        Lihat semua
                      </Link>
                    }
                  />
                  <div className="sa-table-wrap">
                    <table className="sa-table">
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Event</th>
                          <th>Pembeli</th>
                          <th>Metode</th>
                          <th>Nominal</th>
                          <th>Status</th>
                          <th>Waktu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.recentOrders.map((order) => (
                          <tr key={order.id}>
                            <td data-label="Order">
                              <strong className="sa-cell-strong">{order.orderCode}</strong>
                            </td>
                            <td data-label="Event">{order.event.title}</td>
                            <td data-label="Pembeli">
                              {order.buyerName}
                              <small>{order.buyerEmail}</small>
                            </td>
                            <td data-label="Metode">
                              {order.payments[0]?.paymentType ?? '-'}
                              {order.payments[0]?.provider && (
                                <small>{order.payments[0].provider}</small>
                              )}
                            </td>
                            <td data-label="Nominal">{formatCurrency(order.totalAmount)}</td>
                            <td data-label="Status">
                              <StatusPill status={order.status} />
                            </td>
                            <td data-label="Waktu">{formatDate(order.createdAt)}</td>
                          </tr>
                        ))}
                        {dashboard.recentOrders.length === 0 && (
                          <tr>
                            <td colSpan={7}>Belum ada transaksi.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </SaCard>
              </div>

              <aside className="sa-dashboard-side" aria-label="Ringkasan operasional">
                <SaCard>
                  <SaCardHead title="Perlu ditindaklanjuti" description="Antrean yang menunggu keputusan admin." />
                  <div className="sa-priority-list">
                    <Link to="/workspace/events" className="sa-priority-row">
                      <span>
                        <strong>Review event</strong>
                        <small>{dashboard.pendingEvents} event menunggu review</small>
                      </span>
                      <b className={dashboard.pendingEvents > 0 ? 'has-items' : ''}>
                        {dashboard.pendingEvents}
                      </b>
                    </Link>
                    <Link to="/workspace/settlements" className="sa-priority-row">
                      <span>
                        <strong>Settlement</strong>
                        <small>
                          {dashboard.pendingPayouts} menunggu review
                          {payoutSummaryQuery.error
                            ? ` · Dana ditahan gagal dimuat: ${payoutSummaryQuery.error}`
                            : payoutSummaryQuery.data
                              ? ` · ${formatCurrency(payoutSummaryQuery.data.heldAmount)} dana ditahan`
                              : ''}
                        </small>
                      </span>
                      <b className={dashboard.pendingPayouts > 0 ? 'has-items' : ''}>
                        {dashboard.pendingPayouts}
                      </b>
                    </Link>
                    <Link to="/workspace/refunds" className="sa-priority-row">
                      <span>
                        <strong>Refund</strong>
                        <small>{dashboard.pendingRefunds} permintaan refund</small>
                      </span>
                      <b className={dashboard.pendingRefunds > 0 ? 'has-items' : ''}>
                        {dashboard.pendingRefunds}
                      </b>
                    </Link>
                  </div>
                  <Link to="/workspace/platform-fee" className="sa-card-foot-link">
                    Atur biaya layanan dan komisi platform
                  </Link>
                </SaCard>

                <SaCard>
                  <SaCardHead title="Event terpopuler" description="Berdasarkan tiket aktif dan terpakai." />
                  {dashboard.topEvents.length > 0 ? (
                    <div className="sa-popular-list">
                      {dashboard.topEvents.map((event) => (
                        <div key={event.eventId} className="sa-popular-row">
                          <div className="sa-popular-head">
                            <span>{event.title}</span>
                            <strong>{event.ticketsSold.toLocaleString('id-ID')} tiket</strong>
                          </div>
                          <div
                            className="sa-progress"
                            role="progressbar"
                            aria-label={`Tiket terjual ${event.title}`}
                            aria-valuemin={0}
                            aria-valuemax={topEventMax}
                            aria-valuenow={event.ticketsSold}
                          >
                            <span style={{ width: `${(event.ticketsSold / topEventMax) * 100}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="sa-empty-card">Belum ada tiket terjual.</p>
                  )}
                </SaCard>

                <SaCard>
                  <SaCardHead title="Status order" description={`${dashboard.totalOrders.toLocaleString('id-ID')} total order tercatat.`} />
                  <dl className="sa-status-list">
                    {orderStatusOrder.map((status) => (
                      <div key={status}>
                        <dt>{statusLabel(status)}</dt>
                        <dd>{(dashboard.orderCounts[status] ?? 0).toLocaleString('id-ID')}</dd>
                      </div>
                    ))}
                  </dl>
                </SaCard>
              </aside>
            </div>
          </>
        )}
      </DataState>
    </WorkspacePage>
  )
}
