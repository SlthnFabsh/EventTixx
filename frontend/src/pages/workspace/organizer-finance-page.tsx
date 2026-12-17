import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { apiClient, getErrorMessage } from '../../api/client'
import { PayoutProofImage } from '../../components/payout-proof-image'
import { WorkspaceSelect } from '../../components/workspace-select'
import { DetailGrid, DetailItem, Notice, StatusPill } from '../../components/workspace-ui'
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
import { wsButtonPrimary, wsButtonSecondary } from './events/shared'

const pageClass = 'grid gap-[22px] [@media(max-width:680px)]:gap-[15px]'
const headingClass =
  'flex scroll-mt-[130px] items-center justify-between gap-6 [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-stretch [@media(max-width:760px)]:gap-[14px] [@media(max-width:680px)]:block'
const headingTitleClass =
  'mt-[6px] mb-[6px] text-[clamp(22px,2.5vw,28px)] font-semibold tracking-[-0.02em] text-brand-navy'
const headingTextClass = 'm-0 text-[13px] leading-[1.5] font-normal text-subtle'
const metricsClass =
  'grid grid-cols-4 gap-3 [@media(max-width:1100px)]:grid-cols-3 [@media(max-width:760px)]:grid-cols-2 [@media(max-width:560px)]:grid-cols-1'
const metricClass =
  'grid min-h-[116px] min-w-0 content-center gap-[6px] rounded-[10px] border border-line bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] [&>span]:text-[11px] [&>span]:font-medium [&>span]:text-subtle [&>strong]:text-[clamp(20px,2vw,26px)] [&>strong]:leading-[1.1] [&>strong]:font-[650] [&>strong]:tracking-[-0.025em] [&>strong]:text-brand-navy [&>strong]:[overflow-wrap:anywhere] [&>small]:text-[10px] [&>small]:leading-[1.35] [&>small]:text-subtle'
const panelClass =
  'min-w-0 scroll-mt-[126px] overflow-hidden rounded-[8px] border border-line bg-white p-0 shadow-[0_1px_3px_rgba(0,0,0,0.03)]'
const panelHeadClass =
  'flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-stretch'
const panelTitleClass = 'm-0 text-[15px] font-[650] tracking-[-0.01em] text-brand-navy'
const panelDescClass = 'mb-0 mt-1 text-xs leading-[1.45] text-subtle'
const panelBodyClass = 'grid gap-4 px-5 py-5 [@media(max-width:760px)]:px-4'
const payoutActionClass = 'flex flex-wrap items-center gap-3'
const hintClass =
  'm-0 rounded-[6px] border border-line-light bg-[#f8fafc] px-[14px] py-3 text-xs leading-[1.5] text-subtle'
const errorBoxClass =
  'flex flex-wrap items-center justify-between gap-[10px] rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-[14px] py-3 text-xs text-[#9c3438]'
const skeletonBlockClass = 'animate-pulse rounded-[6px] bg-[#eef2f6]'
const skeletonTableWrapClass = 'w-full overflow-hidden [@media(max-width:760px)]:hidden'
const skeletonCardWrapClass = 'hidden gap-3 px-4 pb-4 [@media(max-width:760px)]:grid'
const skeletonCardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const emptyClass =
  'grid justify-items-center gap-2 px-5 py-12 text-center [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-9 [&_h2]:m-0 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-brand-navy [&_p]:m-0 [&_p]:max-w-[420px] [&_p]:text-xs [&_p]:leading-[1.55] [&_p]:text-subtle'
const emptyTextClass = 'm-0 text-xs text-subtle'
const tableWrapClass = 'w-full overflow-x-auto [@media(max-width:760px)]:hidden'
const tableClass =
  'w-full border-collapse text-left text-xs [&_th]:border-t [&_th]:border-b [&_th]:border-line-light [&_th]:bg-[#f8fafc] [&_th]:px-[14px] [&_th]:py-[11px] [&_th]:text-left [&_th]:text-[10px] [&_th]:font-[750] [&_th]:tracking-[0.02em] [&_th]:uppercase [&_th]:whitespace-nowrap [&_th]:text-subtle [&_th:first-child]:pl-5 [&_td]:border-b [&_td]:border-[#edf1f5] [&_td]:px-[14px] [&_td]:py-3 [&_td]:align-middle [&_td]:text-secondary [&_td:first-child]:pl-5 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover_td]:bg-[#fbfdff] [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-[10px] [&_td_small]:text-subtle'
const cellStrongClass = 'block text-xs font-semibold text-brand-navy'
const cellSubClass = 'mt-[3px] block text-[10px] text-subtle'
const cardListClass =
  'hidden [@media(max-width:760px)]:grid [@media(max-width:760px)]:gap-3 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:pb-4'
const cardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const cardTitleClass =
  'grid min-w-0 flex-1 gap-[2px] [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_span]:text-[11px] [&_span]:text-subtle [&_span]:[overflow-wrap:anywhere]'
const cardMetaClass = 'flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-secondary'
const cardFootClass = 'flex items-center justify-between gap-3 text-[11px] text-secondary'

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
  const eventOptions = events.length > 0
    ? events.map((event) => ({ value: event.id, label: event.title }))
    : [{ value: '', label: 'Belum ada event' }]

  return (
    <div className={pageClass}>
      <header className={headingClass}>
        <div>
          <h1 className={headingTitleClass}>Pencairan</h1>
          <p className={headingTextClass}>
            Penjualan masuk ke ledger platform. Pencairan ditransfer manual setelah event selesai dan rekonsiliasi.
          </p>
        </div>
      </header>

      {summaryQuery.loading ? (
        <>
          <span className="sr-only" role="status">Memuat data pencairan...</span>
          <div className={metricsClass} aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6].map((item) => (
              <article key={item} className={metricClass}>
                <div className={`${skeletonBlockClass} h-3 w-24`} />
                <div className={`${skeletonBlockClass} h-7 w-32`} />
                <div className={`${skeletonBlockClass} h-2.5 w-[80%]`} />
              </article>
            ))}
          </div>
          <section className={panelClass} aria-hidden="true">
            <div className={skeletonTableWrapClass}>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th>Jenis</th>
                    <th>Keterangan</th>
                    <th>Order</th>
                    <th>Nilai</th>
                    <th>Waktu</th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3].map((row) => (
                    <tr key={row}>
                      <td><div className={`${skeletonBlockClass} h-3 w-20`} /></td>
                      <td><div className={`${skeletonBlockClass} h-3 w-[75%]`} /></td>
                      <td><div className={`${skeletonBlockClass} h-3 w-28`} /></td>
                      <td><div className={`${skeletonBlockClass} h-3 w-20`} /></td>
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
                      <div className={`${skeletonBlockClass} h-3 w-[50%]`} />
                      <div className={`${skeletonBlockClass} h-2.5 w-[70%]`} />
                    </div>
                    <div className={`${skeletonBlockClass} h-3 w-20`} />
                  </div>
                  <div className={`${skeletonBlockClass} h-2.5 w-[60%]`} />
                </div>
              ))}
            </div>
          </section>
        </>
      ) : summaryQuery.error ? (
        <div className={errorBoxClass} role="alert">
          <span>{summaryQuery.error}</span>
          <button
            type="button"
            className={wsButtonSecondary}
            onClick={() => {
              summaryQuery.reload()
              payoutsQuery.reload()
            }}
          >
            Coba lagi
          </button>
        </div>
      ) : summary ? (
        <>
          <section className={metricsClass} aria-label="Ringkasan saldo organizer">
            <article className={metricClass}>
              <span>Saldo tersedia</span>
              <strong>{formatCurrency(summary.availableBalance)}</strong>
              <small>Saldo yang belum dialokasikan ke pengajuan pencairan</small>
            </article>
            <article className={metricClass}>
              <span>Dana ditahan</span>
              <strong>{formatCurrency(summary.heldBalance)}</strong>
              <small>Menunggu keputusan atau transfer Super Admin</small>
            </article>
            <article className={metricClass}>
              <span>Penjualan</span>
              <strong>{formatCurrency(totals.SALE ?? 0)}</strong>
              <small>Nilai tiket setelah voucher</small>
            </article>
            <article className={metricClass}>
              <span>Komisi platform</span>
              <strong>{formatCurrency(-(totals.COMMISSION ?? 0))}</strong>
              <small>3% dari harga tiket setelah voucher</small>
            </article>
            <article className={metricClass}>
              <span>Biaya gateway</span>
              <strong>{formatCurrency(-(totals.GATEWAY_FEE ?? 0))}</strong>
              <small>Dicatat saat rekonsiliasi</small>
            </article>
            <article className={metricClass}>
              <span>Refund</span>
              <strong>{formatCurrency(-(totals.REFUND ?? 0))}</strong>
              <small>Termasuk pembalikan komisi</small>
            </article>
            <article className={metricClass}>
              <span>Sudah dicairkan</span>
              <strong>{formatCurrency(totals.PAYOUT ?? 0)}</strong>
              <small>Transfer yang sudah ditandai lunas</small>
            </article>
          </section>

          <section className={panelClass}>
            <div className={panelHeadClass}>
              <div>
                <h2 className={panelTitleClass}>Rincian dan pengajuan</h2>
                <p className={panelDescClass}>Pilih event untuk melihat saldo yang belum dicairkan.</p>
              </div>
              <WorkspaceSelect
                value={selectedEventId}
                options={eventOptions}
                onChange={setManualEventId}
                ariaLabel="Pilih event"
                disabled={events.length === 0}
                className="w-[240px] max-w-full [@media(max-width:760px)]:w-full"
              />
            </div>

            <div className={panelBodyClass}>
              {events.length === 0 && <p className={emptyTextClass}>Belum ada event.</p>}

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
                      className={wsButtonPrimary}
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
                          className={wsButtonSecondary}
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
            </div>
          </section>

          <section className={panelClass}>
            <div className={panelHeadClass}>
              <div>
                <h2 className={panelTitleClass}>Mutasi terakhir</h2>
                <p className={panelDescClass}>Dua puluh entri terbaru. Nilai negatif mengurangi saldo organizer.</p>
              </div>
            </div>
            {summary.entries.length > 0 ? (
              <>
                <div className={tableWrapClass}>
                  <table className={tableClass}>
                    <thead>
                      <tr>
                        <th>Jenis</th>
                        <th>Keterangan</th>
                        <th>Order</th>
                        <th>Nilai</th>
                        <th>Waktu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.entries.map((entry) => (
                        <tr key={entry.id}>
                          <td><strong className={cellStrongClass}>{entry.entryType}</strong></td>
                          <td>{entry.description ?? '—'}</td>
                          <td>{entry.order?.orderCode ?? '—'}</td>
                          <td>{formatCurrency(entry.amount)}</td>
                          <td>{formatDate(entry.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className={cardListClass}>
                  {summary.entries.map((entry) => (
                    <article className={cardClass} key={entry.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className={cardTitleClass}>
                          <strong>{entry.entryType}</strong>
                          <span>{entry.description ?? '—'}</span>
                        </div>
                        <strong className="flex-none text-xs font-semibold text-brand-navy">{formatCurrency(entry.amount)}</strong>
                      </div>
                      <div className={cardMetaClass}>
                        <span>{entry.order?.orderCode ?? '—'}</span>
                        <span>·</span>
                        <span>{formatDate(entry.createdAt)}</span>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className={emptyClass}>
                <h2>Belum ada mutasi</h2>
                <p>Belum ada mutasi keuangan untuk organizer ini.</p>
              </div>
            )}
          </section>

          <section className={panelClass}>
            <div className={panelHeadClass}>
              <div>
                <h2 className={panelTitleClass}>Pencairan dana</h2>
                <p className={panelDescClass}>Riwayat pengajuan dan status transfer pencairan.</p>
              </div>
            </div>
            {payouts.length > 0 ? (
              <>
                <div className={tableWrapClass}>
                  <table className={tableClass}>
                    <thead>
                      <tr>
                        <th>Kode</th>
                        <th>Event</th>
                        <th>Rekening</th>
                        <th>Jumlah</th>
                        <th>Status</th>
                        <th>Diajukan</th>
                        <th>Bukti transfer</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payouts.map((payout) => (
                        <tr key={payout.id}>
                          <td><strong className={cellStrongClass}>{payout.payoutCode}</strong></td>
                          <td>{payout.event.title}</td>
                          <td>
                            {payout.bankAccount.bankName}
                            <small className={cellSubClass}>{payout.bankAccount.accountNumber}</small>
                          </td>
                          <td>{formatCurrency(payout.netAmount)}</td>
                          <td><StatusPill status={payout.status} /></td>
                          <td>{formatDate(payout.createdAt)}</td>
                          <td>
                            {payout.status === 'PAID' && payout.hasTransferProof
                              ? <PayoutProofImage endpoint={`/manage/finance/payouts/${payout.id}/transfer-proof`} />
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className={cardListClass}>
                  {payouts.map((payout) => (
                    <article className={cardClass} key={payout.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className={cardTitleClass}>
                          <strong>{payout.event.title}</strong>
                          <span>{payout.payoutCode}</span>
                        </div>
                        <StatusPill status={payout.status} />
                      </div>
                      <div className={cardMetaClass}>
                        <span>{payout.bankAccount.bankName}</span>
                        <span>·</span>
                        <span>{payout.bankAccount.accountNumber}</span>
                      </div>
                      <div className={cardFootClass}>
                        <span>{formatDate(payout.createdAt)}</span>
                        <strong className="text-xs font-semibold text-brand-navy">{formatCurrency(payout.netAmount)}</strong>
                      </div>
                      {payout.status === 'PAID' && payout.hasTransferProof && (
                        <PayoutProofImage endpoint={`/manage/finance/payouts/${payout.id}/transfer-proof`} />
                      )}
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className={emptyClass}>
                <h2>Belum ada pencairan</h2>
                <p>Belum ada pencairan.</p>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
