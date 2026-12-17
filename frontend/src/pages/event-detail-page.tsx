import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage, resolveAssetUrl } from '../api/client'
import { LandingEventCard } from '../components/landing-event-card'
import {
  getEvent,
  getEvents,
  type PublicEvent,
  type TicketCategory,
} from '../features/events/event-api'
import { cn } from '../lib/cn'

const containerClass =
  'mx-auto w-full max-w-[var(--lk-max-width)] px-5 [@media(max-width:640px)]:px-4'
const sectionHeadingClass =
  'm-0 text-[21px] leading-[1.2] font-extrabold tracking-[-0.02em] text-[#111214] sm:text-[23px]'
const moreLinkClass =
  'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-sm text-[13px] font-bold text-brand-deep transition-colors duration-150 hover:text-brand-navy hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep [&_svg]:h-3.5 [&_svg]:w-3.5'
const skeletonBase =
  'rounded-[12px] bg-[linear-gradient(90deg,#f0f3f6_25%,#e4e9ee_50%,#f0f3f6_75%)] bg-[length:200%_100%] motion-safe:animate-[lk-shimmer_1.5s_infinite]'

const longDate = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})

const shortDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})

const clockTime = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Jakarta',
})

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const saleLabels: Record<TicketCategory['saleState'], string> = {
  ON_SALE: 'Tersedia',
  UPCOMING: 'Segera dibuka',
  SOLD_OUT: 'Habis',
  CLOSED: 'Ditutup',
}

const saleTone: Record<TicketCategory['saleState'], string> = {
  ON_SALE: 'bg-[#e8f7ee] text-[#166534]',
  UPCOMING: 'bg-[#fff4d6] text-[#8a5200]',
  SOLD_OUT: 'bg-[#fde8e8] text-[#991b1b]',
  CLOSED: 'bg-[#eef1f5] text-[#475569]',
}

const detailSections = [
  { id: 'deskripsi', label: 'Deskripsi' },
  { id: 'tiket', label: 'Tiket & Jadwal' },
  { id: 'ketentuan', label: 'Syarat dan Ketentuan' },
] as const

const ticketTerms = [
  {
    title: 'Checkout sebagai tamu',
    body: 'Pembelian tiket tidak memerlukan akun. Isi nama lengkap penerima tiket, email aktif, dan nomor ponsel saat checkout. E-tiket dan tautan status order dikirim ke email tersebut.',
  },
  {
    title: 'Pembayaran dan batas waktu',
    body: 'Pembayaran diproses melalui Midtrans. Selesaikan pembayaran sebelum batas waktu order berakhir. Order yang melewati batas waktu akan dibatalkan dan kuota tiket dikembalikan ke sistem.',
  },
  {
    title: 'E-tiket dan QR code',
    body: 'Setelah pembayaran terverifikasi, QR code dan kode tiket tersedia di halaman status order serta tautan akses yang dikirim ke email. Tunjukkan QR tersebut saat memasuki venue.',
  },
  {
    title: 'Batas pembelian',
    body: 'Jumlah tiket per transaksi mengikuti batas masing-masing kategori yang tertera pada daftar tiket di halaman ini.',
  },
  {
    title: 'Harga dan ketersediaan',
    body: 'Harga dan status ketersediaan tiket mengikuti data kategori yang tampil di halaman ini. Kategori berstatus Habis, Ditutup, atau Segera Dibuka belum dapat dibeli.',
  },
] as const

const formatPrice = (price: number | null) => {
  if (price === null) return 'Belum tersedia'
  if (price === 0) return 'Gratis'
  return rupiah.format(price)
}

const formatSchedule = (startAt: string, endAt?: string | null) => {
  const start = new Date(startAt)
  if (Number.isNaN(start.getTime())) return 'Jadwal belum tersedia'

  if (!endAt) return `${longDate.format(start)} · ${clockTime.format(start)} WIB`

  const end = new Date(endAt)
  if (Number.isNaN(end.getTime())) {
    return `${longDate.format(start)} · ${clockTime.format(start)} WIB`
  }

  if (shortDate.format(start) === shortDate.format(end)) {
    return `${longDate.format(start)} · ${clockTime.format(start)} - ${clockTime.format(end)} WIB`
  }

  return `${shortDate.format(start)}, ${clockTime.format(start)} - ${shortDate.format(end)}, ${clockTime.format(end)} WIB`
}

const formatSaleMoment = (value: string | null) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${shortDate.format(date)}, ${clockTime.format(date)} WIB`
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.5" y="5" width="17" height="15" rx="3" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    </svg>
  )
}

function MapPinIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.6" />
    </svg>
  )
}

function TicketIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 8.2V6.6A1.6 1.6 0 0 1 5.6 5h12.8A1.6 1.6 0 0 1 20 6.6v1.6a2.4 2.4 0 0 0 0 4.8v1.4a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 14.4v-1.4a2.4 2.4 0 0 0 0-4.8Z" />
      <path d="M14.5 6.2V8.4M14.5 11v2M14.5 15.6v2.2" />
    </svg>
  )
}

function DocumentIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5Z" />
      <path d="M14 3.5V8h4.5M9 12h6M9 15.5h6" />
    </svg>
  )
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.3 2.7 2.7L16 9.5" />
    </svg>
  )
}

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

function LinkIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.2 13.8a4.5 4.5 0 0 0 6.4 0l2.2-2.2a4.5 4.5 0 0 0-6.4-6.4l-1.1 1.1" />
      <path d="M13.8 10.2a4.5 4.5 0 0 0-6.4 0l-2.2 2.2a4.5 4.5 0 0 0 6.4 6.4l1.1-1.1" />
    </svg>
  )
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.5 11.6a8.5 8.5 0 0 1-12.4 7.5L4 20l1-4a8.5 8.5 0 1 1 15.5-4.4Z" />
      <path d="M9.3 8.7c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.2-.2.3 0 .6.4.7 1 1.3 1.7 1.8.3.2.5.1.7-.1l.5-.5c.2-.2.4-.2.6-.1l1.6.8c.3.2.4.3.4.5 0 .6-.4 1.1-.9 1.4-.4.2-1 .3-1.6.2-2.6-.4-4.9-2.5-5.7-5-.2-.6-.2-1.2 0-1.7Z" />
    </svg>
  )
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M17.7 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2l7.3-8.4L2 3h6.4l4.4 5.8L17.7 3Zm-1.1 16.2h1.7L7.5 4.7H5.7l10.9 14.5Z" />
    </svg>
  )
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M14 8.5h3V5.2h-3c-2.3 0-4.2 1.9-4.2 4.2v2H7.5v3.2h2.3V21h3.3v-6.4h2.8l.5-3.2h-3.3V9.4c0-.5.4-.9.9-.9Z" />
    </svg>
  )
}

function ShareEvent({ title }: { title: string }) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)
  const shareUrl = typeof window === 'undefined' ? '' : window.location.href
  const encodedUrl = encodeURIComponent(shareUrl)
  const encodedTitle = encodeURIComponent(title)

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    },
    [],
  )

  const copyLink = async () => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard tidak tersedia')
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setCopied(false), 2200)
    } catch {
      window.prompt('Salin tautan event ini:', shareUrl)
    }
  }

  const shareClass =
    'inline-flex h-11 w-11 items-center justify-center rounded-full border border-line-light bg-white text-secondary transition-colors duration-150 hover:border-brand-border hover:bg-brand-light hover:text-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep [&_svg]:h-[18px] [&_svg]:w-[18px]'

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="m-0 text-[13px] font-extrabold text-brand-navy">Bagikan Event</h3>
        <span
          className="text-[11.5px] font-semibold text-brand-deep"
          role="status"
          aria-live="polite"
        >
          {copied ? 'Tautan disalin' : ''}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={cn(shareClass, 'cursor-pointer')}
          aria-label={copied ? 'Tautan event sudah disalin' : 'Salin tautan event'}
          title="Salin tautan"
          onClick={copyLink}
        >
          {copied ? <CheckIcon /> : <LinkIcon />}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${title} ${shareUrl}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={shareClass}
          aria-label={`Bagikan ${title} ke WhatsApp`}
          title="WhatsApp"
        >
          <WhatsAppIcon />
        </a>
        <a
          href={`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className={shareClass}
          aria-label={`Bagikan ${title} ke X`}
          title="X"
        >
          <XIcon />
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className={shareClass}
          aria-label={`Bagikan ${title} ke Facebook`}
          title="Facebook"
        >
          <FacebookIcon />
        </a>
      </div>
    </div>
  )
}

function EventDetailSkeleton() {
  return (
    <div className={`${containerClass} bg-white pt-6`} aria-busy="true">
      <span className="sr-only">Memuat detail event...</span>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-7">
        <div
          className={`${skeletonBase} min-h-[280px] rounded-[22px] sm:min-h-[340px] lg:col-start-1 lg:row-start-1`}
        />
        <div className="rounded-[20px] border border-line-light bg-white p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start sm:p-6">
          <div className={`${skeletonBase} h-3 w-24`} />
          <div className={`${skeletonBase} mt-3 h-8 w-40`} />
          <div className={`${skeletonBase} mt-5 h-11 w-full rounded-[12px]`} />
          <div className="mt-6 flex flex-col gap-3 border-t border-line-light pt-5">
            <div className={`${skeletonBase} h-4 w-full`} />
            <div className={`${skeletonBase} h-4 w-4/5`} />
            <div className={`${skeletonBase} h-4 w-11/12`} />
            <div className={`${skeletonBase} h-4 w-3/4`} />
          </div>
        </div>
        <div className="flex flex-col gap-4 lg:col-start-1 lg:row-start-2">
          <div className="flex gap-6 border-b border-line-light pb-3">
            <div className={`${skeletonBase} h-5 w-24`} />
            <div className={`${skeletonBase} h-5 w-32`} />
            <div className={`${skeletonBase} h-5 w-40`} />
          </div>
          <div className={`${skeletonBase} h-4 w-full`} />
          <div className={`${skeletonBase} h-4 w-11/12`} />
          <div className={`${skeletonBase} h-4 w-3/4`} />
          <div className={`${skeletonBase} mt-6 h-28 w-full rounded-[18px]`} />
        </div>
      </div>
    </div>
  )
}

function RelatedEventsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-x-4 gap-y-6 min-[360px]:grid-cols-2 lg:grid-cols-4"
      aria-busy="true"
    >
      <span className="sr-only">Memuat rekomendasi event...</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="min-w-0">
          <div className={`${skeletonBase} aspect-[16/10] w-full rounded-[14px]`} />
          <div className="flex flex-col gap-2 pt-3">
            <div className={`${skeletonBase} h-3.5 w-[88%]`} />
            <div className={`${skeletonBase} h-3.5 w-[62%]`} />
            <div className={`${skeletonBase} h-3 w-[70%]`} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function EventDetailPage() {
  const { slug = '' } = useParams()
  return <EventDetailView key={slug} slug={slug} />
}

function EventDetailView({ slug }: { slug: string }) {
  const [event, setEvent] = useState<PublicEvent | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [activeSection, setActiveSection] = useState<string>(() => {
    if (typeof window === 'undefined') return 'deskripsi'
    const hash = window.location.hash.replace('#', '')
    return detailSections.some((section) => section.id === hash) ? hash : 'deskripsi'
  })
  const [related, setRelated] = useState<{
    loading: boolean
    items: PublicEvent[]
    error: string
  }>({ loading: true, items: [], error: '' })
  const [relatedReloadKey, setRelatedReloadKey] = useState(0)

  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    let active = true
    getEvent(slug)
      .then((data) => {
        if (!active) return
        setEvent(data)
        setError('')
      })
      .catch((cause: unknown) => {
        if (!active) return
        setEvent(null)
        setError(getErrorMessage(cause))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [slug, reloadKey])

  useEffect(() => {
    let active = true
    getEvents({ page: 1, pageSize: 8 })
      .then((result) => {
        if (!active) return
        setRelated({ loading: false, items: result.items, error: '' })
      })
      .catch((cause: unknown) => {
        if (!active) return
        setRelated({ loading: false, items: [], error: getErrorMessage(cause) })
      })
    return () => {
      active = false
    }
  }, [relatedReloadKey])

  const retryEvent = () => {
    setLoading(true)
    setError('')
    setEvent(null)
    setReloadKey((key) => key + 1)
  }

  const retryRelated = () => {
    setRelated({ loading: true, items: [], error: '' })
    setRelatedReloadKey((key) => key + 1)
  }

  if (loading) {
    return (
      <div className="bg-white pb-16">
        <EventDetailSkeleton />
      </div>
    )
  }

  if (error || !event) {
    return (
      <div className="bg-white pb-16">
        <div className={`${containerClass} pt-10`}>
          <div
            className="mx-auto max-w-[560px] rounded-[20px] border border-[#f2d6d6] bg-[#fffafa] p-7 text-center"
            role="alert"
          >
            <div
              className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#fde8e8] text-[#b42318]"
              aria-hidden="true"
            >
              <svg
                className="h-6 w-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7.5v5.5M12 16.5h.01" />
              </svg>
            </div>
            <h1 className="m-0 text-xl font-extrabold tracking-[-0.01em] text-brand-navy">
              Event tidak dapat dimuat
            </h1>
            <p className="mt-2 mb-5 text-[13.5px] leading-[1.6] text-secondary">
              {error || 'Event tidak ditemukan.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-brand-navy px-5 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-brand-navy-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep"
                onClick={retryEvent}
              >
                Coba Lagi
              </button>
              <Link
                to="/events"
                className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-line-strong bg-white px-5 text-[13px] font-bold text-brand-navy transition-colors duration-150 hover:bg-brand-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep"
              >
                Kembali ke Daftar Event
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const categories = event.categories ?? []
  const startingPrice = categories.length
    ? Math.min(...categories.map((category) => category.price))
    : null
  const hasOnSale = categories.some((category) => category.saleState === 'ON_SALE')
  const hasUpcoming = categories.some((category) => category.saleState === 'UPCOMING')
  const saleNotice =
    categories.length > 0 && !hasOnSale
      ? hasUpcoming
        ? 'Penjualan tiket untuk event ini belum dibuka.'
        : 'Penjualan tiket untuk event ini sudah ditutup.'
      : ''
  const sidebarStatus = hasOnSale
    ? { label: 'Tiket tersedia', dotClass: 'bg-[#16a34a]', textClass: 'text-[#166534]' }
    : categories.length === 0
      ? { label: 'Belum tersedia', dotClass: 'bg-[#94a3b8]', textClass: 'text-subtle' }
      : hasUpcoming
        ? { label: 'Segera dibuka', dotClass: 'bg-[#d97706]', textClass: 'text-[#8a5200]' }
        : { label: 'Penjualan ditutup', dotClass: 'bg-[#94a3b8]', textClass: 'text-subtle' }
  const posterUrl = resolveAssetUrl(event.posterUrl)
  const description = event.description?.trim()
  const schedule = formatSchedule(event.startAt, event.endAt)
  const categoryCountLabel = `${categories.length} kategori`
  const relatedEvents = [...related.items]
    .filter((item) => item.id !== event.id && item.slug !== event.slug)
    .sort((a, b) => Number(Boolean(b.posterUrl)) - Number(Boolean(a.posterUrl)))
    .slice(0, 4)

  return (
    <div className="bg-white pb-16">
      <div className={`${containerClass} pt-6`}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-7">
          <section
            aria-labelledby="event-title"
            className={cn(
              'relative overflow-hidden rounded-[22px] bg-brand-navy text-white lg:col-start-1 lg:row-start-1',
              !posterUrl &&
                'bg-[linear-gradient(135deg,#152955_0%,#103b70_55%,#0b62a8_100%)]',
            )}
          >
            {posterUrl && (
              <img
                src={posterUrl}
                alt=""
                width={1200}
                height={675}
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div
              className="absolute inset-0 bg-[linear-gradient(90deg,rgba(9,20,42,0.97)_0%,rgba(9,20,42,0.9)_40%,rgba(9,20,42,0.62)_72%,rgba(9,20,42,0.38)_100%)]"
              aria-hidden="true"
            />
            <div className="relative z-10 flex min-h-[280px] flex-col justify-end p-6 sm:min-h-[340px] sm:p-8">
              <div className="max-w-[640px]">
                <h1
                  id="event-title"
                  className="m-0 text-balance text-[26px] leading-[1.15] font-extrabold tracking-[-0.02em] text-white sm:text-[34px] lg:text-[38px]"
                >
                  {event.title}
                </h1>

                <div className="mt-4 flex flex-col gap-2.5 text-[13px] leading-[1.5] font-semibold text-white/90 sm:text-[13.5px]">
                  <div className="flex items-start gap-2.5">
                    <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#9fd4ff]" />
                    <span>
                      {event.venueName}
                      {event.venueAddress ? `, ${event.venueAddress}` : ''}, {event.city}
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CalendarIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#9fd4ff]" />
                    <span>{schedule}</span>
                  </div>
                </div>

                {categories.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {categories.slice(0, 4).map((category) => (
                      <span
                        key={category.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11.5px] font-semibold text-white"
                      >
                        <TicketIcon className="h-3.5 w-3.5 shrink-0 text-[#9fd4ff]" />
                        {category.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          <aside className="min-w-0 lg:sticky lg:top-[88px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            <div className="rounded-[20px] border border-line-light bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <span className="block text-[12px] font-semibold text-subtle">Harga mulai dari</span>
                  <strong
                    className={cn(
                      'mt-1 block leading-none font-extrabold tracking-[-0.02em] text-brand-navy',
                      startingPrice === null ? 'text-[22px]' : 'text-[26px]',
                    )}
                  >
                    {formatPrice(startingPrice)}
                  </strong>
                </div>
                <span
                  className={cn(
                    'mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#f8f9fb] px-2.5 py-1 text-[11px] font-bold',
                    sidebarStatus.textClass,
                  )}
                >
                  <span
                    className={cn('h-1.5 w-1.5 rounded-full', sidebarStatus.dotClass)}
                    aria-hidden="true"
                  />
                  {sidebarStatus.label}
                </span>
              </div>

              {hasOnSale ? (
                <a
                  href="#tiket"
                  onClick={() => setActiveSection('tiket')}
                  className="mt-4 flex min-h-11 w-full items-center justify-center rounded-[12px] bg-brand-navy px-5 text-[14px] font-extrabold text-white transition-[background-color,transform] duration-150 hover:bg-brand-navy-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep active:translate-y-px"
                >
                  Beli Tiket
                </a>
              ) : (
                <span className="mt-4 flex min-h-11 w-full items-center justify-center rounded-[12px] bg-[#e9edf3] px-5 text-[13px] font-bold text-[#5b6575]">
                  {categories.length === 0
                    ? 'Tiket Belum Tersedia'
                    : hasUpcoming
                      ? 'Segera Dibuka'
                      : 'Penjualan Ditutup'}
                </span>
              )}

              <p className="mt-3 mb-0 flex items-start gap-2 text-[12px] leading-[1.5] text-subtle">
                <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" />
                <span>Checkout sebagai tamu, tanpa perlu membuat akun.</span>
              </p>

              <div className="mt-5 flex flex-col gap-3.5 border-t border-line-light pt-5">
                <div className="flex items-start gap-3">
                  <CalendarIcon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand-deep" />
                  <div className="min-w-0">
                    <span className="block text-[11.5px] font-semibold text-subtle">
                      Tanggal & waktu
                    </span>
                    <strong className="mt-0.5 block text-[13px] leading-[1.5] font-bold text-primary">
                      {schedule}
                    </strong>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPinIcon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand-deep" />
                  <div className="min-w-0">
                    <span className="block text-[11.5px] font-semibold text-subtle">Lokasi</span>
                    <strong className="mt-0.5 block text-[13px] leading-[1.5] font-bold text-primary">
                      {event.venueName}
                    </strong>
                    <span className="mt-0.5 block text-[12.5px] leading-[1.5] text-subtle">
                      {event.venueAddress ? `${event.venueAddress}, ` : ''}
                      {event.city}
                    </span>
                  </div>
                </div>
                {categories.length > 0 && (
                  <div className="flex items-start gap-3">
                    <TicketIcon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand-deep" />
                    <div className="min-w-0">
                      <span className="block text-[11.5px] font-semibold text-subtle">
                        Kategori tiket
                      </span>
                      <strong className="mt-0.5 block text-[13px] leading-[1.5] font-bold text-primary">
                        {categoryCountLabel}
                      </strong>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 border-t border-line-light pt-5">
                <ShareEvent title={event.title} />
              </div>
            </div>
          </aside>

          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <nav className="overflow-x-auto border-b border-line-light" aria-label="Bagian event">
              <div className="flex min-w-max items-center gap-3.5 px-0.5 text-[13px] sm:gap-6 sm:text-[13.5px]">
                {detailSections.map((section) => {
                  const isActive = activeSection === section.id
                  return (
                    <a
                      key={section.id}
                      href={`#${section.id}`}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => setActiveSection(section.id)}
                      className={cn(
                        'inline-flex min-h-11 shrink-0 items-center rounded-sm border-b-2 px-0.5 pt-1 font-bold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep',
                        isActive
                          ? 'border-brand-navy text-brand-navy'
                          : 'border-transparent text-subtle hover:border-line-strong hover:text-brand-navy',
                      )}
                    >
                      {section.label}
                    </a>
                  )
                })}
              </div>
            </nav>

            <section
              id="deskripsi"
              aria-labelledby="deskripsi-heading"
              className="scroll-mt-24 pt-6"
            >
              <h2 id="deskripsi-heading" className="sr-only">
                Deskripsi Event
              </h2>
              {description ? (
                <p className="m-0 max-w-[760px] text-[14.5px] leading-[1.8] whitespace-pre-line text-secondary">
                  {description}
                </p>
              ) : (
                <p className="m-0 max-w-[760px] rounded-[14px] border border-dashed border-line-strong bg-[#f9fafb] px-4 py-4 text-[13.5px] leading-[1.65] text-subtle">
                  Penyelenggara belum menambahkan deskripsi untuk event ini. Informasi jadwal dan tiket
                  tetap tersedia di halaman ini.
                </p>
              )}
            </section>

            <section
              id="tiket"
              aria-labelledby="tiket-heading"
              className="scroll-mt-24 pt-10"
            >
              <div className="mb-4 flex items-center gap-2.5">
                <TicketIcon className="h-[22px] w-[22px] shrink-0 text-brand-deep" />
                <h2 id="tiket-heading" className={sectionHeadingClass}>
                  Tiket
                </h2>
              </div>

              <div className="overflow-hidden rounded-[18px] border border-line-light bg-white">
                <div className="flex items-start justify-between gap-4 border-b border-line-light bg-[#fbfcfd] px-5 py-4">
                  <div className="min-w-0">
                    <strong className="block text-[14px] font-extrabold text-brand-navy">
                      Kategori Tiket EventTixx
                    </strong>
                    <p className="mt-0.5 mb-0 text-[12.5px] leading-[1.5] text-subtle">
                      Harga dan sisa kuota mengikuti data event saat ini.
                    </p>
                  </div>
                  {categories.length > 0 && (
                    <span className="shrink-0 rounded-full bg-brand-light px-3 py-1 text-[11.5px] font-bold whitespace-nowrap text-brand-deep">
                      {categoryCountLabel}
                    </span>
                  )}
                </div>

                {categories.length === 0 && (
                  <div className="px-5 py-8 text-center">
                    <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-light text-brand-deep">
                      <TicketIcon className="h-5 w-5" />
                    </span>
                    <strong className="block text-[14px] font-extrabold text-brand-navy">
                      Kategori tiket belum tersedia
                    </strong>
                    <p className="mx-auto mt-1.5 mb-0 max-w-[380px] text-[13px] leading-[1.6] text-subtle">
                      Penyelenggara belum merilis kategori tiket untuk event ini.
                    </p>
                  </div>
                )}

                {saleNotice && (
                  <div className="mx-5 mt-5 flex items-start gap-2.5 rounded-[12px] border border-[#f0dfb8] bg-[#fff8e8] px-4 py-3 text-[13px] leading-[1.55] text-[#7a4f00]">
                    <svg
                      className="mt-0.5 h-4 w-4 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 11v5M12 8h.01" />
                    </svg>
                    <span>{saleNotice}</span>
                  </div>
                )}

                {categories.length > 0 && (
                  <div className={cn('divide-y divide-line-light', saleNotice && 'mt-2')}>
                    {categories.map((category) => {
                      const isOnSale = category.saleState === 'ON_SALE'
                      const isUpcoming = category.saleState === 'UPCOMING'
                      const endMoment = formatSaleMoment(category.saleEndAt)
                      const startMoment = formatSaleMoment(category.saleStartAt)

                      return (
                        <article
                          key={category.id}
                          className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="m-0 text-[15px] font-extrabold tracking-[-0.01em] text-[#111214]">
                                {category.name}
                              </h3>
                              <span
                                className={cn(
                                  'rounded-full px-2.5 py-1 text-[10.5px] font-bold tracking-[0.03em] uppercase',
                                  saleTone[category.saleState],
                                )}
                              >
                                {saleLabels[category.saleState]}
                              </span>
                            </div>

                            {category.description && (
                              <p className="mt-1.5 mb-0 max-w-[560px] text-[13px] leading-[1.6] text-subtle">
                                {category.description}
                              </p>
                            )}

                            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-[1.5] text-subtle">
                              <span>Maks. {category.maxPerOrder} tiket per transaksi</span>
                              {isOnSale && category.available !== undefined && (
                                <span>Sisa {category.available} tiket</span>
                              )}
                              {isOnSale && endMoment && <span>Berakhir {endMoment}</span>}
                              {isUpcoming && startMoment && <span>Dibuka {startMoment}</span>}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center justify-between gap-4 border-t border-dashed border-line-light pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                            <div className="sm:text-right">
                              <span className="block text-[11px] text-subtle">Harga per tiket</span>
                              <strong className="text-[19px] leading-tight font-extrabold tracking-[-0.01em] text-brand-navy">
                                {formatPrice(category.price)}
                              </strong>
                            </div>
                            {isOnSale ? (
                              <Link
                                to={`/checkout/${event.slug}?categoryId=${encodeURIComponent(category.id)}`}
                                className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-brand-navy px-5 text-[13px] font-bold whitespace-nowrap text-white transition-[background-color,transform] duration-150 hover:bg-brand-navy-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep active:translate-y-px"
                              >
                                Beli Tiket
                              </Link>
                            ) : (
                              <span className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[#eef1f5] px-4 text-[12.5px] font-bold whitespace-nowrap text-[#475569]">
                                {saleLabels[category.saleState]}
                              </span>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </div>
            </section>

            <section
              id="ketentuan"
              aria-labelledby="ketentuan-heading"
              className="scroll-mt-24 pt-10"
            >
              <div className="mb-4 flex items-center gap-2.5">
                <DocumentIcon className="h-[22px] w-[22px] shrink-0 text-brand-deep" />
                <h2 id="ketentuan-heading" className={sectionHeadingClass}>
                  Syarat dan Ketentuan
                </h2>
              </div>
              <p className="mt-0 mb-5 max-w-[760px] text-[13px] leading-[1.6] text-subtle">
                Ketentuan umum pembelian tiket di EventTixx.
              </p>
              <ol className="m-0 flex list-none flex-col gap-4 p-0">
                {ticketTerms.map((term, index) => (
                  <li key={term.title} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-light text-[11.5px] font-extrabold text-brand-deep">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <strong className="block text-[13.5px] font-bold text-[#111214]">
                        {term.title}
                      </strong>
                      <p className="mt-1 mb-0 max-w-[760px] text-[13px] leading-[1.7] text-secondary">
                        {term.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>

        <section
          aria-labelledby="related-heading"
          className="mt-14 border-t border-line-light pt-10"
        >
          <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <TicketIcon className="h-[22px] w-[22px] shrink-0 text-brand-deep" />
              <h2 id="related-heading" className={sectionHeadingClass}>
                Event Untuk Kamu
              </h2>
            </div>
            <Link to="/events" className={moreLinkClass}>
              Lihat semua
              <ChevronRightIcon />
            </Link>
          </div>

          {related.loading && <RelatedEventsSkeleton />}

          {!related.loading && related.error && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#fee2e2] bg-[#fef2f2] px-4 py-3.5 text-[13px] text-[#991b1b]"
              role="alert"
            >
              <span>Rekomendasi event belum bisa dimuat.</span>
              <button
                type="button"
                className="min-h-11 cursor-pointer rounded-[10px] border-0 bg-[#991b1b] px-4 text-[12.5px] font-bold text-white transition-colors duration-150 hover:bg-[#7f1d1d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991b1b]"
                onClick={retryRelated}
              >
                Coba Lagi
              </button>
            </div>
          )}

          {!related.loading && !related.error && relatedEvents.length === 0 && (
            <p className="m-0 rounded-[14px] border border-dashed border-line-strong bg-[#f8f9fb] px-4 py-5 text-center text-[13.5px] text-subtle">
              Belum ada event lain untuk ditampilkan.
            </p>
          )}

          {!related.loading && !related.error && relatedEvents.length > 0 && (
            <div className="grid grid-cols-1 gap-x-4 gap-y-6 min-[360px]:grid-cols-2 lg:grid-cols-4">
              {relatedEvents.map((item) => (
                <LandingEventCard key={item.id} event={item} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
