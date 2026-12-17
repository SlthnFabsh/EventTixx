import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { DataState, DetailGrid, DetailItem, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminEvent, AdminReport, PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDateOnly } from '../../../features/workspace/workspace-api'
import {
  downloadCsv,
  SaCard,
  SaCardHead,
  SaField,
  SaFilters,
  SaStatCard,
  SaTrendChart,
  saButtonPrimary,
  saButtonQuiet,
  saCellStrongClass,
  saFieldGrowClass,
  saFilterActionsClass,
  saTableClass,
  saTableWrapClass,
  type SaTrendPoint,
} from './shared'

const formatChartDay = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
    new Date(`${value}T00:00:00`),
  )

const statsGridClass =
  'grid grid-cols-4 gap-[14px] [@media(max-width:1100px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'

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
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="LAPORAN"
        title="Reports"
        description="Laporan penjualan dan keuangan seluruh event, lengkap dengan komisi, biaya layanan, refund, dan settlement."
        aside={
          <button
            type="button"
            className={saButtonPrimary}
            onClick={exportReport}
            disabled={!report}
          >
            Export CSV
          </button>
        }
      />

      <SaCard>
        <SaCardHead
          title="Filter laporan"
          description="Pilih periode dan event. Kosongkan filter untuk melihat seluruh data."
        />
        <SaFilters
          onSubmit={applyFilters}
          label="Filter laporan penjualan"
        >
          <SaField label="Dari tanggal">
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </SaField>
          <SaField label="Sampai tanggal">
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </SaField>
          <SaField label="Event" className={saFieldGrowClass}>
            <select value={eventId} onChange={(event) => setEventId(event.target.value)}>
              <option value="">Semua event</option>
              {eventOptions.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
          </SaField>
          <div className={saFilterActionsClass}>
            <button type="submit" className={saButtonPrimary} disabled={reportQuery.loading}>
              Terapkan
            </button>
            {(applied.from || applied.to || applied.eventId) && (
              <button type="button" className={saButtonQuiet} onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </SaFilters>
      </SaCard>

      <DataState loading={reportQuery.loading} error={reportQuery.error} empty={!report}>
        {report && (
          <>
            <div className={statsGridClass}>
              <SaStatCard
                label="Pendapatan Kotor"
                value={formatCurrency(report.summary.grossRevenue)}
                hint={`${report.summary.paidOrders.toLocaleString('id-ID')} order lunas`}
                tone="green"
              />
              <SaStatCard
                label="Tiket Terjual"
                value={report.summary.ticketsSold.toLocaleString('id-ID')}
                hint="Dari order berstatus lunas"
                tone="blue"
              />
              <SaStatCard
                label="Pendapatan Platform"
                value={formatCurrency(report.summary.platformRevenue)}
                hint="Komisi platform dan biaya layanan"
                tone="blue"
              />
              <SaStatCard
                label="Bagian Organizer"
                value={formatCurrency(report.summary.organizerNetAmount)}
                hint="Setelah komisi dan biaya gateway"
                tone="amber"
              />
            </div>

            <SaCard>
              <SaCardHead
                title="Tren penjualan harian"
                description="Pendapatan kotor dari order lunas pada periode terpilih."
              />
              <SaTrendChart
                points={chartPoints}
                ariaLabel="Grafik pendapatan kotor harian"
                formatValue={formatCurrency}
                emptyText="Belum ada penjualan pada periode ini."
              />
            </SaCard>

            <div>
              <SaCard>
                <SaCardHead title="Rincian pendapatan" description="Komposisi nilai transaksi lunas." />
                <DetailGrid>
                  <DetailItem label="Subtotal tiket">{formatCurrency(report.summary.subtotal)}</DetailItem>
                  <DetailItem label="Diskon">{formatCurrency(report.summary.discountAmount)}</DetailItem>
                  <DetailItem label="Biaya layanan">{formatCurrency(report.summary.serviceFeeAmount)}</DetailItem>
                  <DetailItem label="Pajak lokal">{formatCurrency(report.summary.localTaxAmount)}</DetailItem>
                  <DetailItem label="Perlindungan">{formatCurrency(report.summary.protectionAmount)}</DetailItem>
                  <DetailItem label="Komisi platform">{formatCurrency(report.summary.commissionAmount)}</DetailItem>
                  <DetailItem label="Biaya gateway">{formatCurrency(report.summary.gatewayFeeAmount)}</DetailItem>
                  <DetailItem label="Dana organizer">{formatCurrency(report.summary.organizerNetAmount)}</DetailItem>
                  <DetailItem label="Refund order">{formatCurrency(report.summary.refundedOrderAmount)}</DetailItem>
                </DetailGrid>
              </SaCard>

              <SaCard>
                <SaCardHead title="Refund dan settlement" description="Ringkasan kewajiban dana pada periode ini." />
                <DetailGrid>
                  <DetailItem label="Total permintaan refund">{report.refunds.totalCount.toLocaleString('id-ID')}</DetailItem>
                  <DetailItem label="Nilai refund">{formatCurrency(report.refunds.totalAmount)}</DetailItem>
                  <DetailItem label="Refund selesai">{formatCurrency(report.refunds.completedAmount)}</DetailItem>
                  <DetailItem label="Refund menunggu">{report.refunds.pendingCount.toLocaleString('id-ID')}</DetailItem>
                  <DetailItem label="Pengajuan settlement">{report.payouts.totalCount.toLocaleString('id-ID')}</DetailItem>
                  <DetailItem label="Total net settlement">{formatCurrency(report.payouts.totalNetAmount)}</DetailItem>
                  <DetailItem label="Settlement dibayar">{formatCurrency(report.payouts.paidAmount)}</DetailItem>
                  <DetailItem label="Settlement menunggu">{formatCurrency(report.payouts.pendingAmount)}</DetailItem>
                  <DetailItem label="Jumlah menunggu">{report.payouts.pendingCount.toLocaleString('id-ID')}</DetailItem>
                </DetailGrid>
              </SaCard>
            </div>

            <SaCard>
              <SaCardHead
                title="Laporan per event"
                description={`${report.events.length.toLocaleString('id-ID')} event ditampilkan.`}
              />
              <DataState
                loading={false}
                error=""
                empty={report.events.length === 0}
                emptyText="Belum ada event sesuai filter."
              >
                <div className={saTableWrapClass}>
                  <table className={saTableClass}>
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
                          <td data-label="Event">
                            <strong className={saCellStrongClass}>{row.title}</strong>
                          </td>
                          <td data-label="Organizer">{row.organizerName}</td>
                          <td data-label="Status"><StatusPill status={row.status} /></td>
                          <td data-label="Mulai">{formatDateOnly(row.startAt)}</td>
                          <td data-label="Order">{row.orders.toLocaleString('id-ID')}</td>
                          <td data-label="Tiket">{row.ticketsSold.toLocaleString('id-ID')}</td>
                          <td data-label="Pendapatan kotor">{formatCurrency(row.grossRevenue)}</td>
                          <td data-label="Biaya layanan">{formatCurrency(row.serviceFeeAmount)}</td>
                          <td data-label="Komisi">{formatCurrency(row.commissionAmount)}</td>
                          <td data-label="Biaya gateway">{formatCurrency(row.gatewayFeeAmount)}</td>
                          <td data-label="Bagian organizer">{formatCurrency(row.organizerNetAmount)}</td>
                          <td data-label="Refund">{formatCurrency(row.refundedOrderAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </DataState>
            </SaCard>
          </>
        )}
      </DataState>
    </WorkspacePage>
  )
}
