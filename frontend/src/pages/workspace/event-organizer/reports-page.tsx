import { Navigate, useLocation } from 'react-router-dom'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { FinanceSummary, PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate } from '../../../features/workspace/workspace-api'
import type { ManagedEvent } from '../events/event-types'
import { wsButtonSecondary } from '../events/shared'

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

const pageClass = 'grid gap-[22px] [@media(max-width:680px)]:gap-[15px]'
const headingClass =
  'flex scroll-mt-[130px] items-center justify-between gap-6 [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-stretch [@media(max-width:760px)]:gap-[14px] [@media(max-width:680px)]:block'
const headingTitleClass =
  'mt-[6px] mb-[6px] text-[clamp(22px,2.5vw,28px)] font-semibold tracking-[-0.02em] text-brand-navy'
const headingTextClass = 'm-0 text-[13px] leading-[1.5] font-normal text-subtle'
const metricsThreeClass =
  'grid grid-cols-3 gap-3 [@media(max-width:760px)]:grid-cols-1'
const metricsFiveClass =
  'grid grid-cols-5 gap-3 [@media(max-width:1024px)]:grid-cols-3 [@media(max-width:760px)]:grid-cols-2 [@media(max-width:760px)]:[&>article:last-child]:col-span-full'
const metricClass =
  'grid min-h-[116px] min-w-0 content-center gap-[6px] rounded-[10px] border border-line bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] [&>span]:text-[11px] [&>span]:font-medium [&>span]:text-subtle [&>strong]:text-[clamp(20px,2vw,26px)] [&>strong]:leading-[1.1] [&>strong]:font-[650] [&>strong]:tracking-[-0.025em] [&>strong]:text-brand-navy [&>strong]:[overflow-wrap:anywhere] [&>small]:text-[10px] [&>small]:text-subtle'
const panelClass =
  'min-w-0 scroll-mt-[126px] overflow-hidden rounded-[8px] border border-line bg-white p-0 shadow-[0_1px_3px_rgba(0,0,0,0.03)]'
const panelHeadClass =
  'flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch'
const panelTitleClass = 'm-0 text-[15px] font-[650] tracking-[-0.01em] text-brand-navy'
const panelDescClass = 'mb-0 mt-1 text-xs leading-[1.45] text-subtle'
const errorBoxClass =
  'flex flex-wrap items-center justify-between gap-[10px] rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-[14px] py-3 text-xs text-[#9c3438]'
const skeletonBlockClass = 'animate-pulse rounded-[6px] bg-[#eef2f6]'
const skeletonTableWrapClass = 'w-full overflow-hidden [@media(max-width:760px)]:hidden'
const skeletonCardWrapClass = 'hidden gap-3 px-4 pb-4 [@media(max-width:760px)]:grid'
const skeletonCardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const emptyClass =
  'grid justify-items-center gap-2 px-5 py-12 text-center [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-9 [&_h2]:m-0 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-brand-navy [&_p]:m-0 [&_p]:max-w-[420px] [&_p]:text-xs [&_p]:leading-[1.55] [&_p]:text-subtle'
const tableWrapClass = 'w-full overflow-x-auto [@media(max-width:760px)]:hidden'
const tableClass =
  'w-full border-collapse text-left text-xs [&_th]:border-t [&_th]:border-b [&_th]:border-line-light [&_th]:bg-[#f8fafc] [&_th]:px-[14px] [&_th]:py-[11px] [&_th]:text-left [&_th]:text-[10px] [&_th]:font-[750] [&_th]:tracking-[0.02em] [&_th]:uppercase [&_th]:whitespace-nowrap [&_th]:text-subtle [&_th:first-child]:pl-5 [&_td]:border-b [&_td]:border-[#edf1f5] [&_td]:px-[14px] [&_td]:py-3 [&_td]:align-middle [&_td]:text-secondary [&_td:first-child]:pl-5 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover_td]:bg-[#fbfdff] [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-[10px] [&_td_small]:text-subtle'
const cellStrongClass = 'block text-xs font-semibold text-brand-navy'
const cellSubClass = 'mt-[3px] block text-[10px] text-subtle'
const cardListClass =
  'hidden [@media(max-width:760px)]:grid [@media(max-width:760px)]:gap-3 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:pb-4'
const cardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const cardTitleClass =
  'grid min-w-0 flex-1 gap-[2px] [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_span]:text-[11px] [&_span]:text-subtle'
const cardMetaClass = 'flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-secondary'
const cardFootClass = 'flex items-center justify-between gap-3 text-[11px] text-secondary'
const financeListClass = 'grid px-5 py-1 [@media(max-width:760px)]:px-4'
const financeRowClass =
  'flex min-h-[54px] items-center justify-between gap-3 border-b border-line-light text-xs last:border-b-0'

export function ManagerReportsPage() {
  const { user } = useAuth()
  const location = useLocation()
  const mode: 'sales' | 'finance' = location.pathname.endsWith('/financial-reports') ? 'finance' : 'sales'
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
  const loading = eventsQuery.loading || ordersQuery.loading || financeQuery.loading
  const error = eventsQuery.error || ordersQuery.error || financeQuery.error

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

  const reloadAll = () => {
    eventsQuery.reload()
    ordersQuery.reload()
    financeQuery.reload()
  }

  return (
    <div className={pageClass}>
      <header className={headingClass}>
        <div>
          <h1 className={headingTitleClass}>{mode === 'sales' ? 'Penjualan' : 'Laporan Keuangan'}</h1>
          <p className={headingTextClass}>
            {mode === 'sales'
              ? 'Laporan penjualan tiket untuk event milik organizer Anda.'
              : 'Ringkasan pendapatan kotor, komisi, biaya gateway, refund, dan saldo bersih.'}
          </p>
        </div>
      </header>

      {loading ? (
        <>
          <span className="sr-only" role="status">Memuat laporan...</span>
          <div className={mode === 'finance' ? metricsFiveClass : metricsThreeClass} aria-hidden="true">
            {Array.from({ length: mode === 'finance' ? 5 : 3 }).map((_, index) => (
              <article key={index} className={metricClass}>
                <div className={`${skeletonBlockClass} h-3 w-24`} />
                <div className={`${skeletonBlockClass} h-7 w-32`} />
              </article>
            ))}
          </div>
          <section className={panelClass} aria-hidden="true">
            <div className={skeletonTableWrapClass}>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Event</th>
                    <th>Pembeli</th>
                    <th>Nominal</th>
                    <th>Status</th>
                    <th>Waktu</th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3, 4].map((row) => (
                    <tr key={row}>
                      <td><div className={`${skeletonBlockClass} h-3 w-28`} /></td>
                      <td><div className={`${skeletonBlockClass} h-3 w-[70%]`} /></td>
                      <td>
                        <div className="grid gap-2">
                          <div className={`${skeletonBlockClass} h-3 w-24`} />
                          <div className={`${skeletonBlockClass} h-2.5 w-32`} />
                        </div>
                      </td>
                      <td><div className={`${skeletonBlockClass} h-3 w-20`} /></td>
                      <td><div className={`${skeletonBlockClass} h-6 w-16 rounded-full`} /></td>
                      <td><div className={`${skeletonBlockClass} h-3 w-24`} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={skeletonCardWrapClass}>
              {[0, 1, 2].map((card) => (
                <div key={card} className={skeletonCardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid flex-1 gap-2">
                      <div className={`${skeletonBlockClass} h-3 w-[60%]`} />
                      <div className={`${skeletonBlockClass} h-2.5 w-[40%]`} />
                    </div>
                    <div className={`${skeletonBlockClass} h-6 w-16 rounded-full`} />
                  </div>
                  <div className={`${skeletonBlockClass} h-2.5 w-[75%]`} />
                  <div className="flex items-center justify-between gap-3">
                    <div className={`${skeletonBlockClass} h-3 w-16`} />
                    <div className={`${skeletonBlockClass} h-3 w-20`} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : error ? (
        <div className={errorBoxClass} role="alert">
          <span>{error}</span>
          <button type="button" className={wsButtonSecondary} onClick={reloadAll}>
            Coba lagi
          </button>
        </div>
      ) : mode === 'sales' ? (
        <>
          <section className={metricsThreeClass} aria-label="Ringkasan penjualan">
            <article className={metricClass}>
              <span>Total event</span>
              <strong>{events.length}</strong>
              <small>Seluruh event organizer</small>
            </article>
            <article className={metricClass}>
              <span>Order lunas</span>
              <strong>{paidOrders.length}</strong>
              <small>Dari data pemesanan terbaru</small>
            </article>
            <article className={metricClass}>
              <span>Penjualan lunas</span>
              <strong>{formatCurrency(grossSales)}</strong>
              <small>Order berstatus PAID</small>
            </article>
          </section>

          <section className={panelClass}>
            <div className={panelHeadClass}>
              <div>
                <h2 className={panelTitleClass}>Penjualan per order</h2>
                <p className={panelDescClass}>{orders.length} order tersedia pada laporan detail.</p>
              </div>
              <button
                type="button"
                className={`${wsButtonSecondary} whitespace-nowrap [@media(max-width:680px)]:w-full`}
                onClick={downloadSales}
                disabled={orders.length === 0}
              >
                Unduh CSV
              </button>
            </div>

            {orders.length > 0 ? (
              <>
                <div className={tableWrapClass}>
                  <table className={tableClass}>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Event</th>
                        <th>Pembeli</th>
                        <th>Nominal</th>
                        <th>Status</th>
                        <th>Waktu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id}>
                          <td><strong className={cellStrongClass}>{order.orderCode}</strong></td>
                          <td>{order.event.title}</td>
                          <td>
                            {order.buyerName}
                            <small className={cellSubClass}>{order.buyerEmail}</small>
                          </td>
                          <td>{formatCurrency(order.totalAmount)}</td>
                          <td><StatusPill status={order.status} /></td>
                          <td>{formatDate(order.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className={cardListClass}>
                  {orders.map((order) => (
                    <article className={cardClass} key={order.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className={cardTitleClass}>
                          <strong>{order.event.title}</strong>
                          <span>{order.orderCode}</span>
                        </div>
                        <StatusPill status={order.status} />
                      </div>
                      <div className={cardMetaClass}>
                        <span>{order.buyerName}</span>
                        <span>·</span>
                        <span>{order.buyerEmail}</span>
                      </div>
                      <div className={cardFootClass}>
                        <span>{formatDate(order.createdAt)}</span>
                        <strong className="text-xs font-semibold text-brand-navy">{formatCurrency(order.totalAmount)}</strong>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className={emptyClass}>
                <h2>Belum ada order</h2>
                <p>Belum ada order pada event organizer.</p>
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          <section className={metricsFiveClass} aria-label="Ringkasan keuangan">
            <article className={metricClass}>
              <span>Penjualan kotor</span>
              <strong>{formatCurrency(totals.SALE ?? 0)}</strong>
            </article>
            <article className={metricClass}>
              <span>Komisi platform</span>
              <strong>{formatCurrency(commission)}</strong>
            </article>
            <article className={metricClass}>
              <span>Biaya gateway</span>
              <strong>{formatCurrency(gatewayFee)}</strong>
            </article>
            <article className={metricClass}>
              <span>Refund</span>
              <strong>{formatCurrency(refunds)}</strong>
            </article>
            <article className={metricClass}>
              <span>Saldo tersedia</span>
              <strong>{formatCurrency(finance?.balance ?? 0)}</strong>
            </article>
          </section>

          <section className={panelClass}>
            <div className={panelHeadClass}>
              <div>
                <h2 className={panelTitleClass}>Rincian keuangan</h2>
                <p className={panelDescClass}>Nilai dihitung dari ledger organizer, bukan dari seluruh platform.</p>
              </div>
            </div>
            <div className={financeListClass}>
              {[
                ['Penjualan', totals.SALE ?? 0],
                ['Komisi platform', commission],
                ['Biaya gateway', gatewayFee],
                ['Refund', refunds],
                ['Pencairan', -(totals.PAYOUT ?? 0)],
              ].map(([label, value]) => (
                <div key={String(label)} className={financeRowClass}>
                  <span className="text-xs text-secondary">{label}</span>
                  <strong className="text-xs font-semibold text-brand-navy">{formatCurrency(Number(value))}</strong>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
