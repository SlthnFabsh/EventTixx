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

const shellClass =
  'mx-auto w-[min(1180px,calc(100%_-_64px))] [@media(max-width:900px)]:w-[min(100%_-_44px,700px)] [@media(max-width:640px)]:w-[calc(100%_-_36px)]'
const noticeClass = 'mt-[26px] rounded-[10px] border border-line bg-white px-6 py-[22px] text-[13px] text-muted'
const noticeErrorClass = `${noticeClass} border-[#f2d6d6] bg-[#fffafa] text-[#9b4545]`
const noticeSuccessClass = `${noticeClass} border-[#b7e5c7] bg-[#f5fff8] text-[#28643d]`
const submitButtonClass =
  'inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-[14px] rounded-sm border-0 bg-brand-deep px-[19px] text-xs font-bold text-white shadow-[0_8px_18px_rgba(11,98,168,0.18)] transition-[background,transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-brand-deep-hover hover:shadow-[0_10px_24px_rgba(11,98,168,0.25)] disabled:cursor-wait disabled:opacity-65 disabled:hover:translate-y-0'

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
    <section className={`${shellClass} min-h-[65vh] py-9 pb-20 [@media(max-width:640px)]:py-6 [@media(max-width:640px)]:pb-12`}>
      <div className="mx-auto mt-6 w-[min(100%,680px)] rounded-md border border-line bg-white p-[26px] [@media(max-width:640px)]:px-4 [@media(max-width:640px)]:py-5">
        <span className="text-[9px] font-extrabold tracking-[1.45px] text-brand-deep">STATUS ORDER</span>
        <h1 className="mt-[10px] mb-[6px] font-heading text-[25px] leading-[1.3] font-extrabold tracking-[-0.7px] [@media(max-width:640px)]:text-[22px]">
          {orderCode}
        </h1>
        {!accessToken && (
          <div className={noticeErrorClass} role="alert">
            Token akses order tidak ditemukan. Buka kembali tautan dari proses checkout.
          </div>
        )}
        {checking && accessToken && (
          <div className={noticeClass}>Memeriksa status pembayaran...</div>
        )}
        {error && (
          <div className={noticeErrorClass} role="alert">
            {error}
          </div>
        )}
        {!checking && status && (
          <div className={status.orderStatus === 'PAID' ? noticeSuccessClass : noticeClass}>
            <strong>{orderStatusLabel[status.orderStatus] ?? status.orderStatus}</strong>
            <p className="my-[13px]">
              Status order: {status.orderStatus}
              {status.paymentStatus ? ` · Status pembayaran: ${status.paymentStatus}` : ''}
            </p>
          </div>
        )}
        {!checking && !tickets && (
          <button
            className={submitButtonClass}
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
          <section className="mt-6">
            <h2 className="m-0 font-heading text-xl font-extrabold">{tickets.event.title}</h2>
            <p className="text-xs text-muted">{tickets.event.venueName}</p>
            {tickets.tickets.map((ticket) => (
              <article
                className="mt-3 grid gap-3 rounded-sm border border-line p-4"
                key={ticket.ticketCode}
              >
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <strong>{ticket.category}</strong>
                  <span className="text-muted">{ticket.ticketCode} · {ticket.status}</span>
                </div>
                {qrImages[ticket.ticketCode] ? (
                  <img
                    className="h-auto w-[min(240px,100%)] rounded-[6px] border border-line bg-white p-2"
                    src={qrImages[ticket.ticketCode]}
                    alt={`QR tiket ${ticket.ticketCode}`}
                  />
                ) : (
                  <span className="text-xs text-muted">Membuat kode QR...</span>
                )}
              </article>
            ))}
            {qrError && (
              <div className={noticeErrorClass} role="alert">
                {qrError}
              </div>
            )}
            <button
              className={submitButtonClass}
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
            {emailMessage && (
              <div className={noticeClass} role="status">
                {emailMessage}
              </div>
            )}
          </section>
        )}
        <p className="my-4">
          <Link className="text-[11px] font-bold text-ink hover:text-brand-deep" to="/events">
            Kembali ke event
          </Link>
        </p>
      </div>
    </section>
  )
}
