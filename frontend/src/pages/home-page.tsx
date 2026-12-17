import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { EventCard } from '../components/event-card'
import { HeroBanner } from '../components/hero-banner'
import { getEvents, type PublicEvent } from '../features/events/event-api'

const containerClass =
  'mx-auto w-full max-w-[var(--lk-max-width)] px-5 [@media(max-width:640px)]:px-4'
const sectionHeaderClass = 'mb-5 flex items-center justify-between'
const sectionTitleWrapClass = 'flex items-center gap-[10px]'
const sectionIconClass =
  'flex h-7 w-7 items-center justify-center text-brand-deep [&_svg]:h-[22px] [&_svg]:w-[22px]'
const sectionH2Class = 'm-0 text-[22px] font-bold tracking-[-0.01em] text-primary'
const sectionMoreClass =
  'inline-flex items-center gap-1 text-sm font-semibold text-brand-deep transition-colors duration-150 hover:text-brand-deep-hover hover:underline [&_svg]:h-[14px] [&_svg]:w-[14px]'
const cardsGridClass =
  'grid grid-cols-4 gap-5 [@media(max-width:1100px)]:grid-cols-3 [@media(max-width:800px)]:grid-cols-2 [@media(max-width:800px)]:gap-4 [@media(max-width:480px)]:grid-cols-1'
const skeletonCardClass = 'overflow-hidden rounded-md border border-line-light bg-white'
const skeletonLineClass =
  'h-3 rounded bg-[linear-gradient(90deg,#f0f3f6_25%,#e4e9ee_50%,#f0f3f6_75%)] bg-[length:200%_100%] animate-[lk-shimmer_1.5s_infinite]'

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
    setReloadKey((k) => k + 1)
  }, [])

  return (
    <div className="bg-white">
      {flashNotice && (
        <div className="bg-white pt-[14px]">
          <div className={containerClass}>
            <div
              className="flex items-start justify-between gap-3 rounded-md border border-[#b7e5c7] bg-[#f4fbf6] py-3 pr-[14px] pl-4 text-[13.5px] leading-[1.55] text-[#1f5b37]"
              role="status"
            >
              <span>{flashNotice}</span>
              <button
                type="button"
                className="-my-2 -mr-2 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent p-0 text-[#1f5b37] hover:bg-[rgba(31,91,55,0.08)] focus-visible:[outline:3px_solid_rgba(11,98,168,0.28)] focus-visible:outline-offset-2 [&_svg]:h-[18px] [&_svg]:w-[18px]"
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

      {/* 1. HERO BANNER CAROUSEL (FULL WIDTH) */}
      <HeroBanner events={events} />

      {/* 3. EVENT SERU UNTUKMU */}
      <section className="py-9" id="events">
        <div className={containerClass}>
          <div className={sectionHeaderClass}>
            <div className={sectionTitleWrapClass}>
              <span className={sectionIconClass} aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
                </svg>
              </span>
              <h2 className={sectionH2Class}>Event Seru Untukmu</h2>
            </div>
            <Link to="/events" className={sectionMoreClass}>
              Lihat Semua
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 3l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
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
                <strong className="block text-[#991b1b]">Daftar event belum bisa dimuat.</strong>
                <p className="mt-[2px] mb-0 text-[13px] text-[#b91c1c]">{error}</p>
              </div>
              <button
                type="button"
                className="cursor-pointer rounded-sm border-0 bg-[#991b1b] px-4 py-2 text-[13px] font-semibold text-white"
                onClick={retry}
              >
                Coba Lagi
              </button>
            </div>
          )}

          {!loading && !error && events.length === 0 && (
            <div className="rounded-md border border-dashed border-line-strong bg-white px-5 py-12 text-center">
              <div className="mb-2 text-[40px]" aria-hidden="true">🎫</div>
              <h3 className="m-0 mb-[6px] text-lg text-brand-navy">Belum ada event tersedia</h3>
              <p className="m-0 mb-5 text-sm text-subtle">Event terbaru akan segera hadir. Kamu juga bisa mengecek halaman katalog.</p>
              <Link
                to="/events"
                className="inline-block rounded-sm bg-brand-navy px-5 py-[10px] text-sm font-semibold text-white"
              >
                Buka Katalog Lengkap
              </Link>
            </div>
          )}

          {!loading && !error && events.length > 0 && (
            <div className={cardsGridClass}>
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. LAGI TRENDING */}
      {!loading && events.length > 0 && (
        <section className="bg-white py-9">
          <div className={containerClass}>
            <div className={sectionHeaderClass}>
              <div className={sectionTitleWrapClass}>
                <span className={`${sectionIconClass} text-[#ea580c]`} aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.55 11.2C17.2 9.4 16.05 7.9 14.5 7.1c.15.8.05 1.6-.3 2.3-.4.8-1 1.4-1.7 1.8.1-1.3-.4-2.6-1.3-3.5-.9-.9-2.2-1.4-3.5-1.3.1.9-.2 1.8-.7 2.5-.5.7-1.2 1.2-2 1.5-.1.8.1 1.6.5 2.3.4.7 1 1.3 1.7 1.7-.8 1.4-.9 3.1-.2 4.6.7 1.5 2.1 2.6 3.8 2.9 1.7.3 3.4-.2 4.7-1.4 1.3-1.2 2-2.9 1.9-4.7 0-1.8-.8-3.4-2.1-4.5z" />
                  </svg>
                </span>
                <h2 className={sectionH2Class}>Lagi Trending</h2>
              </div>
              <Link to="/events" className={sectionMoreClass}>
                Lihat Semua
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 3l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>

            <div className={cardsGridClass}>
              {events.map((event) => (
                <EventCard key={`trend-${event.id}`} event={event} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. CARA PESAN TANPA LOGIN */}
      <section className="bg-white py-9">
        <div className={containerClass}>
          <div className="mx-auto mb-8 max-w-[600px] text-center">
            <h2 className="m-0 mb-2 text-2xl font-extrabold text-brand-navy">Mudahnya Beli Tiket di EventTixx</h2>
            <p className="m-0 text-[14.5px] text-secondary">Tanpa download aplikasi, tanpa bikin password. Selesaikan dalam 3 langkah.</p>
          </div>

          <div className="grid grid-cols-3 gap-6 [@media(max-width:768px)]:grid-cols-1 [@media(max-width:768px)]:gap-4">
            <div className="relative rounded-md border border-line-light bg-white p-6">
              <div className="mb-[14px] flex h-8 w-8 items-center justify-center rounded-full bg-brand-navy text-sm font-extrabold text-white">1</div>
              <h3 className="m-0 mb-2 text-base font-bold text-primary">Pilih Tiket & Kategori</h3>
              <p className="m-0 text-[13.5px] leading-[1.5] text-subtle">Pilih event yang kamu suka, cek ketersediaan kuota dan harga yang tertera transparan.</p>
            </div>

            <div className="relative rounded-md border border-line-light bg-white p-6">
              <div className="mb-[14px] flex h-8 w-8 items-center justify-center rounded-full bg-brand-navy text-sm font-extrabold text-white">2</div>
              <h3 className="m-0 mb-2 text-base font-bold text-primary">Isi Data & Bayar</h3>
              <p className="m-0 text-[13.5px] leading-[1.5] text-subtle">Masukkan nama, alamat email tujuan tiket, dan nomor WhatsApp. Bayar instan via QRIS atau VA.</p>
            </div>

            <div className="relative rounded-md border border-line-light bg-white p-6">
              <div className="mb-[14px] flex h-8 w-8 items-center justify-center rounded-full bg-brand-navy text-sm font-extrabold text-white">3</div>
              <h3 className="m-0 mb-2 text-base font-bold text-primary">Terima Tiket QR</h3>
              <p className="m-0 text-[13.5px] leading-[1.5] text-subtle">Tiket langsung muncul di browser dan salinannya dikirim ke email. Tunjukkan saat masuk venue.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ */}
      <section className="py-9 pb-14" id="faq">
        <div className={`${containerClass} max-w-[860px]`}>
          <div className="mb-7 text-center">
            <h2 className="m-0 mb-[6px] text-[22px] font-extrabold text-brand-navy">Pertanyaan Seputar Tiket</h2>
            <p className="m-0 text-sm text-subtle">Jawaban praktis seputar pembelian tiket sebagai tamu di EventTixx.</p>
          </div>

          <div className="flex flex-col gap-[10px]">
            <details className="group overflow-hidden rounded-md border border-line-light bg-white transition-colors duration-150 open:border-brand-border">
              <summary className="flex list-none items-center justify-between px-5 py-4 text-[15px] font-semibold text-primary select-none [&::-webkit-details-marker]:hidden">
                <span>Apakah saya harus mendaftar akun terlebih dahulu?</span>
                <span
                  className="ml-3 h-[10px] w-[10px] shrink-0 rotate-45 border-r-2 border-b-2 border-subtle transition-transform duration-200 group-open:rotate-[-135deg]"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-[18px] text-sm leading-[1.6] text-secondary">
                <p className="m-0">
                  Tidak perlu. EventTixx mengusung alur guest checkout. Anda hanya perlu mengisi nama lengkap,
                  email yang valid, dan nomor ponsel untuk pengiriman tiket dan verifikasi akses order.
                </p>
              </div>
            </details>

            <details className="group overflow-hidden rounded-md border border-line-light bg-white transition-colors duration-150 open:border-brand-border">
              <summary className="flex list-none items-center justify-between px-5 py-4 text-[15px] font-semibold text-primary select-none [&::-webkit-details-marker]:hidden">
                <span>Bagaimana cara menerima e-tiket setelah pembayaran sukses?</span>
                <span
                  className="ml-3 h-[10px] w-[10px] shrink-0 rotate-45 border-r-2 border-b-2 border-subtle transition-transform duration-200 group-open:rotate-[-135deg]"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-[18px] text-sm leading-[1.6] text-secondary">
                <p className="m-0">
                  Setelah transaksi berhasil diverifikasi oleh Midtrans, halaman status order akan langsung
                  memuat QR code dan kode tiket Anda. Tautan akses unik juga dikirimkan secara otomatis ke email Anda.
                </p>
              </div>
            </details>

            <details className="group overflow-hidden rounded-md border border-line-light bg-white transition-colors duration-150 open:border-brand-border">
              <summary className="flex list-none items-center justify-between px-5 py-4 text-[15px] font-semibold text-primary select-none [&::-webkit-details-marker]:hidden">
                <span>Metode pembayaran apa saja yang didukung?</span>
                <span
                  className="ml-3 h-[10px] w-[10px] shrink-0 rotate-45 border-r-2 border-b-2 border-subtle transition-transform duration-200 group-open:rotate-[-135deg]"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-[18px] text-sm leading-[1.6] text-secondary">
                <p className="m-0">
                  Kami mendukung semua kanal resmi Midtrans Snap: QRIS (GoPay, OVO, Dana, LinkAja, ShopeePay, BCA QR),
                  Virtual Account perbankan utama Indonesia, serta Kartu Kredit/Debit berlogo Visa/Mastercard.
                </p>
              </div>
            </details>

            <details className="group overflow-hidden rounded-md border border-line-light bg-white transition-colors duration-150 open:border-brand-border">
              <summary className="flex list-none items-center justify-between px-5 py-4 text-[15px] font-semibold text-primary select-none [&::-webkit-details-marker]:hidden">
                <span>Bagaimana jika pembayaran saya melewati batas waktu?</span>
                <span
                  className="ml-3 h-[10px] w-[10px] shrink-0 rotate-45 border-r-2 border-b-2 border-subtle transition-transform duration-200 group-open:rotate-[-135deg]"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-[18px] text-sm leading-[1.6] text-secondary">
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
