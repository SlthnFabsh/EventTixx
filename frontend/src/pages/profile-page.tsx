import QRCode from 'qrcode'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage, resolveAssetUrl } from '../api/client'
import {
  getAccountProfile,
  resendVerificationEmail,
  updateAccountProfile,
  type AccountProfile,
} from '../features/auth/auth-api'
import type { AuthUser } from '../features/auth/auth-session'
import { useAuth } from '../features/auth/auth-hook'
import { PasswordSettings } from '../features/auth/password-settings'
import {
  getMyTickets,
  type TicketHistoryItem,
  type TicketHistoryStatus,
} from '../features/tickets/tickets-api'

type ProfileSection = 'account' | 'security' | 'tickets'

const ticketFilters: Array<{ value: 'ALL' | TicketHistoryStatus; label: string }> = [
  { value: 'ALL', label: 'Semua tiket' },
  { value: 'ACTIVE', label: 'Aktif' },
  { value: 'USED', label: 'Terpakai' },
  { value: 'EXPIRED', label: 'Kedaluwarsa' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
]

const ticketStatusLabels: Record<TicketHistoryStatus, string> = {
  ACTIVE: 'Aktif',
  USED: 'Terpakai',
  EXPIRED: 'Kedaluwarsa',
  CANCELLED: 'Dibatalkan',
}

const ticketStatusTone: Record<TicketHistoryStatus, string> = {
  ACTIVE: 'bg-[#e7f6ed] text-[#276343]',
  USED: 'bg-[#eef2f6] text-[#414b56]',
  EXPIRED: 'bg-[#fff4e5] text-[#75490f]',
  CANCELLED: 'bg-[#fff0ef] text-[#8f302a]',
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(value))

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')

const getActiveSection = (pathname: string): ProfileSection => {
  if (pathname.endsWith('/security')) return 'security'
  if (pathname.endsWith('/tickets')) return 'tickets'
  return 'account'
}

const shellClass =
  'mx-auto w-[min(1180px,calc(100%_-_64px))] [@media(max-width:900px)]:w-[min(100%_-_44px,700px)] [@media(max-width:640px)]:w-[calc(100%_-_36px)]'
const pageClass =
  'pb-[76px] pt-[46px] [@media(max-width:640px)]:pb-12 [@media(max-width:640px)]:pt-7'
const focusRing =
  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.28)]'
const panelClass =
  'min-w-0 rounded-md border border-line bg-white p-[26px] [@media(max-width:640px)]:px-[15px] [@media(max-width:640px)]:py-[19px]'
const panelHeadingClass =
  'mb-[23px] flex justify-between gap-4 [@media(max-width:640px)]:mb-[18px]'
const kickerClass = 'text-[10px] font-extrabold tracking-[0.08em] text-brand-deep'
const panelTitleClass =
  'mb-[5px] mt-[7px] font-[800] text-[22px] leading-[1.3] tracking-[-0.45px] text-ink [@media(max-width:640px)]:text-[20px]'
const panelSubtitleClass = 'm-0 max-w-[560px] text-xs leading-[1.6] text-muted'
const stateBaseClass =
  'mb-[18px] grid justify-items-start gap-[10px] rounded-[8px] border px-[15px] py-[13px] text-xs leading-[1.55]'
const stateDefaultClass = `${stateBaseClass} border-line text-secondary`
const stateErrorClass = `${stateBaseClass} border-[#efc9c7] bg-[#fff8f7] text-[#8f302a]`
const stateSuccessClass = `${stateBaseClass} border-[#b7e5c7] bg-[#f4fbf6] text-[#28643d]`
const formClass = 'grid max-w-[620px] gap-[18px]'
const labelClass = 'grid gap-[7px] text-xs font-bold text-ink'
const inputClass =
  `min-h-[46px] w-full min-w-0 rounded-[7px] border border-line-strong bg-white px-3 py-[10px] text-[13px] text-ink readonly:bg-[#f5f7f9] readonly:text-secondary ${focusRing}`
const buttonBaseClass =
  `inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[7px] border px-4 text-center text-xs font-[750] transition-[background,border-color,color] duration-[140ms] disabled:cursor-wait disabled:opacity-65 ${focusRing}`
const buttonPrimaryClass = `${buttonBaseClass} border-transparent bg-brand-deep text-white hover:enabled:bg-brand-deep-hover`
const buttonSecondaryClass = `${buttonBaseClass} border-brand-border bg-white text-brand-navy hover:enabled:bg-brand-light`
const ticketFilterButtonClass =
  `inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[7px] border px-3 text-[11px] font-[650] [@media(max-width:640px)]:min-h-[42px] [@media(max-width:640px)]:px-[9px] [@media(max-width:640px)]:text-[10px] ${focusRing}`
const ticketFilterIdleClass = `${ticketFilterButtonClass} border-line bg-white text-secondary hover:border-brand-border hover:text-brand-navy`
const ticketFilterActiveClass = `${ticketFilterButtonClass} border-brand-navy bg-brand-navy text-white`
const navLinkClass =
  `flex min-h-11 items-center rounded-[7px] px-3 text-[13px] font-[650] text-secondary transition-[background,color] duration-[140ms] hover:bg-brand-light hover:text-brand-navy [@media(max-width:640px)]:flex-auto [@media(max-width:640px)]:justify-center [@media(max-width:640px)]:px-[9px] [@media(max-width:640px)]:text-xs ${focusRing}`
const navLinkActiveClass = 'bg-brand-light text-brand-navy'

export function ProfilePage() {
  const { user, signOut, updateUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState('')
  const section = getActiveSection(location.pathname)

  const handleSignOut = async () => {
    setLogoutError('')
    try {
      await signOut()
    } catch (cause) {
      setLogoutError(getErrorMessage(cause))
    }
    navigate('/', { replace: true })
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{ from: `${location.pathname}${location.search}` }}
        replace
      />
    )
  }

  return (
    <section className={`${shellClass} ${pageClass}`}>
      <header className="mb-6 [@media(max-width:640px)]:mb-[18px]">
        <span className="text-[9px] font-extrabold tracking-[1.45px] text-brand-deep">AKUN EVENTTIXX</span>
        <h1 className="mb-[5px] mt-2 font-[800] text-[clamp(26px,3vw,34px)] leading-[1.2] tracking-[-0.8px] text-ink">
          Akun saya
        </h1>
        <p className="m-0 text-[13px] leading-[1.6] text-muted">
          Kelola informasi akun, keamanan, dan tiket yang sudah kamu beli.
        </p>
      </header>

      <div className="grid grid-cols-[minmax(220px,260px)_minmax(0,1fr)] items-start gap-[22px] [@media(max-width:900px)]:grid-cols-1 [@media(max-width:640px)]:gap-[14px]">
        <aside className="sticky top-24 grid min-w-0 gap-5 rounded-md border border-line bg-white p-5 [@media(max-width:900px)]:static [@media(max-width:900px)]:grid-cols-[minmax(0,1fr)_auto] [@media(max-width:900px)]:items-center [@media(max-width:900px)]:gap-x-[18px] [@media(max-width:900px)]:gap-y-3 [@media(max-width:640px)]:grid-cols-1 [@media(max-width:640px)]:gap-3 [@media(max-width:640px)]:p-[14px]">
          <div className="flex min-w-0 items-center gap-3 border-b border-line pb-[18px] [@media(max-width:900px)]:border-b-0 [@media(max-width:900px)]:pb-0">
            <span
              className="grid h-12 w-12 flex-none place-items-center rounded-full bg-[#e8f3fc] text-[15px] font-extrabold text-brand-navy"
              aria-hidden="true"
            >
              {getInitials(user.name)}
            </span>
            <div className="grid min-w-0 gap-1">
              <strong className="overflow-hidden text-ellipsis whitespace-nowrap text-[14px] text-ink">{user.name}</strong>
              <span className="text-[11px] text-muted [overflow-wrap:anywhere]">{user.email}</span>
            </div>
          </div>
          <nav
            className="grid gap-[5px] [@media(max-width:900px)]:col-span-full [@media(max-width:900px)]:flex [@media(max-width:900px)]:flex-wrap [@media(max-width:900px)]:gap-[6px] [@media(max-width:900px)]:border-t [@media(max-width:900px)]:border-line [@media(max-width:900px)]:pt-3 [@media(max-width:640px)]:gap-[5px] [@media(max-width:640px)]:pt-[10px]"
            aria-label="Menu profil"
          >
            <NavLink
              to="/profile"
              end
              className={({ isActive }) => `${navLinkClass} ${isActive ? navLinkActiveClass : ''}`}
            >
              Data akun
            </NavLink>
            <NavLink
              to="/profile/security"
              className={({ isActive }) => `${navLinkClass} ${isActive ? navLinkActiveClass : ''}`}
            >
              Keamanan
            </NavLink>
            <NavLink
              to="/profile/tickets"
              className={({ isActive }) => `${navLinkClass} ${isActive ? navLinkActiveClass : ''}`}
            >
              Tiket saya
            </NavLink>
          </nav>
          <button
            type="button"
            className={`min-h-11 cursor-pointer rounded-[7px] border border-line bg-white px-3 text-xs font-bold text-secondary hover:border-[#e8c9c7] hover:bg-[#fff8f7] hover:text-[#8f302a] [@media(max-width:900px)]:col-start-2 [@media(max-width:900px)]:row-start-1 [@media(max-width:640px)]:col-auto [@media(max-width:640px)]:row-auto ${focusRing}`}
            onClick={handleSignOut}
          >
            Keluar dari akun
          </button>
          {logoutError && <p className="m-0 text-xs leading-[1.5] text-[#8f302a]" role="alert">{logoutError}</p>}
        </aside>

        <div className="min-w-0">
          {section === 'account' && <AccountDetails onUserUpdated={updateUser} />}
          {section === 'security' && <PasswordSettings onUserUpdated={updateUser} />}
          {section === 'tickets' && <TicketHistory />}
        </div>
      </div>
    </section>
  )
}

function AccountDetails({ onUserUpdated }: { onUserUpdated: (user: AuthUser) => void }) {
  const [profile, setProfile] = useState<AccountProfile | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resending, setResending] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    getAccountProfile()
      .then((result) => {
        if (!active) return
        setProfile(result)
        setName(result.name)
        setPhone(result.phone ?? '')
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

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const updated = await updateAccountProfile({
        name: name.trim(),
        phone: phone.trim() || null,
      })
      onUserUpdated(updated)
      setProfile((current) => current ? { ...current, ...updated } : current)
      setNotice('Data akun berhasil diperbarui.')
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const handleResendVerification = async () => {
    setResending(true)
    setError('')
    setNotice('')
    try {
      const result = await resendVerificationEmail()
      setNotice(result.sent
        ? 'Tautan verifikasi dikirim. Periksa inbox dan folder spam.'
        : 'Email verifikasi belum terkirim. Coba lagi nanti.')
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setResending(false)
    }
  }

  const retryProfileLoad = () => {
    setError('')
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return (
    <section className={panelClass} aria-labelledby="account-panel-title">
      <div className={`${panelHeadingClass} items-start`}>
        <div>
          <span className={kickerClass}>INFORMASI PRIBADI</span>
          <h2 id="account-panel-title" className={panelTitleClass}>Data akun</h2>
          <p className={panelSubtitleClass}>Pastikan nama dan nomor teleponmu tetap bisa dihubungi.</p>
        </div>
      </div>

      {loading && <div className={stateDefaultClass} role="status">Memuat data akun...</div>}
      {!loading && error && (
        <div className={stateErrorClass} role="alert">
          <p className="m-0">{error}</p>
          <button type="button" className={buttonSecondaryClass} onClick={retryProfileLoad}>
            Coba lagi
          </button>
        </div>
      )}
      {!loading && profile && (
        <>
          {notice && <div className={stateSuccessClass} role="status">{notice}</div>}
          {error && <div className={stateErrorClass} role="alert">{error}</div>}
          <form className={formClass} onSubmit={handleSave}>
            <label className={labelClass}>
              Nama lengkap
              <input
                type="text"
                autoComplete="name"
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Email akun
              <input
                type="email"
                value={profile.email}
                readOnly
                aria-describedby="profile-email-help"
                className={inputClass}
              />
              <small id="profile-email-help" className="m-0 text-[11px] font-normal leading-[1.5] text-muted">
                Email digunakan untuk masuk dan tidak dapat diubah dari halaman ini.
              </small>
            </label>
            <label className={labelClass}>
              Nomor telepon
              <input
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="08 atau +62"
                className={inputClass}
              />
            </label>
            <div className="pt-[2px]">
              <button type="submit" className={buttonPrimaryClass} disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan perubahan'}
              </button>
            </div>
          </form>

          <div className="mt-[26px] flex items-center justify-between gap-[18px] rounded-[8px] border border-line bg-[#fbfcfd] p-4 [@media(max-width:640px)]:flex-col [@media(max-width:640px)]:items-start [@media(max-width:640px)]:gap-3 [@media(max-width:640px)]:p-[13px]">
            <div>
              <strong className="text-xs text-ink">
                Email {profile.emailVerifiedAt ? 'terverifikasi' : 'belum diverifikasi'}
              </strong>
              <p className="mb-0 mt-[5px] text-[11px] leading-[1.5] text-muted">
                {profile.emailVerifiedAt
                  ? 'Email ini sudah dikonfirmasi.'
                  : 'Verifikasi email membantu menjaga akses akun dan tiketmu.'}
              </p>
            </div>
            {!profile.emailVerifiedAt && (
              <button
                type="button"
                className={buttonSecondaryClass}
                onClick={handleResendVerification}
                disabled={resending}
              >
                {resending ? 'Mengirim...' : 'Kirim ulang tautan'}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function TicketHistory() {
  const [tickets, setTickets] = useState<TicketHistoryItem[]>([])
  const [filter, setFilter] = useState<'ALL' | TicketHistoryStatus>('ALL')
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null)
  const [qrImage, setQrImage] = useState('')
  const [qrError, setQrError] = useState('')
  const [loading, setLoading] = useState(true)
  const [generatingQr, setGeneratingQr] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const qrRequestId = useRef(0)

  useEffect(() => {
    let active = true
    getMyTickets()
      .then((result) => {
        if (active) setTickets(result)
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

  useEffect(() => {
    return () => {
      qrRequestId.current += 1
    }
  }, [])

  const counts = ticketFilters.reduce<Record<string, number>>((result, item) => {
    result[item.value] = item.value === 'ALL'
      ? tickets.length
      : tickets.filter((ticket) => ticket.status === item.value).length
    return result
  }, {})
  const visibleTickets = filter === 'ALL'
    ? tickets
    : tickets.filter((ticket) => ticket.status === filter)

  const toggleQr = useCallback(async (ticketId: string, qrToken: string) => {
    qrRequestId.current += 1
    const requestId = qrRequestId.current
    if (expandedTicketId === ticketId) {
      setExpandedTicketId(null)
      setQrImage('')
      setQrError('')
      setGeneratingQr(false)
      return
    }
    setExpandedTicketId(ticketId)
    setGeneratingQr(true)
    setQrImage('')
    setQrError('')
    try {
      const image = await QRCode.toDataURL(qrToken, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'M',
      })
      if (requestId === qrRequestId.current) setQrImage(image)
    } catch {
      if (requestId === qrRequestId.current) {
        setQrError('QR belum dapat ditampilkan. Muat ulang halaman untuk mencoba lagi.')
      }
    } finally {
      if (requestId === qrRequestId.current) setGeneratingQr(false)
    }
  }, [expandedTicketId])

  const retryTicketLoad = () => {
    setError('')
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return (
    <section className={panelClass} aria-labelledby="tickets-panel-title">
      <div className={`${panelHeadingClass} items-center [@media(max-width:640px)]:items-start`}>
        <div>
          <span className={kickerClass}>PEMBELIANMU</span>
          <h2 id="tickets-panel-title" className={panelTitleClass}>Tiket saya</h2>
          <p className={panelSubtitleClass}>Tiket dari order yang sudah dibayar akan tersimpan di sini.</p>
        </div>
        {!loading && !error && (
          <span className="flex-none rounded-[6px] bg-brand-light px-[10px] py-[7px] text-[11px] font-bold text-brand-navy">
            {tickets.length} tiket
          </span>
        )}
      </div>

      {!loading && !error && tickets.length > 0 && (
        <div
          className="mb-[18px] flex flex-wrap gap-2 border-b border-line pb-[17px] [@media(max-width:640px)]:gap-[6px]"
          aria-label="Filter riwayat tiket"
        >
          {ticketFilters.map((item) => (
            <button
              key={item.value}
              type="button"
              className={filter === item.value ? ticketFilterActiveClass : ticketFilterIdleClass}
              aria-pressed={filter === item.value}
              onClick={() => {
                qrRequestId.current += 1
                setFilter(item.value)
                setExpandedTicketId(null)
                setQrImage('')
                setQrError('')
                setGeneratingQr(false)
              }}
            >
              {item.label}{' '}
              <span
                className={`grid h-5 min-w-5 place-items-center rounded-[10px] text-[10px] ${
                  filter === item.value ? 'bg-white/[0.16]' : 'bg-[rgba(21,41,85,0.08)]'
                }`}
              >
                {counts[item.value]}
              </span>
            </button>
          ))}
        </div>
      )}

      {loading && <div className={stateDefaultClass} role="status">Memuat riwayat tiket...</div>}
      {!loading && error && (
        <div className={stateErrorClass} role="alert">
          <p className="m-0">{error}</p>
          <button type="button" className={buttonSecondaryClass} onClick={retryTicketLoad}>
            Muat ulang tiket
          </button>
        </div>
      )}
      {!loading && !error && tickets.length === 0 && (
        <div className="grid justify-items-start gap-2 py-6">
          <h3 className="m-0 font-[750] text-[17px] leading-[1.4] text-ink">Belum ada tiket</h3>
          <p className="mb-2 mt-0 max-w-[420px] text-xs leading-[1.6] text-muted">
            Tiket dari pembelian yang berhasil akan muncul di halaman ini.
          </p>
          <Link to="/events" className={buttonPrimaryClass}>Jelajahi event</Link>
        </div>
      )}
      {!loading && !error && tickets.length > 0 && visibleTickets.length === 0 && (
        <div className="grid justify-items-start gap-2 py-[17px]">
          <h3 className="m-0 font-[750] text-[17px] leading-[1.4] text-ink">
            Belum ada tiket {ticketFilters.find((item) => item.value === filter)?.label.toLowerCase()}
          </h3>
          <p className="mb-2 mt-0 max-w-[420px] text-xs leading-[1.6] text-muted">
            Pilih filter lain untuk melihat tiketmu.
          </p>
        </div>
      )}
      {!loading && !error && visibleTickets.length > 0 && (
        <div className="grid gap-[13px]">
          {visibleTickets.map((ticket) => {
            const isExpanded = expandedTicketId === ticket.id
            const qrToken = ticket.qrToken
            return (
              <article
                className="grid min-w-0 grid-cols-[120px_minmax(0,1fr)] gap-[18px] rounded-[9px] border border-line p-[14px] [@media(max-width:640px)]:grid-cols-[84px_minmax(0,1fr)] [@media(max-width:640px)]:gap-3 [@media(max-width:640px)]:p-[10px]"
                key={ticket.id}
              >
                {ticket.event.posterUrl ? (
                  <img
                    className="block h-[144px] w-[120px] rounded-[6px] bg-[#e8f3fc] object-cover [@media(max-width:640px)]:h-[112px] [@media(max-width:640px)]:w-[84px]"
                    src={resolveAssetUrl(ticket.event.posterUrl) ?? undefined}
                    alt={`Poster ${ticket.event.title}`}
                    width="120"
                    height="144"
                    loading="lazy"
                  />
                ) : (
                  <div
                    className="grid h-[144px] w-[120px] place-items-center rounded-[6px] bg-[#e8f3fc] font-[800] text-[26px] text-brand-navy [@media(max-width:640px)]:h-[112px] [@media(max-width:640px)]:w-[84px]"
                    aria-hidden="true"
                  >
                    {ticket.event.title.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="grid min-w-0 content-start justify-items-start gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-[750] text-brand-deep">{ticket.category}</span>
                    <span className={`rounded-[5px] px-2 py-1 text-[10px] font-[750] ${ticketStatusTone[ticket.status]}`}>
                      {ticketStatusLabels[ticket.status]}
                    </span>
                  </div>
                  <h3 className="m-0 font-[750] text-[16px] leading-[1.4] text-ink [overflow-wrap:anywhere] [@media(max-width:640px)]:text-[14px]">
                    {ticket.event.title}
                  </h3>
                  <p className="m-0 text-[11px] leading-[1.45] text-muted [overflow-wrap:anywhere]">
                    {formatDate(ticket.event.startAt)}
                  </p>
                  <p className="m-0 text-[11px] leading-[1.45] text-muted [overflow-wrap:anywhere]">
                    {ticket.event.venueName}, {ticket.event.city}
                  </p>
                  <div className="mt-1 grid gap-1 text-[10px] leading-[1.5] text-secondary [overflow-wrap:anywhere]">
                    <span>{ticket.holderName || 'Nama pemegang tiket belum tersedia'}</span>
                    <span>
                      Kode tiket <strong className="font-[750] text-ink">{ticket.ticketCode}</strong>
                    </span>
                    <span>Order {ticket.order.orderCode} · Dibeli {formatDate(ticket.order.createdAt)}</span>
                  </div>
                  {ticket.status === 'ACTIVE' && qrToken && (
                    <button
                      type="button"
                      className={`${buttonSecondaryClass} mt-1`}
                      aria-expanded={isExpanded}
                      aria-controls={`ticket-qr-${ticket.id}`}
                      onClick={() => toggleQr(ticket.id, qrToken)}
                    >
                      {isExpanded ? 'Tutup QR' : 'Tampilkan QR'}
                    </button>
                  )}
                  {isExpanded && (
                    <div
                      className="mt-2 grid min-h-11 w-[min(100%,280px)] justify-items-center gap-2 rounded-[8px] border border-line bg-[#fbfcfd] p-3 text-[11px] text-muted"
                      id={`ticket-qr-${ticket.id}`}
                    >
                      {generatingQr && <span role="status">Menyiapkan QR tiket...</span>}
                      {qrImage && (
                        <img
                          src={qrImage}
                          width="240"
                          height="240"
                          alt={`QR tiket ${ticket.ticketCode}`}
                          className="block h-auto w-[min(240px,100%)] bg-white"
                        />
                      )}
                      {qrError && <p className="m-0 text-xs leading-[1.5] text-[#8f302a]" role="alert">{qrError}</p>}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
