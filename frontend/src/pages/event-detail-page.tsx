import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage, resolveAssetUrl } from '../api/client'
import { getEvent, type PublicEvent } from '../features/events/event-api'
import { cn } from '../lib/cn'

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
})

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const saleLabels = {
  UPCOMING: 'Segera dibuka',
  ON_SALE: 'Tersedia',
  SOLD_OUT: 'Habis',
  CLOSED: 'Penjualan ditutup',
}

const shellClass =
  'mx-auto w-[min(1180px,calc(100%_-_64px))] [@media(max-width:900px)]:w-[min(100%_-_44px,700px)] [@media(max-width:640px)]:w-[calc(100%_-_36px)]'
const containerClass =
  'mx-auto w-full max-w-[var(--lk-max-width)] px-5 [@media(max-width:640px)]:px-4'
const sectionTitleClass = 'm-0 mb-4 text-lg font-bold text-brand-navy'
const saleTone: Record<string, string> = {
  ON_SALE: 'bg-[#dcfce7] text-[#166534]',
  SOLD_OUT: 'bg-[#fee2e2] text-[#991b1b]',
  CLOSED: 'bg-[#fee2e2] text-[#991b1b]',
  UPCOMING: 'bg-[#fef3c7] text-[#92400e]',
}
const buyButtonBase =
  'inline-flex items-center justify-center rounded-sm border-0 px-5 py-[9px] text-[13.5px] font-bold transition-all duration-150'
const sidebarCtaBase =
  'mb-5 flex w-full items-center justify-center rounded-sm px-[13px] py-[13px] text-[14.5px] font-extrabold transition-all duration-150'

export function EventDetailPage() {
  const { slug = '' } = useParams()
  const [response, setResponse] = useState<{
    key: string
    data: PublicEvent | null
    error: string
  } | null>(null)

  const settled = response?.key === slug
  const loading = !settled
  const error = settled && response ? response.error : ''
  const event = settled && response ? response.data : null

  useEffect(() => {
    let active = true
    getEvent(slug)
      .then((data) => {
        if (active) setResponse({ key: slug, data, error: '' })
      })
      .catch((cause: unknown) => {
        if (active) setResponse({ key: slug, data: null, error: getErrorMessage(cause) })
      })
    return () => {
      active = false
    }
  }, [slug])

  if (loading) {
    return (
      <div className={`${shellClass} min-h-[55vh] pt-20`}>
        <div className="mt-[26px] rounded-[10px] border border-line bg-white px-6 py-[22px] text-[13px] text-muted">
          Memuat detail event...
        </div>
      </div>
    )
  }
  if (error || !event) {
    return (
      <div className={`${shellClass} min-h-[55vh] pt-20`}>
        <div
          className="mt-[26px] rounded-[10px] border border-[#f2d6d6] bg-[#fffafa] px-6 py-[22px] text-[13px] text-[#9b4545]"
          role="alert"
        >
          {error || 'Event tidak ditemukan.'}
          <p className="my-4">
            <Link className="text-[11px] font-bold text-ink hover:text-brand-deep" to="/events">
              Kembali ke daftar event
            </Link>
          </p>
        </div>
      </div>
    )
  }

  const startingPrice = event.categories?.length
    ? Math.min(...event.categories.map((c) => c.price))
    : null
  const hasOnSaleCategory = event.categories?.some((category) => category.saleState === 'ON_SALE') ?? false
  const showClosedNotice = (event.categories?.length ?? 0) > 0 && !hasOnSaleCategory

  return (
    <div className="pb-16">
      {/* Featured Visual Banner (full kiri-kanan, seperti beranda) */}
      {event.posterUrl && (
        <div className="relative mx-auto aspect-[21/8] max-h-[50vh] min-h-[200px] w-full max-w-[var(--lk-banner-max-width)] overflow-hidden bg-brand-navy [@media(max-width:640px)]:aspect-video [@media(max-width:640px)]:max-h-none [@media(max-width:640px)]:min-h-[220px]">
          <img
            src={resolveAssetUrl(event.posterUrl) ?? undefined}
            alt={event.title}
            className="block h-full w-full object-cover"
          />
        </div>
      )}

      <div className={`${containerClass} pt-7`}>
        <div className="grid grid-cols-[1fr_340px] items-start gap-8 [@media(max-width:900px)]:grid-cols-1">
          {/* Main Info */}
          <div>
            <div className="mb-6">
              <div className="mb-2 flex items-center gap-2 text-[13.5px] font-semibold text-subtle">
                <span className="text-brand-deep">{event.city}</span>
                <span className="text-line-strong">·</span>
                <span>{event.venueName}</span>
              </div>
              <h1 className="m-0 text-[28px] leading-[1.25] font-extrabold tracking-[-0.02em] text-brand-navy">
                {event.title}
              </h1>
            </div>

            {/* Quick Fact Tiles (Loket style) */}
            <div className="mb-6 grid grid-cols-2 gap-4 [@media(max-width:900px)]:grid-cols-1">
              <div className="flex items-start gap-[14px] rounded-md border border-line-light bg-white p-4">
                <div
                  className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-sm bg-brand-light text-brand-deep [&_svg]:h-5 [&_svg]:w-5"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </div>
                <div className="flex flex-col">
                  <span className="mb-[2px] text-[11.5px] font-bold tracking-[0.04em] text-subtle uppercase">
                    Tanggal & Waktu
                  </span>
                  <strong className="text-[14.5px] text-brand-navy">
                    {dateFormatter.format(new Date(event.startAt))} WIB
                  </strong>
                </div>
              </div>

              <div className="flex items-start gap-[14px] rounded-md border border-line-light bg-white p-4">
                <div
                  className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-sm bg-brand-light text-brand-deep [&_svg]:h-5 [&_svg]:w-5"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </div>
                <div className="flex flex-col">
                  <span className="mb-[2px] text-[11.5px] font-bold tracking-[0.04em] text-subtle uppercase">
                    Lokasi Venue
                  </span>
                  <strong className="text-[14.5px] text-brand-navy">{event.venueName}</strong>
                  {event.venueAddress && (
                    <small className="mt-[2px] text-[12.5px] text-secondary">{event.venueAddress}</small>
                  )}
                </div>
              </div>
            </div>

            {/* Guest Checkout Banner */}
            {hasOnSaleCategory && (
              <div className="mb-7 flex items-start gap-[14px] rounded-md border border-[#bbf7d0] bg-[#f0fdf4] px-5 py-4">
                <div
                  className="mt-[2px] h-6 w-6 shrink-0 text-[#16a34a]"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                  </svg>
                </div>
                <div>
                  <strong className="mb-[2px] block text-sm text-[#166534]">Beli Tiket Instan Tanpa Buat Akun</strong>
                  <p className="m-0 text-[13px] leading-[1.45] text-[#15803d]">
                    Cukup pilih tiket, isi nama serta email penerima tiket, lalu selesaikan pembayaran via QRIS atau VA.
                  </p>
                </div>
              </div>
            )}

            {/* Event Description */}
            <section className="mb-6 rounded-md border border-line-light bg-white p-6">
              <h2 className={sectionTitleClass}>Deskripsi Event</h2>
              <div className="text-[14.5px] leading-[1.65] text-secondary [&_p]:m-0 [&_p]:mb-3 [&_p:last-child]:mb-0">
                <p>{event.description || 'Informasi lengkap mengenai jadwal dan pengisi acara akan segera diperbarui oleh penyelenggara.'}</p>
              </div>
            </section>

            {/* Ticket Categories (Loket style) */}
            <section className="mb-6 rounded-md border border-line-light bg-white p-6" id="tiket">
              <div className="mb-[18px] flex items-center justify-between">
                <h2 className={sectionTitleClass}>Pilihan Kategori Tiket</h2>
                <span className="text-[12.5px] font-semibold text-subtle">
                  {event.categories?.length ?? 0} kategori tiket
                </span>
              </div>

              {!event.categories?.length && (
                <div className="flex items-center justify-between gap-4 rounded-md border border-[#fee2e2] bg-[#fef2f2] px-5 py-4">
                  <p className="mt-[2px] mb-0 text-[13px] text-[#b91c1c]">
                    Kategori tiket untuk acara ini belum dirilis atau sedang dalam penyesuaian kuota.
                  </p>
                </div>
              )}
              {showClosedNotice && (
                <div className="flex items-center justify-between gap-4 rounded-md border border-brand-border bg-brand-light px-5 py-4">
                  <p className="mt-[2px] mb-0 text-[13px] text-brand-navy">
                    Penjualan tiket untuk event ini sudah ditutup.
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-4">
                {event.categories?.map((category) => {
                  const isOnSale = category.saleState === 'ON_SALE'
                  return (
                    <article
                      className="flex items-center justify-between gap-5 rounded-sm border border-line-light bg-page p-5 transition-colors duration-150 hover:border-[#cbd5e1] [@media(max-width:900px)]:flex-col [@media(max-width:900px)]:items-start"
                      key={category.id}
                    >
                      <div className="flex-1">
                        <div className="mb-[6px] flex items-center gap-[10px]">
                          <h3 className="m-0 text-base font-bold text-primary">{category.name}</h3>
                          <span
                            className={cn(
                              'rounded px-2 py-[2px] text-[11px] font-bold tracking-[0.04em] uppercase',
                              saleTone[category.saleState],
                            )}
                          >
                            {saleLabels[category.saleState]}
                          </span>
                        </div>
                        <p className="m-0 mb-[6px] text-[13.5px] text-subtle">
                          {category.description || 'Akses masuk venue untuk kategori ini.'}
                        </p>
                        {isOnSale && category.available !== undefined && (
                          <span className="text-xs font-semibold text-brand-deep">
                            Sisa kuota: {category.available} tiket
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-[10px] [@media(max-width:900px)]:w-full [@media(max-width:900px)]:flex-row [@media(max-width:900px)]:items-center [@media(max-width:900px)]:justify-between [@media(max-width:900px)]:border-t [@media(max-width:900px)]:border-dashed [@media(max-width:900px)]:border-line-light [@media(max-width:900px)]:pt-[14px]">
                        <div className="text-right">
                          <span className="block text-[11px] text-subtle">Harga per tiket</span>
                          <strong className="text-lg font-extrabold text-brand-navy">
                            {category.price === 0 ? 'Gratis' : rupiah.format(category.price)}
                          </strong>
                        </div>
                        {isOnSale ? (
                          <Link
                            to={`/checkout/${event.slug}?categoryId=${encodeURIComponent(category.id)}`}
                            className={`${buyButtonBase} bg-brand-navy text-white hover:bg-brand-deep`}
                          >
                            Beli Tiket
                          </Link>
                        ) : (
                          <button
                            type="button"
                            className={`${buyButtonBase} cursor-not-allowed bg-[#cbd5e1] text-[#64748b]`}
                            disabled
                          >
                            {saleLabels[category.saleState]}
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          </div>

          {/* Sticky Sidebar (Loket Summary) */}
          <aside className="sticky top-20 [@media(max-width:900px)]:static">
            <div className="rounded-md border border-line-light bg-white p-6 shadow-sm">
              <div className="mb-[18px]">
                <span className="mb-[2px] block text-xs font-semibold text-subtle">Harga Mulai Dari</span>
                <strong className="text-2xl font-extrabold text-brand-navy">
                  {startingPrice === null ? 'Hubungi panitia' : startingPrice === 0 ? 'Gratis' : rupiah.format(startingPrice)}
                </strong>
              </div>

              {hasOnSaleCategory ? (
                <a
                  href="#tiket"
                  className={`${sidebarCtaBase} bg-brand text-brand-navy shadow-[0_4px_12px_rgba(112,193,255,0.35)] hover:-translate-y-px hover:bg-[#8bd0ff]`}
                >
                  Pilih Kategori Tiket
                </a>
              ) : (
                <span
                  className={`${sidebarCtaBase} cursor-not-allowed bg-[#e6edf5] text-[#536274] shadow-none`}
                >
                  Penjualan Ditutup
                </span>
              )}

              <div className="flex flex-col gap-[10px] border-t border-dashed border-line-light pt-[18px]">
                <div className="flex items-center gap-[10px] text-[13px] font-medium text-secondary">
                  <span className="h-[6px] w-[6px] rounded-full bg-[#10b981]" />
                  <span>Guest Checkout Resmi</span>
                </div>
                <div className="flex items-center gap-[10px] text-[13px] font-medium text-secondary">
                  <span className="h-[6px] w-[6px] rounded-full bg-[#10b981]" />
                  <span>Instant QR Code Masuk</span>
                </div>
                <div className="flex items-center gap-[10px] text-[13px] font-medium text-secondary">
                  <span className="h-[6px] w-[6px] rounded-full bg-[#10b981]" />
                  <span>Midtrans Secure Payment</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
