import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { getEvent, type PublicEvent, type TicketCategory } from '../features/events/event-api'
import {
  createGuestOrder,
  createSnapPayment,
  type CreatedOrder,
  type SnapPayment,
} from '../features/checkout/checkout-api'

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Jakarta',
})

export function CheckoutPage() {
  const { slug = '' } = useParams()
  const [searchParams] = useSearchParams()
  const [event, setEvent] = useState<PublicEvent | null>(null)
  const [categoryId, setCategoryId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [order, setOrder] = useState<CreatedOrder | null>(null)
  const [payment, setPayment] = useState<SnapPayment | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [startingPayment, setStartingPayment] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getEvent(slug)
      .then((data) => {
        if (!active) return
        setEvent(data)
        const available = data.categories?.filter(
          (category) => category.saleState === 'ON_SALE',
        ) ?? []
        const requestedCategory = searchParams.get('categoryId')
        const selected = available.find(
          (category) => category.id === requestedCategory,
        )
        setCategoryId(
          selected?.id ?? available[0]?.id ?? '',
        )
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [slug, searchParams])

  const availableCategories =
    event?.categories?.filter((category) => category.saleState === 'ON_SALE') ?? []
  const selectedCategory = availableCategories.find(
    (category) => category.id === categoryId,
  )

  const handleCreateOrder = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault()
    if (!event || !selectedCategory) return

    setSubmitting(true)
    setError('')
    try {
      const created = await createGuestOrder({
        eventId: event.id,
        items: [{ ticketCategoryId: selectedCategory.id, quantity }],
        pointsToUse: 0,
        buyer: { name, email, phone },
      })
      setOrder(created)
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreatePayment = async () => {
    if (!order) return
    setStartingPayment(true)
    setError('')
    try {
      const result = await createSnapPayment(order.orderCode, order.accessToken)
      if (!result.redirectUrl) {
        throw new Error('Tautan pembayaran dari Midtrans tidak tersedia.')
      }
      setPayment(result)
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setStartingPayment(false)
    }
  }

  if (loading) {
    return <div className="shell flow-page"><div className="notice-card">Memuat informasi checkout...</div></div>
  }
  if (!event) {
    return (
      <div className="shell flow-page">
        <div className="notice-card notice-error" role="alert">{error || 'Event tidak ditemukan.'}</div>
        <Link className="text-link" to="/events">Kembali ke daftar event</Link>
      </div>
    )
  }

  return (
    <section className="shell flow-page">
      <Link className="text-link" to={`/events/${event.slug}`}>← Kembali ke event</Link>
      <div className="flow-card">
        <span className="eyebrow">CHECKOUT TIKET</span>
        <h1>{event.title}</h1>
        <p className="flow-muted">{event.city} · {event.venueName}</p>

        {error && <div className="notice-card notice-error" role="alert">{error}</div>}

        {!order ? (
          <form className="flow-form" onSubmit={handleCreateOrder}>
            {availableCategories.length === 0 ? (
              <div className="notice-card">Belum ada kategori tiket yang tersedia untuk dijual.</div>
            ) : (
              <>
                <label>
                  Kategori tiket
                  <select
                    value={categoryId}
                    onChange={(eventChange) => {
                      setCategoryId(eventChange.target.value)
                      setQuantity(1)
                    }}
                    required
                  >
                    {availableCategories.map((category: TicketCategory) => (
                      <option key={category.id} value={category.id}>
                        {category.name} · {rupiah.format(category.price)} ({category.available} tersedia)
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Jumlah tiket
                  <input
                    type="number"
                    min={1}
                    max={selectedCategory?.maxPerOrder ?? 1}
                    value={quantity}
                    onChange={(eventChange) => {
                      const next = Number(eventChange.target.value)
                      setQuantity(Number.isFinite(next) ? next : 1)
                    }}
                    required
                  />
                </label>
                <div className="flow-total">
                  <span>Total sementara</span>
                  <strong>{rupiah.format((selectedCategory?.price ?? 0) * quantity)}</strong>
                </div>
                <div className="flow-form-divider" />
                <label>
                  Nama
                  <input value={name} onChange={(eventChange) => setName(eventChange.target.value)} minLength={2} maxLength={100} required />
                </label>
                <label>
                  Email
                  <input type="email" value={email} onChange={(eventChange) => setEmail(eventChange.target.value)} required />
                </label>
                <label>
                  Nomor telepon
                  <input type="tel" value={phone} onChange={(eventChange) => setPhone(eventChange.target.value)} placeholder="08xxxxxxxxxx" required />
                </label>
                <button className="button button-primary flow-submit" type="submit" disabled={submitting || !selectedCategory}>
                  {submitting ? 'Membuat order...' : 'Buat order'}
                </button>
              </>
            )}
          </form>
        ) : (
          <div className="flow-result">
            <div className="notice-card">
              <strong>Order berhasil dibuat</strong>
              <dl className="order-summary">
                <div><dt>Kode order</dt><dd>{order.orderCode}</dd></div>
                <div><dt>Total</dt><dd>{rupiah.format(order.totalAmount)}</dd></div>
                <div><dt>Batas pembayaran</dt><dd>{dateFormatter.format(new Date(order.expiresAt))} WIB</dd></div>
              </dl>
            </div>
            {!payment ? (
              <button className="button button-primary flow-submit" type="button" onClick={handleCreatePayment} disabled={startingPayment}>
                {startingPayment ? 'Menghubungkan ke Midtrans...' : 'Lanjut ke pembayaran'}
              </button>
            ) : (
              <a className="button button-primary flow-submit" href={payment.redirectUrl ?? undefined}>
                Bayar di Midtrans
              </a>
            )}
            <Link
              className="text-link"
              to={`/orders/${encodeURIComponent(order.orderCode)}?token=${encodeURIComponent(order.accessToken)}`}
            >
              Cek status order
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}
