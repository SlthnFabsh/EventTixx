import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../features/auth/auth-hook'
import { getEvent, type PublicEvent, type TicketCategory } from '../features/events/event-api'
import {
  createOrder,
  createSnapPayment,
  getCheckoutPricing,
  validateVoucher,
  type CheckoutPricingSettings,
  type CreatedOrder,
  type TaxBasis,
  type VoucherQuote,
} from '../features/checkout/checkout-api'

type AttendeeForm = {
  ticketCategoryId: string
  fullName: string
  dateOfBirth: string
  gender: 'MALE' | 'FEMALE' | ''
}

type CompletedAttendee = Omit<AttendeeForm, 'gender'> & {
  gender: 'MALE' | 'FEMALE'
}

const isCompletedAttendee = (attendee: AttendeeForm): attendee is CompletedAttendee =>
  Boolean(
    attendee.fullName.trim() &&
    attendee.dateOfBirth &&
    (attendee.gender === 'MALE' || attendee.gender === 'FEMALE'),
  )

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

const dateOnly = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'long',
  timeZone: 'Asia/Jakarta',
})

const createBlankAttendees = (quantity: number, ticketCategoryId: string): AttendeeForm[] =>
  Array.from({ length: quantity }, () => ({
    ticketCategoryId,
    fullName: '',
    dateOfBirth: '',
    gender: '',
  }))

const rateLabel = (rateBps: number) =>
  `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(rateBps / 100)}%`

const taxBaseFor = (
  basis: TaxBasis,
  subtotal: number,
  discountAmount: number,
  serviceFeeAmount: number,
) => {
  if (basis === 'AFTER_DISCOUNT') return Math.max(0, subtotal - discountAmount)
  if (basis === 'AFTER_SERVICE_FEE') return Math.max(0, subtotal - discountAmount) + serviceFeeAmount
  return subtotal
}

const formatCountdown = (seconds: number) => {
  const minutes = Math.floor(seconds / 60)
  const remaining = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`
}

export function CheckoutPage() {
  const { slug = '' } = useParams()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const [event, setEvent] = useState<PublicEvent | null>(null)
  const [pricing, setPricing] = useState<CheckoutPricingSettings | null>(null)
  const [categoryId, setCategoryId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [attendees, setAttendees] = useState<AttendeeForm[]>([])
  const [email, setEmail] = useState(user?.email ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [protectionSelected, setProtectionSelected] = useState(false)
  const [voucherCode, setVoucherCode] = useState('')
  const [voucherQuote, setVoucherQuote] = useState<VoucherQuote | null>(null)
  const [voucherMessage, setVoucherMessage] = useState('')
  const [order, setOrder] = useState<CreatedOrder | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [loading, setLoading] = useState(true)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const [submitting, setSubmitting] = useState(false)
  const [validatingVoucher, setValidatingVoucher] = useState(false)
  const [startingPayment, setStartingPayment] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([getEvent(slug), getCheckoutPricing()])
      .then(([eventData, pricingData]) => {
        if (!active) return
        const available = eventData.categories?.filter(
          (category) => category.saleState === 'ON_SALE',
        ) ?? []
        const requestedCategory = searchParams.get('categoryId')
        const selected = available.find((category) => category.id === requestedCategory)
          ?? available[0]
        setEvent(eventData)
        setPricing(pricingData)
        setCategoryId(selected?.id ?? '')
        setAttendees(createBlankAttendees(1, selected?.id ?? ''))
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

  useEffect(() => {
    if (!order) return
    const updateCountdown = () => {
      setRemainingSeconds(Math.max(
        0,
        Math.ceil((new Date(order.expiresAt).getTime() - Date.now()) / 1000),
      ))
    }
    updateCountdown()
    const timer = window.setInterval(updateCountdown, 1000)
    return () => window.clearInterval(timer)
  }, [order])

  const availableCategories =
    event?.categories?.filter((category) => category.saleState === 'ON_SALE') ?? []
  const selectedCategory = availableCategories.find(
    (category) => category.id === categoryId,
  )
  const maxQuantity = selectedCategory
    ? Math.min(selectedCategory.maxPerOrder, selectedCategory.available, 100)
    : 0
  const subtotal = (selectedCategory?.price ?? 0) * quantity
  const discountAmount = voucherQuote?.discountAmount ?? 0
  const previewServiceFee = pricing
    ? Math.floor((subtotal * pricing.serviceFeeRateBps) / 10_000)
    : 0
  const previewTax = pricing
    ? Math.floor((taxBaseFor(
        pricing.taxBasis,
        subtotal,
        discountAmount,
        previewServiceFee,
      ) * pricing.localTaxRateBps) / 10_000)
    : 0
  const previewProtection = pricing && pricing.protectionEnabled && protectionSelected
    ? pricing.protectionAmount * quantity
    : 0
  const previewTotal = subtotal - discountAmount + previewServiceFee + previewTax + previewProtection

  const clearVoucher = () => {
    setVoucherQuote(null)
    setVoucherMessage('')
  }

  const changeQuantity = (nextQuantity: number) => {
    const safeQuantity = Math.max(1, Math.min(nextQuantity, maxQuantity))
    setQuantity(safeQuantity)
    setAttendees((current) => Array.from({ length: safeQuantity }, (_, index) => (
      current[index] ?? {
        ticketCategoryId: categoryId,
        fullName: '',
        dateOfBirth: '',
        gender: '',
      }
    )))
    clearVoucher()
  }

  const changeCategory = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId)
    setQuantity(1)
    setAttendees(createBlankAttendees(1, nextCategoryId))
    clearVoucher()
  }

  const updateAttendee = (
    index: number,
    field: keyof Omit<AttendeeForm, 'ticketCategoryId'>,
    value: string,
  ) => {
    setAttendees((current) => current.map((attendee, attendeeIndex) => (
      attendeeIndex === index
        ? { ...attendee, [field]: value }
        : attendee
    )))
  }

  const handleApplyVoucher = async () => {
    if (!event || !selectedCategory || !voucherCode.trim()) {
      setVoucherMessage('Masukkan kode voucher terlebih dahulu.')
      return
    }

    setValidatingVoucher(true)
    setVoucherMessage('')
    setError('')
    try {
      const quote = await validateVoucher({
        eventId: event.id,
        voucherCode: voucherCode.trim(),
        items: [{ ticketCategoryId: selectedCategory.id, quantity }],
      })
      setVoucherQuote(quote)
      setVoucherCode(quote.voucherCode)
      setVoucherMessage('Voucher berhasil diterapkan.')
    } catch (cause) {
      setVoucherQuote(null)
      setVoucherMessage(getErrorMessage(cause))
    } finally {
      setValidatingVoucher(false)
    }
  }

  const handleCreateOrder = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault()
    if (!event || !selectedCategory || !pricing || quantity < 1 || quantity > maxQuantity) return

    const completedAttendees = attendees.filter(isCompletedAttendee)
    if (completedAttendees.length !== quantity) {
      setError('Lengkapi nama, tanggal lahir, dan jenis kelamin setiap pengunjung.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const created = await createOrder({
        eventId: event.id,
        items: [{ ticketCategoryId: selectedCategory.id, quantity }],
        attendees: completedAttendees.map(({ ticketCategoryId, fullName, dateOfBirth, gender }) => ({
          ticketCategoryId,
          fullName,
          dateOfBirth,
          gender,
        })),
        ...(voucherQuote ? { voucherCode: voucherQuote.voucherCode } : {}),
        protectionSelected,
        pointsToUse: 0,
        buyer: {
          ...(!user ? { name: attendees[0]?.fullName ?? '' } : {}),
          email,
          phone,
        },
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
    if (remainingSeconds <= 0) {
      setError('Batas waktu pembayaran telah berakhir. Silakan buat order baru.')
      return
    }
    setStartingPayment(true)
    setError('')
    try {
      const result = await createSnapPayment(order.orderCode, order.accessToken)
      if (!result.redirectUrl) {
        throw new Error('Tautan pembayaran dari Midtrans tidak tersedia.')
      }
      window.location.assign(result.redirectUrl)
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setStartingPayment(false)
    }
  }

  if (loading) {
    return <div className="shell flow-page"><div className="notice-card">Memuat informasi checkout...</div></div>
  }
  if (!event || !pricing) {
    return (
      <div className="shell flow-page">
        <div className="notice-card notice-error" role="alert">
          {error || 'Informasi checkout belum tersedia.'}
        </div>
        <Link className="text-link" to="/events">Kembali ke daftar event</Link>
      </div>
    )
  }

  const eventDate = new Date(event.startAt)
  return (
    <section className="shell flow-page checkout-page">
      <Link className="text-link checkout-back-link" to={`/events/${event.slug}`}>← Kembali ke event</Link>
      <div className="checkout-step-line">Langkah 2 dari 3 <span aria-hidden="true">·</span> Detail pesanan</div>
      <h1 className="checkout-event-title">{event.title}</h1>
      <p className="checkout-event-meta">
        {dateFormatter.format(eventDate)} WIB · {event.venueName}, {event.city}
        {event.venueAddress ? ` · ${event.venueAddress}` : ''}
      </p>

      {error && <div className="notice-card notice-error checkout-page-error" role="alert">{error}</div>}

      <form className="checkout-layout" onSubmit={handleCreateOrder}>
        <div className="checkout-main">
          {!order ? (
            <>
              {availableCategories.length === 0 ? (
                <div className="notice-card">Belum ada kategori tiket yang tersedia untuk dijual.</div>
              ) : (
                <>
                  <section className="checkout-panel checkout-ticket-panel">
                    <div className="checkout-panel-heading">
                      <div>
                        <span className="checkout-panel-kicker">TIKET</span>
                        <h2>Pilih tiket</h2>
                      </div>
                    </div>
                    <div className="checkout-ticket-controls">
                      <label>
                        Kategori tiket
                        <select
                          value={categoryId}
                          onChange={(eventChange) => changeCategory(eventChange.target.value)}
                          disabled={validatingVoucher}
                          required
                        >
                          {availableCategories.map((category: TicketCategory) => (
                            <option key={category.id} value={category.id}>
                              {category.name} · {rupiah.format(category.price)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Jumlah tiket
                        <input
                          type="number"
                          min={1}
                          max={maxQuantity}
                          value={quantity}
                          disabled={validatingVoucher}
                          onChange={(eventChange) => {
                            const next = Number(eventChange.target.value)
                            changeQuantity(Number.isFinite(next) ? next : 1)
                          }}
                          required
                        />
                      </label>
                    </div>
                  </section>

                  <section className="checkout-panel checkout-attendees-panel">
                    <div className="checkout-panel-heading">
                      <div>
                        <span className="checkout-panel-kicker">DATA PENGUNJUNG</span>
                        <h2>Siapa yang akan hadir?</h2>
                      </div>
                      <span className="checkout-ticket-count">{quantity} tiket</span>
                    </div>

                    <div className="checkout-attendees-list">
                      {attendees.map((attendee, index) => (
                        <fieldset className="checkout-attendee-card" key={`${categoryId}-${index}`}>
                          <legend>Pengunjung {index + 1}</legend>
                          <div className="checkout-attendee-category">{selectedCategory?.name}</div>
                          <div className="checkout-field-grid">
                            <label>
                              Nama lengkap <span aria-hidden="true">*</span>
                              <input
                                type="text"
                                value={attendee.fullName}
                                onChange={(eventChange) => updateAttendee(index, 'fullName', eventChange.target.value)}
                                minLength={2}
                                maxLength={100}
                                autoComplete={index === 0 ? 'name' : 'off'}
                                required
                              />
                            </label>
                            <label>
                              Tanggal lahir <span aria-hidden="true">*</span>
                              <input
                                type="date"
                                value={attendee.dateOfBirth}
                                max={today}
                                onChange={(eventChange) => updateAttendee(index, 'dateOfBirth', eventChange.target.value)}
                                required
                              />
                            </label>
                            <fieldset className="checkout-gender-fieldset">
                              <legend>Jenis kelamin <span aria-hidden="true">*</span></legend>
                              <label>
                                <input
                                  type="radio"
                                  name={`attendee-gender-${index}`}
                                  value="MALE"
                                  checked={attendee.gender === 'MALE'}
                                  onChange={(eventChange) => updateAttendee(index, 'gender', eventChange.target.value)}
                                  required
                                />
                                Laki-laki
                              </label>
                              <label>
                                <input
                                  type="radio"
                                  name={`attendee-gender-${index}`}
                                  value="FEMALE"
                                  checked={attendee.gender === 'FEMALE'}
                                  onChange={(eventChange) => updateAttendee(index, 'gender', eventChange.target.value)}
                                  required
                                />
                                Perempuan
                              </label>
                            </fieldset>
                          </div>
                        </fieldset>
                      ))}
                    </div>

                    <div className="checkout-buyer-contact">
                      <div className="checkout-contact-heading">
                        <h3>Kontak pemesan</h3>
                        <p>E-tiket dan pembaruan order dikirim ke alamat ini.</p>
                      </div>
                      <div className="checkout-field-grid">
                        <label>
                          Email <span aria-hidden="true">*</span>
                          <input
                            type="email"
                            value={email}
                            onChange={(eventChange) => setEmail(eventChange.target.value)}
                            autoComplete="email"
                            required
                          />
                        </label>
                        <label>
                          Nomor telepon <span aria-hidden="true">*</span>
                          <input
                            type="tel"
                            value={phone}
                            onChange={(eventChange) => setPhone(eventChange.target.value)}
                            placeholder="08xxxxxxxxxx"
                            pattern="(?:\+62|62|0)8[0-9]{7,11}"
                            title="Gunakan nomor Indonesia, contoh 081234567890."
                            autoComplete="tel"
                            required
                          />
                        </label>
                      </div>
                    </div>
                  </section>

                  <section className="checkout-panel checkout-payment-panel">
                    <span className="checkout-panel-kicker">PEMBAYARAN</span>
                    <h2>Pilih metode pembayaran di Midtrans</h2>
                    <p>Metode yang tersedia akan ditampilkan oleh halaman pembayaran Midtrans setelah order dibuat.</p>
                    <div className="checkout-midtrans-note">Pembayaran diproses melalui Midtrans.</div>
                  </section>
                </>
              )}
            </>
          ) : (
            <section className="checkout-panel checkout-created-panel" aria-live="polite">
              <span className="checkout-panel-kicker">ORDER DIBUAT</span>
              <h2>Pesanan Anda siap dibayar</h2>
              <p>Kode order <strong>{order.orderCode}</strong></p>
              <p>Setelah pembayaran dikonfirmasi, status dan tiket QR dapat dilihat di halaman order.</p>
            </section>
          )}
        </div>

        <aside className="checkout-summary" aria-label="Ringkasan pesanan">
          <div className="checkout-summary-header">
            {order ? (
              <>
                <strong>{remainingSeconds > 0 ? formatCountdown(remainingSeconds) : '00:00'}</strong>
                <span>Waktu pembayaran tersisa</span>
              </>
            ) : (
              <>
                <strong>Ringkasan</strong>
                <span>{quantity} tiket</span>
              </>
            )}
          </div>
          <div className="checkout-summary-body">
            <div className="checkout-summary-ticket">
              <div>
                <strong>{selectedCategory?.name ?? 'Tiket'}</strong>
                <span>{quantity} × {rupiah.format(selectedCategory?.price ?? 0)}</span>
              </div>
              <strong>{rupiah.format(order?.subtotal ?? subtotal)}</strong>
            </div>

            <div className="checkout-summary-lines">
              <div><span>Subtotal tiket</span><strong>{rupiah.format(order?.subtotal ?? subtotal)}</strong></div>
              {(order?.discountAmount ?? discountAmount) > 0 && (
                <div className="checkout-discount-line">
                  <span>Voucher</span>
                  <strong>-{rupiah.format(order?.discountAmount ?? discountAmount)}</strong>
                </div>
              )}
              <div>
                <span>Service fee {rateLabel(order?.serviceFeeRateBps ?? pricing.serviceFeeRateBps)}</span>
                <strong>{rupiah.format(order?.serviceFeeAmount ?? previewServiceFee)}</strong>
              </div>
              <div>
                <span>Pajak lokal {rateLabel(order?.localTaxRateBps ?? pricing.localTaxRateBps)}</span>
                <strong>{rupiah.format(order?.localTaxAmount ?? previewTax)}</strong>
              </div>
              {(order?.protectionAmount ?? previewProtection) > 0 && (
                <div>
                  <span>Proteksi tiket</span>
                  <strong>{rupiah.format(order?.protectionAmount ?? previewProtection)}</strong>
                </div>
              )}
            </div>

            {!order && (
              <div className="checkout-promo">
                <label htmlFor="voucher-code">Kode promo</label>
                <div className="checkout-promo-control">
                  <input
                    id="voucher-code"
                    type="text"
                    value={voucherCode}
                    onChange={(eventChange) => {
                      setVoucherCode(eventChange.target.value)
                      setVoucherQuote(null)
                      setVoucherMessage('')
                    }}
                    maxLength={32}
                    autoComplete="off"
                    disabled={validatingVoucher || !selectedCategory}
                  />
                  <button
                    type="button"
                    onClick={handleApplyVoucher}
                    disabled={validatingVoucher || !selectedCategory || !voucherCode.trim()}
                  >
                    {validatingVoucher ? 'Memeriksa...' : 'Pakai'}
                  </button>
                </div>
                {voucherMessage && (
                  <p className={voucherQuote ? 'is-success' : 'is-error'} role={voucherQuote ? 'status' : 'alert'}>
                    {voucherMessage}
                  </p>
                )}
              </div>
            )}

            {!order && pricing.protectionEnabled && (
              <label className="checkout-protection-option">
                <input
                  type="checkbox"
                  checked={protectionSelected}
                  onChange={(eventChange) => setProtectionSelected(eventChange.target.checked)}
                />
                <span>
                  <strong>Tambahkan proteksi tiket</strong>
                  <small>{rupiah.format(pricing.protectionAmount)} per tiket</small>
                </span>
              </label>
            )}

            <div className="checkout-grand-total">
              <span>Total pembayaran</span>
              <strong>{rupiah.format(order?.totalAmount ?? previewTotal)}</strong>
            </div>

            {order ? (
              <>
                {remainingSeconds > 0 ? (
                  <button className="checkout-pay-button" type="button" onClick={handleCreatePayment} disabled={startingPayment}>
                    {startingPayment ? 'Menghubungkan ke Midtrans...' : 'Bayar sekarang'}
                  </button>
                ) : (
                  <div className="checkout-expired-message" role="status">
                    Waktu pembayaran berakhir. Buat order baru dari halaman event.
                  </div>
                )}
                <Link
                  className="checkout-order-status-link"
                  to={`/orders/${encodeURIComponent(order.orderCode)}?token=${encodeURIComponent(order.accessToken)}`}
                >
                  Cek status order
                </Link>
              </>
            ) : (
              <button
                className="checkout-pay-button"
                type="submit"
                disabled={!selectedCategory || maxQuantity < 1 || submitting || validatingVoucher}
              >
                {submitting ? 'Membuat pesanan...' : 'Buat pesanan'}
              </button>
            )}
            {!order && (
              <p className="checkout-summary-footnote">
                Order dibuat setelah data pengunjung lengkap. Harga akhir dikonfirmasi server sebelum pembayaran.
              </p>
            )}
          </div>
        </aside>
      </form>

      {event.endAt && (
        <p className="checkout-event-end-date">Acara berakhir {dateOnly.format(new Date(event.endAt))}.</p>
      )}
    </section>
  )
}
