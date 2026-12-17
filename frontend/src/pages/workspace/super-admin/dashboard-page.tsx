import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { DataState, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminDashboard, AdminPayoutSummary } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, statusLabel } from '../../../features/workspace/workspace-api'
import {
  SaCard,
  SaCardHead,
  SaStatCard,
  SaTrendChart,
  saButtonOutline,
  saCellStrongClass,
  saFormHintClass,
  saTableClass,
  saTableWrapClass,
  saTextLinkClass,
  type SaTrendPoint,
} from './shared'

const orderStatusOrder = ['PAID', 'PENDING', 'EXPIRED', 'CANCELLED', 'FAILED', 'REFUNDED']

const formatChartDay = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
    new Date(`${value}T00:00:00`),
  )

const statsGridClass =
  'grid grid-cols-4 gap-[14px] [@media(max-width:1100px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'
const dashboardGridClass =
  'grid grid-cols-[minmax(0,1fr)_300px] items-start gap-[14px] [@media(max-width:1100px)]:grid-cols-[minmax(0,1fr)_260px] [@media(max-width:900px)]:grid-cols-1'
const dashboardMainClass = 'grid min-w-0 gap-[14px]'
const dashboardSideClass =
  'grid min-w-0 gap-[14px] [@media(max-width:900px)]:grid-cols-2 [@media(max-width:900px)]:[&>*:last-child]:col-span-full [@media(max-width:680px)]:grid-cols-1 [@media(max-width:680px)]:[&>*:last-child]:col-auto'
const segmentClass =
  'inline-grid grid-flow-col gap-[3px] rounded-[8px] border border-line bg-[#f8fafc] p-[3px] [@media(max-width:680px)]:w-full [@media(max-width:680px)]:grid-cols-2'
const segmentButtonClass =
  'min-h-9 cursor-pointer rounded-[6px] border-0 bg-transparent px-[10px] text-[11px] font-semibold text-secondary [@media(max-width:680px)]:min-h-11'
const segmentButtonActiveClass = 'bg-white text-brand-deep shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
const priorityListClass = 'grid px-[10px] py-1'
const priorityRowClass =
  'flex min-h-[68px] items-center justify-between gap-3 border-b border-line-light px-[10px] py-2 text-inherit no-underline last:border-b-0'
const priorityTextClass = 'grid min-w-0 gap-[3px]'
const priorityTitleClass = 'text-xs text-brand-navy'
const priorityHintClass = 'text-[10px] leading-[1.35] text-subtle'
const priorityBadgeClass =
  'grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-[#eef2f6] text-[11px] text-[#536274]'
const priorityBadgeActiveClass = 'bg-[#fff4dc] text-[#8d5c08]'
const cardFootLinkClass =
  'mx-5 mb-3 flex min-h-11 items-center text-[11px] font-[650] text-brand-deep no-underline'
const listClass = 'm-0 grid gap-[14px] px-5 pb-[18px] pt-4'
const popularRowClass = 'grid gap-[7px]'
const popularHeadClass = 'flex justify-between gap-3 text-[11px] text-secondary'
const popularValueClass = 'flex-none text-[10px] text-brand-navy'
const progressClass = 'h-[5px] overflow-hidden rounded-[3px] bg-[#edf1f5]'
const progressBarClass = 'block h-full rounded-[inherit] bg-[#2877a8]'
const statusRowClass = 'flex items-center justify-between gap-3'
const statusTermClass = 'text-[11px] text-secondary'
const statusValueClass = 'm-0 text-xs font-bold text-brand-navy'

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
          <Link to="/workspace/reports" className={saButtonOutline}>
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
            <div className={statsGridClass}>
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

            <div className={dashboardGridClass}>
              <div className={dashboardMainClass}>
                <SaCard className="min-h-[330px]">
                  <SaCardHead
                    title="Analitik penjualan 30 hari terakhir"
                    description={
                      chartMode === 'revenue'
                        ? `Total pendapatan ${formatCurrency(totalTrendRevenue)} dari ${totalTrendOrders} order lunas.`
                        : `Total ${totalTrendOrders} order lunas dengan pendapatan ${formatCurrency(totalTrendRevenue)}.`
                    }
                    action={
                      <div className={segmentClass} role="group" aria-label="Pilih metrik grafik">
                        <button
                          type="button"
                          className={`${segmentButtonClass} ${chartMode === 'revenue' ? segmentButtonActiveClass : ''}`}
                          aria-pressed={chartMode === 'revenue'}
                          onClick={() => setChartMode('revenue')}
                        >
                          Pendapatan
                        </button>
                        <button
                          type="button"
                          className={`${segmentButtonClass} ${chartMode === 'orders' ? segmentButtonActiveClass : ''}`}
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
                      <Link to="/workspace/transactions" className={saTextLinkClass}>
                        Lihat semua
                      </Link>
                    }
                  />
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
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.recentOrders.map((order) => (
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

              <aside className={dashboardSideClass} aria-label="Ringkasan operasional">
                <SaCard>
                  <SaCardHead title="Perlu ditindaklanjuti" description="Antrean yang menunggu keputusan admin." />
                  <div className={priorityListClass}>
                    <Link to="/workspace/events" className={priorityRowClass}>
                      <span className={priorityTextClass}>
                        <strong className={priorityTitleClass}>Review event</strong>
                        <small className={priorityHintClass}>{dashboard.pendingEvents} event menunggu review</small>
                      </span>
                      <b className={`${priorityBadgeClass} ${dashboard.pendingEvents > 0 ? priorityBadgeActiveClass : ''}`}>
                        {dashboard.pendingEvents}
                      </b>
                    </Link>
                    <Link to="/workspace/settlements" className={priorityRowClass}>
                      <span className={priorityTextClass}>
                        <strong className={priorityTitleClass}>Settlement</strong>
                        <small className={priorityHintClass}>
                          {dashboard.pendingPayouts} menunggu review
                          {payoutSummaryQuery.error
                            ? ` · Dana ditahan gagal dimuat: ${payoutSummaryQuery.error}`
                            : payoutSummaryQuery.data
                              ? ` · ${formatCurrency(payoutSummaryQuery.data.heldAmount)} dana ditahan`
                              : ''}
                        </small>
                      </span>
                      <b className={`${priorityBadgeClass} ${dashboard.pendingPayouts > 0 ? priorityBadgeActiveClass : ''}`}>
                        {dashboard.pendingPayouts}
                      </b>
                    </Link>
                    <Link to="/workspace/refunds" className={priorityRowClass}>
                      <span className={priorityTextClass}>
                        <strong className={priorityTitleClass}>Refund</strong>
                        <small className={priorityHintClass}>{dashboard.pendingRefunds} permintaan refund</small>
                      </span>
                      <b className={`${priorityBadgeClass} ${dashboard.pendingRefunds > 0 ? priorityBadgeActiveClass : ''}`}>
                        {dashboard.pendingRefunds}
                      </b>
                    </Link>
                  </div>
                  <Link to="/workspace/platform-fee" className={cardFootLinkClass}>
                    Atur biaya layanan dan komisi platform
                  </Link>
                </SaCard>

                <SaCard>
                  <SaCardHead title="Event terpopuler" description="Berdasarkan tiket aktif dan terpakai." />
                  {dashboard.topEvents.length > 0 ? (
                    <div className={listClass}>
                      {dashboard.topEvents.map((event) => (
                        <div key={event.eventId} className={popularRowClass}>
                          <div className={popularHeadClass}>
                            <span className="min-w-0 [overflow-wrap:anywhere]">{event.title}</span>
                            <strong className={popularValueClass}>{event.ticketsSold.toLocaleString('id-ID')} tiket</strong>
                          </div>
                          <div
                            className={progressClass}
                            role="progressbar"
                            aria-label={`Tiket terjual ${event.title}`}
                            aria-valuemin={0}
                            aria-valuemax={topEventMax}
                            aria-valuenow={event.ticketsSold}
                          >
                            <span
                              className={progressBarClass}
                              style={{ width: `${(event.ticketsSold / topEventMax) * 100}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={saFormHintClass}>Belum ada tiket terjual.</p>
                  )}
                </SaCard>

                <SaCard>
                  <SaCardHead title="Status order" description={`${dashboard.totalOrders.toLocaleString('id-ID')} total order tercatat.`} />
                  <dl className={listClass}>
                    {orderStatusOrder.map((status) => (
                      <div key={status} className={statusRowClass}>
                        <dt className={statusTermClass}>{statusLabel(status)}</dt>
                        <dd className={statusValueClass}>{(dashboard.orderCounts[status] ?? 0).toLocaleString('id-ID')}</dd>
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
