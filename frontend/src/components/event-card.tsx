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
    <article className="lk-card">
      <Link
        to={`/events/${event.slug}`}
        className="lk-card-link"
        aria-label={`${event.title}, ${event.city}, ${dateFormatter.format(start)}`}
      >
        <div className="lk-card-media">
          {event.posterUrl ? (
            <img
              src={resolveAssetUrl(event.posterUrl) ?? undefined}
              alt={event.title}
              className="lk-card-image"
              loading="lazy"
            />
          ) : (
            <div className="lk-card-image-fallback" aria-hidden="true">
              <span className="lk-card-fallback-text">{event.title.slice(0, 2).toUpperCase()}</span>
            </div>
          )}
          {isFree && <span className="lk-badge-free">Gratis</span>}
        </div>

        <div className="lk-card-content">
          <div className="lk-card-meta">
            <span className="lk-card-city">{event.city}</span>
            <span className="lk-card-dot" aria-hidden="true">·</span>
            <span className="lk-card-date">{dateFormatter.format(start)}</span>
          </div>

          <h3 className="lk-card-title">{event.title}</h3>

          <p className="lk-card-venue" title={event.venueName}>
            {event.venueName}
          </p>

          <div className="lk-card-footer">
            <span className="lk-card-price-label">Mulai dari</span>
            <strong className="lk-card-price">
              {startingPrice === null ? 'Cek harga tiket' : isFree ? 'Gratis' : rupiah.format(startingPrice)}
            </strong>
          </div>
        </div>
      </Link>
    </article>
  )
}
