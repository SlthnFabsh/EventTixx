import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, postData } from '../../../features/workspace/workspace-api'
import {
  eoAlertErrorClass,
  eoAlertSuccessClass,
  eoButtonPrimary,
  eoButtonSecondary,
  eoMessageClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
} from '../event-organizer/ui'
import {
  OrganizerDetailGrid,
  OrganizerDetailItem,
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from '../event-organizer/ui-components'

type ActivationQuote = {
  event: { id: string; title: string; status: string }
  ticketQuota: number
  categoryCount: number
  gateAccountCount: number
  ticketFee: number
  gateActivationFee: number
  additionalGateFee: number
  additionalGateAccountCount: number
  totalAmount: number
  paidAmount: number
  dueAmount: number
  activationPaid: boolean
}

type ActivationInvoice = {
  id: string
  invoiceNumber: string
  kind: string
  status: string
  grossAmount: number
  previousPaidAmount: number
  ticketFee: number
  gateActivationFee: number
  additionalGateFee: number
  ticketQuota: number
  categoryCount: number
  gateAccountCount: number
  pricingSnapshot: { model?: string }
  redirectUrl: string | null
  paidAt: string | null
  createdAt: string
  event: { id: string; title: string }
}

const headerActionClass = `${eoButtonSecondary} whitespace-nowrap [@media(max-width:760px)]:w-full`
const costsClass = 'm-0 grid gap-0 border-t border-line-light'
const costRowClass = 'flex justify-between gap-4 border-b border-line-light py-3'
const totalRowClass = 'flex justify-between gap-4 pt-4 text-[17px] font-bold text-brand-navy'
const costTermClass = 'text-subtle'
const costValueClass = 'm-0 text-right font-semibold text-brand-navy'
const totalValueClass = 'm-0 text-right font-semibold text-brand-deep'
const actionsClass =
  'flex flex-wrap justify-end gap-[10px] [@media(max-width:760px)]:flex-col-reverse [@media(max-width:760px)]:items-stretch [@media(max-width:760px)]:[&>*]:w-full [@media(max-width:760px)]:[&>*]:justify-center'

export function EventActivationPage() {
  const { eventId, paymentId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const quoteQuery = useApiQuery<ActivationQuote>(
    eventId ? `/manage/events/${eventId}/activation/quote` : null,
  )
  const invoiceQuery = useApiQuery<ActivationInvoice>(
    paymentId ? `/manage/events/activation/payments/${paymentId}` : null,
  )

  if (!hasPermission(user, 'event.update')) {
    return <Navigate to="/workspace" replace />
  }

  const quote = quoteQuery.data
  const invoice = invoiceQuery.data
  const isGateOnlyInvoice = invoice?.pricingSnapshot.model === 'GATE_ONLY'

  const createInvoice = async () => {
    if (!eventId) return
    setBusy(true)
    setActionError('')
    try {
      const created = await postData<ActivationInvoice>(`/manage/events/${eventId}/activation/payments`)
      navigate(`/workspace/activation/${created.id}`)
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const submitQuotedEventForReview = async () => {
    if (!quote) return
    setBusy(true)
    setActionError('')
    try {
      await postData(`/manage/events/${quote.event.id}/submit`)
      navigate('/workspace/my-events', { replace: true })
    } catch (cause) {
      setActionError(getErrorMessage(cause))
      setBusy(false)
    }
  }

  const payInvoice = async () => {
    if (!paymentId) return
    setBusy(true)
    setActionError('')
    try {
      const payment = await postData<{ redirectUrl: string }>(
        `/manage/events/activation/payments/${paymentId}/pay`,
      )
      window.location.assign(payment.redirectUrl)
    } catch (cause) {
      setActionError(getErrorMessage(cause))
      setBusy(false)
    }
  }

  const syncPayment = async () => {
    if (!paymentId) return
    setBusy(true)
    setActionError('')
    setNotice('')
    try {
      await postData(`/manage/events/activation/payments/${paymentId}/sync`)
      invoiceQuery.reload()
      setNotice('Status pembayaran berhasil diperiksa ulang ke Midtrans.')
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const submitForReview = async () => {
    if (!invoice) return
    setBusy(true)
    setActionError('')
    try {
      await postData(`/manage/events/${invoice.event.id}/submit`)
      setNotice('Event berhasil diajukan ke Super Admin. Proses approval tetap mengikuti alur yang berlaku.')
      navigate('/workspace/my-events', { replace: true, state: { activationNotice: true } })
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  if (eventId) {
    return (
      <div className={eoPageClass}>
        <OrganizerPageHeader
          title="Rincian pembayaran aktivasi"
          description="Biaya hanya untuk aktivasi Gate System dan akun Gate tambahan (jika ada)."
          action={<Link to="/workspace/my-events" className={headerActionClass}>Kembali ke event</Link>}
        />
        {quoteQuery.loading && !quote ? (
          <section className={eoPanelClass}>
            <OrganizerPanelLoading message="Memuat rincian aktivasi..." />
          </section>
        ) : quoteQuery.error && !quote ? (
          <OrganizerErrorState message={quoteQuery.error} onRetry={quoteQuery.reload} />
        ) : !quote ? (
          <section className={eoPanelClass}>
            <OrganizerEmptyState
              title="Rincian aktivasi belum tersedia"
              description="Muat ulang halaman untuk mengambil rincian terbaru."
            />
          </section>
        ) : (
          <section className={eoPanelClass}>
            <div className={eoPanelHeadClass}>
              <div>
                <h2 className={eoPanelTitleClass}>{quote.event.title}</h2>
                <p className={eoPanelDescClass}>Rincian biaya aktivasi Gate System dan akun Gate tambahan.</p>
              </div>
            </div>
            <div className={eoPanelBodyClass}>
              <OrganizerDetailGrid>
                <OrganizerDetailItem label="Kuota tiket (bebas biaya)">{quote.ticketQuota.toLocaleString('id-ID')} tiket</OrganizerDetailItem>
                <OrganizerDetailItem label="Kategori tiket">{quote.categoryCount} kategori aktif</OrganizerDetailItem>
                <OrganizerDetailItem label="Akun Gate">{quote.gateAccountCount} akun</OrganizerDetailItem>
              </OrganizerDetailGrid>
              <dl className={costsClass}>
                {quote.ticketFee > 0 && <div className={costRowClass}><dt className={costTermClass}>Biaya penerbitan tiket</dt><dd className={costValueClass}>{formatCurrency(quote.ticketFee)}</dd></div>}
                <div className={costRowClass}><dt className={costTermClass}>Aktivasi Gate System</dt><dd className={costValueClass}>{formatCurrency(quote.gateActivationFee)}</dd></div>
                <div className={costRowClass}><dt className={costTermClass}>Tambahan akun Gate ({quote.additionalGateAccountCount})</dt><dd className={costValueClass}>{formatCurrency(quote.additionalGateFee)}</dd></div>
                {quote.activationPaid && <div className={costRowClass}><dt className={costTermClass}>Biaya Gate yang telah dibayar</dt><dd className={costValueClass}>-{formatCurrency(quote.paidAmount)}</dd></div>}
                <div className={totalRowClass}>
                  <dt className={costTermClass}>{quote.activationPaid ? 'Tambahan yang perlu dibayar' : 'Total pembayaran'}</dt>
                  <dd className={totalValueClass}>{formatCurrency(quote.dueAmount)}</dd>
                </div>
              </dl>
              {quote.activationPaid ? (
                <div className={eoAlertSuccessClass} role="status">
                  Biaya aktivasi event sudah lunas. Anda dapat melanjutkan pengajuan review.
                </div>
              ) : (
                <p className={eoMessageClass}>
                  Tagihan ini khusus aktivasi Gate. Transaksi penjualan tiket terpisah dan jumlah tiket tidak memengaruhi biaya aktivasi.
                </p>
              )}
              {actionError && <div className={eoAlertErrorClass} role="alert">{actionError}</div>}
              <div className={actionsClass}>
                <Link to="/workspace/my-events" className={eoButtonSecondary}>Kembali ke pengaturan event</Link>
                {quote.activationPaid
                  ? ['DRAFT', 'REJECTED'].includes(quote.event.status) && (
                    <button
                      type="button"
                      className={eoButtonPrimary}
                      onClick={() => void submitQuotedEventForReview()}
                      disabled={busy}
                    >
                      {busy ? 'Mengajukan...' : 'Ajukan review'}
                    </button>
                  )
                  : (
                    <button
                      type="button"
                      className={eoButtonPrimary}
                      onClick={() => void createInvoice()}
                      disabled={busy}
                    >
                      {busy ? 'Membuat invoice...' : 'Lanjutkan ke pembayaran'}
                    </button>
                  )}
              </div>
            </div>
          </section>
        )}
      </div>
    )
  }

  if (!paymentId) return <Navigate to="/workspace/my-events" replace />

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Status pembayaran"
        description="Status lunas hanya ditentukan dari verifikasi Midtrans, bukan dari halaman kembali."
        action={<Link to="/workspace/my-events" className={headerActionClass}>Kembali ke event</Link>}
      />
      {invoiceQuery.loading && !invoice ? (
        <section className={eoPanelClass}>
          <OrganizerPanelLoading message="Memuat status pembayaran..." />
        </section>
      ) : invoiceQuery.error && !invoice ? (
        <OrganizerErrorState message={invoiceQuery.error} onRetry={invoiceQuery.reload} />
      ) : !invoice ? (
        <section className={eoPanelClass}>
          <OrganizerEmptyState
            title="Invoice aktivasi belum tersedia"
            description="Muat ulang halaman untuk mengambil status pembayaran terbaru."
          />
        </section>
      ) : (
        <section className={eoPanelClass}>
          <div className={eoPanelHeadClass}>
            <div>
              <h2 className={eoPanelTitleClass}>{invoice.event.title}</h2>
              <p className={eoPanelDescClass}>Invoice {invoice.invoiceNumber} · dibuat {formatDate(invoice.createdAt)}</p>
            </div>
            <StatusPill status={invoice.status} className="self-start" />
          </div>
          <div className={eoPanelBodyClass}>
            <OrganizerDetailGrid>
              <OrganizerDetailItem label={isGateOnlyInvoice ? 'Kuota tiket (bebas biaya)' : 'Kuota tiket invoice'}>
                {invoice.ticketQuota.toLocaleString('id-ID')} tiket
              </OrganizerDetailItem>
              <OrganizerDetailItem label="Jumlah kategori">{invoice.categoryCount}</OrganizerDetailItem>
              <OrganizerDetailItem label="Akun Gate">{invoice.gateAccountCount}</OrganizerDetailItem>
              <OrganizerDetailItem label="Jenis invoice">
                {invoice.kind === 'INITIAL' ? 'Aktivasi awal' : isGateOnlyInvoice ? 'Penambahan akun Gate' : 'Perubahan aktivasi lama'}
              </OrganizerDetailItem>
            </OrganizerDetailGrid>
            {invoice.previousPaidAmount > 0 && (
              <p className={eoMessageClass}>
                {isGateOnlyInvoice
                  ? 'Tagihan tambahan akun Gate hanya mencakup biaya yang belum dibayar. Kuota tiket tidak menambah biaya aktivasi.'
                  : 'Invoice ini mengikuti rincian harga yang berlaku saat invoice dibuat.'}
              </p>
            )}
            <dl className={costsClass}>
              {invoice.ticketFee > 0 && <div className={costRowClass}><dt className={costTermClass}>Biaya penerbitan tiket</dt><dd className={costValueClass}>{formatCurrency(invoice.ticketFee)}</dd></div>}
              <div className={costRowClass}><dt className={costTermClass}>Aktivasi Gate System</dt><dd className={costValueClass}>{formatCurrency(invoice.gateActivationFee)}</dd></div>
              <div className={costRowClass}><dt className={costTermClass}>Tambahan akun Gate</dt><dd className={costValueClass}>{formatCurrency(invoice.additionalGateFee)}</dd></div>
              {invoice.previousPaidAmount > 0 && (
                <div className={costRowClass}>
                  <dt className={costTermClass}>{isGateOnlyInvoice ? 'Biaya Gate sebelumnya' : 'Pembayaran aktivasi sebelumnya'}</dt>
                  <dd className={costValueClass}>{formatCurrency(invoice.previousPaidAmount)}</dd>
                </div>
              )}
              <div className={totalRowClass}>
                <dt className={costTermClass}>{invoice.previousPaidAmount > 0 ? 'Tagihan tambahan' : 'Total invoice'}</dt>
                <dd className={totalValueClass}>{formatCurrency(invoice.grossAmount)}</dd>
              </div>
            </dl>
            {invoice.status === 'PENDING' && invoice.ticketFee > 0 && (
              <div className={eoAlertErrorClass} role="alert">
                Invoice lama ini masih memuat biaya penerbitan tiket. Jangan lanjutkan pembayaran; hubungi Super Admin untuk penanganan.
              </div>
            )}
            {notice && <div className={eoAlertSuccessClass} role="status">{notice}</div>}
            {actionError && <div className={eoAlertErrorClass} role="alert">{actionError}</div>}
            {invoice.status === 'PAID' && invoice.paidAt && (
              <div className={eoAlertSuccessClass} role="status">
                {invoice.kind === 'INITIAL'
                  ? `Pembayaran terverifikasi pada ${formatDate(invoice.paidAt)}.`
                  : `Tagihan tambahan lunas pada ${formatDate(invoice.paidAt)}. Perubahan kuota telah diaktifkan.`}
              </div>
            )}
            {invoice.status === 'PENDING' && (
              <p className={eoMessageClass}>
                Jika Anda sudah menyelesaikan pembayaran, periksa status kembali. Webhook Midtrans akan memperbarui invoice secara otomatis.
              </p>
            )}
            <div className={actionsClass}>
              <Link to="/workspace/my-events" className={eoButtonSecondary}>Kembali ke event</Link>
              {invoice.status === 'PENDING' && (
                <>
                  <button type="button" className={eoButtonSecondary} onClick={() => void syncPayment()} disabled={busy}>
                    Periksa status
                  </button>
                  {invoice.ticketFee === 0 && (
                    <button type="button" className={eoButtonPrimary} onClick={() => void payInvoice()} disabled={busy}>
                      {busy ? 'Menyiapkan pembayaran...' : 'Bayar sekarang'}
                    </button>
                  )}
                </>
              )}
              {invoice.status === 'PAID' && invoice.kind === 'INITIAL' && (
                <button type="button" className={eoButtonPrimary} onClick={() => void submitForReview()} disabled={busy}>
                  {busy ? 'Mengajukan...' : 'Ajukan review'}
                </button>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
