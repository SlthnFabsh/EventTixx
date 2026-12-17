import { Link } from 'react-router-dom'
import { resolveAssetUrl } from '../api/client'
import type { PublicEvent } from '../features/events/event-api'
import { cn } from '../lib/cn'

const dayFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  timeZone: 'Asia/Jakarta',
})
const monthFormatter = new Intl.DateTimeFormat('id-ID', {
  month: 'short',
  timeZone: 'Asia/Jakarta',
})
const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})
const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const getStartingPrice = (event: PublicEvent) =>
  event.categories?.length
    ? Math.min(...event.categories.map((category) => category.price))
    : null

const formatPrice = (event: PublicEvent) => {
  const price = getStartingPrice(event)
  if (price === null) return 'Cek harga'
  if (price === 0) return 'Gratis'
  return rupiah.format(price)
}

function EventPoster({ event }: { event: PublicEvent }) {
  if (event.posterUrl) {
    return (
      <img
        src={resolveAssetUrl(event.posterUrl) ?? undefined}
        alt=""
        width={640}
        height={400}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    )
  }

  return (
    <div
      className="flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,#152955_0%,#0b62a8_100%)]"
      aria-hidden="true"
    >
      <span className="text-[22px] font-extrabold tracking-[0.08em] text-white/45">
        {event.title.trim().slice(0, 2).toUpperCase()}
      </span>
    </div>
  )
}

const calendarIcon = (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-3.5 w-3.5 shrink-0"
    aria-hidden="true"
  >
    <rect x="3" y="4.5" width="14" height="12" rx="2.5" />
    <path d="M3 8.5h14M7 2.8v3M13 2.8v3" />
  </svg>
)

export function LandingEventCard({ event }: { event: PublicEvent }) {
  const price = getStartingPrice(event)
  return (
    <article className="group min-w-0">
      <Link
        to={`/events/${event.slug}`}
        className="flex flex-col rounded-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[14px] bg-[#e7ebf0]">
          <EventPoster event={event} />
          {price === 0 && (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-[#166534] px-2.5 py-1 text-[10.5px] font-bold text-white">
              Gratis
            </span>
          )}
        </div>
        <div className="pt-3">
          <h3 className="m-0 line-clamp-2 min-h-[2.7em] text-[14.5px] leading-[1.35] font-bold tracking-[-0.01em] text-[#151416] transition-colors duration-150 group-hover:text-brand-deep">
            {event.title}
          </h3>
          <p className="mt-1.5 mb-0 truncate text-[12.5px] text-[#717375]">
            {event.venueName} · {event.city}
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-[11px] text-[#717375]">Mulai</span>
            <strong className="text-[13.5px] font-extrabold text-brand-navy">
              {formatPrice(event)}
            </strong>
          </div>
        </div>
      </Link>
    </article>
  )
}

export function LandingFeatureCard({ event }: { event: PublicEvent }) {
  const start = new Date(event.startAt)
  return (
    <article className="group min-w-0">
      <Link
        to={`/events/${event.slug}`}
        className="block rounded-[16px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[16px] bg-[#e7ebf0]">
          <EventPoster event={event} />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(to_top,rgba(7,16,35,0.55)_0%,rgba(7,16,35,0)_100%)]"
            aria-hidden="true"
          />
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11.5px] font-bold text-brand-navy shadow-[0_2px_8px_rgba(0,0,0,0.12)]">
            {calendarIcon}
            {dateFormatter.format(start)}
          </span>
        </div>
        <div className="pt-3.5">
          <h3 className="m-0 line-clamp-2 text-[17px] leading-[1.3] font-extrabold tracking-[-0.015em] text-[#111214] transition-colors duration-150 group-hover:text-brand-deep">
            {event.title}
          </h3>
          <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[#717375]">
            <span className="font-semibold text-secondary">{event.city}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{event.venueName}</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-dashed border-line-light pt-2.5">
            <span className="text-[12px] text-[#717375]">Mulai dari</span>
            <strong className="text-[14.5px] font-extrabold text-brand-navy">
              {formatPrice(event)}
            </strong>
          </div>
        </div>
      </Link>
    </article>
  )
}

export function LandingEventRow({ event }: { event: PublicEvent }) {
  const start = new Date(event.startAt)
  return (
    <li className="min-w-0">
      <Link
        to={`/events/${event.slug}`}
        className="group grid min-w-0 grid-cols-[48px_minmax(0,1fr)_76px] items-center gap-3 rounded-[14px] px-2 py-3 transition-colors duration-150 hover:bg-[#f6f8fb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep sm:grid-cols-[56px_minmax(0,1fr)_108px] sm:gap-4 sm:px-3 lg:grid-cols-[58px_minmax(0,1fr)_120px]"
      >
        <div className="flex min-h-[54px] flex-col items-center justify-center rounded-[12px] border border-[#e6eaef] bg-[#f8f9fb] px-1 py-2 text-center">
          <span className="text-[10px] font-bold tracking-[0.08em] text-[#717375] uppercase">
            {monthFormatter.format(start)}
          </span>
          <span className="text-[19px] leading-none font-extrabold text-brand-navy">
            {dayFormatter.format(start)}
          </span>
        </div>
        <div className="min-w-0">
          <h3 className="m-0 line-clamp-2 text-[14px] leading-[1.3] font-bold tracking-[-0.01em] text-[#151416] transition-colors duration-150 group-hover:text-brand-deep sm:text-[15px]">
            {event.title}
          </h3>
          <p className="mt-1 mb-0 truncate text-[12px] text-[#717375]">
            {event.venueName} · {event.city}
          </p>
          <p
            className={cn(
              'mt-1 mb-0 text-[12.5px] leading-[1.35] font-extrabold text-brand-navy',
              getStartingPrice(event) !== 0 && 'truncate',
            )}
          >
            {getStartingPrice(event) === null
              ? 'Cek harga tiket'
              : getStartingPrice(event) === 0
                ? 'Gratis'
                : `Mulai ${formatPrice(event)}`}
          </p>
        </div>
        <div className="aspect-[16/10] w-full overflow-hidden rounded-[10px] bg-[#e7ebf0]">
          <EventPoster event={event} />
        </div>
      </Link>
    </li>
  )
}
