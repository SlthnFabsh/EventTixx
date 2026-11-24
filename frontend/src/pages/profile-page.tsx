import QRCode from 'qrcode'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import {
  getAccountProfile,
  resendVerificationEmail,
  updateAccountProfile,
  type AccountProfile,
} from '../features/auth/auth-api'
import type { AuthUser } from '../features/auth/auth-session'
import { useAuth } from '../features/auth/auth-hook'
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
    <section className="shell profile-page">
      <header className="profile-heading">
        <span className="eyebrow">AKUN EVENTTIXX</span>
        <h1>Akun saya</h1>
        <p>Kelola informasi akun, keamanan, dan tiket yang sudah kamu beli.</p>
      </header>

      <div className="profile-layout">
        <aside className="profile-sidebar">
          <div className="profile-identity">
            <span className="profile-avatar" aria-hidden="true">{getInitials(user.name)}</span>
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
          </div>
          <nav className="profile-nav" aria-label="Menu profil">
            <NavLink to="/profile" end className={({ isActive }) => isActive ? 'is-active' : ''}>
              Data akun
            </NavLink>
            <NavLink to="/profile/security" className={({ isActive }) => isActive ? 'is-active' : ''}>
              Keamanan
            </NavLink>
            <NavLink to="/profile/tickets" className={({ isActive }) => isActive ? 'is-active' : ''}>
              Tiket saya
            </NavLink>
          </nav>
          <button type="button" className="profile-signout" onClick={handleSignOut}>
            Keluar dari akun
          </button>
          {logoutError && <p className="profile-error" role="alert">{logoutError}</p>}
        </aside>

        <div className="profile-content">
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
    <section className="profile-panel" aria-labelledby="account-panel-title">
      <div className="profile-panel-heading">
        <div>
          <span className="profile-kicker">INFORMASI PRIBADI</span>
          <h2 id="account-panel-title">Data akun</h2>
          <p>Pastikan nama dan nomor teleponmu tetap bisa dihubungi.</p>
        </div>
      </div>

      {loading && <div className="profile-state" role="status">Memuat data akun...</div>}
      {!loading && error && (
        <div className="profile-state profile-state-error" role="alert">
          <p>{error}</p>
          <button type="button" className="profile-button profile-button-secondary" onClick={retryProfileLoad}>
            Coba lagi
          </button>
        </div>
      )}
      {!loading && profile && (
        <>
          {notice && <div className="profile-state profile-state-success" role="status">{notice}</div>}
          {error && <div className="profile-state profile-state-error" role="alert">{error}</div>}
          <form className="profile-form" onSubmit={handleSave}>
            <label>
              Nama lengkap
              <input
                type="text"
                autoComplete="name"
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>
            <label>
              Email akun
              <input type="email" value={profile.email} readOnly aria-describedby="profile-email-help" />
              <small id="profile-email-help">Email digunakan untuk masuk dan tidak dapat diubah dari halaman ini.</small>
            </label>
            <label>
              Nomor telepon
              <input
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="08 atau +62"
              />
            </label>
            <div className="profile-form-actions">
              <button type="submit" className="profile-button profile-button-primary" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan perubahan'}
              </button>
            </div>
          </form>

          <div className="profile-verification">
            <div>
              <strong>Email {profile.emailVerifiedAt ? 'terverifikasi' : 'belum diverifikasi'}</strong>
              <p>
                {profile.emailVerifiedAt
                  ? 'Email ini sudah dikonfirmasi.'
                  : 'Verifikasi email membantu menjaga akses akun dan tiketmu.'}
              </p>
            </div>
            {!profile.emailVerifiedAt && (
              <button
                type="button"
                className="profile-button profile-button-secondary"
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

function PasswordSettings({ onUserUpdated }: { onUserUpdated: (user: AuthUser) => void }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (newPassword !== confirmation) {
      setError('Konfirmasi password baru belum sama.')
      return
    }

    setSaving(true)
    try {
      const updated = await updateAccountProfile({
        oldPassword: currentPassword,
        newPassword,
      })
      onUserUpdated(updated)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmation('')
      setNotice('Password berhasil diperbarui.')
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="profile-panel" aria-labelledby="security-panel-title">
      <div className="profile-panel-heading">
        <div>
          <span className="profile-kicker">AKSES AKUN</span>
          <h2 id="security-panel-title">Ubah password</h2>
          <p>Masukkan password saat ini untuk membuat password baru.</p>
        </div>
      </div>

      {notice && <div className="profile-state profile-state-success" role="status">{notice}</div>}
      {error && <div className="profile-state profile-state-error" role="alert">{error}</div>}
      <form className="profile-form profile-security-form" onSubmit={handleSubmit}>
        <label>
          Password saat ini
          <input
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
          />
        </label>
        <label>
          Password baru
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={100}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
        </label>
        <label>
          Ulangi password baru
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={100}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            required
          />
        </label>
        <p className="profile-form-help">Gunakan minimal 8 karakter. Jangan gunakan password yang sama dengan akun lain.</p>
        <div className="profile-form-actions">
          <button type="submit" className="profile-button profile-button-primary" disabled={saving}>
            {saving ? 'Memperbarui...' : 'Perbarui password'}
          </button>
        </div>
      </form>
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
    <section className="profile-panel" aria-labelledby="tickets-panel-title">
      <div className="profile-panel-heading profile-ticket-heading">
        <div>
          <span className="profile-kicker">PEMBELIANMU</span>
          <h2 id="tickets-panel-title">Tiket saya</h2>
          <p>Tiket dari order yang sudah dibayar akan tersimpan di sini.</p>
        </div>
        {!loading && !error && <span className="profile-ticket-total">{tickets.length} tiket</span>}
      </div>

      {!loading && !error && tickets.length > 0 && (
        <div className="profile-ticket-filters" aria-label="Filter riwayat tiket">
          {ticketFilters.map((item) => (
            <button
              key={item.value}
              type="button"
              className={filter === item.value ? 'is-active' : ''}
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
              {item.label} <span>{counts[item.value]}</span>
            </button>
          ))}
        </div>
      )}

      {loading && <div className="profile-state" role="status">Memuat riwayat tiket...</div>}
      {!loading && error && (
        <div className="profile-state profile-state-error" role="alert">
          <p>{error}</p>
          <button type="button" className="profile-button profile-button-secondary" onClick={retryTicketLoad}>
            Muat ulang tiket
          </button>
        </div>
      )}
      {!loading && !error && tickets.length === 0 && (
        <div className="profile-empty">
          <h3>Belum ada tiket</h3>
          <p>Tiket dari pembelian yang berhasil akan muncul di halaman ini.</p>
          <Link to="/events" className="profile-button profile-button-primary">Jelajahi event</Link>
        </div>
      )}
      {!loading && !error && tickets.length > 0 && visibleTickets.length === 0 && (
        <div className="profile-empty profile-empty-filtered">
          <h3>Belum ada tiket {ticketFilters.find((item) => item.value === filter)?.label.toLowerCase()}</h3>
          <p>Pilih filter lain untuk melihat tiketmu.</p>
        </div>
      )}
      {!loading && !error && visibleTickets.length > 0 && (
        <div className="profile-ticket-list">
          {visibleTickets.map((ticket) => {
            const isExpanded = expandedTicketId === ticket.id
            const qrToken = ticket.qrToken
            return (
              <article className="profile-ticket-card" key={ticket.id}>
                {ticket.event.posterUrl ? (
                  <img
                    className="profile-ticket-poster"
                    src={ticket.event.posterUrl}
                    alt={`Poster ${ticket.event.title}`}
                    width="120"
                    height="144"
                    loading="lazy"
                  />
                ) : (
                  <div className="profile-ticket-poster profile-ticket-poster-empty" aria-hidden="true">
                    {ticket.event.title.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="profile-ticket-main">
                  <div className="profile-ticket-topline">
                    <span className="profile-ticket-category">{ticket.category}</span>
                    <span className={`profile-ticket-status is-${ticket.status.toLowerCase()}`}>
                      {ticketStatusLabels[ticket.status]}
                    </span>
                  </div>
                  <h3>{ticket.event.title}</h3>
                  <p className="profile-ticket-meta">{formatDate(ticket.event.startAt)}</p>
                  <p className="profile-ticket-meta">{ticket.event.venueName}, {ticket.event.city}</p>
                  <div className="profile-ticket-details">
                    <span>{ticket.holderName || 'Nama pemegang tiket belum tersedia'}</span>
                    <span>Kode tiket <strong>{ticket.ticketCode}</strong></span>
                    <span>Order {ticket.order.orderCode} · Dibeli {formatDate(ticket.order.createdAt)}</span>
                  </div>
                  {ticket.status === 'ACTIVE' && qrToken && (
                    <button
                      type="button"
                      className="profile-button profile-button-secondary profile-qr-toggle"
                      aria-expanded={isExpanded}
                      aria-controls={`ticket-qr-${ticket.id}`}
                      onClick={() => toggleQr(ticket.id, qrToken)}
                    >
                      {isExpanded ? 'Tutup QR' : 'Tampilkan QR'}
                    </button>
                  )}
                  {isExpanded && (
                    <div className="profile-ticket-qr" id={`ticket-qr-${ticket.id}`}>
                      {generatingQr && <span role="status">Menyiapkan QR tiket...</span>}
                      {qrImage && <img src={qrImage} width="240" height="240" alt={`QR tiket ${ticket.ticketCode}`} />}
                      {qrError && <p className="profile-error" role="alert">{qrError}</p>}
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
