import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { apiClient, getErrorMessage } from '../../api/client'
import { PayoutProofImage } from '../../components/payout-proof-image'
import {
  DataState,
  DetailGrid,
  DetailItem,
  Notice,
  StatusPill,
  WorkspaceHeading,
  WorkspacePage,
} from '../../components/workspace-ui'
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

const metricsClass =
  'grid grid-cols-4 gap-[14px] [@media(max-width:900px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'
const metricClass =
  'grid min-h-24 content-center gap-[6px] rounded-[8px] border border-line bg-white p-[16px_18px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:min-h-20'
const metricLabelClass = 'text-[11px] font-[450] text-subtle'
const metricValueClass = 'text-[22px] font-semibold tracking-[-0.02em] text-brand-navy'
const panelClass =
  'min-w-0 scroll-mt-[126px] rounded-[8px] border border-line bg-white p-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4'
const sectionHeadingClass = 'mb-[18px]'
const sectionTitleClass = 'my-1 text-[17px] font-semibold tracking-[-0.01em] text-brand-navy'
const sectionTextClass = 'm-0 text-[13px] font-normal leading-[1.5] text-subtle'
const roleSelectClass = 'grid min-w-[min(220px,100%)] gap-[6px] text-[11px] font-bold text-subtle'
const roleSelectInputClass =
  'mt-[6px] min-h-[42px] w-full rounded-[6px] border border-[#dce4ee] bg-white px-[11px] py-[9px] text-xs text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const emptyClass = 'm-0 text-xs text-subtle'
const payoutActionClass = 'mt-[14px] flex flex-wrap items-center gap-3'
const hintClass =
  'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs leading-[1.5] text-[#345b7e]'
const primaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#2877a8] bg-[#2877a8] px-[14px] text-xs font-[650] text-white no-underline transition-[background-color,border-color,color] duration-150 hover:border-[#1f658f] hover:bg-[#1f658f] hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const secondaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-line bg-white px-[14px] text-xs font-[650] text-secondary no-underline transition-[background-color,border-color,color] duration-150 hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const tableWrapClass = 'w-full overflow-x-auto'
const tableClass =
  'w-full border-collapse text-left text-[11px] [@media(max-width:680px)]:min-w-[650px]'
const thClass =
  'whitespace-nowrap border-b border-[#edf1f5] px-[10px] py-3 align-middle text-[10px] font-[750] text-subtle'
const tdClass = 'border-b border-[#edf1f5] px-[10px] py-3 align-middle text-secondary'
const smallClass = 'mt-1 block text-[10px] text-subtle'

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
            <section className={metricsClass}>
              <article className={metricClass}>
                <span className={metricLabelClass}>Saldo tersedia</span>
                <strong className={metricValueClass}>{formatCurrency(summary.availableBalance)}</strong>
                <small className={metricLabelClass}>Saldo yang belum dialokasikan ke pengajuan pencairan</small>
              </article>
              <article className={metricClass}>
                <span className={metricLabelClass}>Dana ditahan</span>
                <strong className={metricValueClass}>{formatCurrency(summary.heldBalance)}</strong>
                <small className={metricLabelClass}>Menunggu keputusan atau transfer Super Admin</small>
              </article>
              <article className={metricClass}>
                <span className={metricLabelClass}>Penjualan</span>
                <strong className={metricValueClass}>{formatCurrency(totals.SALE ?? 0)}</strong>
                <small className={metricLabelClass}>Nilai tiket setelah voucher</small>
              </article>
              <article className={metricClass}>
                <span className={metricLabelClass}>Komisi platform</span>
                <strong className={metricValueClass}>{formatCurrency(-(totals.COMMISSION ?? 0))}</strong>
                <small className={metricLabelClass}>3% dari harga tiket setelah voucher</small>
              </article>
              <article className={metricClass}>
                <span className={metricLabelClass}>Biaya gateway</span>
                <strong className={metricValueClass}>{formatCurrency(-(totals.GATEWAY_FEE ?? 0))}</strong>
                <small className={metricLabelClass}>Dicatat saat rekonsiliasi</small>
              </article>
              <article className={metricClass}>
                <span className={metricLabelClass}>Refund</span>
                <strong className={metricValueClass}>{formatCurrency(-(totals.REFUND ?? 0))}</strong>
                <small className={metricLabelClass}>Termasuk pembalikan komisi</small>
              </article>
              <article className={metricClass}>
                <span className={metricLabelClass}>Sudah dicairkan</span>
                <strong className={metricValueClass}>{formatCurrency(totals.PAYOUT ?? 0)}</strong>
                <small className={metricLabelClass}>Transfer yang sudah ditandai lunas</small>
              </article>
            </section>

            <section className={panelClass}>
              <div className={sectionHeadingClass}>
                <div>
                  <span>PER EVENT</span>
                  <h2 className={sectionTitleClass}>Rincian dan pengajuan</h2>
                  <p className={sectionTextClass}>Pilih event untuk melihat saldo yang belum dicairkan.</p>
                </div>
                <label className={roleSelectClass}>
                  Event
                  <select
                    value={selectedEventId}
                    onChange={(event) => setManualEventId(event.target.value)}
                    className={roleSelectInputClass}
                  >
                    {events.map((event) => (
                      <option key={event.id} value={event.id}>{event.title}</option>
                    ))}
                  </select>
                </label>
              </div>

              {events.length === 0 && <p className={emptyClass}>Belum ada event.</p>}

              {selectedEvent && (
                <>
                  <DetailGrid>
                    <DetailItem label="Status event">
                      <StatusPill status={selectedEvent.status} />
                    </DetailItem>
                    <DetailItem label="Penjualan event">
                      {formatCurrency(eventFinance?.grossSales ?? 0)}
                    </DetailItem>
                    <DetailItem label="Komisi event">
                      {formatCurrency(eventFinance?.commissionTotal ?? 0)}
                    </DetailItem>
                    <DetailItem label="Refund event">
                      {formatCurrency(eventFinance?.refundTotal ?? 0)}
                    </DetailItem>
                    <DetailItem label="Saldo tersedia event">
                      {formatCurrency(eventFinance?.availableBalance ?? 0)}
                    </DetailItem>
                    <DetailItem label="Dana ditahan event">
                      {formatCurrency(eventFinance?.heldBalance ?? 0)}
                    </DetailItem>
                    <DetailItem label="Pencairan aktif">
                      {eventFinance?.activePayout
                        ? `${eventFinance.activePayout.payoutCode} · ${eventFinance.activePayout.status}`
                        : 'Tidak ada'}
                    </DetailItem>
                  </DetailGrid>

                  <div className={payoutActionClass}>
                    <button
                      className={primaryButtonClass}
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
                          className={secondaryButtonClass}
                          type="button"
                          disabled={requesting || finishingEvent}
                          onClick={() => void finishEventForTesting()}
                        >
                          {finishingEvent ? 'Menyelesaikan...' : 'Selesaikan event (testing)'}
                        </button>
                      )}
                    <span className={hintClass}>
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

            <section className={panelClass}>
              <div className={sectionHeadingClass}>
                <div>
                  <span>LEDGER</span>
                  <h2 className={sectionTitleClass}>Mutasi terakhir</h2>
                  <p className={sectionTextClass}>Dua puluh entri terbaru. Nilai negatif mengurangi saldo organizer.</p>
                </div>
              </div>
              <div className={tableWrapClass}>
                <table className={tableClass}>
                  <thead>
                    <tr>
                      <th className={thClass}>Jenis</th>
                      <th className={thClass}>Keterangan</th>
                      <th className={thClass}>Order</th>
                      <th className={thClass}>Nilai</th>
                      <th className={thClass}>Waktu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.entries.map((entry) => (
                      <tr key={entry.id}>
                        <td className={tdClass}>{entry.entryType}</td>
                        <td className={tdClass}>{entry.description ?? '—'}</td>
                        <td className={tdClass}>{entry.order?.orderCode ?? '—'}</td>
                        <td className={tdClass}>{formatCurrency(entry.amount)}</td>
                        <td className={tdClass}>{formatDate(entry.createdAt)}</td>
                      </tr>
                    ))}
                    {summary.entries.length === 0 && (
                      <tr>
                        <td className={tdClass} colSpan={5}>Belum ada mutasi keuangan untuk organizer ini.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={panelClass}>
              <div className={sectionHeadingClass}>
                <div>
                  <span>RIWAYAT PENCAIRAN</span>
                  <h2 className={sectionTitleClass}>Pencairan dana</h2>
                </div>
              </div>
              <div className={tableWrapClass}>
                <table className={tableClass}>
                  <thead>
                    <tr>
                      <th className={thClass}>Kode</th>
                      <th className={thClass}>Event</th>
                      <th className={thClass}>Rekening</th>
                      <th className={thClass}>Jumlah</th>
                      <th className={thClass}>Status</th>
                      <th className={thClass}>Diajukan</th>
                      <th className={thClass}>Bukti transfer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((payout) => (
                      <tr key={payout.id}>
                        <td className={tdClass}>{payout.payoutCode}</td>
                        <td className={tdClass}>{payout.event.title}</td>
                        <td className={tdClass}>
                          {payout.bankAccount.bankName}
                          <small className={smallClass}>{payout.bankAccount.accountNumber}</small>
                        </td>
                        <td className={tdClass}>{formatCurrency(payout.netAmount)}</td>
                        <td className={tdClass}><StatusPill status={payout.status} /></td>
                        <td className={tdClass}>{formatDate(payout.createdAt)}</td>
                        <td className={tdClass}>
                          {payout.status === 'PAID' && payout.hasTransferProof
                            ? <PayoutProofImage endpoint={`/manage/finance/payouts/${payout.id}/transfer-proof`} />
                            : '—'}
                        </td>
                      </tr>
                    ))}
                    {payouts.length === 0 && (
                      <tr><td className={tdClass} colSpan={7}>Belum ada pencairan.</td></tr>
                    )}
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
