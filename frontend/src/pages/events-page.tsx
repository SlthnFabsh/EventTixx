import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { EventCard } from '../components/event-card'
import { getEvents, type EventListResponse } from '../features/events/event-api'

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const city = searchParams.get('city') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [formQuery, setFormQuery] = useState(query)
  const [formCity, setFormCity] = useState(city)
  const [result, setResult] = useState<EventListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setFormQuery(query)
    setFormCity(city)
    let active = true
    setLoading(true)
    setError('')
    getEvents({ q: query || undefined, city: city || undefined, page, pageSize: 9 })
      .then((data) => {
        if (active) setResult(data)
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
  }, [query, city, page])

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = new URLSearchParams()
    if (formQuery.trim()) next.set('q', formQuery.trim())
    if (formCity.trim()) next.set('city', formCity.trim())
    setSearchParams(next)
  }

  return (
    <div className="lk-catalog-page">
      <div className="lk-catalog-header">
        <div className="lk-container">
          <nav className="lk-breadcrumbs" aria-label="Breadcrumb">
            <a href="/">Beranda</a>
            <span aria-hidden="true">/</span>
            <span>Jelajahi Event</span>
          </nav>
          <h1 className="lk-catalog-title">Jelajahi Event di Indonesia</h1>
          <p className="lk-catalog-sub">
            Temukan konser musik, festival, dan berbagai acara seru. Pesan tiket langsung sebagai tamu tanpa registrasi akun.
          </p>

          <form className="lk-catalog-filter-bar" onSubmit={submitSearch}>
            <div className="lk-filter-group">
              <span className="lk-filter-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="9" cy="9" r="6" />
                  <path d="m13.5 13.5 4 4" strokeLinecap="round" />
                </svg>
              </span>
              <input
                value={formQuery}
                onChange={(event) => setFormQuery(event.target.value)}
                placeholder="Cari nama event, artis, atau kategori..."
                aria-label="Cari nama event"
              />
            </div>

            <div className="lk-filter-group lk-filter-city">
              <span className="lk-filter-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10 2a6 6 0 0 0-6 6c0 4.5 6 10 6 10s6-5.5 6-10a6 6 0 0 0-6-6z" />
                  <circle cx="10" cy="8" r="2" />
                </svg>
              </span>
              <input
                value={formCity}
                onChange={(event) => setFormCity(event.target.value)}
                placeholder="Semua kota (cth. Jakarta)"
                aria-label="Filter kota"
              />
            </div>

            <button className="lk-catalog-search-btn" type="submit">
              Terapkan Filter
            </button>
          </form>
        </div>
      </div>

      <div className="lk-container lk-catalog-body">
        <div className="lk-catalog-meta-bar">
          <div className="lk-catalog-status">
            <h2>{query ? `Hasil pencarian “${query}”` : city ? `Event di ${city}` : 'Semua Event Tersedia'}</h2>
            {!loading && result && (
              <span className="lk-catalog-count">{result.pagination.total} event ditemukan</span>
            )}
          </div>
          {(query || city) && (
            <button
              type="button"
              className="lk-btn-clear-filter"
              onClick={() => {
                setFormQuery('')
                setFormCity('')
                setSearchParams(new URLSearchParams())
              }}
            >
              Reset Filter
            </button>
          )}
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
              <strong>Gagal memuat event</strong>
              <p>{error}</p>
            </div>
            <button
              type="button"
              className="lk-btn-retry"
              onClick={() => {
                setLoading(true)
                setError('')
                getEvents({ q: query || undefined, city: city || undefined, page, pageSize: 9 })
                  .then((data) => setResult(data))
                  .catch((err: unknown) => setError(getErrorMessage(err)))
                  .finally(() => setLoading(false))
              }}
            >
              Coba Lagi
            </button>
          </div>
        )}

        {!loading && !error && result?.items.length === 0 && (
          <div className="lk-empty-state">
            <div className="lk-empty-icon" aria-hidden="true">🔍</div>
            <h3>Tidak ada event yang sesuai</h3>
            <p>Coba gunakan kata kunci pencarian lain atau kosongkan filter kota.</p>
            <button
              type="button"
              className="lk-btn-secondary"
              onClick={() => {
                setFormQuery('')
                setFormCity('')
                setSearchParams(new URLSearchParams())
              }}
            >
              Tampilkan Semua Event
            </button>
          </div>
        )}

        {!loading && !error && result && result.items.length > 0 && (
          <>
            <div className="lk-cards-grid">
              {result.items.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>

            {result.pagination.totalPages > 1 && (
              <nav className="lk-pagination" aria-label="Halaman daftar event">
                <button
                  type="button"
                  className="lk-page-btn"
                  disabled={page <= 1}
                  onClick={() =>
                    setSearchParams((current) => {
                      current.set('page', String(page - 1))
                      return current
                    })
                  }
                >
                  ← Sebelumnya
                </button>
                <span className="lk-page-info">
                  Halaman {page} dari {result.pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="lk-page-btn"
                  disabled={page >= result.pagination.totalPages}
                  onClick={() =>
                    setSearchParams((current) => {
                      current.set('page', String(page + 1))
                      return current
                    })
                  }
                >
                  Berikutnya →
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  )
}
