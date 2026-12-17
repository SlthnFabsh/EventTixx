import { useState } from 'react'
import { Link } from 'react-router-dom'
import { resolveAssetUrl } from '../api/client'
import type { PublicEvent } from '../features/events/event-api'
import { cn } from '../lib/cn'

type HeroBannerProps = {
  events: PublicEvent[]
}

const bannerGradients = [
  'bg-[linear-gradient(115deg,#0e1e38_0%,#152955_55%,#1f4f8f_100%)]',
  'bg-[linear-gradient(115deg,#0a172a_0%,#14284f_55%,#1c4a85_100%)]',
  'bg-[linear-gradient(115deg,#10213d_0%,#17315f_55%,#255796_100%)]',
]

export function HeroBanner({ events }: HeroBannerProps) {
  const [activeSlide, setActiveSlide] = useState(0)

  const heroBanners = events.length > 0
    ? events.slice(0, 3).map((item, idx) => ({
        id: item.id,
        title: item.title,
        subtitle: `${item.city} · ${item.venueName}`,
        actionText: 'Beli Tiket di Sini',
        link: `/events/${item.slug}`,
        gradientClass: bannerGradients[idx] ?? bannerGradients[2],
        poster: item.posterUrl,
      }))
    : [
        {
          id: 'placeholder-1',
          title: 'Temukan Konser & Event Terbesar di Kotamu',
          subtitle: 'Checkout langsung sebagai tamu tanpa antre dan tanpa registrasi',
          actionText: 'Jelajahi Sekarang',
          link: '/events',
          gradientClass: bannerGradients[0],
          poster: null as string | null,
        },
      ]

  const slideCount = heroBanners.length
  const currentIndex = activeSlide < slideCount ? activeSlide : 0
  const featured = heroBanners[currentIndex]

  const goPrev = () => setActiveSlide((currentIndex - 1 + slideCount) % slideCount)
  const goNext = () => setActiveSlide((currentIndex + 1) % slideCount)

  return (
    <section
      className="w-full px-4 pt-4 sm:px-5 sm:pt-5"
      aria-label="Highlight Event Utama"
    >
      <div
        className={cn(
          'relative mx-auto aspect-[4/3] max-h-[420px] min-h-[330px] w-full max-w-[var(--lk-max-width)] overflow-hidden rounded-[20px] text-white sm:aspect-[21/8] sm:max-h-[470px] sm:min-h-[300px] sm:rounded-[24px]',
          featured.gradientClass,
        )}
      >
        {featured.poster && (
          <img
            key={featured.id}
            src={resolveAssetUrl(featured.poster) ?? undefined}
            alt=""
            width={1600}
            height={900}
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover animate-[lk-hero-fade_0.45s_ease]"
          />
        )}
        <div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(7,16,35,0.82)_0%,rgba(7,16,35,0.42)_48%,rgba(7,16,35,0.3)_100%)]"
          aria-hidden="true"
        />

        <div className="absolute inset-0 z-[2] flex flex-col items-center justify-center px-8 pt-6 pb-16 text-center sm:px-16 sm:pb-14">
          <h1 className="m-0 max-w-[820px] text-balance text-[clamp(24px,4.6vw,58px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-white uppercase [text-shadow:0_4px_28px_rgba(0,0,0,0.45)]">
            {featured.title}
          </h1>
          <p className="mt-3.5 mb-0 max-w-[560px] text-[12px] leading-[1.5] font-semibold text-white/85 sm:text-[13.5px]">
            {featured.subtitle}
          </p>
          <Link
            to={featured.link}
            className="group mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[13px] font-extrabold text-brand-navy shadow-[0_12px_30px_rgba(0,0,0,0.25)] transition-[background-color,transform] duration-150 hover:bg-brand-light active:translate-y-px sm:px-6 sm:text-sm"
          >
            {featured.actionText}
            <svg
              className="h-[17px] w-[17px] transition-transform duration-150 group-hover:translate-x-0.5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M4 10h12M11 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </div>

        {slideCount > 1 && (
          <div className="absolute inset-x-3 bottom-1 z-[3] flex items-center justify-between sm:inset-x-5 sm:bottom-2">
            <div className="flex items-center" role="tablist" aria-label="Pilihan slide banner">
              {heroBanners.map((banner, index) => (
                <button
                  key={banner.id}
                  type="button"
                  role="tab"
                  aria-selected={currentIndex === index}
                  aria-label={`Lihat slide ${index + 1}: ${banner.title}`}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  onClick={() => setActiveSlide(index)}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'block h-2 rounded-full transition-all duration-200',
                      currentIndex === index ? 'w-6 bg-white' : 'w-2 bg-white/50',
                    )}
                  />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-white/90 p-0 text-brand-navy shadow-[0_2px_10px_rgba(0,0,0,0.22)] transition-[background-color,transform] duration-150 hover:bg-white active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                aria-label="Slide sebelumnya"
                onClick={goPrev}
              >
                <svg
                  className="h-[18px] w-[18px]"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden="true"
                >
                  <path d="m12 4-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-white/90 p-0 text-brand-navy shadow-[0_2px_10px_rgba(0,0,0,0.22)] transition-[background-color,transform] duration-150 hover:bg-white active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                aria-label="Slide berikutnya"
                onClick={goNext}
              >
                <svg
                  className="h-[18px] w-[18px]"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden="true"
                >
                  <path d="m8 4 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
