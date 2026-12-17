import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { EventCard } from '../components/event-card'
import { HeroBanner } from '../components/hero-banner'
import { getEvents, type EventListResponse, type PublicEvent } from '../features/events/event-api'

const containerClass =
  'mx-auto w-full max-w-[var(--lk-max-width)] px-5 [@media(max-width:640px)]:px-4'
const filterGroupClass = 'relative flex min-w-[240px] flex-1 items-center'
const filterIconClass =
  'pointer-events-none absolute left-[14px] flex items-center text-subtle [&_svg]:h-[17px] [&_svg]:w-[17px]'
const filterInputClass =
  'h-11 w-full rounded-sm border border-line-strong bg-white pr-4 pl-[42px] text-sm text-primary outline-none transition-all duration-200 focus:border-brand-deep focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]'
const cardsGridClass =
  'grid grid-cols-4 gap-5 [@media(max-width:1100px)]:grid-cols-3 [@media(max-width:800px)]:grid-cols-2 [@media(max-width:800px)]:gap-4 [@media(max-width:480px)]:grid-cols-1'
const skeletonCardClass = 'overflow-hidden rounded-md border border-line-light bg-white'
const skeletonLineClass =
  'h-3 rounded bg-[linear-gradient(90deg,#f0f3f6_25%,#e4e9ee_50%,#f0f3f6_75%)] bg-[length:200%_100%] animate-[lk-shimmer_1.5s_infinite]'
const pageBtnClass =
  'rounded-sm border border-line-strong bg-white px-[18px] py-2 text-[13.5px] font-semibold text-brand-navy transition-all duration-150 hover:enabled:border-brand-deep hover:enabled:bg-brand-light hover:enabled:text-brand-deep disabled:cursor-not-allowed disabled:opacity-50'

function EventFilterForm({
  query,
  city,
  onSubmit,
}: {
  query: string
  city: string
  onSubmit: (query: string, city: string) => void
}) {
  const [formQuery, setFormQuery] = useState(query)
  const [formCity, setFormCity] = useState(city)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit(formQuery, formCity)
  }

  return (
    <form className="mb-[18px] flex flex-wrap items-center gap-3" onSubmit={submit}>
      <div className={filterGroupClass}>
        <span className={filterIconClass} aria-hidden="true">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="9" cy="9" r="6" />
            <path d="m13.5 13.5 4 4" strokeLinecap="round" />
          </svg>
        </span>
        <input
          className={filterInputClass}
          value={formQuery}
          onChange={(event) => setFormQuery(event.target.value)}
          placeholder="Cari nama event, artis, atau kategori..."
          aria-label="Cari nama event"
        />
      </div>

      <div className={`${filterGroupClass} max-w-[280px]`}>
        <span className={filterIconClass} aria-hidden="true">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10 2a6 6 0 0 0-6 6c0 4.5 6 10 6 10s6-5.5 6-10a6 6 0 0 0-6-6z" />
            <circle cx="10" cy="8" r="2" />
          </svg>
        </span>
        <input
          className={filterInputClass}
          value={formCity}
          onChange={(event) => setFormCity(event.target.value)}
          placeholder="Semua kota (cth. Jakarta)"
          aria-label="Filter kota"
        />
      </div>

      <button
        className="h-11 cursor-pointer rounded-sm border-0 bg-brand-navy px-6 text-sm font-bold whitespace-nowrap text-white transition-colors duration-150 hover:bg-brand-navy-hover"
        type="submit"
      >
        Terapkan Filter
      </button>
    </form>
  )
}

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const city = searchParams.get('city') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [reloadKey, setReloadKey] = useState(0)
  const [featuredEvents, setFeaturedEvents] = useState<PublicEvent[]>([])
  const [response, setResponse] = useState<{
    key: string
    data: EventListResponse | null
    error: string
  } | null>(null)

  useEffect(() => {
    let active = true
    getEvents({ page: 1, pageSize: 12 })
      .then((data) => {
        if (active) setFeaturedEvents(data.items)
      })
      .catch(() => {
        // Banner memakai slide bawaan bila data event unggulan gagal dimuat
      })
    return () => {
      active = false
    }
  }, [])

  const requestKey = `${query}::${city}::${page}::${reloadKey}`
  const settled = response?.key === requestKey
  const loading = !settled
  const error = settled && response ? response.error : ''
  const result = settled && response ? response.data : null

  useEffect(() => {
    let active = true
    getEvents({ q: query || undefined, city: city || undefined, page, pageSize: 9 })
      .then((data) => {
        if (active) setResponse({ key: requestKey, data, error: '' })
      })
      .catch((cause: unknown) => {
        if (active) setResponse({ key: requestKey, data: null, error: getErrorMessage(cause) })
      })
    return () => {
      active = false
    }
  }, [query, city, page, requestKey])

  const applyFilter = (nextQuery: string, nextCity: string) => {
    const next = new URLSearchParams()
    if (nextQuery.trim()) next.set('q', nextQuery.trim())
    if (nextCity.trim()) next.set('city', nextCity.trim())
    setSearchParams(next)
  }

  const clearFilter = () => {
    setSearchParams(new URLSearchParams())
  }

  return (
    <div className="pb-14">
      <HeroBanner events={featuredEvents} />

      <div className={`${containerClass} pt-5`}>
        <EventFilterForm
          key={`${query}|${city}`}
          query={query}
          city={city}
          onSubmit={applyFilter}
        />

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-lg font-bold text-primary">
              {query ? `Hasil pencarian “${query}”` : city ? `Event di ${city}` : 'Semua Event Tersedia'}
            </h2>
            {!loading && result && (
              <span className="mt-1 inline-block text-[13px] text-subtle">
                {result.pagination.total} event ditemukan
              </span>
            )}
          </div>
          {(query || city) && (
            <button
              type="button"
              className="cursor-pointer rounded-sm border border-line-strong bg-white px-3 py-[6px] text-[12.5px] font-semibold text-secondary hover:border-brand-navy hover:text-brand-navy"
              onClick={clearFilter}
            >
              Reset Filter
            </button>
          )}
        </div>

        {loading && (
          <div className={cardsGridClass} aria-busy="true">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className={skeletonCardClass}>
                <div className="aspect-video w-full animate-[lk-shimmer_1.5s_infinite] bg-[linear-gradient(90deg,#f0f3f6_25%,#e4e9ee_50%,#f0f3f6_75%)] bg-[length:200%_100%]" />
                <div className="flex flex-col gap-[10px] p-4">
                  <div className={`${skeletonLineClass} w-2/5`} />
                  <div className={`${skeletonLineClass} h-4 w-[85%]`} />
                  <div className={`${skeletonLineClass} w-3/5`} />
                  <div className={`${skeletonLineClass} mt-[10px] h-4 w-1/2`} />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div
            className="flex items-center justify-between gap-4 rounded-md border border-[#fee2e2] bg-[#fef2f2] px-5 py-4"
            role="alert"
          >
            <div>
              <strong className="block text-[#991b1b]">Gagal memuat event</strong>
              <p className="mt-[2px] mb-0 text-[13px] text-[#b91c1c]">{error}</p>
            </div>
            <button
              type="button"
              className="cursor-pointer rounded-sm border-0 bg-[#991b1b] px-4 py-2 text-[13px] font-semibold text-white"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Coba Lagi
            </button>
          </div>
        )}

        {!loading && !error && result?.items.length === 0 && (
          <div className="rounded-md border border-dashed border-line-strong bg-white px-5 py-12 text-center">
            <div className="mb-2 text-[40px]" aria-hidden="true">🔍</div>
            <h3 className="m-0 mb-[6px] text-lg text-brand-navy">Tidak ada event yang sesuai</h3>
            <p className="m-0 mb-5 text-sm text-subtle">Coba gunakan kata kunci pencarian lain atau kosongkan filter kota.</p>
            <button
              type="button"
              className="inline-block cursor-pointer rounded-sm border-0 bg-brand-navy px-5 py-[10px] text-sm font-semibold text-white"
              onClick={clearFilter}
            >
              Tampilkan Semua Event
            </button>
          </div>
        )}

        {!loading && !error && result && result.items.length > 0 && (
          <>
            <div className={cardsGridClass}>
              {result.items.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>

            {result.pagination.totalPages > 1 && (
              <nav className="mt-9 flex items-center justify-center gap-4" aria-label="Halaman daftar event">
                <button
                  type="button"
                  className={pageBtnClass}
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
                <span className="text-[13.5px] font-medium text-subtle">
                  Halaman {page} dari {result.pagination.totalPages}
                </span>
                <button
                  type="button"
                  className={pageBtnClass}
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
