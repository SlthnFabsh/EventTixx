import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../features/auth/auth-hook'
import { getEvent, type PublicEvent, type TicketCategory } from '../features/events/event-api'
import {
  createOrder,
  createSnapPayment,
  quoteCheckout,
  validateVoucher,
  type CheckoutQuote,
  type CreatedOrder,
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

const formatCountdown = (seconds: number) => {
  const minutes = Math.floor(seconds / 60)
  const remaining = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`
}

const shellClass =
  'mx-auto w-[min(1180px,calc(100%_-_64px))] [@media(max-width:900px)]:w-[min(100%_-_44px,700px)] [@media(max-width:640px)]:w-[calc(100%_-_36px)]'
const flowPageClass =
  'min-h-[65vh] pb-20 pt-[30px] [@media(max-width:640px)]:pb-12 [@media(max-width:640px)]:pt-[18px]'
const noticeClass =
  'mt-[26px] rounded-[10px] border border-line bg-white px-6 py-[22px] text-[13px] text-muted'
const noticeErrorBaseClass =
  'rounded-[10px] border border-[#f2d6d6] bg-[#fffafa] px-6 py-[22px] text-[13px] text-[#9b4545]'
const textLinkClass = 'text-[11px] font-bold text-ink hover:text-brand-deep'
const panelClass =
  'min-w-0 rounded-[10px] border border-line bg-white p-[22px] [@media(max-width:640px)]:px-[15px] [@media(max-width:640px)]:py-[18px]'
const panelKickerClass = 'text-[10px] font-extrabold tracking-[0.08em] text-brand-deep'
const panelHeadingClass = 'mb-[18px] flex items-center justify-between gap-[14px]'
const panelTitleClass =
  'mb-0 mt-[5px] text-[19px] font-[750] leading-[1.35] tracking-[-0.3px] text-ink'
const fieldGridClass =
  'grid grid-cols-2 gap-[14px] [@media(max-width:640px)]:grid-cols-1'
const fieldLabelClass = 'grid content-start gap-[7px] text-xs font-bold text-ink'
const fieldInputClass =
  'min-h-11 w-full min-w-0 rounded-[7px] border border-line-strong bg-white px-3 py-[10px] text-[13px] text-ink hover:enabled:border-brand-border'
const requiredMarkClass = 'text-[#b42318]'
const summaryLineStrongClass = 'flex-none text-right text-[11px] font-[650] text-ink'
const payButtonClass =
  'inline-flex min-h-[46px] w-full items-center justify-center rounded-[7px] border-0 bg-brand-deep px-[14px] text-[13px] font-[750] text-white hover:enabled:bg-brand-deep-hover active:enabled:translate-y-px disabled:cursor-not-allowed disabled:opacity-60'

export function CheckoutPage() {
  const { slug = '' } = useParams()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const [event, setEvent] = useState<PublicEvent | null>(null)
  const [categoryId, setCategoryId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [usePoints, setUsePoints] = useState(false)
  const [checkoutQuote, setCheckoutQuote] = useState<CheckoutQuote | null>(null)
  const [attendees, setAttendees] = useState<AttendeeForm[]>([])
  const [email, setEmail] = useState(user?.email ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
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
    getEvent(slug)
      .then((eventData) => {
        if (!active) return
        const available = eventData.categories?.filter(
          (category) => category.saleState === 'ON_SALE',
        ) ?? []
        const requestedCategory = searchParams.get('categoryId')
        const selected = available.find((category) => category.id === requestedCategory)
          ?? available[0]
        setEvent(eventData)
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
  const previewTotal = Math.max(0, subtotal - discountAmount)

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

  useEffect(() => {
    if (order || !event || !selectedCategory) return
    let active = true
    quoteCheckout({
      eventId: event.id,
      items: [{ ticketCategoryId: selectedCategory.id, quantity }],
      voucherCode: voucherQuote?.voucherCode || undefined,
      pointsToUse: usePoints ? Number.MAX_SAFE_INTEGER : 0,
    })
      .then((quote) => {
        if (active) setCheckoutQuote(quote)
      })
      .catch(() => {
        if (active) setCheckoutQuote(null)
      })
    return () => {
      active = false
    }
  }, [order, event, selectedCategory, quantity, voucherQuote?.voucherCode, usePoints])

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
    if (!event || !selectedCategory || quantity < 1 || quantity > maxQuantity) return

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
        pointsToUse: usePoints && checkoutQuote?.canRedeem ? checkoutQuote.pointsDiscountAmount : 0,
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
    return (
      <div className={`${shellClass} ${flowPageClass}`}>
        <div className={noticeClass}>Memuat informasi checkout...</div>
      </div>
    )
  }
  if (!event) {
    return (
      <div className={`${shellClass} ${flowPageClass}`}>
        <div className={`mt-[26px] ${noticeErrorBaseClass}`} role="alert">
          {error || 'Informasi checkout belum tersedia.'}
        </div>
        <Link className={textLinkClass} to="/events">Kembali ke daftar event</Link>
      </div>
    )
  }

  const eventDate = new Date(event.startAt)
  return (
    <section className={`${shellClass} ${flowPageClass}`}>
      <Link className={`${textLinkClass} inline-flex min-h-11 items-center`} to={`/events/${event.slug}`}>
        ← Kembali ke event
      </Link>
      <div className="mt-4 text-xs text-muted">
        Langkah 2 dari 3 <span className="px-[5px] text-brand-deep" aria-hidden="true">·</span> Detail pesanan
      </div>
      <h1 className="mb-1 mt-2 font-[800] text-[clamp(26px,3vw,36px)] leading-[1.2] tracking-[-0.8px]">
        {event.title}
      </h1>
      <p className="mb-[22px] mt-0 text-[13px] leading-[1.65] text-muted [@media(max-width:640px)]:mb-[17px]">
        {dateFormatter.format(eventDate)} WIB · {event.venueName}, {event.city}
        {event.venueAddress ? ` · ${event.venueAddress}` : ''}
      </p>

      {error && (
        <div className={`mb-[18px] mt-0 ${noticeErrorBaseClass}`} role="alert">
          {error}
        </div>
      )}

      <form
        className="grid grid-cols-[minmax(0,1fr)_330px] items-start gap-6 [@media(max-width:900px)]:grid-cols-1"
        onSubmit={handleCreateOrder}
      >
        <div className="grid min-w-0 gap-4">
          {!order ? (
            <>
              {availableCategories.length === 0 ? (
                <div className={noticeClass}>Belum ada kategori tiket yang tersedia untuk dijual.</div>
              ) : (
                <>
                  <section className={panelClass}>
                    <div className={panelHeadingClass}>
                      <div>
                        <span className={panelKickerClass}>TIKET</span>
                        <h2 className={panelTitleClass}>Pilih tiket</h2>
                      </div>
                    </div>
                    <div className={fieldGridClass}>
                      <label className={fieldLabelClass}>
                        Kategori tiket
                        <select
                          value={categoryId}
                          onChange={(eventChange) => changeCategory(eventChange.target.value)}
                          disabled={validatingVoucher}
                          required
                          className={fieldInputClass}
                        >
                          {availableCategories.map((category: TicketCategory) => (
                            <option key={category.id} value={category.id}>
                              {category.name} · {rupiah.format(category.price)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className={fieldLabelClass}>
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
                          className={fieldInputClass}
                        />
                      </label>
                    </div>
                  </section>

                  <section className={`${panelClass} grid gap-4`}>
                    <div className={panelHeadingClass}>
                      <div>
                        <span className={panelKickerClass}>DATA PENGUNJUNG</span>
                        <h2 className={panelTitleClass}>Siapa yang akan hadir?</h2>
                      </div>
                      <span className="text-xs text-muted">{quantity} tiket</span>
                    </div>

                    <div className="grid gap-[14px]">
                      {attendees.map((attendee, index) => (
                        <fieldset
                          className="m-0 min-w-0 rounded-[8px] border border-line p-4 [@media(max-width:640px)]:px-[11px] [@media(max-width:640px)]:py-[13px]"
                          key={`${categoryId}-${index}`}
                        >
                          <legend className="px-[5px] text-[14px] font-[750] text-ink">
                            Pengunjung {index + 1}
                          </legend>
                          <div className="mb-[14px] mt-[-4px] text-xs text-muted">{selectedCategory?.name}</div>
                          <div className={fieldGridClass}>
                            <label className={fieldLabelClass}>
                              Nama lengkap <span className={requiredMarkClass} aria-hidden="true">*</span>
                              <input
                                type="text"
                                value={attendee.fullName}
                                onChange={(eventChange) => updateAttendee(index, 'fullName', eventChange.target.value)}
                                minLength={2}
                                maxLength={100}
                                autoComplete={index === 0 ? 'name' : 'off'}
                                required
                                className={fieldInputClass}
                              />
                            </label>
                            <label className={fieldLabelClass}>
                              Tanggal lahir <span className={requiredMarkClass} aria-hidden="true">*</span>
                              <input
                                type="date"
                                value={attendee.dateOfBirth}
                                max={today}
                                onChange={(eventChange) => updateAttendee(index, 'dateOfBirth', eventChange.target.value)}
                                required
                                className={fieldInputClass}
                              />
                            </label>
                            <fieldset className="m-0 grid grid-cols-2 content-start gap-[9px] border-0 p-0">
                              <legend className="col-span-full mb-px text-xs font-bold text-ink">
                                Jenis kelamin <span className={requiredMarkClass} aria-hidden="true">*</span>
                              </legend>
                              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-secondary hover:text-brand-deep">
                                <input
                                  type="radio"
                                  name={`attendee-gender-${index}`}
                                  value="MALE"
                                  checked={attendee.gender === 'MALE'}
                                  onChange={(eventChange) => updateAttendee(index, 'gender', eventChange.target.value)}
                                  required
                                  className="h-[18px] w-[18px] accent-[var(--brand-deep)]"
                                />
                                Laki-laki
                              </label>
                              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-secondary hover:text-brand-deep">
                                <input
                                  type="radio"
                                  name={`attendee-gender-${index}`}
                                  value="FEMALE"
                                  checked={attendee.gender === 'FEMALE'}
                                  onChange={(eventChange) => updateAttendee(index, 'gender', eventChange.target.value)}
                                  required
                                  className="h-[18px] w-[18px] accent-[var(--brand-deep)]"
                                />
                                Perempuan
                              </label>
                            </fieldset>
                          </div>
                        </fieldset>
                      ))}
                    </div>

                    <div className="grid gap-[14px] border-t border-line pt-4">
                      <div>
                        <h3 className="m-0 text-[15px] text-ink">Kontak pemesan</h3>
                        <p className="mb-0 mt-1 text-xs leading-[1.55] text-muted">
                          E-tiket dan pembaruan order dikirim ke alamat ini.
                        </p>
                      </div>
                      <div className={fieldGridClass}>
                        <label className={fieldLabelClass}>
                          Email <span className={requiredMarkClass} aria-hidden="true">*</span>
                          <input
                            type="email"
                            value={email}
                            onChange={(eventChange) => setEmail(eventChange.target.value)}
                            autoComplete="email"
                            required
                            className={fieldInputClass}
                          />
                        </label>
                        <label className={fieldLabelClass}>
                          Nomor telepon <span className={requiredMarkClass} aria-hidden="true">*</span>
                          <input
                            type="tel"
                            value={phone}
                            onChange={(eventChange) => setPhone(eventChange.target.value)}
                            placeholder="08xxxxxxxxxx"
                            pattern="(?:\+62|62|0)8[0-9]{7,11}"
                            title="Gunakan nomor Indonesia, contoh 081234567890."
                            autoComplete="tel"
                            required
                            className={fieldInputClass}
                          />
                        </label>
                      </div>
                    </div>
                  </section>

                  <section className={panelClass}>
                    <span className={panelKickerClass}>PEMBAYARAN</span>
                    <h2 className={panelTitleClass}>Pilih metode pembayaran di Midtrans</h2>
                    <p className="mb-0 mt-[10px] text-[13px] leading-[1.65] text-muted">
                      Metode yang tersedia akan ditampilkan oleh halaman pembayaran Midtrans setelah order dibuat.
                    </p>
                    <div className="mt-4 rounded-[7px] bg-brand-light px-[15px] py-[13px] text-xs font-[650] text-brand-navy">
                      Pembayaran diproses melalui Midtrans.
                    </div>
                  </section>
                </>
              )}
            </>
          ) : (
            <section className={panelClass} aria-live="polite">
              <span className={panelKickerClass}>ORDER DIBUAT</span>
              <h2 className={panelTitleClass}>Pesanan Anda siap dibayar</h2>
              <p className="mb-0 mt-[10px] text-[13px] leading-[1.65] text-muted">
                Kode order <strong>{order.orderCode}</strong>
              </p>
              <p className="mb-0 mt-[10px] text-[13px] leading-[1.65] text-muted">
                Setelah pembayaran dikonfirmasi, status dan tiket QR dapat dilihat di halaman order.
              </p>
            </section>
          )}
        </div>

        <aside
          className="sticky top-24 overflow-hidden rounded-[10px] border border-line bg-white [@media(max-width:900px)]:static [@media(max-width:640px)]:rounded-[8px]"
          aria-label="Ringkasan pesanan"
        >
          <div className="flex min-h-12 items-center justify-between gap-3 bg-brand-navy px-4 py-3 text-white">
            {order ? (
              <>
                <strong className="text-[15px]">{remainingSeconds > 0 ? formatCountdown(remainingSeconds) : '00:00'}</strong>
                <span className="text-[11px] text-white/[0.82]">Waktu pembayaran tersisa</span>
              </>
            ) : (
              <>
                <strong className="text-[15px]">Ringkasan</strong>
                <span className="text-[11px] text-white/[0.82]">{quantity} tiket</span>
              </>
            )}
          </div>
          <div className="grid gap-4 px-4 py-[17px]">
            <div className="flex justify-between gap-3 border-b border-line pb-[14px] text-xs">
              <div className="grid min-w-0 gap-[5px]">
                <strong>{selectedCategory?.name ?? 'Tiket'}</strong>
                <span className="text-[11px] text-muted">{quantity} × {rupiah.format(selectedCategory?.price ?? 0)}</span>
              </div>
              <strong className="flex-none text-ink">{rupiah.format(order?.subtotal ?? subtotal)}</strong>
            </div>

            <div className="grid gap-3">
              <div className="flex justify-between gap-[10px] text-[11px] text-muted">
                <span>Subtotal tiket</span>
                <strong className={summaryLineStrongClass}>{rupiah.format(order?.subtotal ?? subtotal)}</strong>
              </div>
              {(order?.discountAmount ?? discountAmount) > 0 && (
                <div className="flex justify-between gap-[10px] text-[11px] text-[#147d52]">
                  <span>Voucher</span>
                  <strong className="flex-none text-right text-[11px] font-[650] text-[#147d52]">
                    -{rupiah.format(order?.discountAmount ?? discountAmount)}
                  </strong>
                </div>
              )}
            </div>

            {!order && (
              <div className="grid gap-[7px] border-y border-line py-[13px]">
                <label htmlFor="voucher-code" className="text-xs font-bold text-ink">Kode promo</label>
                <div className="flex gap-2">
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
                    className="min-h-[42px] min-w-0 flex-1 rounded-[6px] border border-line-strong px-[10px] text-xs hover:enabled:border-brand-border"
                  />
                  <button
                    type="button"
                    onClick={handleApplyVoucher}
                    disabled={validatingVoucher || !selectedCategory || !voucherCode.trim()}
                    className="min-h-[42px] min-w-[58px] rounded-[6px] border border-brand-border bg-brand-light px-[10px] text-xs font-bold text-brand-navy hover:enabled:bg-brand-border active:enabled:translate-y-px disabled:opacity-60"
                  >
                    {validatingVoucher ? 'Memeriksa...' : 'Pakai'}
                  </button>
                </div>
                {voucherMessage && (
                  <p
                    className={`m-0 text-[11px] leading-[1.45] ${voucherQuote ? 'text-[#147d52]' : 'text-[#b42318]'}`}
                    role={voucherQuote ? 'status' : 'alert'}
                  >
                    {voucherMessage}
                  </p>
                )}
              </div>
            )}

            {!order && (
              <div className="grid gap-1.5 border-b border-line py-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink">Poin</span>
                  {checkoutQuote?.canRedeem ? (
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-brand-navy">
                      <input
                        type="checkbox"
                        checked={usePoints}
                        onChange={(e) => setUsePoints(e.target.checked)}
                        className="h-4 w-4 accent-[var(--brand-deep)]"
                      />
                      Gunakan poin
                    </label>
                  ) : (
                    <span className="text-[11px] font-medium text-subtle">Poin tidak dapat ditukarkan</span>
                  )}
                </div>
                {checkoutQuote?.canRedeem ? (
                  <p className="m-0 text-[11px] leading-[1.45] text-subtle">
                    Saldo: {rupiah.format(checkoutQuote.pointBalance)} · Maks pakai:{' '}
                    {rupiah.format(checkoutQuote.maxPointsAllowed)}
                  </p>
                ) : (
                  checkoutQuote?.cannotRedeemReason && (
                    <p className="m-0 text-[11px] leading-[1.45] text-subtle" role="note">
                      {checkoutQuote.cannotRedeemReason}
                    </p>
                  )
                )}
              </div>
            )}

            {!order && checkoutQuote && checkoutQuote.pointsDiscountAmount > 0 && (
              <div className="flex items-baseline justify-between gap-3 text-xs text-[#147d52]">
                <span>Potongan poin</span>
                <strong>-{rupiah.format(checkoutQuote.pointsDiscountAmount)}</strong>
              </div>
            )}

            {!order && checkoutQuote && checkoutQuote.estimatedPointsEarned > 0 && (
              <div className="flex items-baseline justify-between gap-3 text-xs text-subtle">
                <span>Estimasi poin didapat</span>
                <strong className="text-brand-navy">+{rupiah.format(checkoutQuote.estimatedPointsEarned)}</strong>
              </div>
            )}

            <div className="flex items-baseline justify-between gap-3 border-t border-line pt-[14px] text-[13px] font-bold text-ink">
              <span>Total pembayaran</span>
              <strong className="text-right text-base">
                {rupiah.format(order?.totalAmount ?? checkoutQuote?.totalAmount ?? previewTotal)}
              </strong>
            </div>

            {order ? (
              <>
                {remainingSeconds > 0 ? (
                  <button className={payButtonClass} type="button" onClick={handleCreatePayment} disabled={startingPayment}>
                    {startingPayment ? 'Menghubungkan ke Midtrans...' : 'Bayar sekarang'}
                  </button>
                ) : (
                  <div className="rounded-[6px] bg-[#fff7ed] p-3 text-xs leading-[1.5] text-[#9a3412]" role="status">
                    Waktu pembayaran berakhir. Buat order baru dari halaman event.
                  </div>
                )}
                <Link
                  className="inline-flex min-h-11 items-center justify-center text-xs font-bold text-brand-deep"
                  to={`/orders/${encodeURIComponent(order.orderCode)}?token=${encodeURIComponent(order.accessToken)}`}
                >
                  Cek status order
                </Link>
              </>
            ) : (
              <button
                className={payButtonClass}
                type="submit"
                disabled={!selectedCategory || maxQuantity < 1 || submitting || validatingVoucher}
              >
                {submitting ? 'Membuat pesanan...' : 'Buat pesanan'}
              </button>
            )}
            {!order && (
              <p className="mb-0 mt-[-5px] text-[10px] leading-[1.5] text-muted">
                Order dibuat setelah data pengunjung lengkap. Harga akhir dikonfirmasi server sebelum pembayaran.
              </p>
            )}
          </div>
        </aside>
      </form>

      {event.endAt && (
        <p className="mb-0 mt-[14px] text-[11px] text-muted">
          Acara berakhir {dateOnly.format(new Date(event.endAt))}.
        </p>
      )}
    </section>
  )
}
