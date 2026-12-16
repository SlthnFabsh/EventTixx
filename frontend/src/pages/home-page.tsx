import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage, resolveAssetUrl } from '../api/client'
import { EventCard } from '../components/event-card'
import { getEvents, type PublicEvent } from '../features/events/event-api'

export function HomePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const flashNotice = (location.state as { notice?: string } | null)?.notice ?? ''
  const dismissNotice = () => navigate(location.pathname, { replace: true, state: null })
  const [activeSlide, setActiveSlide] = useState(0)
  const [events, setEvents] = useState<PublicEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getEvents({ page: 1, pageSize: 12 })
      .then((result) => {
        if (active) setEvents(result.items)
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
  }, [reloadKey])

  const retry = useCallback(() => {
    setLoading(true)
    setError('')
    setReloadKey((k) => k + 1)
  }, [])

  // Feature banners built dynamically from seeded / real events if available, otherwise preset
  const heroBanners = events.length > 0
    ? events.slice(0, 3).map((item, idx) => ({
        id: item.id,
        title: item.title,
        subtitle: `${item.city} · ${item.venueName}`,
        actionText: 'Beli Tiket di Sini',
        link: `/events/${item.slug}`,
        bgClass: idx === 0 ? 'lk-banner-gradient-a' : idx === 1 ? 'lk-banner-gradient-b' : 'lk-banner-gradient-c',
        poster: item.posterUrl,
      }))
    : [
        {
          id: 'placeholder-1',
          title: 'Temukan Konser & Event Terbesar di Kotamu',
          subtitle: 'Checkout langsung sebagai tamu tanpa antre dan tanpa registrasi',
          actionText: 'Jelajahi Sekarang',
          link: '/events',
          bgClass: 'lk-banner-gradient-a',
          poster: null as string | null,
        },
      ]

  const slideCount = heroBanners.length
  const currentIndex = activeSlide < slideCount ? activeSlide : 0
  const featured = heroBanners[currentIndex]

  const goPrev = () => setActiveSlide((currentIndex - 1 + slideCount) % slideCount)
  const goNext = () => setActiveSlide((currentIndex + 1) % slideCount)

  return (
    <div className="lk-home">
      {flashNotice && (
        <div className="lk-flash-wrap">
          <div className="lk-container">
            <div className="lk-flash-notice" role="status">
              <span>{flashNotice}</span>
              <button
                type="button"
                className="lk-flash-close"
                aria-label="Tutup notifikasi"
                onClick={dismissNotice}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 18 18 6M6 6l12 12" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. HERO BANNER CAROUSEL (FULL WIDTH) */}
      <section className="lk-hero-section" aria-label="Highlight Event Utama">
        <div className={`lk-hero-banner ${featured.bgClass}`}>
          {featured.poster && (
            <img
              key={featured.id}
              src={resolveAssetUrl(featured.poster) ?? undefined}
              alt=""
              className="lk-hero-bg-img"
            />
          )}
          <div className="lk-hero-overlay" aria-hidden="true" />

          {slideCount > 1 && (
            <>
              <button type="button" className="lk-hero-arrow is-prev" aria-label="Slide sebelumnya" onClick={goPrev}>
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="m12 4-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" className="lk-hero-arrow is-next" aria-label="Slide berikutnya" onClick={goNext}>
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="m8 4 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </>
          )}

          <div className="lk-hero-caption">
            <span className="lk-hero-city">{featured.subtitle}</span>
            <Link to={featured.link} className="lk-hero-card">
              <h1 className="lk-hero-title">{featured.title}</h1>
              <span className="lk-hero-cta">
                {featured.actionText}
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M4 10h12M11 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </Link>
          </div>

          {slideCount > 1 && (
            <div className="lk-hero-dots" role="tablist" aria-label="Pilihan slide banner">
              {heroBanners.map((banner, index) => (
                <button
                  key={banner.id}
                  type="button"
                  role="tab"
                  aria-selected={currentIndex === index}
                  aria-label={`Lihat slide ${index + 1}: ${banner.title}`}
                  className={`lk-hero-dot ${currentIndex === index ? 'is-active' : ''}`}
                  onClick={() => setActiveSlide(index)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. EVENT SERU UNTUKMU */}
      <section className="lk-section" id="events">
        <div className="lk-container">
          <div className="lk-section-header">
            <div className="lk-section-title-wrap">
              <span className="lk-section-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
                </svg>
              </span>
              <h2>Event Seru Untukmu</h2>
            </div>
            <Link to="/events" className="lk-section-more">
              Lihat Semua
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 3l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>

          {loading && (
            <div className="lk-cards-grid" aria-busy="true">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="lk-skeleton-card">
                  <div className="lk-skel-media" />
                  <div className="lk-skel-body">
                    <div className="lk-skel-line is-meta" />
                    <div className="lk-skel-line is-title" />
                    <div className="lk-skel-line is-desc" />
                    <div className="lk-skel-line is-price" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <div className="lk-alert" role="alert">
              <div>
                <strong>Daftar event belum bisa dimuat.</strong>
                <p>{error}</p>
              </div>
              <button type="button" className="lk-btn-retry" onClick={retry}>
                Coba Lagi
              </button>
            </div>
          )}

          {!loading && !error && events.length === 0 && (
            <div className="lk-empty-state">
              <div className="lk-empty-icon" aria-hidden="true">🎫</div>
              <h3>Belum ada event tersedia</h3>
              <p>Event terbaru akan segera hadir. Kamu juga bisa mengecek halaman katalog.</p>
              <Link to="/events" className="lk-btn-secondary">
                Buka Katalog Lengkap
              </Link>
            </div>
          )}

          {!loading && !error && events.length > 0 && (
            <div className="lk-cards-grid">
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. LAGI TRENDING */}
      {!loading && events.length > 0 && (
        <section className="lk-section lk-section-alt">
          <div className="lk-container">
            <div className="lk-section-header">
              <div className="lk-section-title-wrap">
                <span className="lk-section-icon is-flame" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.55 11.2C17.2 9.4 16.05 7.9 14.5 7.1c.15.8.05 1.6-.3 2.3-.4.8-1 1.4-1.7 1.8.1-1.3-.4-2.6-1.3-3.5-.9-.9-2.2-1.4-3.5-1.3.1.9-.2 1.8-.7 2.5-.5.7-1.2 1.2-2 1.5-.1.8.1 1.6.5 2.3.4.7 1 1.3 1.7 1.7-.8 1.4-.9 3.1-.2 4.6.7 1.5 2.1 2.6 3.8 2.9 1.7.3 3.4-.2 4.7-1.4 1.3-1.2 2-2.9 1.9-4.7 0-1.8-.8-3.4-2.1-4.5z" />
                  </svg>
                </span>
                <h2>Lagi Trending</h2>
              </div>
              <Link to="/events" className="lk-section-more">
                Lihat Semua
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 3l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>

            <div className="lk-cards-grid">
              {events.map((event) => (
                <EventCard key={`trend-${event.id}`} event={event} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. CARA PESAN TANPA LOGIN */}
      <section className="lk-section lk-how-section">
        <div className="lk-container">
          <div className="lk-how-header">
            <h2>Mudahnya Beli Tiket di EventTixx</h2>
            <p>Tanpa download aplikasi, tanpa bikin password. Selesaikan dalam 3 langkah.</p>
          </div>

          <div className="lk-how-steps">
            <div className="lk-how-card">
              <div className="lk-how-num">1</div>
              <h3>Pilih Tiket & Kategori</h3>
              <p>Pilih event yang kamu suka, cek ketersediaan kuota dan harga yang tertera transparan.</p>
            </div>

            <div className="lk-how-card">
              <div className="lk-how-num">2</div>
              <h3>Isi Data & Bayar</h3>
              <p>Masukkan nama, alamat email tujuan tiket, dan nomor WhatsApp. Bayar instan via QRIS atau VA.</p>
            </div>

            <div className="lk-how-card">
              <div className="lk-how-num">3</div>
              <h3>Terima Tiket QR</h3>
              <p>Tiket langsung muncul di browser dan salinannya dikirim ke email. Tunjukkan saat masuk venue.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ */}
      <section className="lk-section lk-faq-section" id="faq">
        <div className="lk-container lk-faq-container">
          <div className="lk-faq-header">
            <h2>Pertanyaan Seputar Tiket</h2>
            <p>Jawaban praktis seputar pembelian tiket sebagai tamu di EventTixx.</p>
          </div>

          <div className="lk-faq-accordion">
            <details className="lk-faq-detail">
              <summary>
                <span>Apakah saya harus mendaftar akun terlebih dahulu?</span>
                <span className="lk-faq-arrow" aria-hidden="true" />
              </summary>
              <div className="lk-faq-content">
                <p>
                  Tidak perlu. EventTixx mengusung alur guest checkout. Anda hanya perlu mengisi nama lengkap,
                  email yang valid, dan nomor ponsel untuk pengiriman tiket dan verifikasi akses order.
                </p>
              </div>
            </details>

            <details className="lk-faq-detail">
              <summary>
                <span>Bagaimana cara menerima e-tiket setelah pembayaran sukses?</span>
                <span className="lk-faq-arrow" aria-hidden="true" />
              </summary>
              <div className="lk-faq-content">
                <p>
                  Setelah transaksi berhasil diverifikasi oleh Midtrans, halaman status order akan langsung
                  memuat QR code dan kode tiket Anda. Tautan akses unik juga dikirimkan secara otomatis ke email Anda.
                </p>
              </div>
            </details>

            <details className="lk-faq-detail">
              <summary>
                <span>Metode pembayaran apa saja yang didukung?</span>
                <span className="lk-faq-arrow" aria-hidden="true" />
              </summary>
              <div className="lk-faq-content">
                <p>
                  Kami mendukung semua kanal resmi Midtrans Snap: QRIS (GoPay, OVO, Dana, LinkAja, ShopeePay, BCA QR),
                  Virtual Account perbankan utama Indonesia, serta Kartu Kredit/Debit berlogo Visa/Mastercard.
                </p>
              </div>
            </details>

            <details className="lk-faq-detail">
              <summary>
                <span>Bagaimana jika pembayaran saya melewati batas waktu?</span>
                <span className="lk-faq-arrow" aria-hidden="true" />
              </summary>
              <div className="lk-faq-content">
                <p>
                  Setiap order memiliki batas waktu pembayaran (payment expiry). Jika terlewat, order otomatis
                  dibatalkan dan kuota tiket dikembalikan ke sistem. Anda dipersilakan membuat pesanan baru.
                </p>
              </div>
            </details>
          </div>
        </div>
      </section>
    </div>
  )
}