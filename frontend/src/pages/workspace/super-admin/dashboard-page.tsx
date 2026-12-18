import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRightIcon } from '../../../components/icons'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminDashboard, AdminPayoutSummary } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, statusLabel } from '../../../features/workspace/workspace-api'
import {
  eoButtonSecondary,
  eoCardClass,
  eoCardFootClass,
  eoCardListClass,
  eoCardMetaClass,
  eoCardTitleClass,
  eoCellStrongClass,
  eoCellSubClass,
  eoMetricClass,
  eoPageClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTableClass,
  eoTableWrapClass,
  eoTextLinkClass,
} from '../event-organizer/ui'
import {
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from '../event-organizer/ui-components'
import { SaTrendChart, type SaTrendPoint } from './shared'

const orderStatusOrder = ['PAID', 'PENDING', 'EXPIRED', 'CANCELLED', 'FAILED', 'REFUNDED']

const formatChartDay = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
    new Date(`${value}T00:00:00`),
  )

const pageActionClass = `${eoButtonSecondary} whitespace-nowrap [@media(max-width:760px)]:w-full`
const statsGridClass =
  'grid grid-cols-4 gap-3 [@media(max-width:1024px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'
const dashboardGridClass =
  'grid grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)] items-start gap-3 [@media(max-width:1100px)]:grid-cols-1'
const dashboardMainClass = 'grid min-w-0 gap-3'
const dashboardSideClass =
  'grid min-w-0 gap-3 [@media(max-width:900px)]:grid-cols-2 [@media(max-width:900px)]:[&>*:last-child]:col-span-full [@media(max-width:680px)]:grid-cols-1 [@media(max-width:680px)]:[&>*:last-child]:col-auto'
const segmentClass =
  'inline-grid grid-flow-col gap-[3px] rounded-[8px] border border-line bg-[#f8fafc] p-[3px] [@media(max-width:760px)]:w-full [@media(max-width:760px)]:grid-cols-2'
const segmentButtonClass =
  'min-h-9 cursor-pointer rounded-[6px] border-0 bg-transparent px-[10px] text-[11px] font-semibold text-secondary [@media(max-width:760px)]:min-h-11'
const segmentButtonActiveClass = 'bg-white text-brand-deep shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
const priorityListClass = 'grid px-[10px] py-1'
const priorityRowClass =
  'flex min-h-[68px] items-center justify-between gap-3 border-b border-line-light px-[10px] py-2 text-inherit no-underline last:border-b-0 hover:bg-[#fbfdff] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const priorityTextClass = 'grid min-w-0 gap-[3px]'
const priorityTitleClass = 'text-xs text-brand-navy'
const priorityHintClass = 'text-[10px] leading-[1.35] text-subtle'
const priorityBadgeClass =
  'grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-[#eef2f6] text-[11px] text-[#536274]'
const priorityBadgeActiveClass = 'bg-[#fff4dc] text-[#8d5c08]'
const cardFootLinkClass =
  'mx-5 mb-3 flex min-h-11 items-center justify-between gap-2 text-[11px] font-[650] text-brand-deep no-underline hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const listClass = 'm-0 grid gap-[14px] px-5 pb-[18px] pt-4'
const popularRowClass = 'grid gap-[7px]'
const popularHeadClass = 'flex justify-between gap-3 text-[11px] text-secondary'
const popularValueClass = 'flex-none text-[10px] text-brand-navy'
const progressClass = 'h-[5px] overflow-hidden rounded-[3px] bg-[#edf1f5]'
const progressBarClass = 'block h-full rounded-[inherit] bg-[#2877a8]'
const statusRowClass = 'flex items-center justify-between gap-3'
const statusTermClass = 'text-[11px] text-secondary'
const statusValueClass = 'm-0 text-xs font-bold text-brand-navy'
const sideEmptyClass = 'm-0 px-5 pb-5 pt-1 text-xs leading-[1.5] text-subtle'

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
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Dashboard"
        description="Ringkasan penjualan tiket, transaksi, dan pekerjaan operasional platform."
        action={
          <Link to="/workspace/reports" className={pageActionClass}>
            Lihat laporan
            <ArrowRightIcon />
          </Link>
        }
      />

      {dashboardQuery.loading && (
        <section className={eoPanelClass}>
          <OrganizerPanelLoading message="Memuat ringkasan dashboard..." />
        </section>
      )}

      {!dashboardQuery.loading && dashboardQuery.error && (
        <OrganizerErrorState message={dashboardQuery.error} onRetry={dashboardQuery.reload} />
      )}

      {!dashboardQuery.loading && !dashboardQuery.error && !dashboard && (
        <section className={eoPanelClass}>
          <OrganizerEmptyState
            title="Data dashboard belum tersedia"
            description="Ringkasan akan muncul setelah data penjualan dan operasional tersedia."
          />
        </section>
      )}

      {!dashboardQuery.loading && !dashboardQuery.error && dashboard && (
        <>
          <div className={statsGridClass}>
            <article className={eoMetricClass}>
              <span>Total Pendapatan</span>
              <strong>{formatCurrency(dashboard.totalRevenue)}</strong>
              <small>Dari order berstatus lunas</small>
            </article>
            <article className={eoMetricClass}>
              <span>Total Event</span>
              <strong>{dashboard.totalEvents.toLocaleString('id-ID')}</strong>
              <small>{dashboard.pendingEvents} event menunggu review</small>
            </article>
            <article className={eoMetricClass}>
              <span>Total Customer</span>
              <strong>{dashboard.totalCustomers.toLocaleString('id-ID')}</strong>
              <small>Akun customer terdaftar</small>
            </article>
            <article className={eoMetricClass}>
              <span>Total Tiket Terjual</span>
              <strong>{dashboard.ticketsSold.toLocaleString('id-ID')}</strong>
              <small>{dashboard.orderCounts.PAID ?? 0} order lunas</small>
            </article>
          </div>

          <div className={dashboardGridClass}>
            <div className={dashboardMainClass}>
              <section className={eoPanelClass}>
                <div className={eoPanelHeadClass}>
                  <div>
                    <h2 className={eoPanelTitleClass}>Analitik penjualan 30 hari terakhir</h2>
                    <p className={eoPanelDescClass}>
                      {chartMode === 'revenue'
                        ? `Total pendapatan ${formatCurrency(totalTrendRevenue)} dari ${totalTrendOrders} order lunas.`
                        : `Total ${totalTrendOrders} order lunas dengan pendapatan ${formatCurrency(totalTrendRevenue)}.`}
                    </p>
                  </div>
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
                </div>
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
              </section>

              <section className={eoPanelClass}>
                <div className={eoPanelHeadClass}>
                  <div>
                    <h2 className={eoPanelTitleClass}>Transaksi terbaru</h2>
                    <p className={eoPanelDescClass}>Order terbaru dari seluruh event.</p>
                  </div>
                  <Link to="/workspace/transactions" className={eoTextLinkClass}>
                    Lihat semua
                    <ArrowRightIcon />
                  </Link>
                </div>

                {dashboard.recentOrders.length > 0 ? (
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
                          </tr>
                        </thead>
                        <tbody>
                          {dashboard.recentOrders.map((order) => (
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
                                {order.payments[0]?.paymentType ?? '-'}
                                {order.payments[0]?.provider && (
                                  <small className={eoCellSubClass}>{order.payments[0].provider}</small>
                                )}
                              </td>
                              <td>{formatCurrency(order.totalAmount)}</td>
                              <td>
                                <StatusPill status={order.status} />
                              </td>
                              <td>{formatDate(order.createdAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className={eoCardListClass}>
                      {dashboard.recentOrders.map((order) => (
                        <article key={order.id} className={eoCardClass}>
                          <div className="flex items-start justify-between gap-3">
                            <div className={eoCardTitleClass}>
                              <strong>{order.event.title}</strong>
                              <span>
                                {order.orderCode} - {order.buyerName}
                              </span>
                            </div>
                            <StatusPill status={order.status} />
                          </div>
                          <div className={eoCardMetaClass}>
                            <span>{order.buyerEmail}</span>
                            <span>·</span>
                            <span>{order.payments[0]?.paymentType ?? '-'}</span>
                          </div>
                          <div className={eoCardFootClass}>
                            <span>{formatDate(order.createdAt)}</span>
                            <strong className="text-xs font-semibold text-brand-navy">
                              {formatCurrency(order.totalAmount)}
                            </strong>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                ) : (
                  <OrganizerEmptyState
                    title="Belum ada transaksi"
                    description="Order terbaru dari seluruh event akan muncul di sini."
                  />
                )}
              </section>
            </div>

            <aside className={dashboardSideClass} aria-label="Ringkasan operasional">
              <section className={eoPanelClass}>
                <div className={eoPanelHeadClass}>
                  <div>
                    <h2 className={eoPanelTitleClass}>Perlu ditindaklanjuti</h2>
                    <p className={eoPanelDescClass}>Antrean yang menunggu keputusan admin.</p>
                  </div>
                </div>
                <div className={priorityListClass}>
                  <Link to="/workspace/events" className={priorityRowClass}>
                    <span className={priorityTextClass}>
                      <strong className={priorityTitleClass}>Review event</strong>
                      <small className={priorityHintClass}>
                        {dashboard.pendingEvents} event menunggu review
                      </small>
                    </span>
                    <b
                      className={`${priorityBadgeClass} ${
                        dashboard.pendingEvents > 0 ? priorityBadgeActiveClass : ''
                      }`}
                    >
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
                    <b
                      className={`${priorityBadgeClass} ${
                        dashboard.pendingPayouts > 0 ? priorityBadgeActiveClass : ''
                      }`}
                    >
                      {dashboard.pendingPayouts}
                    </b>
                  </Link>
                  <Link to="/workspace/refunds" className={priorityRowClass}>
                    <span className={priorityTextClass}>
                      <strong className={priorityTitleClass}>Refund</strong>
                      <small className={priorityHintClass}>
                        {dashboard.pendingRefunds} permintaan refund
                      </small>
                    </span>
                    <b
                      className={`${priorityBadgeClass} ${
                        dashboard.pendingRefunds > 0 ? priorityBadgeActiveClass : ''
                      }`}
                    >
                      {dashboard.pendingRefunds}
                    </b>
                  </Link>
                </div>
                <Link to="/workspace/platform-fee" className={cardFootLinkClass}>
                  Atur biaya layanan dan komisi platform
                  <ArrowRightIcon />
                </Link>
              </section>

              <section className={eoPanelClass}>
                <div className={eoPanelHeadClass}>
                  <div>
                    <h2 className={eoPanelTitleClass}>Event terpopuler</h2>
                    <p className={eoPanelDescClass}>Berdasarkan tiket aktif dan terpakai.</p>
                  </div>
                </div>
                {dashboard.topEvents.length > 0 ? (
                  <div className={listClass}>
                    {dashboard.topEvents.map((event) => (
                      <div key={event.eventId} className={popularRowClass}>
                        <div className={popularHeadClass}>
                          <span className="min-w-0 [overflow-wrap:anywhere]">{event.title}</span>
                          <strong className={popularValueClass}>
                            {event.ticketsSold.toLocaleString('id-ID')} tiket
                          </strong>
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
                  <p className={sideEmptyClass}>Belum ada tiket terjual.</p>
                )}
              </section>

              <section className={eoPanelClass}>
                <div className={eoPanelHeadClass}>
                  <div>
                    <h2 className={eoPanelTitleClass}>Status order</h2>
                    <p className={eoPanelDescClass}>
                      {dashboard.totalOrders.toLocaleString('id-ID')} total order tercatat.
                    </p>
                  </div>
                </div>
                <dl className={listClass}>
                  {orderStatusOrder.map((status) => (
                    <div key={status} className={statusRowClass}>
                      <dt className={statusTermClass}>{statusLabel(status)}</dt>
                      <dd className={statusValueClass}>
                        {(dashboard.orderCounts[status] ?? 0).toLocaleString('id-ID')}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
