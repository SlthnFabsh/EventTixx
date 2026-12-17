import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { apiClient, getErrorMessage } from '../../api/client'
import { DataState, Notice, StatusPill, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type {
  BankAccount,
  FinanceSummary,
  ManagedEventOption,
  PayoutSummary,
} from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatCurrency, formatDate, postData } from '../../features/workspace/workspace-api'

export function OrganizerFinancePage() {
  const { user } = useAuth()
  const [manualEventId, setManualEventId] = useState('')
  const [requesting, setRequesting] = useState(false)
  const [finishingEvent, setFinishingEvent] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  const eventsQuery = useApiQuery<ManagedEventOption[]>('/manage/events')
  const bankQuery = useApiQuery<BankAccount[]>('/manage/organizer/bank-accounts')
  const events = eventsQuery.data ?? []
  const selectedEventId = manualEventId
    || events.find((event) => event.status === 'FINISHED')?.id
    || events[0]?.id
    || ''
  const summaryQuery = useApiQuery<FinanceSummary>(
    selectedEventId
      ? `/manage/finance/summary?eventId=${encodeURIComponent(selectedEventId)}`
      : '/manage/finance/summary',
  )
  const payoutsQuery = useApiQuery<{ items: PayoutSummary[] }>('/manage/finance/payouts')

  if (!hasPermission(user, 'finance.view_own')) {
    return <Navigate to="/workspace" replace />
  }
  if (user?.organizer?.memberRole === 'GATE') {
    return <Navigate to="/workspace" replace />
  }

  const summary = summaryQuery.data
  const payouts = payoutsQuery.data?.items ?? []
  const selectedEvent = events.find((event) => event.id === selectedEventId)
  const eventFinance = summary?.event
  const verifiedPrimary = (bankQuery.data ?? []).some(
    (account) => account.isPrimary && account.status === 'VERIFIED',
  )

  const blockReason = !selectedEvent
    ? 'Pilih event terlebih dahulu.'
    : selectedEvent.status !== 'FINISHED'
      ? 'Pencairan hanya untuk event yang sudah selesai.'
      : eventFinance?.activePayout
        ? `Masih ada pencairan ${eventFinance.activePayout.payoutCode} yang berjalan.`
        : (eventFinance?.availableBalance ?? 0) <= 0
          ? 'Saldo event belum positif.'
          : !verifiedPrimary
            ? 'Belum ada rekening utama yang terverifikasi admin.'
            : ''

  const requestPayout = async () => {
    if (!selectedEventId || blockReason) return
    setRequesting(true)
    setActionError('')
    setNotice('')
    try {
      await postData<PayoutSummary>('/manage/finance/payouts', { eventId: selectedEventId })
      setNotice('Pengajuan pencairan dikirim. Admin akan meninjau dan memproses transfer.')
      summaryQuery.reload()
      payoutsQuery.reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setRequesting(false)
    }
  }

  const finishEventForTesting = async () => {
    if (!selectedEvent || !['PUBLISHED', 'ONGOING'].includes(selectedEvent.status)) return
    if (!window.confirm(`Tandai event "${selectedEvent.title}" selesai sekarang untuk testing pencairan?`)) return

    setFinishingEvent(true)
    setActionError('')
    setNotice('')
    try {
      if (selectedEvent.status === 'PUBLISHED') {
        await apiClient.patch(`/manage/events/${selectedEvent.id}`, { status: 'ONGOING' })
      }
      await apiClient.patch(`/manage/events/${selectedEvent.id}`, { status: 'FINISHED' })
      setNotice(`Event "${selectedEvent.title}" selesai. Anda dapat melanjutkan pengajuan pencairan.`)
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setFinishingEvent(false)
      eventsQuery.reload()
      summaryQuery.reload()
    }
  }

  const totals = summary?.totals ?? {}

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="SALDO DAN PENCAIRAN"
        title="Keuangan organizer"
        description="Penjualan masuk ke ledger platform. Pencairan ditransfer manual setelah event selesai dan rekonsiliasi."
      />

      <DataState loading={summaryQuery.loading} error={summaryQuery.error}>
        {summary && (
          <>
            <section className="workspace-metrics">
              <article className="workspace-metric">
                <span>Saldo tersedia</span>
                <strong>{formatCurrency(summary.availableBalance)}</strong>
                <small>Saldo yang belum dialokasikan ke pengajuan pencairan</small>
              </article>
              <article className="workspace-metric">
                <span>Dana ditahan</span>
                <strong>{formatCurrency(summary.heldBalance)}</strong>
                <small>Menunggu keputusan atau transfer Super Admin</small>
              </article>
              <article className="workspace-metric">
                <span>Penjualan</span>
                <strong>{formatCurrency(totals.SALE ?? 0)}</strong>
                <small>Nilai tiket setelah voucher</small>
              </article>
              <article className="workspace-metric">
                <span>Komisi platform</span>
                <strong>{formatCurrency(-(totals.COMMISSION ?? 0))}</strong>
                <small>3% dari harga tiket setelah voucher</small>
              </article>
              <article className="workspace-metric">
                <span>Biaya gateway</span>
                <strong>{formatCurrency(-(totals.GATEWAY_FEE ?? 0))}</strong>
                <small>Dicatat saat rekonsiliasi</small>
              </article>
              <article className="workspace-metric">
                <span>Refund</span>
                <strong>{formatCurrency(-(totals.REFUND ?? 0))}</strong>
                <small>Termasuk pembalikan komisi</small>
              </article>
              <article className="workspace-metric">
                <span>Sudah dicairkan</span>
                <strong>{formatCurrency(totals.PAYOUT ?? 0)}</strong>
                <small>Transfer yang sudah ditandai lunas</small>
              </article>
            </section>

            <section className="workspace-panel">
              <div className="workspace-section-heading">
                <div>
                  <span className="workspace-eyebrow">PER EVENT</span>
                  <h2>Rincian dan pengajuan</h2>
                  <p>Pilih event untuk melihat saldo yang belum dicairkan.</p>
                </div>
                <label className="workspace-role-select">
                  Event
                  <select
                    value={selectedEventId}
                    onChange={(event) => setManualEventId(event.target.value)}
                  >
                    {events.map((event) => (
                      <option key={event.id} value={event.id}>{event.title}</option>
                    ))}
                  </select>
                </label>
              </div>

              {events.length === 0 && <p className="workspace-empty">Belum ada event.</p>}

              {selectedEvent && (
                <>
                  <div className="workspace-detail-grid">
                    <div>
                      <span>Status event</span>
                      <strong><StatusPill status={selectedEvent.status} /></strong>
                    </div>
                    <div>
                      <span>Penjualan event</span>
                      <strong>{formatCurrency(eventFinance?.grossSales ?? 0)}</strong>
                    </div>
                    <div>
                      <span>Komisi event</span>
                      <strong>{formatCurrency(eventFinance?.commissionTotal ?? 0)}</strong>
                    </div>
                    <div>
                      <span>Refund event</span>
                      <strong>{formatCurrency(eventFinance?.refundTotal ?? 0)}</strong>
                    </div>
                    <div>
                      <span>Saldo tersedia event</span>
                      <strong>{formatCurrency(eventFinance?.availableBalance ?? 0)}</strong>
                    </div>
                    <div>
                      <span>Dana ditahan event</span>
                      <strong>{formatCurrency(eventFinance?.heldBalance ?? 0)}</strong>
                    </div>
                    <div>
                      <span>Pencairan aktif</span>
                      <strong>
                        {eventFinance?.activePayout
                          ? `${eventFinance.activePayout.payoutCode} · ${eventFinance.activePayout.status}`
                          : 'Tidak ada'}
                      </strong>
                    </div>
                  </div>

                  <div className="workspace-payout-action">
                    <button
                      className="workspace-button workspace-button-primary"
                      type="button"
                      disabled={requesting || finishingEvent || Boolean(blockReason) || !hasPermission(user, 'payout.request')}
                      onClick={() => void requestPayout()}
                    >
                      {requesting ? 'Mengajukan...' : 'Ajukan pencairan'}
                    </button>
                    {import.meta.env.DEV &&
                      hasPermission(user, 'event.update') &&
                      ['PUBLISHED', 'ONGOING'].includes(selectedEvent.status) && (
                        <button
                          className="workspace-button workspace-button-secondary"
                          type="button"
                          disabled={requesting || finishingEvent}
                          onClick={() => void finishEventForTesting()}
                        >
                          {finishingEvent ? 'Menyelesaikan...' : 'Selesaikan event (testing)'}
                        </button>
                      )}
                    <span className="workspace-hint">
                      {hasPermission(user, 'payout.request')
                        ? blockReason || `Saldo yang diajukan ${formatCurrency(eventFinance?.availableBalance ?? 0)}.`
                        : 'Peran Anda tidak dapat mengajukan pencairan.'}
                    </span>
                  </div>
                </>
              )}

              <Notice message={actionError} tone="error" />
              <Notice message={notice} />
            </section>

            <section className="workspace-panel">
              <div className="workspace-section-heading">
                <div>
                  <span className="workspace-eyebrow">LEDGER</span>
                  <h2>Mutasi terakhir</h2>
                  <p>Dua puluh entri terbaru. Nilai negatif mengurangi saldo organizer.</p>
                </div>
              </div>
              <div className="workspace-table-wrap">
                <table className="workspace-table">
                  <thead>
                    <tr><th>Jenis</th><th>Keterangan</th><th>Order</th><th>Nilai</th><th>Waktu</th></tr>
                  </thead>
                  <tbody>
                    {summary.entries.map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.entryType}</td>
                        <td>{entry.description ?? '—'}</td>
                        <td>{entry.order?.orderCode ?? '—'}</td>
                        <td>{formatCurrency(entry.amount)}</td>
                        <td>{formatDate(entry.createdAt)}</td>
                      </tr>
                    ))}
                    {summary.entries.length === 0 && (
                      <tr><td colSpan={5}>Belum ada mutasi keuangan untuk organizer ini.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="workspace-panel">
              <div className="workspace-section-heading">
                <div>
                  <span className="workspace-eyebrow">RIWAYAT PENCAIRAN</span>
                  <h2>Pencairan dana</h2>
                </div>
              </div>
              <div className="workspace-table-wrap">
                <table className="workspace-table">
                  <thead>
                    <tr><th>Kode</th><th>Event</th><th>Rekening</th><th>Jumlah</th><th>Status</th><th>Diajukan</th></tr>
                  </thead>
                  <tbody>
                    {payouts.map((payout) => (
                      <tr key={payout.id}>
                        <td>{payout.payoutCode}</td>
                        <td>{payout.event.title}</td>
                        <td>{payout.bankAccount.bankName}<small>{payout.bankAccount.accountNumber}</small></td>
                        <td>{formatCurrency(payout.netAmount)}</td>
                        <td><StatusPill status={payout.status} /></td>
                        <td>{formatDate(payout.createdAt)}</td>
                      </tr>
                    ))}
                    {payouts.length === 0 && <tr><td colSpan={6}>Belum ada pencairan.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </DataState>
    </WorkspacePage>
  )
}
