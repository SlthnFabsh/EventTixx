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
    <section className="catalog-page">
      <div className="catalog-banner">
        <div className="shell">
          <span className="eyebrow">PILIH MOMEN BERIKUTNYA</span>
          <h1>Semua event,<br /><span>satu tempat.</span></h1>
          <p>Jelajahi pengalaman seru yang sedang menantimu.</p>
        </div>
        <span className="banner-sparkle sparkle-one">✳</span>
        <span className="banner-sparkle sparkle-two">✦</span>
      </div>
      <div className="shell catalog-content">
        <form className="search-panel" onSubmit={submitSearch}>
          <label className="search-field">
            <span aria-hidden="true">⌕</span>
            <span className="sr-only">Cari nama event</span>
            <input
              value={formQuery}
              onChange={(event) => setFormQuery(event.target.value)}
              placeholder="Cari nama event..."
            />
          </label>
          <label className="search-field city-field">
            <span aria-hidden="true">⌖</span>
            <span className="sr-only">Filter kota</span>
            <input
              value={formCity}
              onChange={(event) => setFormCity(event.target.value)}
              placeholder="Semua kota"
            />
          </label>
          <button className="button button-primary search-button" type="submit">
            Cari event <span aria-hidden="true">↗</span>
          </button>
        </form>

        <div className="catalog-heading">
          <div>
            <span className="eyebrow">KALENDER PENGALAMAN</span>
            <h2>{query ? `Hasil untuk “${query}”` : 'Event mendatang'}</h2>
          </div>
          {!loading && result && (
            <span className="result-count">{result.pagination.total} event ditemukan</span>
          )}
        </div>

        {loading && <div className="notice-card">Memuat daftar event...</div>}
        {!loading && error && <div className="notice-card notice-error" role="alert">{error}</div>}
        {!loading && !error && result?.items.length === 0 && (
          <div className="notice-card empty-state">
            <span>✳</span>
            <strong>Belum ada event yang cocok.</strong>
            <p>Coba kata kunci atau kota lainnya.</p>
          </div>
        )}
        {!loading && !error && result && result.items.length > 0 && (
          <>
            <div className="event-grid">
              {result.items.map((event) => <EventCard key={event.id} event={event} />)}
            </div>
            {result.pagination.totalPages > 1 && (
              <nav className="pagination" aria-label="Halaman daftar event">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setSearchParams((current) => {
                    current.set('page', String(page - 1))
                    return current
                  })}
                >
                  ← Sebelumnya
                </button>
                <span>Halaman {page} dari {result.pagination.totalPages}</span>
                <button
                  type="button"
                  disabled={page >= result.pagination.totalPages}
                  onClick={() => setSearchParams((current) => {
                    current.set('page', String(page + 1))
                    return current
                  })}
                >
                  Berikutnya →
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  )
}
