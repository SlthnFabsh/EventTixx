import { useState } from 'react'
import { Link } from 'react-router-dom'
import { resolveAssetUrl } from '../api/client'
import type { PublicEvent } from '../features/events/event-api'

type HeroBannerProps = {
  events: PublicEvent[]
}

export function HeroBanner({ events }: HeroBannerProps) {
  const [activeSlide, setActiveSlide] = useState(0)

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
  )
}
