import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../../components/workspace-select'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminEvent, AdminReport, PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDateOnly } from '../../../features/workspace/workspace-api'
import {
  OrganizerDetailGrid,
  OrganizerDetailItem,
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from '../event-organizer/ui-components'
import {
  eoButtonPrimary,
  eoButtonSecondary,
  eoCardClass,
  eoCardListClass,
  eoCardMetaClass,
  eoCardTitleClass,
  eoCellStrongClass,
  eoFieldWideClass,
  eoFormActionsClass,
  eoFormGridClass,
  eoFormHintClass,
  eoFormInputClass,
  eoFormLabelClass,
  eoMetricClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTableClass,
  eoTableWrapClass,
} from '../event-organizer/ui'
import {
  financeErrorWrapClass,
  financePagePrimaryActionClass,
} from './finance-ui'
import { downloadCsv, SaTrendChart, type SaTrendPoint } from './shared'

const formatChartDay = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
    new Date(`${value}T00:00:00`),
  )

const statsGridClass =
  'grid grid-cols-4 gap-3 [@media(max-width:1024px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'
const summaryGridClass =
  'grid grid-cols-2 items-start gap-3 [@media(max-width:1100px)]:grid-cols-1'
const cardMetricsClass =
  'm-0 grid grid-cols-2 gap-x-3 gap-y-[10px] [@media(max-width:400px)]:grid-cols-1'
const cardMetricLabelClass = 'text-[10px] font-medium text-subtle'
const cardMetricValueClass = 'm-0 mt-[2px] text-xs font-semibold text-brand-navy'

export function SuperAdminReportsPage() {
  const { user } = useAuth()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [eventId, setEventId] = useState('')
  const [applied, setApplied] = useState({ from: '', to: '', eventId: '' })

  const params = new URLSearchParams()
  if (applied.from) params.set('from', applied.from)
  if (applied.to) params.set('to', applied.to)
  if (applied.eventId) params.set('eventId', applied.eventId)
  const queryString = params.toString()
  const reportQuery = useApiQuery<AdminReport>(`/admin/reports${queryString ? `?${queryString}` : ''}`)
  const eventsQuery = useApiQuery<PageResult<AdminEvent>>('/admin/events?page=1&limit=100')

  if (!hasPermission(user, 'report.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const report = reportQuery.data
  const eventOptions = eventsQuery.data?.items ?? []
  const eventSelectOptions: WorkspaceSelectOption[] = [
    { value: '', label: 'Semua event' },
    ...eventOptions.map((event) => ({ value: event.id, label: event.title })),
  ]
  const hasFilters = Boolean(
    from || to || eventId || applied.from || applied.to || applied.eventId,
  )

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setApplied({ from, to, eventId })
  }

  const resetFilters = () => {
    setFrom('')
    setTo('')
    setEventId('')
    setApplied({ from: '', to: '', eventId: '' })
  }

  const chartPoints: SaTrendPoint[] = (report?.dailyTrend ?? []).map((day) => ({
    id: day.date,
    label: formatChartDay(day.date),
    value: day.revenue,
    detail: `${day.orders} order · komisi ${formatCurrency(day.commissionAmount)}`,
  }))

  const exportReport = () => {
    if (!report) return
    const selectedEventTitle = eventOptions.find((event) => event.id === applied.eventId)?.title
    const rows: (string | number | null | undefined)[][] = [
      ['Laporan penjualan dan keuangan EventTixx'],
      ['Dari tanggal', applied.from || 'Semua'],
      ['Sampai tanggal', applied.to || 'Semua'],
      ['Event', selectedEventTitle ?? 'Semua event'],
      [],
      ['Ringkasan penjualan'],
      ['Order lunas', report.summary.paidOrders],
      ['Tiket terjual', report.summary.ticketsSold],
      ['Pendapatan kotor', report.summary.grossRevenue],
      ['Subtotal tiket', report.summary.subtotal],
      ['Diskon', report.summary.discountAmount],
      ['Biaya layanan', report.summary.serviceFeeAmount],
      ['Pajak lokal', report.summary.localTaxAmount],
      ['Perlindungan', report.summary.protectionAmount],
      ['Komisi platform', report.summary.commissionAmount],
      ['Biaya gateway', report.summary.gatewayFeeAmount],
      ['Pendapatan platform', report.summary.platformRevenue],
      ['Bagian organizer', report.summary.organizerNetAmount],
      ['Refund order', report.summary.refundedOrderAmount],
      [],
      ['Refund dan settlement'],
      ['Total permintaan refund', report.refunds.totalCount],
      ['Nilai refund', report.refunds.totalAmount],
      ['Refund selesai', report.refunds.completedAmount],
      ['Refund menunggu proses', report.refunds.pendingCount],
      ['Total pengajuan settlement', report.payouts.totalCount],
      ['Total net settlement', report.payouts.totalNetAmount],
      ['Settlement dibayar', report.payouts.paidAmount],
      ['Settlement menunggu proses', report.payouts.pendingAmount],
      [],
      [
        'Event',
        'Organizer',
        'Status event',
        'Mulai',
        'Order lunas',
        'Tiket terjual',
        'Pendapatan kotor',
        'Biaya layanan',
        'Pajak lokal',
        'Komisi platform',
        'Biaya gateway',
        'Bagian organizer',
        'Refund order',
      ],
      ...report.events.map((row) => [
        row.title,
        row.organizerName,
        row.status,
        row.startAt,
        row.orders,
        row.ticketsSold,
        row.grossRevenue,
        row.serviceFeeAmount,
        row.localTaxAmount,
        row.commissionAmount,
        row.gatewayFeeAmount,
        row.organizerNetAmount,
        row.refundedOrderAmount,
      ]),
    ]
    const dateStamp = new Date().toISOString().slice(0, 10)
    downloadCsv(`eventtixx-report-${dateStamp}.csv`, rows)
  }

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Reports"
        description="Laporan penjualan dan keuangan seluruh event, lengkap dengan komisi, biaya layanan, refund, dan settlement."
        action={
          <button
            type="button"
            className={financePagePrimaryActionClass}
            onClick={exportReport}
            disabled={!report}
          >
            Export CSV
          </button>
        }
      />

      <section className={eoPanelClass}>
        <div className={eoPanelHeadClass}>
          <div>
            <h2 className={eoPanelTitleClass}>Filter laporan</h2>
            <p className={eoPanelDescClass}>
              Pilih periode dan event. Kosongkan filter untuk melihat seluruh data.
            </p>
          </div>
        </div>
        <form className={eoPanelBodyClass} onSubmit={applyFilters}>
          <div className={eoFormGridClass}>
            <label className={eoFormLabelClass}>
              Dari tanggal
              <input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                className={eoFormInputClass}
              />
            </label>
            <label className={eoFormLabelClass}>
              Sampai tanggal
              <input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className={eoFormInputClass}
              />
            </label>
            <div className={`${eoFormLabelClass} ${eoFieldWideClass}`}>
              <span>Event</span>
              <WorkspaceSelect
                value={eventId}
                options={eventSelectOptions}
                onChange={setEventId}
                ariaLabel="Filter event laporan"
                className="w-full"
              />
            </div>
          </div>

          {eventsQuery.loading && (
            <p className={eoFormHintClass}>Memuat daftar event...</p>
          )}
          {!eventsQuery.loading && eventsQuery.error && (
            <p className={eoFormHintClass}>
              Daftar event gagal dimuat: {eventsQuery.error}
            </p>
          )}

          <div className={eoFormActionsClass}>
            <button type="submit" className={eoButtonPrimary} disabled={reportQuery.loading}>
              Terapkan
            </button>
            {hasFilters && (
              <button type="button" className={eoButtonSecondary} onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </form>
      </section>

      {reportQuery.loading && (
        <section className={eoPanelClass}>
          <OrganizerPanelLoading message="Memuat laporan penjualan..." />
        </section>
      )}

      {!reportQuery.loading && reportQuery.error && (
        <section className={eoPanelClass}>
          <div className={financeErrorWrapClass}>
            <OrganizerErrorState message={reportQuery.error} onRetry={reportQuery.reload} />
          </div>
        </section>
      )}

      {!reportQuery.loading && !reportQuery.error && !report && (
        <section className={eoPanelClass}>
          <OrganizerEmptyState
            title="Laporan belum tersedia"
            description="Data laporan penjualan belum dapat dimuat."
          />
        </section>
      )}

      {!reportQuery.loading && !reportQuery.error && report && (
        <>
          <div className={statsGridClass}>
            <article className={eoMetricClass}>
              <span>Pendapatan Kotor</span>
              <strong>{formatCurrency(report.summary.grossRevenue)}</strong>
              <small>{report.summary.paidOrders.toLocaleString('id-ID')} order lunas</small>
            </article>
            <article className={eoMetricClass}>
              <span>Tiket Terjual</span>
              <strong>{report.summary.ticketsSold.toLocaleString('id-ID')}</strong>
              <small>Dari order berstatus lunas</small>
            </article>
            <article className={eoMetricClass}>
              <span>Pendapatan Platform</span>
              <strong>{formatCurrency(report.summary.platformRevenue)}</strong>
              <small>Komisi platform dan biaya layanan</small>
            </article>
            <article className={eoMetricClass}>
              <span>Bagian Organizer</span>
              <strong>{formatCurrency(report.summary.organizerNetAmount)}</strong>
              <small>Setelah komisi dan biaya gateway</small>
            </article>
          </div>

          <section className={eoPanelClass}>
            <div className={eoPanelHeadClass}>
              <div>
                <h2 className={eoPanelTitleClass}>Tren penjualan harian</h2>
                <p className={eoPanelDescClass}>
                  Pendapatan kotor dari order lunas pada periode terpilih.
                </p>
              </div>
            </div>
            <SaTrendChart
              points={chartPoints}
              ariaLabel="Grafik pendapatan kotor harian"
              formatValue={formatCurrency}
              emptyText="Belum ada penjualan pada periode ini."
            />
          </section>

          <div className={summaryGridClass}>
            <section className={eoPanelClass}>
              <div className={eoPanelHeadClass}>
                <div>
                  <h2 className={eoPanelTitleClass}>Rincian pendapatan</h2>
                  <p className={eoPanelDescClass}>Komposisi nilai transaksi lunas.</p>
                </div>
              </div>
              <div className={eoPanelBodyClass}>
                <OrganizerDetailGrid>
                  <OrganizerDetailItem label="Subtotal tiket">
                    {formatCurrency(report.summary.subtotal)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Diskon">
                    {formatCurrency(report.summary.discountAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Biaya layanan">
                    {formatCurrency(report.summary.serviceFeeAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Pajak lokal">
                    {formatCurrency(report.summary.localTaxAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Perlindungan">
                    {formatCurrency(report.summary.protectionAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Komisi platform">
                    {formatCurrency(report.summary.commissionAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Biaya gateway">
                    {formatCurrency(report.summary.gatewayFeeAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Dana organizer">
                    {formatCurrency(report.summary.organizerNetAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Refund order">
                    {formatCurrency(report.summary.refundedOrderAmount)}
                  </OrganizerDetailItem>
                </OrganizerDetailGrid>
              </div>
            </section>

            <section className={eoPanelClass}>
              <div className={eoPanelHeadClass}>
                <div>
                  <h2 className={eoPanelTitleClass}>Refund dan settlement</h2>
                  <p className={eoPanelDescClass}>Ringkasan kewajiban dana pada periode ini.</p>
                </div>
              </div>
              <div className={eoPanelBodyClass}>
                <OrganizerDetailGrid>
                  <OrganizerDetailItem label="Total permintaan refund">
                    {report.refunds.totalCount.toLocaleString('id-ID')}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Nilai refund">
                    {formatCurrency(report.refunds.totalAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Refund selesai">
                    {formatCurrency(report.refunds.completedAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Refund menunggu">
                    {report.refunds.pendingCount.toLocaleString('id-ID')}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Pengajuan settlement">
                    {report.payouts.totalCount.toLocaleString('id-ID')}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Total net settlement">
                    {formatCurrency(report.payouts.totalNetAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Settlement dibayar">
                    {formatCurrency(report.payouts.paidAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Settlement menunggu">
                    {formatCurrency(report.payouts.pendingAmount)}
                  </OrganizerDetailItem>
                  <OrganizerDetailItem label="Jumlah menunggu">
                    {report.payouts.pendingCount.toLocaleString('id-ID')}
                  </OrganizerDetailItem>
                </OrganizerDetailGrid>
              </div>
            </section>
          </div>

          <section className={eoPanelClass}>
            <div className={eoPanelHeadClass}>
              <div>
                <h2 className={eoPanelTitleClass}>Laporan per event</h2>
                <p className={eoPanelDescClass}>
                  {report.events.length.toLocaleString('id-ID')} event ditampilkan.
                </p>
              </div>
            </div>

            {report.events.length === 0 ? (
              <OrganizerEmptyState
                title="Belum ada event"
                description="Belum ada event sesuai filter."
              />
            ) : (
              <>
                <div className={eoTableWrapClass}>
                  <table className={eoTableClass}>
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Organizer</th>
                        <th>Status</th>
                        <th>Mulai</th>
                        <th>Order</th>
                        <th>Tiket</th>
                        <th>Pendapatan kotor</th>
                        <th>Biaya layanan</th>
                        <th>Komisi</th>
                        <th>Biaya gateway</th>
                        <th>Bagian organizer</th>
                        <th>Refund</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.events.map((row) => (
                        <tr key={row.eventId}>
                          <td>
                            <strong className={eoCellStrongClass}>{row.title}</strong>
                          </td>
                          <td>{row.organizerName}</td>
                          <td>
                            <StatusPill status={row.status} />
                          </td>
                          <td>{formatDateOnly(row.startAt)}</td>
                          <td>{row.orders.toLocaleString('id-ID')}</td>
                          <td>{row.ticketsSold.toLocaleString('id-ID')}</td>
                          <td>{formatCurrency(row.grossRevenue)}</td>
                          <td>{formatCurrency(row.serviceFeeAmount)}</td>
                          <td>{formatCurrency(row.commissionAmount)}</td>
                          <td>{formatCurrency(row.gatewayFeeAmount)}</td>
                          <td>{formatCurrency(row.organizerNetAmount)}</td>
                          <td>{formatCurrency(row.refundedOrderAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className={eoCardListClass}>
                  {report.events.map((row) => (
                    <article key={row.eventId} className={eoCardClass}>
                      <div className="flex items-start justify-between gap-3">
                        <div className={eoCardTitleClass}>
                          <strong>{row.title}</strong>
                          <span>{row.organizerName}</span>
                        </div>
                        <StatusPill status={row.status} />
                      </div>
                      <div className={eoCardMetaClass}>
                        <span>Mulai {formatDateOnly(row.startAt)}</span>
                      </div>
                      <dl className={cardMetricsClass}>
                        <div>
                          <dt className={cardMetricLabelClass}>Order</dt>
                          <dd className={cardMetricValueClass}>
                            {row.orders.toLocaleString('id-ID')}
                          </dd>
                        </div>
                        <div>
                          <dt className={cardMetricLabelClass}>Tiket</dt>
                          <dd className={cardMetricValueClass}>
                            {row.ticketsSold.toLocaleString('id-ID')}
                          </dd>
                        </div>
                        <div>
                          <dt className={cardMetricLabelClass}>Pendapatan kotor</dt>
                          <dd className={cardMetricValueClass}>
                            {formatCurrency(row.grossRevenue)}
                          </dd>
                        </div>
                        <div>
                          <dt className={cardMetricLabelClass}>Biaya layanan</dt>
                          <dd className={cardMetricValueClass}>
                            {formatCurrency(row.serviceFeeAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className={cardMetricLabelClass}>Komisi</dt>
                          <dd className={cardMetricValueClass}>
                            {formatCurrency(row.commissionAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className={cardMetricLabelClass}>Biaya gateway</dt>
                          <dd className={cardMetricValueClass}>
                            {formatCurrency(row.gatewayFeeAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className={cardMetricLabelClass}>Bagian organizer</dt>
                          <dd className={cardMetricValueClass}>
                            {formatCurrency(row.organizerNetAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className={cardMetricLabelClass}>Refund</dt>
                          <dd className={cardMetricValueClass}>
                            {formatCurrency(row.refundedOrderAmount)}
                          </dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}
