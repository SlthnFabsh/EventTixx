import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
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
  const [event, setEvent] = useState<PublicEvent | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getEvent(slug)
      .then((data) => {
        if (active) setEvent(data)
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

  return (
    <section className="detail-page">
      <div
        className={`detail-cover${event.posterUrl ? ' has-poster' : ''}`}
        style={event.posterUrl ? { backgroundImage: `url("${event.posterUrl}")` } : undefined}
      >
        <div className="shell detail-cover-inner">
          <Link className="back-link" to="/events">← Semua event</Link>
          <span className="detail-location">{event.city} <span>·</span> {event.venueName}</span>
          <h1>{event.title}</h1>
        </div>
      </div>
      <div className="shell detail-layout">
        <div className="detail-main">
          <div className="detail-facts">
            <div><span className="fact-icon">◷</span><span><small>TANGGAL & WAKTU</small><strong>{dateFormatter.format(new Date(event.startAt))} WIB</strong></span></div>
            <div><span className="fact-icon">⌖</span><span><small>LOKASI</small><strong>{event.venueName}{event.venueAddress ? `, ${event.venueAddress}` : ''}</strong></span></div>
          </div>
          <section className="detail-description">
            <span className="eyebrow">TENTANG EVENT</span>
            <h2>Pengalaman yang menanti.</h2>
            <p>{event.description || 'Informasi lengkap tentang event ini akan segera hadir.'}</p>
          </section>
          <section className="ticket-section">
            <div className="ticket-heading">
              <div><span className="eyebrow">AMANKAN TEMPATMU</span><h2>Pilihan tiket</h2></div>
              <span>{event.categories?.length ?? 0} kategori</span>
            </div>
            {!event.categories?.length && <div className="notice-card">Informasi tiket akan segera tersedia.</div>}
            <div className="ticket-list">
              {event.categories?.map((category) => (
                <article className="ticket-option" key={category.id}>
                  <div className="ticket-option-main">
                    <span className={`sale-indicator sale-${category.saleState.toLowerCase()}`} />
                    <div><h3>{category.name}</h3><p>{category.description || `${category.available} tiket tersedia`}</p></div>
                  </div>
                  <div className="ticket-option-price">
                    <strong>{rupiah.format(category.price)}</strong>
                    <span className={`sale-label sale-${category.saleState.toLowerCase()}`}>
                      {saleLabels[category.saleState]}
                    </span>
                    {category.saleState === 'ON_SALE' && (
                      <Link
                        className="button button-primary ticket-buy-button"
                        to={`/checkout/${event.slug}?categoryId=${encodeURIComponent(category.id)}`}
                      >
                        Beli tiket
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
        <aside className="detail-aside">
          <span className="aside-label">RENCANAKAN MOMENMU</span>
          <span className="aside-icon">✳</span>
          <h3>Siap untuk pengalaman baru?</h3>
          <p>Jelajahi event lainnya dan temukan momen yang paling pas untukmu.</p>
          <Link className="button button-primary" to="/events">Jelajahi event <span aria-hidden="true">↗</span></Link>
        </aside>
      </div>
    </section>
  )
}
