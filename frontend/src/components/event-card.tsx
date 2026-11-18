import { Link } from 'react-router-dom'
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
  featured?: boolean
}

export function EventCard({ event, featured = false }: Props) {
  const startingPrice = event.categories?.length
    ? Math.min(...event.categories.map((category) => category.price))
    : null

  return (
    <article className={`event-card${featured ? ' event-card-featured' : ''}`}>
      <Link
        className={`event-art${event.posterUrl ? ' has-poster' : ''}`}
        to={`/events/${event.slug}`}
        style={event.posterUrl ? { backgroundImage: `url("${event.posterUrl}")` } : undefined}
        aria-label={`Lihat ${event.title}`}
      >
        {!event.posterUrl && (
          <span className="art-glow" aria-hidden="true">
            ✳
          </span>
        )}
        <span className="art-tag">{event.city}</span>
        <span className="art-date">
          {dateFormatter.format(new Date(event.startAt))}
        </span>
      </Link>
      <div className="event-card-body">
        <p className="event-venue">
          <span aria-hidden="true">⌖</span> {event.venueName}
        </p>
        <h3>
          <Link to={`/events/${event.slug}`}>{event.title}</Link>
        </h3>
        <div className="event-card-bottom">
          <span className="starting-price">
            {startingPrice === null ? 'Tiket segera hadir' : `Mulai ${rupiah.format(startingPrice)}`}
          </span>
          <Link
            className="round-link"
            to={`/events/${event.slug}`}
            aria-label={`Lihat detail ${event.title}`}
          >
            ↗
          </Link>
        </div>
      </div>
    </article>
  )
}
