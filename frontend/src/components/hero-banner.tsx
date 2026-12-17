import { useState } from 'react'
import { Link } from 'react-router-dom'
import { resolveAssetUrl } from '../api/client'
import type { PublicEvent } from '../features/events/event-api'
import { cn } from '../lib/cn'

type HeroBannerProps = {
  events: PublicEvent[]
}

const bannerGradients = [
  'bg-[linear-gradient(110deg,#122851_0%,#1e4584_60%,#2f69b5_100%)]',
  'bg-[linear-gradient(110deg,#0e1e38_0%,#173863_60%,#205c93_100%)]',
  'bg-[linear-gradient(110deg,#0a172a_0%,#152955_60%,#2b568e_100%)]',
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
    <section className="p-0" aria-label="Highlight Event Utama">
      <div
        className={cn(
          'relative mx-auto aspect-[21/8] max-h-[50vh] min-h-[200px] w-full max-w-[var(--lk-banner-max-width)] overflow-hidden text-white [@media(max-width:640px)]:aspect-video [@media(max-width:640px)]:max-h-none [@media(max-width:640px)]:min-h-[220px]',
          featured.gradientClass,
        )}
      >
        {featured.poster && (
          <img
            key={featured.id}
            src={resolveAssetUrl(featured.poster) ?? undefined}
            alt=""
            className="absolute inset-0 h-full w-full object-cover animate-[lk-hero-fade_0.45s_ease]"
          />
        )}
        <div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.55)_0%,rgba(0,0,0,0)_50%)]"
          aria-hidden="true"
        />

        {slideCount > 1 && (
          <>
            <button
              type="button"
              className="absolute top-1/2 left-5 z-[3] flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-white/85 p-0 text-brand-navy shadow-[0_2px_8px_rgba(0,0,0,0.2)] transition-[background,transform] duration-150 hover:scale-[1.06] hover:bg-white [@media(max-width:640px)]:left-[10px] [@media(max-width:640px)]:h-8 [@media(max-width:640px)]:w-8"
              aria-label="Slide sebelumnya"
              onClick={goPrev}
            >
              <svg className="h-[18px] w-[18px] [@media(max-width:640px)]:h-[15px] [@media(max-width:640px)]:w-[15px]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="m12 4-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              className="absolute top-1/2 right-5 z-[3] flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-white/85 p-0 text-brand-navy shadow-[0_2px_8px_rgba(0,0,0,0.2)] transition-[background,transform] duration-150 hover:scale-[1.06] hover:bg-white [@media(max-width:640px)]:right-[10px] [@media(max-width:640px)]:h-8 [@media(max-width:640px)]:w-8"
              aria-label="Slide berikutnya"
              onClick={goNext}
            >
              <svg className="h-[18px] w-[18px] [@media(max-width:640px)]:h-[15px] [@media(max-width:640px)]:w-[15px]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="m8 4 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </>
        )}

        <div className="absolute bottom-[38px] left-[max(20px,calc((100%_-_var(--lk-max-width))_/_2_+_20px))] z-[2] flex max-w-[min(680px,calc(100%_-_40px))] flex-col items-start gap-[10px] [@media(max-width:640px)]:bottom-[34px] [@media(max-width:640px)]:left-4 [@media(max-width:640px)]:max-w-[calc(100%_-_32px)]">
          <span className="text-[13px] font-bold tracking-[0.06em] text-white uppercase [text-shadow:0_1px_6px_rgba(0,0,0,0.5)]">
            {featured.subtitle}
          </span>
          <Link
            to={featured.link}
            className="group inline-flex flex-wrap items-center gap-x-[14px] gap-y-[6px] rounded-xl bg-white/90 px-4 py-3 text-primary shadow-[0_4px_16px_rgba(0,0,0,0.18)] backdrop-blur-[6px]"
          >
            <h1 className="m-0 text-[15px] leading-[1.35] font-bold text-primary [@media(max-width:640px)]:text-sm">
              {featured.title}
            </h1>
            <span className="inline-flex items-center gap-[6px] text-sm font-bold whitespace-nowrap text-brand-deep group-hover:underline">
              {featured.actionText}
              <svg className="h-[17px] w-[17px]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 10h12M11 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </Link>
        </div>

        {slideCount > 1 && (
          <div
            className="absolute bottom-[14px] left-1/2 z-[3] flex -translate-x-1/2 gap-2 [@media(max-width:640px)]:bottom-3"
            role="tablist"
            aria-label="Pilihan slide banner"
          >
            {heroBanners.map((banner, index) => (
              <button
                key={banner.id}
                type="button"
                role="tab"
                aria-selected={currentIndex === index}
                aria-label={`Lihat slide ${index + 1}: ${banner.title}`}
                className={cn(
                  'h-2 cursor-pointer rounded-full border-0 p-0 transition-all duration-200',
                  currentIndex === index ? 'w-6 bg-white' : 'w-2 bg-white/50',
                )}
                onClick={() => setActiveSlide(index)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
