import { Link, Navigate } from 'react-router-dom'
import { ArrowRightIcon, PlusIcon } from '../../../components/icons'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { FinanceSummary, PayoutSummary } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate } from '../../../features/workspace/workspace-api'
import type { ManagedEvent } from '../events/event-types'
import {
  eoButtonPrimary,
  eoMetricClass,
  eoMetricsFiveClass,
  eoPageClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTextLinkClass,
} from './ui'
import {
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from './ui-components'

const createButtonClass = `${eoButtonPrimary} whitespace-nowrap [@media(max-width:760px)]:w-full`
const dashboardGridClass =
  'grid grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)] items-start gap-3 [@media(max-width:1100px)]:grid-cols-1'
const salesBodyClass =
  'grid min-h-[260px] grid-cols-[180px_minmax(0,1fr)] items-center gap-6 p-5 [@media(max-width:760px)]:grid-cols-1 [@media(max-width:760px)]:p-4 [@media(max-width:760px)]:justify-items-start'
const donutClass =
  "relative grid aspect-square w-[180px] place-items-center rounded-full bg-[conic-gradient(#2877a8_0_62%,#b98230_62%_78%,#64748b_78%_90%,#ef8b6d_90%_100%)] after:absolute after:aspect-square after:w-[112px] after:rounded-full after:bg-white after:content-[''] [@media(max-width:680px)]:w-40 [@media(max-width:680px)]:after:w-[100px] [&>div]:z-[1] [&>div]:grid [&>div]:max-w-24 [&>div]:gap-1 [&>div]:text-center [&_span]:text-[9px] [&_span]:text-subtle [&_strong]:text-[13px] [&_strong]:leading-[1.25] [&_strong]:text-brand-navy"
const salesLegendClass =
  'grid gap-3 [&>div]:grid [&>div]:min-h-8 [&>div]:grid-cols-[10px_minmax(0,1fr)_auto] [&>div]:items-center [&>div]:gap-2 [&>div]:text-[11px] [&>div]:text-secondary [&_strong]:text-[11px] [&_strong]:text-brand-navy'
const dotClass = 'h-2 w-2 rounded-full'
const upcomingListClass = 'grid px-3 py-2'
const upcomingRowClass =
  'grid min-h-[72px] grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-[10px] border-b border-line-light p-2 text-inherit no-underline last:border-b-0 hover:bg-[#fbfdff] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] [&_time]:grid [&_time]:h-11 [&_time]:w-11 [&_time]:place-items-center [&_time]:content-center [&_time]:rounded-[8px] [&_time]:bg-[#f1f5f9] [&_time]:text-brand-navy [&_time_strong]:text-sm [&_time_strong]:leading-none [&_time_span]:mt-[3px] [&_time_span]:text-[9px] [&_time_span]:uppercase [&_time_span]:text-subtle [&>div]:grid [&>div]:min-w-0 [&>div]:gap-[3px] [&>div_strong]:text-[11px] [&>div_strong]:text-brand-navy [&>div_strong]:[overflow-wrap:anywhere] [&>div_span]:text-[10px] [&>div_span]:text-subtle [&>div_span]:[overflow-wrap:anywhere]'
const eventGridClass =
  'grid grid-cols-5 gap-3 p-5 [@media(max-width:1100px)]:grid-cols-3 [@media(max-width:760px)]:grid-cols-2 [@media(max-width:520px)]:grid-cols-1 [@media(max-width:760px)]:p-4'
const eventCardClass =
  'grid min-h-[150px] min-w-0 content-start gap-2 rounded-[10px] border border-line-light p-4 text-inherit no-underline hover:border-[#b6c5d3] hover:bg-[#fbfcfd] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] [@media(max-width:680px)]:min-h-[128px]'
const eventDateClass = 'text-[10px] font-bold uppercase text-brand-deep'
const payoutListClass = 'grid px-5 pt-1 pb-3 [@media(max-width:760px)]:px-4'
const payoutRowClass =
  'grid min-h-[58px] grid-cols-[minmax(180px,1fr)_150px_120px_140px] items-center gap-3 border-b border-line-light text-xs last:border-b-0 [@media(max-width:760px)]:grid-cols-[minmax(0,1fr)_auto] [@media(max-width:760px)]:gap-y-2 [@media(max-width:760px)]:py-[10px]'
const payoutInfoClass = 'grid gap-[3px] [@media(max-width:760px)]:col-span-full'
const payoutTimeClass = 'text-[10px] text-subtle [@media(max-width:760px)]:col-span-full'

export function EventOrganizerDashboardPage() {
  const { user } = useAuth()
  const eventsQuery = useApiQuery<ManagedEvent[]>('/manage/events')
  const financeQuery = useApiQuery<FinanceSummary>('/manage/finance/summary')
  const payoutsQuery = useApiQuery<{ items: PayoutSummary[] }>('/manage/finance/payouts')

  if (!hasPermission(user, 'event.create')) {
    return <Navigate to="/" replace />
  }

  const events = eventsQuery.data ?? []
  const activeEvents = events.filter((event) => ['PUBLISHED', 'ONGOING'].includes(event.status))
  const pendingEvents = events.filter((event) => event.status === 'PENDING_REVIEW')
  const payouts = payoutsQuery.data?.items ?? []
  const activePayout = payouts.find((payout) => !['PAID', 'REJECTED', 'FAILED'].includes(payout.status))
  const finance = financeQuery.data
  const totals = finance?.totals ?? {}
  const grossSales = totals.SALE ?? 0
  const commission = -(totals.COMMISSION ?? 0)
  const refund = -(totals.REFUND ?? 0)
  const gatewayFee = -(totals.GATEWAY_FEE ?? 0)
  const netRevenue = grossSales - commission - gatewayFee - refund
  const upcoming = [...events]
    .filter((event) => ['PUBLISHED', 'ONGOING'].includes(event.status))
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
    .slice(0, 4)
  const recentEvents = [...events]
    .sort((a, b) => new Date(b.createdAt ?? b.startAt).getTime() - new Date(a.createdAt ?? a.startAt).getTime())
    .slice(0, 5)
  const loading = eventsQuery.loading || financeQuery.loading
  const error = eventsQuery.error || financeQuery.error
  const hasData = Boolean(eventsQuery.data || financeQuery.data)
  const initialLoading = loading && !hasData
  const initialError = error && !hasData
  const retryDashboard = () => {
    eventsQuery.reload()
    financeQuery.reload()
    payoutsQuery.reload()
  }

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Dashboard"
        description="Ringkasan event, penjualan, keuangan, dan pencairan organizer."
        action={
          <Link to="/workspace/my-events?create=1" className={createButtonClass}>
            <PlusIcon />
            Buat event
          </Link>
        }
      />

      {initialLoading ? (
        <section className={eoPanelClass}>
          <OrganizerPanelLoading message="Memuat ringkasan dashboard..." />
        </section>
      ) : initialError ? (
        <OrganizerErrorState message={error} onRetry={retryDashboard} />
      ) : !hasData ? (
        <section className={eoPanelClass}>
          <OrganizerEmptyState
            title="Data dashboard belum tersedia"
            description="Ringkasan akan muncul setelah data event dan keuangan tersedia."
          />
        </section>
      ) : (
        <>
          {error && <OrganizerErrorState message={error} onRetry={retryDashboard} />}

          <section className={eoMetricsFiveClass} aria-label="Ringkasan dashboard">
            <article className={eoMetricClass}>
              <span>Total event</span>
              <strong>{events.length}</strong>
              <small>{activeEvents.length} event aktif</small>
            </article>
            <article className={eoMetricClass}>
              <span>Penjualan kotor</span>
              <strong>{formatCurrency(grossSales)}</strong>
              <small>{pendingEvents.length} menunggu review</small>
            </article>
            <article className={eoMetricClass}>
              <span>Pendapatan bersih</span>
              <strong>{formatCurrency(netRevenue)}</strong>
              <small>Setelah komisi dan biaya</small>
            </article>
            <article className={eoMetricClass}>
              <span>Saldo tersedia</span>
              <strong>{formatCurrency(finance?.availableBalance ?? 0)}</strong>
              <small>{activePayout ? `Pencairan ${activePayout.status}` : 'Dapat diajukan saat memenuhi syarat'}</small>
            </article>
            <article className={eoMetricClass}>
              <span>Dana ditahan</span>
              <strong>{formatCurrency(finance?.heldBalance ?? 0)}</strong>
              <small>Dialokasikan ke pengajuan pencairan yang belum selesai</small>
            </article>
          </section>

          <div className={dashboardGridClass}>
            <section className={eoPanelClass}>
              <div className={eoPanelHeadClass}>
                <div>
                  <h2 className={eoPanelTitleClass}>Ringkasan penjualan</h2>
                  <p className={eoPanelDescClass}>Komposisi pendapatan dari seluruh event organizer.</p>
                </div>
                <Link to="/workspace/sales-reports" className={eoTextLinkClass}>
                  Lihat laporan
                  <ArrowRightIcon />
                </Link>
              </div>
              <div className={salesBodyClass}>
                <div className={donutClass} aria-label={`Pendapatan bersih ${formatCurrency(netRevenue)}`}>
                  <div>
                    <span>Pendapatan bersih</span>
                    <strong>{formatCurrency(netRevenue)}</strong>
                  </div>
                </div>
                <div className={salesLegendClass}>
                  <div><span className={`${dotClass} bg-[#2877a8]`} /><span>Penjualan kotor</span><strong>{formatCurrency(grossSales)}</strong></div>
                  <div><span className={`${dotClass} bg-[#b98230]`} /><span>Komisi platform</span><strong>{formatCurrency(commission)}</strong></div>
                  <div><span className={`${dotClass} bg-[#64748b]`} /><span>Biaya gateway</span><strong>{formatCurrency(gatewayFee)}</strong></div>
                  <div><span className={`${dotClass} bg-[#ef8b6d]`} /><span>Refund</span><strong>{formatCurrency(refund)}</strong></div>
                </div>
              </div>
            </section>

            <aside className={eoPanelClass}>
              <div className={eoPanelHeadClass}>
                <div>
                  <h2 className={eoPanelTitleClass}>Event mendatang</h2>
                  <p className={eoPanelDescClass}>Agenda terdekat organizer.</p>
                </div>
              </div>
              {upcoming.length > 0 ? (
                <div className={upcomingListClass}>
                  {upcoming.map((event) => (
                    <Link to="/workspace/my-events" key={event.id} className={upcomingRowClass}>
                      <time dateTime={event.startAt}>
                        <strong>{new Intl.DateTimeFormat('id-ID', { day: '2-digit' }).format(new Date(event.startAt))}</strong>
                        <span>{new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(new Date(event.startAt))}</span>
                      </time>
                      <div>
                        <strong>{event.title}</strong>
                        <span>{event.venueName}, {event.city}</span>
                      </div>
                      <StatusPill status={event.status} />
                    </Link>
                  ))}
                </div>
              ) : (
                <OrganizerEmptyState
                  title="Belum ada event mendatang"
                  description="Event yang sudah terbit akan muncul di sini."
                />
              )}
            </aside>
          </div>

          <section className={eoPanelClass}>
            <div className={eoPanelHeadClass}>
              <div>
                <h2 className={eoPanelTitleClass}>Event terbaru</h2>
                <p className={eoPanelDescClass}>Status dan jadwal seluruh event milik organizer.</p>
              </div>
              <Link to="/workspace/my-events" className={eoTextLinkClass}>
                Kelola event
                <ArrowRightIcon />
              </Link>
            </div>
            {recentEvents.length > 0 ? (
              <div className={eventGridClass}>
                {recentEvents.map((event) => (
                  <Link to="/workspace/my-events" key={event.id} className={eventCardClass}>
                    <div className={eventDateClass}>
                      {new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(new Date(event.startAt))}
                    </div>
                    <div className="grid gap-1">
                      <strong className="text-xs text-brand-navy [overflow-wrap:anywhere]">{event.title}</strong>
                      <span className="text-[10px] leading-[1.35] text-subtle [overflow-wrap:anywhere]">{event.venueName}, {event.city}</span>
                    </div>
                    <StatusPill status={event.status} className="justify-self-start" />
                  </Link>
                ))}
              </div>
            ) : (
              <OrganizerEmptyState
                title="Belum ada event"
                description="Buat event pertama untuk mulai menjual tiket."
              />
            )}
          </section>

          {payouts.length > 0 && (
            <section className={eoPanelClass}>
              <div className={eoPanelHeadClass}>
                <div>
                  <h2 className={eoPanelTitleClass}>Pencairan terbaru</h2>
                  <p className={eoPanelDescClass}>Riwayat pengajuan dana organizer.</p>
                </div>
                <Link to="/workspace/settlement" className={eoTextLinkClass}>
                  Lihat settlement
                  <ArrowRightIcon />
                </Link>
              </div>
              <div className={payoutListClass}>
                {payouts.slice(0, 4).map((payout) => (
                  <div key={payout.id} className={payoutRowClass}>
                    <div className={payoutInfoClass}>
                      <strong className="text-xs font-semibold text-brand-navy">{payout.payoutCode}</strong>
                      <small className="text-[10px] text-subtle">{payout.event.title}</small>
                    </div>
                    <strong className="text-xs font-semibold text-brand-navy">{formatCurrency(payout.netAmount)}</strong>
                    <StatusPill status={payout.status} className="justify-self-start" />
                    <time className={payoutTimeClass}>{formatDate(payout.createdAt)}</time>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
