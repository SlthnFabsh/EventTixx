import { Link } from 'react-router-dom'
import { resolveAssetUrl } from '../api/client'
import type { PublicEvent } from '../features/events/event-api'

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

type Props = {
  event: PublicEvent
}

export function EventCard({ event }: Props) {
  const startingPrice = event.categories?.length
    ? Math.min(...event.categories.map((category) => category.price))
    : null
  const start = new Date(event.startAt)
  const isFree = startingPrice === 0

  return (
    <article className="group flex flex-col overflow-hidden rounded-md border border-line-light bg-white shadow-sm transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-[#cbd5e1] hover:shadow-hover">
      <Link
        to={`/events/${event.slug}`}
        className="flex h-full flex-col"
        aria-label={`${event.title}, ${event.city}, ${dateFormatter.format(start)}`}
      >
        <div className="relative aspect-video w-full overflow-hidden bg-[#e2e8f0]">
          {event.posterUrl ? (
            <img
              src={resolveAssetUrl(event.posterUrl) ?? undefined}
              alt={event.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,var(--brand-navy)_0%,var(--brand-deep)_100%)]"
              aria-hidden="true"
            >
              <span className="text-[32px] font-extrabold tracking-[2px] text-white/40">
                {event.title.slice(0, 2).toUpperCase()}
              </span>
            </div>
          )}
          {isFree && (
            <span className="absolute top-[10px] left-[10px] rounded px-[10px] py-[3px] text-[11px] font-bold text-white bg-[#16a34a]">
              Gratis
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col px-4 pt-[14px] pb-4">
          <div className="mb-[6px] flex items-center gap-[6px] text-[12.5px] text-subtle">
            <span className="font-semibold text-secondary">{event.city}</span>
            <span className="text-line-strong" aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{dateFormatter.format(start)}</span>
          </div>

          <h3 className="m-0 mb-[6px] line-clamp-2 min-h-[42px] text-[15.5px] leading-[1.35] font-bold text-ink transition-colors group-hover:text-brand-deep">
            {event.title}
          </h3>

          <p className="m-0 mb-[14px] truncate text-[12.5px] text-subtle" title={event.venueName}>
            {event.venueName}
          </p>

          <div className="mt-auto flex flex-col gap-[2px] border-t border-dashed border-line-light pt-[10px]">
            <span className="text-[11.5px] text-subtle">Mulai dari</span>
            <strong className="text-base font-extrabold text-brand-navy">
              {startingPrice === null ? 'Cek harga tiket' : isFree ? 'Gratis' : rupiah.format(startingPrice)}
            </strong>
          </div>
        </div>
      </Link>
    </article>
  )
}
