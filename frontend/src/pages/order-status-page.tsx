import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import {
  getTicketsByToken,
  resendTicketEmail,
  syncPaymentStatus,
  type OrderPaymentStatus,
  type OrderTickets,
} from '../features/checkout/checkout-api'

const orderStatusLabel: Record<string, string> = {
  PENDING: 'Menunggu pembayaran',
  PAID: 'Pembayaran berhasil',
  EXPIRED: 'Order kedaluwarsa',
  FAILED: 'Pembayaran gagal',
  CANCELLED: 'Order dibatalkan',
  REFUNDED: 'Pembayaran dikembalikan',
}

export function OrderStatusPage() {
  const { orderCode = '' } = useParams()
  const [searchParams] = useSearchParams()
  const accessToken = searchParams.get('token') ?? ''
  const [refreshKey, setRefreshKey] = useState(0)
  const [status, setStatus] = useState<OrderPaymentStatus | null>(null)
  const [tickets, setTickets] = useState<OrderTickets | null>(null)
  const [qrImages, setQrImages] = useState<Record<string, string>>({})
  const [qrError, setQrError] = useState('')
  const [checking, setChecking] = useState(true)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [emailMessage, setEmailMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!tickets) return

    Promise.all(
      tickets.tickets.map(async (ticket) => [
        ticket.ticketCode,
        await QRCode.toDataURL(ticket.qrToken, {
          width: 240,
          margin: 2,
          errorCorrectionLevel: 'M',
        }),
      ] as const),
    )
      .then((entries) => {
        if (active) setQrImages(Object.fromEntries(entries))
      })
      .catch(() => {
        if (active) setQrError('Kode QR tidak dapat ditampilkan. Gunakan kode tiket untuk check-in.')
      })

    return () => {
      active = false
    }
  }, [tickets])

  useEffect(() => {
    let active = true
    if (!accessToken) {
      return () => {
        active = false
      }
    }

    syncPaymentStatus(orderCode, accessToken)
      .then(async (result) => {
        if (!active) return
        setStatus(result)
        if (result.orderStatus === 'PAID') {
          const orderTickets = await getTicketsByToken(accessToken)
          if (active) setTickets(orderTickets)
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause))
      })
      .finally(() => {
        if (active) setChecking(false)
      })

    return () => {
      active = false
    }
  }, [accessToken, orderCode, refreshKey])

  return (
    <section className="shell flow-page">
      <div className="flow-card">
        <span className="eyebrow">STATUS ORDER</span>
        <h1>{orderCode}</h1>
        {!accessToken && (
          <div className="notice-card notice-error" role="alert">
            Token akses order tidak ditemukan. Buka kembali tautan dari proses checkout.
          </div>
        )}
        {checking && accessToken && <div className="notice-card">Memeriksa status pembayaran...</div>}
        {error && <div className="notice-card notice-error" role="alert">{error}</div>}
        {!checking && status && (
          <div className={`notice-card${status.orderStatus === 'PAID' ? ' status-success' : ''}`}>
            <strong>{orderStatusLabel[status.orderStatus] ?? status.orderStatus}</strong>
            <p>
              Status order: {status.orderStatus}
              {status.paymentStatus ? ` · Status pembayaran: ${status.paymentStatus}` : ''}
            </p>
          </div>
        )}
        {!checking && !tickets && (
          <button
            className="button button-primary flow-submit"
            type="button"
            onClick={() => {
              setChecking(true)
              setError('')
              setTickets(null)
              setRefreshKey((current) => current + 1)
            }}
          >
            Cek status lagi
          </button>
        )}
        {tickets && (
          <section className="ticket-result">
            <h2>{tickets.event.title}</h2>
            <p className="flow-muted">{tickets.event.venueName}</p>
            {tickets.tickets.map((ticket) => (
              <article className="issued-ticket" key={ticket.ticketCode}>
                <div>
                  <strong>{ticket.category}</strong>
                  <span>{ticket.ticketCode} · {ticket.status}</span>
                </div>
                {qrImages[ticket.ticketCode] ? (
                  <img
                    className="ticket-qr"
                    src={qrImages[ticket.ticketCode]}
                    alt={`QR tiket ${ticket.ticketCode}`}
                  />
                ) : (
                  <span className="flow-muted">Membuat kode QR...</span>
                )}
                <details>
                  <summary>Lihat isi QR / token check-in</summary>
                  <code>{ticket.qrToken}</code>
                </details>
              </article>
            ))}
            {qrError && <div className="notice-card notice-error" role="alert">{qrError}</div>}
            <button
              className="button button-primary flow-submit"
              type="button"
              disabled={sendingEmail}
              onClick={async () => {
                setSendingEmail(true)
                setEmailMessage('')
                try {
                  const result = await resendTicketEmail(orderCode, accessToken)
                  setEmailMessage(
                    result.sent
                      ? 'Email tiket berhasil dikirim. Cek inbox dan folder spam.'
                      : `Email belum terkirim setelah ${result.attempts} percobaan. Periksa konfigurasi SMTP.`,
                  )
                } catch (cause) {
                  setEmailMessage(getErrorMessage(cause))
                } finally {
                  setSendingEmail(false)
                }
              }}
            >
              {sendingEmail ? 'Mengirim email...' : 'Kirim ulang email tiket'}
            </button>
            {emailMessage && <div className="notice-card" role="status">{emailMessage}</div>}
          </section>
        )}
        <p><Link className="text-link" to="/events">Kembali ke event</Link></p>
      </div>
    </section>
  )
}
