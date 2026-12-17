import { Link, Navigate } from 'react-router-dom'
import { DataState, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { FinanceSummary, PayoutSummary } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate } from '../../../features/workspace/workspace-api'
import type { ManagedEvent } from '../events/event-types'
import {
  emBtnPrimary,
  emCardClass,
  emCardHeadClass,
  emDashboardGridClass,
  emDonutClass,
  emDotClass,
  emEmptyClass,
  emEventCardClass,
  emEventDateClass,
  emEventGridClass,
  emSalesBodyClass,
  emSalesLegendClass,
  emSimpleTableClass,
  emStatClass,
  emStatsFive,
  emTextLink,
  emUpcomingListClass,
  emUpcomingRowClass,
} from './shared'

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

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="EVENT ORGANIZER"
        title="Dashboard"
        description="Ringkasan event, penjualan, keuangan, dan pencairan organizer."
        aside={
          <Link to="/workspace/my-events?create=1" className={emBtnPrimary}>
            Buat event
          </Link>
        }
      />

      <DataState
        loading={eventsQuery.loading || financeQuery.loading}
        error={eventsQuery.error || financeQuery.error}
        empty={!eventsQuery.data && !financeQuery.data}
        emptyText="Data dashboard belum tersedia."
      >
        <div className={emStatsFive}>
          <article className={emStatClass}>
            <span>Total event</span>
            <strong>{events.length}</strong>
            <small>{activeEvents.length} event aktif</small>
          </article>
          <article className={emStatClass}>
            <span>Penjualan kotor</span>
            <strong>{formatCurrency(grossSales)}</strong>
            <small>{pendingEvents.length} menunggu review</small>
          </article>
          <article className={emStatClass}>
            <span>Pendapatan bersih</span>
            <strong>{formatCurrency(netRevenue)}</strong>
            <small>Setelah komisi dan biaya</small>
          </article>
          <article className={emStatClass}>
            <span>Saldo tersedia</span>
            <strong>{formatCurrency(finance?.availableBalance ?? 0)}</strong>
            <small>{activePayout ? `Pencairan ${activePayout.status}` : 'Dapat diajukan saat memenuhi syarat'}</small>
          </article>
          <article className={emStatClass}>
            <span>Dana ditahan</span>
            <strong>{formatCurrency(finance?.heldBalance ?? 0)}</strong>
            <small>Dialokasikan ke pengajuan pencairan yang belum selesai</small>
          </article>
        </div>

        <div className={emDashboardGridClass}>
          <section className={emCardClass}>
            <div className={emCardHeadClass}>
              <div>
                <h2>Ringkasan penjualan</h2>
                <p>Komposisi pendapatan dari seluruh event organizer.</p>
              </div>
              <Link to="/workspace/reports" className={emTextLink}>Lihat laporan</Link>
            </div>
            <div className={emSalesBodyClass}>
              <div className={emDonutClass} aria-label={`Pendapatan bersih ${formatCurrency(netRevenue)}`}>
                <div>
                  <span>Pendapatan bersih</span>
                  <strong>{formatCurrency(netRevenue)}</strong>
                </div>
              </div>
              <div className={emSalesLegendClass}>
                <div><span className={`${emDotClass} bg-[#2877a8]`} /><span>Penjualan kotor</span><strong>{formatCurrency(grossSales)}</strong></div>
                <div><span className={`${emDotClass} bg-[#b98230]`} /><span>Komisi platform</span><strong>{formatCurrency(commission)}</strong></div>
                <div><span className={`${emDotClass} bg-[#64748b]`} /><span>Biaya gateway</span><strong>{formatCurrency(gatewayFee)}</strong></div>
                <div><span className={`${emDotClass} bg-[#ef8b6d]`} /><span>Refund</span><strong>{formatCurrency(refund)}</strong></div>
              </div>
            </div>
          </section>

          <aside className={emCardClass}>
            <div className={emCardHeadClass}>
              <div>
                <h2>Event mendatang</h2>
                <p>Agenda terdekat organizer.</p>
              </div>
            </div>
            {upcoming.length > 0 ? (
              <div className={emUpcomingListClass}>
                {upcoming.map((event) => (
                  <Link to="/workspace/my-events" key={event.id} className={emUpcomingRowClass}>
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
              <p className={emEmptyClass}>Belum ada event mendatang.</p>
            )}
          </aside>
        </div>

        <section className={emCardClass}>
          <div className={emCardHeadClass}>
            <div>
              <h2>Event terbaru</h2>
              <p>Status dan jadwal seluruh event milik organizer.</p>
            </div>
            <Link to="/workspace/my-events" className={emTextLink}>Kelola event</Link>
          </div>
          {recentEvents.length > 0 ? (
            <div className={emEventGridClass}>
              {recentEvents.map((event) => (
                <Link to="/workspace/my-events" key={event.id} className={emEventCardClass}>
                  <div className={emEventDateClass}>
                    {new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(new Date(event.startAt))}
                  </div>
                  <div className="grid gap-1">
                    <strong>{event.title}</strong>
                    <span>{event.venueName}, {event.city}</span>
                  </div>
                  <StatusPill status={event.status} />
                </Link>
              ))}
            </div>
          ) : (
            <p className={emEmptyClass}>Belum ada event. Buat event pertama untuk mulai menjual tiket.</p>
          )}
        </section>

        {payouts.length > 0 && (
          <section className={emCardClass}>
            <div className={emCardHeadClass}>
              <div>
                <h2>Pencairan terbaru</h2>
                <p>Riwayat pengajuan dana organizer.</p>
              </div>
              <Link to="/workspace/settlement" className={emTextLink}>Lihat settlement</Link>
            </div>
            <div className={emSimpleTableClass}>
              {payouts.slice(0, 4).map((payout) => (
                <div key={payout.id}>
                  <span><strong>{payout.payoutCode}</strong><small>{payout.event.title}</small></span>
                  <strong>{formatCurrency(payout.netAmount)}</strong>
                  <StatusPill status={payout.status} className="[@media(max-width:680px)]:col-span-full" />
                  <time>{formatDate(payout.createdAt)}</time>
                </div>
              ))}
            </div>
          </section>
        )}
      </DataState>
    </WorkspacePage>
  )
}
