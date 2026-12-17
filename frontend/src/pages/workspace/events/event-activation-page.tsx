import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { DataState, DetailGrid, DetailItem, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, postData } from '../../../features/workspace/workspace-api'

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
    paymentId ? `/manage/activation/payments/${paymentId}` : null,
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
        `/manage/activation/payments/${paymentId}/pay`,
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
      await postData(`/manage/activation/payments/${paymentId}/sync`)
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
      <WorkspacePage>
        <WorkspaceHeading
          eyebrow="AKTIVASI EVENT"
          title="Rincian pembayaran aktivasi"
          description="Biaya aktivasi Gate dan akun Gate tambahan. Jumlah tiket tidak memengaruhi biaya."
          aside={<Link to="/workspace/my-events" className="workspace-button workspace-button-secondary">Kembali ke event</Link>}
        />
        <DataState loading={quoteQuery.loading} error={quoteQuery.error} empty={!quote}>
          {quote && (
            <section className="workspace-panel event-activation-panel">
              <div className="workspace-panel-heading">
                <div>
                  <h2>{quote.event.title}</h2>
                  <p>Bayar aktivasi Gate dan akun tambahan, bukan kuota tiket.</p>
                </div>
              </div>
              <DetailGrid>
                <DetailItem label="Kuota tiket (bebas biaya)">{quote.ticketQuota.toLocaleString('id-ID')} tiket</DetailItem>
                <DetailItem label="Kategori tiket">{quote.categoryCount} kategori aktif</DetailItem>
                <DetailItem label="Akun Gate">{quote.gateAccountCount} akun</DetailItem>
              </DetailGrid>
              <dl className="event-activation-costs">
                {quote.ticketFee > 0 && <div><dt>Biaya penerbitan tiket</dt><dd>{formatCurrency(quote.ticketFee)}</dd></div>}
                <div><dt>Aktivasi Gate System</dt><dd>{formatCurrency(quote.gateActivationFee)}</dd></div>
                <div><dt>Tambahan akun Gate ({quote.additionalGateAccountCount})</dt><dd>{formatCurrency(quote.additionalGateFee)}</dd></div>
                {quote.activationPaid && <div><dt>Biaya Gate yang telah dibayar</dt><dd>-{formatCurrency(quote.paidAmount)}</dd></div>}
                <div className="event-activation-total">
                  <dt>{quote.activationPaid ? 'Tambahan yang perlu dibayar' : 'Total pembayaran'}</dt>
                  <dd>{formatCurrency(quote.dueAmount)}</dd>
                </div>
              </dl>
              {quote.activationPaid ? (
                <div className="workspace-alert workspace-alert-success" role="status">
                  Biaya aktivasi event sudah lunas. Anda dapat melanjutkan pengajuan review.
                </div>
              ) : (
                <p className="workspace-message">
                  Invoice aktivasi Gate terpisah dari pembelian tiket. Jumlah tiket yang disediakan tidak mengubah biaya ini.
                </p>
              )}
              {actionError && <div className="workspace-alert workspace-alert-error" role="alert">{actionError}</div>}
              <div className="event-activation-actions">
                <Link to="/workspace/my-events" className="workspace-button workspace-button-secondary">Kembali ke pengaturan event</Link>
                {quote.activationPaid
                  ? ['DRAFT', 'REJECTED'].includes(quote.event.status) && (
                    <button
                      type="button"
                      className="workspace-button workspace-button-primary"
                      onClick={() => void submitQuotedEventForReview()}
                      disabled={busy}
                    >
                      {busy ? 'Mengajukan...' : 'Ajukan review'}
                    </button>
                  )
                  : (
                    <button
                      type="button"
                      className="workspace-button workspace-button-primary"
                      onClick={() => void createInvoice()}
                      disabled={busy}
                    >
                      {busy ? 'Membuat invoice...' : 'Lanjutkan ke pembayaran'}
                    </button>
                  )}
              </div>
            </section>
          )}
        </DataState>
      </WorkspacePage>
    )
  }

  if (!paymentId) return <Navigate to="/workspace/my-events" replace />

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="INVOICE AKTIVASI"
        title="Status pembayaran"
        description="Status lunas hanya ditentukan dari verifikasi Midtrans, bukan dari halaman kembali."
        aside={<Link to="/workspace/my-events" className="workspace-button workspace-button-secondary">Kembali ke event</Link>}
      />
      <DataState loading={invoiceQuery.loading} error={invoiceQuery.error} empty={!invoice}>
        {invoice && (
          <section className="workspace-panel event-activation-panel">
            <div className="workspace-panel-heading">
              <div>
                <h2>{invoice.event.title}</h2>
                <p>Invoice {invoice.invoiceNumber} · dibuat {formatDate(invoice.createdAt)}</p>
              </div>
              <StatusPill status={invoice.status} />
            </div>
            <DetailGrid>
              <DetailItem label={isGateOnlyInvoice ? 'Kuota tiket (bebas biaya)' : 'Kuota tiket invoice'}>
                {invoice.ticketQuota.toLocaleString('id-ID')} tiket
              </DetailItem>
              <DetailItem label="Jumlah kategori">{invoice.categoryCount}</DetailItem>
              <DetailItem label="Akun Gate">{invoice.gateAccountCount}</DetailItem>
              <DetailItem label="Jenis invoice">
                {invoice.kind === 'INITIAL' ? 'Aktivasi awal' : isGateOnlyInvoice ? 'Penambahan akun Gate' : 'Perubahan aktivasi lama'}
              </DetailItem>
            </DetailGrid>
            {invoice.previousPaidAmount > 0 && (
              <p className="workspace-message">
                {isGateOnlyInvoice
                  ? 'Tagihan tambahan akun Gate hanya mencakup biaya yang belum dibayar. Kuota tiket tidak menambah biaya aktivasi.'
                  : 'Invoice ini mengikuti rincian harga yang berlaku saat invoice dibuat.'}
              </p>
            )}
            <dl className="event-activation-costs">
              {invoice.ticketFee > 0 && <div><dt>Biaya penerbitan tiket</dt><dd>{formatCurrency(invoice.ticketFee)}</dd></div>}
              <div><dt>Aktivasi Gate System</dt><dd>{formatCurrency(invoice.gateActivationFee)}</dd></div>
              <div><dt>Tambahan akun Gate</dt><dd>{formatCurrency(invoice.additionalGateFee)}</dd></div>
              {invoice.previousPaidAmount > 0 && (
                <div>
                  <dt>{isGateOnlyInvoice ? 'Biaya Gate sebelumnya' : 'Pembayaran aktivasi sebelumnya'}</dt>
                  <dd>{formatCurrency(invoice.previousPaidAmount)}</dd>
                </div>
              )}
              <div className="event-activation-total">
                <dt>{invoice.previousPaidAmount > 0 ? 'Tagihan tambahan' : 'Total invoice'}</dt>
                <dd>{formatCurrency(invoice.grossAmount)}</dd>
              </div>
            </dl>
            {notice && <div className="workspace-alert workspace-alert-success" role="status">{notice}</div>}
            {actionError && <div className="workspace-alert workspace-alert-error" role="alert">{actionError}</div>}
            {invoice.status === 'PAID' && invoice.paidAt && (
              <p className="workspace-alert workspace-alert-success" role="status">
                {invoice.kind === 'INITIAL'
                  ? `Pembayaran terverifikasi pada ${formatDate(invoice.paidAt)}.`
                  : `Tagihan tambahan lunas pada ${formatDate(invoice.paidAt)}. Perubahan kuota telah diaktifkan.`}
              </p>
            )}
            {invoice.status === 'PENDING' && (
              <p className="workspace-message">
                Jika Anda sudah menyelesaikan pembayaran, periksa status kembali. Webhook Midtrans akan memperbarui invoice secara otomatis.
              </p>
            )}
            <div className="event-activation-actions">
              <Link to="/workspace/my-events" className="workspace-button workspace-button-secondary">Kembali ke event</Link>
              {invoice.status === 'PENDING' && (
                <>
                  <button type="button" className="workspace-button workspace-button-secondary" onClick={() => void syncPayment()} disabled={busy}>
                    Periksa status
                  </button>
                  <button type="button" className="workspace-button workspace-button-primary" onClick={() => void payInvoice()} disabled={busy}>
                    {busy ? 'Menyiapkan pembayaran...' : 'Bayar sekarang'}
                  </button>
                </>
              )}
              {invoice.status === 'PAID' && invoice.kind === 'INITIAL' && (
                <button type="button" className="workspace-button workspace-button-primary" onClick={() => void submitForReview()} disabled={busy}>
                  {busy ? 'Mengajukan...' : 'Ajukan review'}
                </button>
              )}
            </div>
          </section>
        )}
      </DataState>
    </WorkspacePage>
  )
}
