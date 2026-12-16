import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage, resolveAssetUrl } from '../api/client'
import { getEvent, type PublicEvent } from '../features/events/event-api'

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
    return <div className="shell detail-state"><div className="notice-card">Memuat detail event...</div></div>
  }
  if (error || !event) {
    return (
      <div className="shell detail-state">
        <div className="notice-card notice-error" role="alert">
          {error || 'Event tidak ditemukan.'}
          <p><Link className="text-link" to="/events">Kembali ke daftar event</Link></p>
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
    <div className="lk-detail-page">
      {/* Featured Visual Banner (full kiri-kanan, seperti beranda) */}
      {event.posterUrl && (
        <div className="lk-detail-banner-wrap">
          <img src={resolveAssetUrl(event.posterUrl) ?? undefined} alt={event.title} className="lk-detail-banner-img" />
        </div>
      )}

      <div className="lk-container lk-detail-container">
        <div className="lk-detail-layout">
          {/* Main Info */}
          <div className="lk-detail-main">
            <div className="lk-detail-title-card">
              <div className="lk-detail-meta-pill">
                <span className="lk-city-tag">{event.city}</span>
                <span className="lk-dot-sep">·</span>
                <span>{event.venueName}</span>
              </div>
              <h1 className="lk-detail-h1">{event.title}</h1>
            </div>

            {/* Quick Fact Tiles (Loket style) */}
            <div className="lk-fact-tiles">
              <div className="lk-fact-tile">
                <div className="lk-fact-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </div>
                <div className="lk-fact-text">
                  <span className="lk-fact-label">Tanggal & Waktu</span>
                  <strong>{dateFormatter.format(new Date(event.startAt))} WIB</strong>
                </div>
              </div>

              <div className="lk-fact-tile">
                <div className="lk-fact-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </div>
                <div className="lk-fact-text">
                  <span className="lk-fact-label">Lokasi Venue</span>
                  <strong>{event.venueName}</strong>
                  {event.venueAddress && <small>{event.venueAddress}</small>}
                </div>
              </div>
            </div>

            {/* Guest Checkout Banner */}
            {hasOnSaleCategory && (
              <div className="lk-guest-reassurance">
                <div className="lk-guest-reassurance-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                  </svg>
                </div>
                <div>
                  <strong>Beli Tiket Instan Tanpa Buat Akun</strong>
                  <p>Cukup pilih tiket, isi nama serta email penerima tiket, lalu selesaikan pembayaran via QRIS atau VA.</p>
                </div>
              </div>
            )}

            {/* Event Description */}
            <section className="lk-detail-section">
              <h2 className="lk-detail-section-title">Deskripsi Event</h2>
              <div className="lk-detail-desc">
                <p>{event.description || 'Informasi lengkap mengenai jadwal dan pengisi acara akan segera diperbarui oleh penyelenggara.'}</p>
              </div>
            </section>

            {/* Ticket Categories (Loket style) */}
            <section className="lk-detail-section" id="tiket">
              <div className="lk-ticket-section-header">
                <h2 className="lk-detail-section-title">Pilihan Kategori Tiket</h2>
                <span className="lk-ticket-count-badge">
                  {event.categories?.length ?? 0} kategori tiket
                </span>
              </div>

              {!event.categories?.length && (
                <div className="lk-alert">
                  <p>Kategori tiket untuk acara ini belum dirilis atau sedang dalam penyesuaian kuota.</p>
                </div>
              )}
              {showClosedNotice && (
                <div className="lk-alert lk-alert-closed">
                  <p>Penjualan tiket untuk event ini sudah ditutup.</p>
                </div>
              )}

              <div className="lk-ticket-rows">
                {event.categories?.map((category) => {
                  const isOnSale = category.saleState === 'ON_SALE'
                  return (
                    <article className="lk-ticket-row" key={category.id}>
                      <div className="lk-ticket-row-main">
                        <div className="lk-ticket-row-header">
                          <h3 className="lk-ticket-name">{category.name}</h3>
                          <span className={`lk-sale-pill is-${category.saleState.toLowerCase()}`}>
                            {saleLabels[category.saleState]}
                          </span>
                        </div>
                        <p className="lk-ticket-desc">
                          {category.description || 'Akses masuk venue untuk kategori ini.'}
                        </p>
                        {isOnSale && category.available !== undefined && (
                          <span className="lk-ticket-stock">Sisa kuota: {category.available} tiket</span>
                        )}
                      </div>

                      <div className="lk-ticket-row-action">
                        <div className="lk-ticket-price-box">
                          <span className="lk-ticket-price-label">Harga per tiket</span>
                          <strong className="lk-ticket-price-value">
                            {category.price === 0 ? 'Gratis' : rupiah.format(category.price)}
                          </strong>
                        </div>
                        {isOnSale ? (
                          <Link
                            to={`/checkout/${event.slug}?categoryId=${encodeURIComponent(category.id)}`}
                            className="lk-btn-buy"
                          >
                            Beli Tiket
                          </Link>
                        ) : (
                          <button type="button" className="lk-btn-buy is-disabled" disabled>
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
          <aside className="lk-detail-sidebar">
            <div className="lk-sidebar-sticky-card">
              <div className="lk-sidebar-price-header">
                <span className="lk-sidebar-label">Harga Mulai Dari</span>
                <strong className="lk-sidebar-price">
                  {startingPrice === null ? 'Hubungi panitia' : startingPrice === 0 ? 'Gratis' : rupiah.format(startingPrice)}
                </strong>
              </div>

              {hasOnSaleCategory ? (
                <a href="#tiket" className="lk-sidebar-cta">
                  Pilih Kategori Tiket
                </a>
              ) : (
                <span className="lk-sidebar-cta is-disabled">
                  Penjualan Ditutup
                </span>
              )}

              <div className="lk-sidebar-features">
                <div className="lk-sidebar-feature">
                  <span className="lk-feature-dot" />
                  <span>Guest Checkout Resmi</span>
                </div>
                <div className="lk-sidebar-feature">
                  <span className="lk-feature-dot" />
                  <span>Instant QR Code Masuk</span>
                </div>
                <div className="lk-sidebar-feature">
                  <span className="lk-feature-dot" />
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