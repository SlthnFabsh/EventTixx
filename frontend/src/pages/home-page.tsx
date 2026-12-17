import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { HeroBanner } from '../components/hero-banner'
import {
  LandingEventCard,
  LandingEventRow,
  LandingFeatureCard,
} from '../components/landing-event-card'
import { getEvents, type PublicEvent } from '../features/events/event-api'

const containerClass =
  'mx-auto w-full max-w-[var(--lk-max-width)] px-5 [@media(max-width:640px)]:px-4'
const sectionClass = 'py-9 sm:py-11'
const sectionHeaderClass = 'mb-5 flex items-end justify-between gap-4 sm:mb-6'
const sectionTitleWrapClass = 'flex min-w-0 items-center gap-2.5'
const sectionH2Class =
  'm-0 text-[21px] leading-[1.2] font-extrabold tracking-[-0.02em] text-[#111214] sm:text-[23px]'
const sectionMoreClass =
  'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-sm text-[13px] font-bold text-brand-deep transition-colors duration-150 hover:text-brand-navy hover:underline [&_svg]:h-3.5 [&_svg]:w-3.5'
const cardsGridClass =
  'grid grid-cols-1 gap-x-3.5 gap-y-5 min-[360px]:grid-cols-2 md:grid-cols-3 md:gap-x-4 md:gap-y-7 lg:grid-cols-4 xl:grid-cols-5'
const skeletonLineClass =
  'rounded-full bg-[linear-gradient(90deg,#f0f3f6_25%,#e4e9ee_50%,#f0f3f6_75%)] bg-[length:200%_100%] animate-[lk-shimmer_1.5s_infinite]'

function ChevronRightIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 3l5 5-5 5" />
    </svg>
  )
}

function TicketIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[22px] w-[22px] shrink-0"
      aria-hidden="true"
    >
      <path d="M4 8.2V6.6A1.6 1.6 0 0 1 5.6 5h12.8A1.6 1.6 0 0 1 20 6.6v1.6a2.4 2.4 0 0 0 0 4.8v1.4a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 14.4v-1.4a2.4 2.4 0 0 0 0-4.8Z" />
      <path d="M14.5 6.2V8.4M14.5 11v2M14.5 15.6v2.2" />
    </svg>
  )
}

function FlameIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-[22px] w-[22px] shrink-0"
      aria-hidden="true"
    >
      <path d="M17.55 11.2C17.2 9.4 16.05 7.9 14.5 7.1c.15.8.05 1.6-.3 2.3-.4.8-1 1.4-1.7 1.8.1-1.3-.4-2.6-1.3-3.5-.9-.9-2.2-1.4-3.5-1.3.1.9-.2 1.8-.7 2.5-.5.7-1.2 1.2-2 1.5-.1.8.1 1.6.5 2.3.4.7 1 1.3 1.7 1.7-.8 1.4-.9 3.1-.2 4.6.7 1.5 2.1 2.6 3.8 2.9 1.7.3 3.4-.2 4.7-1.4 1.3-1.2 2-2.9 1.9-4.7 0-1.8-.8-3.4-2.1-4.5z" />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[22px] w-[22px] shrink-0"
      aria-hidden="true"
    >
      <rect x="3.5" y="5" width="17" height="15" rx="3" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    </svg>
  )
}

function EventGridSkeleton() {
  return (
    <div className={cardsGridClass} aria-busy="true" aria-label="Memuat event">
      {Array.from({ length: 10 }, (_, index) => (
        <div key={index} className="min-w-0">
          <div className="aspect-[16/10] w-full animate-[lk-shimmer_1.5s_infinite] rounded-[14px] bg-[linear-gradient(90deg,#f0f3f6_25%,#e4e9ee_50%,#f0f3f6_75%)] bg-[length:200%_100%]" />
          <div className="flex flex-col gap-2 pt-3">
            <div className={`${skeletonLineClass} h-3.5 w-[88%]`} />
            <div className={`${skeletonLineClass} h-3.5 w-[62%]`} />
            <div className={`${skeletonLineClass} h-3 w-[70%]`} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function HomePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const flashNotice = (location.state as { notice?: string } | null)?.notice ?? ''
  const dismissNotice = () => navigate(location.pathname, { replace: true, state: null })
  const [events, setEvents] = useState<PublicEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getEvents({ page: 1, pageSize: 12 })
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
  }, [reloadKey])

  const retry = useCallback(() => {
    setLoading(true)
    setError('')
    setReloadKey((key) => key + 1)
  }, [])

  const orderedEvents = [
    ...events.filter((event) => Boolean(event.posterUrl)),
    ...events.filter((event) => !event.posterUrl),
  ]
  const hasEvents = !loading && !error && events.length > 0
  const trendingEvents = orderedEvents.slice(0, 3)
  const pickEvents =
    orderedEvents.length > 3
      ? [...orderedEvents.slice(3), ...orderedEvents.slice(0, 3)].slice(0, 4)
      : orderedEvents.slice(0, 4)

  return (
    <div className="bg-white">
      {flashNotice && (
        <div className="pt-4">
          <div className={containerClass}>
            <div
              className="flex items-start justify-between gap-3 rounded-[14px] border border-[#b7e5c7] bg-[#f4fbf6] py-3 pr-2 pl-4 text-[13.5px] leading-[1.55] text-[#1f5b37]"
              role="status"
            >
              <span>{flashNotice}</span>
              <button
                type="button"
                className="-my-1.5 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#1f5b37] transition-colors duration-150 hover:bg-[rgba(31,91,55,0.08)] [&_svg]:h-[18px] [&_svg]:w-[18px]"
                aria-label="Tutup notifikasi"
                onClick={dismissNotice}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 18 18 6M6 6l12 12" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      <HeroBanner events={orderedEvents} />

      <section className={sectionClass} id="events" aria-labelledby="event-seru-title">
        <div className={containerClass}>
          <div className={sectionHeaderClass}>
            <div className={sectionTitleWrapClass}>
              <span className="flex text-brand-deep" aria-hidden="true">
                <TicketIcon />
              </span>
              <h2 id="event-seru-title" className={sectionH2Class}>
                Event Seru Untukmu
              </h2>
            </div>
            <Link to="/events" className={sectionMoreClass}>
              Lihat semua
              <ChevronRightIcon />
            </Link>
          </div>

          {loading && <EventGridSkeleton />}

          {!loading && error && (
            <div
              className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#fee2e2] bg-[#fef2f2] px-5 py-4"
              role="alert"
            >
              <div>
                <strong className="block text-[14px] text-[#991b1b]">Daftar event belum bisa dimuat.</strong>
                <p className="mt-0.5 mb-0 text-[13px] text-[#b91c1c]">{error}</p>
              </div>
              <button
                type="button"
                className="min-h-11 cursor-pointer rounded-full border-0 bg-[#991b1b] px-5 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-[#7f1d1d]"
                onClick={retry}
              >
                Coba Lagi
              </button>
            </div>
          )}

          {!loading && !error && events.length === 0 && (
            <div className="rounded-[20px] border border-dashed border-line-strong bg-[#f8f9fb] px-5 py-12 text-center">
              <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-brand-deep shadow-sm">
                <TicketIcon />
              </span>
              <h3 className="m-0 mb-1.5 text-lg font-extrabold tracking-[-0.01em] text-brand-navy">
                Belum ada event tersedia
              </h3>
              <p className="mx-auto mt-0 mb-5 max-w-[380px] text-sm leading-[1.55] text-subtle">
                Event terbaru akan segera hadir. Sementara itu, kamu bisa membuka katalog lengkap untuk melihat semua acara.
              </p>
              <Link
                to="/events"
                className="inline-flex min-h-11 items-center rounded-full bg-brand-navy px-5 text-sm font-bold text-white transition-colors duration-150 hover:bg-brand-navy-hover"
              >
                Buka Katalog Lengkap
              </Link>
            </div>
          )}

          {hasEvents && (
            <div className={cardsGridClass}>
              {events.map((event) => (
                <LandingEventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      </section>

      {hasEvents && (
        <section className={sectionClass} aria-labelledby="trending-title">
          <div className={containerClass}>
            <div className={sectionHeaderClass}>
              <div className={sectionTitleWrapClass}>
                <span className="flex text-[#ff5a3c]" aria-hidden="true">
                  <FlameIcon />
                </span>
                <h2 id="trending-title" className={sectionH2Class}>
                  Lagi Trending
                </h2>
              </div>
              <Link to="/events" className={sectionMoreClass}>
                Lihat semua
                <ChevronRightIcon />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
              {trendingEvents.map((event) => (
                <LandingFeatureCard key={`trend-${event.id}`} event={event} />
              ))}
            </div>
          </div>
        </section>
      )}

      {hasEvents && pickEvents.length > 0 && (
        <section className={sectionClass} aria-labelledby="pilihan-title">
          <div className={containerClass}>
            <div className={sectionHeaderClass}>
              <div className={sectionTitleWrapClass}>
                <span className="flex text-brand-deep" aria-hidden="true">
                  <CalendarIcon />
                </span>
                <h2 id="pilihan-title" className={sectionH2Class}>
                  EventTixx Pilihan
                </h2>
              </div>
              <Link to="/events" className={sectionMoreClass}>
                Lihat semua
                <ChevronRightIcon />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-stretch lg:gap-8">
              <div className="relative overflow-hidden rounded-[24px] bg-[#0b62a8] p-6 text-white sm:p-7 lg:min-h-[430px] lg:p-8">
                <div
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(112,193,255,0.45)_0%,rgba(112,193,255,0)_55%)]"
                  aria-hidden="true"
                />
                <div className="relative z-10 flex h-full flex-col">
                  <h3 className="m-0 max-w-[300px] text-balance text-[24px] leading-[1.15] font-extrabold tracking-[-0.02em] sm:text-[27px]">
                    Tiket event, langsung di ponselmu
                  </h3>
                  <p className="mt-3 mb-0 max-w-[300px] text-[13.5px] leading-[1.6] text-[#e5f4ff]">
                    Pilih event, isi data tamu, bayar, lalu tunjukkan tiket QR di pintu masuk.
                  </p>
                  <Link
                    to="/events"
                    className="group mt-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[13px] font-extrabold text-brand-navy transition-[background-color,transform] duration-150 hover:bg-[#eaf5ff] active:translate-y-px"
                  >
                    Lihat Semua Event
                    <svg
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path d="M4 10h12M11 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>
                  <img
                    src="/kucing-laptop.webp"
                    alt=""
                    width={271}
                    height={270}
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none relative mt-6 ml-auto -mr-3 -mb-4 w-[150px] max-w-none select-none sm:w-[170px] lg:absolute lg:right-0 lg:-bottom-2 lg:mt-0 lg:mr-0 lg:w-[200px]"
                  />
                </div>
              </div>

              <ul className="m-0 flex list-none flex-col justify-center divide-y divide-line-light p-0">
                {pickEvents.map((event) => (
                  <LandingEventRow key={`pick-${event.id}`} event={event} />
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <section className="bg-[#f7f9fc] py-11 pb-14" id="faq" aria-labelledby="faq-title">
        <div className={`${containerClass} max-w-[860px]`}>
          <div className="mb-7 text-center">
            <h2
              id="faq-title"
              className="m-0 mb-2 text-[21px] font-extrabold tracking-[-0.02em] text-[#111214] sm:text-[23px]"
            >
              Pertanyaan Seputar Tiket
            </h2>
            <p className="m-0 text-sm leading-[1.55] text-subtle">
              Jawaban praktis seputar pembelian tiket sebagai tamu di EventTixx.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <details className="group overflow-hidden rounded-[16px] border border-line-light bg-white transition-colors duration-150 open:border-brand-border">
              <summary className="flex min-h-11 list-none cursor-pointer items-center justify-between gap-4 px-5 py-4 text-[14.5px] font-bold text-primary select-none [&::-webkit-details-marker]:hidden">
                <span>Apakah saya harus mendaftar akun terlebih dahulu?</span>
                <span
                  className="h-[10px] w-[10px] shrink-0 rotate-45 border-r-2 border-b-2 border-subtle transition-transform duration-200 group-open:rotate-[-135deg]"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-[18px] text-sm leading-[1.65] text-secondary">
                <p className="m-0">
                  Tidak perlu. EventTixx mengusung alur guest checkout. Anda hanya perlu mengisi nama lengkap,
                  email yang valid, dan nomor ponsel untuk pengiriman tiket dan verifikasi akses order.
                </p>
              </div>
            </details>

            <details className="group overflow-hidden rounded-[16px] border border-line-light bg-white transition-colors duration-150 open:border-brand-border">
              <summary className="flex min-h-11 list-none cursor-pointer items-center justify-between gap-4 px-5 py-4 text-[14.5px] font-bold text-primary select-none [&::-webkit-details-marker]:hidden">
                <span>Bagaimana cara menerima e-tiket setelah pembayaran sukses?</span>
                <span
                  className="h-[10px] w-[10px] shrink-0 rotate-45 border-r-2 border-b-2 border-subtle transition-transform duration-200 group-open:rotate-[-135deg]"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-[18px] text-sm leading-[1.65] text-secondary">
                <p className="m-0">
                  Setelah transaksi berhasil diverifikasi oleh Midtrans, halaman status order akan langsung
                  memuat QR code dan kode tiket Anda. Tautan akses unik juga dikirimkan secara otomatis ke email Anda.
                </p>
              </div>
            </details>

            <details className="group overflow-hidden rounded-[16px] border border-line-light bg-white transition-colors duration-150 open:border-brand-border">
              <summary className="flex min-h-11 list-none cursor-pointer items-center justify-between gap-4 px-5 py-4 text-[14.5px] font-bold text-primary select-none [&::-webkit-details-marker]:hidden">
                <span>Metode pembayaran apa saja yang didukung?</span>
                <span
                  className="h-[10px] w-[10px] shrink-0 rotate-45 border-r-2 border-b-2 border-subtle transition-transform duration-200 group-open:rotate-[-135deg]"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-[18px] text-sm leading-[1.65] text-secondary">
                <p className="m-0">
                  Kami mendukung semua kanal resmi Midtrans Snap: QRIS (GoPay, OVO, Dana, LinkAja, ShopeePay, BCA QR),
                  Virtual Account perbankan utama Indonesia, serta Kartu Kredit/Debit berlogo Visa/Mastercard.
                </p>
              </div>
            </details>

            <details className="group overflow-hidden rounded-[16px] border border-line-light bg-white transition-colors duration-150 open:border-brand-border">
              <summary className="flex min-h-11 list-none cursor-pointer items-center justify-between gap-4 px-5 py-4 text-[14.5px] font-bold text-primary select-none [&::-webkit-details-marker]:hidden">
                <span>Bagaimana jika pembayaran saya melewati batas waktu?</span>
                <span
                  className="h-[10px] w-[10px] shrink-0 rotate-45 border-r-2 border-b-2 border-subtle transition-transform duration-200 group-open:rotate-[-135deg]"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-[18px] text-sm leading-[1.65] text-secondary">
                <p className="m-0">
                  Setiap order memiliki batas waktu pembayaran (payment expiry). Jika terlewat, order otomatis
                  dibatalkan dan kuota tiket dikembalikan ke sistem. Anda dipersilakan membuat pesanan baru.
                </p>
              </div>
            </details>
          </div>
        </div>
      </section>
    </div>
  )
}
