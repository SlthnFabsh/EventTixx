import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { EventCard } from '../components/event-card'
import { getEvents, type PublicEvent } from '../features/events/event-api'

export function HomePage() {
  const [events, setEvents] = useState<PublicEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getEvents({ page: 1, pageSize: 3 })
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
  }, [])

  return (
    <>
      <section className="home-hero">
        <div className="shell hero-grid">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> LIVE YOUR NEXT STORY</span>
            <h1>
              Momen seru,
              <br />
              <span>dimulai di sini.</span>
            </h1>
            <p>
              Konser, festival, dan pengalaman terbaik menunggumu. Temukan
              event yang bikin harimu lebih berarti.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" to="/events">
                Jelajahi event <span aria-hidden="true">↗</span>
              </Link>
              <a className="text-link" href="#upcoming">
                Lihat yang akan datang <span aria-hidden="true">↓</span>
              </a>
            </div>
            <div className="hero-proof">
              <div className="avatar-stack" aria-hidden="true">
                <span>J</span><span>A</span><span>M</span><span>+</span>
              </div>
              <span><strong>Temukan komunitasmu</strong><br />dan buat cerita baru bersama</span>
            </div>
          </div>
          <div className="hero-visual" aria-label="Ilustrasi suasana konser">
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
            <div className="hero-sun" />
            <div className="hero-stage">
              <span className="stage-beam beam-one" />
              <span className="stage-beam beam-two" />
              <span className="stage-beam beam-three" />
              <div className="stage-silhouette silhouette-one" />
              <div className="stage-silhouette silhouette-two" />
              <div className="stage-silhouette silhouette-three" />
              <div className="stage-base" />
            </div>
            <div className="floating-note note-top">GOOD VIBES ONLY <span>✦</span></div>
            <div className="floating-note note-bottom"><span>✳</span> MAKE IT A NIGHT</div>
            <div className="hero-caption"><span /> THE NIGHT IS YOURS</div>
          </div>
        </div>
        <div className="hero-bottom shell">
          <span>DISCOVER EXPERIENCES</span>
          <span className="hero-bottom-line" />
          <span>01 — 03</span>
        </div>
      </section>

      <section className="featured-section shell" id="upcoming">
        <div className="section-heading">
          <div>
            <span className="eyebrow">JANGAN SAMPAI TERLEWAT</span>
            <h2>Event pilihan <span>untukmu.</span></h2>
          </div>
          <Link className="text-link" to="/events">
            Lihat semua event <span aria-hidden="true">↗</span>
          </Link>
        </div>
        {loading && <div className="notice-card">Memuat event pilihan...</div>}
        {!loading && error && (
          <div className="notice-card notice-error" role="status">
            {error} Pastikan API tersedia, lalu muat ulang halaman.
          </div>
        )}
        {!loading && !error && events.length === 0 && (
          <div className="notice-card">Belum ada event yang dipublikasikan.</div>
        )}
        {!loading && !error && events.length > 0 && (
          <div className="event-grid">
            {events.map((event) => <EventCard key={event.id} event={event} featured />)}
          </div>
        )}
      </section>

      <section className="experience-strip">
        <div className="shell strip-inner">
          <div><span className="strip-icon">✳</span><span><strong>Temukan pengalaman baru</strong><br />Event pilihan dari berbagai kota</span></div>
          <div><span className="strip-icon">↗</span><span><strong>Pesan dengan mudah</strong><br />Temukan tiket dalam beberapa langkah</span></div>
          <div><span className="strip-icon">♡</span><span><strong>Buat momen berharga</strong><br />Simpan cerita yang tak terlupakan</span></div>
        </div>
      </section>
    </>
  )
}
