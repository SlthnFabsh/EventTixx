import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Modal } from './modal'
import { useAuth } from '../features/auth/auth-hook'
import { isOrganizerActive, isOrganizerPending } from '../features/auth/auth-session'

const staffRoleTitles: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  EVENT_ORGANIZER: 'Event Organizer',
  GATE_OFFICER: 'Gate Officer',
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="10" r="3" />
      <path d="M6.2 18.4c1.2-2.3 3.2-3.4 5.8-3.4s4.6 1.1 5.8 3.4" strokeLinecap="round" />
    </svg>
  )
}

function PartnerBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path
        d="M20.20 12.00 Q21.47 14.54 19.10 16.10 Q18.93 18.93 16.10 19.10 Q14.54 21.47 12.00 20.20 Q9.46 21.47 7.90 19.10 Q5.07 18.93 4.90 16.10 Q2.53 14.54 3.80 12.00 Q2.53 9.46 4.90 7.90 Q5.07 5.07 7.90 4.90 Q9.46 2.53 12.00 3.80 Q14.54 2.53 16.10 4.90 Q18.93 5.07 19.10 7.90 Q21.47 9.46 20.20 12.00 Z"
        strokeLinejoin="round"
      />
      <path
        d="M12.00 7.60 L13.12 10.46 L16.18 10.64 L13.81 12.59 L14.59 15.56 L12.00 13.90 L9.41 15.56 L10.19 12.59 L7.82 10.64 L10.88 10.46 Z"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SiteLayout() {
  const [headerQuery, setHeaderQuery] = useState('')
  const [menu, setMenu] = useState({ open: false, key: '' })
  const [accountMenu, setAccountMenu] = useState({ open: false, key: '' })
  const [pendingModalOpen, setPendingModalOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const accountRef = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const currentPath = `${location.pathname}${location.search}`

  const mobileMenuOpen = menu.open && menu.key === location.key
  const setMobileMenuOpen = (open: boolean | ((prev: boolean) => boolean)) => {
    setMenu((prev) => {
      const nextOpen = typeof open === 'function' ? open(prev.open && prev.key === location.key) : open
      return { open: nextOpen, key: location.key }
    })
  }

  const accountOpen = accountMenu.open && accountMenu.key === location.key
  const setAccountOpen = (open: boolean | ((prev: boolean) => boolean)) => {
    setAccountMenu((prev) => {
      const nextOpen = typeof open === 'function' ? open(prev.open && prev.key === location.key) : open
      return { open: nextOpen, key: location.key }
    })
  }

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenu({ open: false, key: location.key })
        menuButtonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileMenuOpen, location.key])

  // Tutup dropdown Akun saat klik di luar atau tekan Escape
  useEffect(() => {
    if (!accountOpen) return
    const closeAccountMenu = () => setAccountMenu((prev) => ({ ...prev, open: false }))
    const onPointerDown = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        closeAccountMenu()
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeAccountMenu()
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [accountOpen])

  const organizerActive = isOrganizerActive(user)
  const organizerPending = isOrganizerPending(user)
  const canOpenWorkspace = Boolean(
    user &&
      (organizerActive ||
        (user.role !== 'CUSTOMER' && user.role !== 'EVENT_ORGANIZER')),
  )
  const needsOrganizerApplication = user?.role === 'EVENT_ORGANIZER' && !user.organizer
  const workspaceLabel = needsOrganizerApplication
    ? 'Lanjutkan Pengajuan'
    : user?.role === 'GATE_OFFICER'
      ? 'Dashboard'
      : 'Buat Event'
  const accountRoleLabel =
    user?.role === 'EVENT_ORGANIZER'
      ? 'Event Organizer'
      : organizerPending || user?.role === 'CUSTOMER'
        ? 'Customer'
        : user
          ? staffRoleTitles[user.role] ?? 'Staff'
          : 'Customer'

  const onHeaderSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = headerQuery.trim()
    navigate(trimmed ? `/events?q=${encodeURIComponent(trimmed)}` : '/events')
  }

  const closeAccountMenu = () => {
    setAccountOpen(false)
    setMobileMenuOpen(false)
  }

  const openPendingModal = () => {
    setAccountOpen(false)
    setMobileMenuOpen(false)
    setPendingModalOpen(true)
  }

  const handleSignOut = async () => {
    closeAccountMenu()
    try {
      await signOut()
    } catch {
      // Sesi lokal tetap dibersihkan oleh signOut
    }
    navigate('/')
  }

  const organizerCard = organizerActive ? (
    <div className="lk-account-card lk-account-card-active">
      <Link to="/workspace" onClick={closeAccountMenu}>
        <span className="lk-account-card-tag">Organizer [Aktif]</span>
        <strong>Buka Organizer Dashboard</strong>
      </Link>
      <p>
        Jika organisasi lama masih terhubung ke akun Customer, minta Superadmin memindahkan
        kepemilikannya ke akun Organizer terpisah.
      </p>
    </div>
  ) : organizerPending ? (
    <div className="lk-account-card lk-account-card-pending">
      <span className="lk-account-card-tag">Organizer • Menunggu verifikasi</span>
      <p>Cek email untuk kabar berikutnya.</p>
    </div>
  ) : user?.organizer ? (
    <div className="lk-account-card lk-account-card-pending">
      <span className="lk-account-card-tag">Organizer ditangguhkan</span>
      <p>Hubungi admin EventTixx untuk informasi lebih lanjut.</p>
    </div>
  ) : needsOrganizerApplication ? (
    <div className="lk-account-card">
      <p>Akun Event Organizer belum memiliki profil organisasi.</p>
      <Link to="/daftar-organizer" className="lk-account-card-link" onClick={closeAccountMenu}>
        Lanjutkan Pengajuan
      </Link>
    </div>
  ) : (
    <div className="lk-account-card">
      <p>Ingin menyelenggarakan konser?</p>
      <Link to="/daftar-organizer" className="lk-account-card-link" onClick={closeAccountMenu}>
        Daftar Menjadi Organizer →
      </Link>
    </div>
  )

  return (
    <div className="lk-app">
      <a className="skip-link" href="#main">
        Langsung ke konten
      </a>

      <header className="lk-header">
        <div className={`lk-header-container${user ? ' lk-header-authed' : ''}`}>
          <div className="lk-header-left">
            <Link to="/" className="lk-logo" aria-label="EventTixx beranda">
              <img src="/Logo.webp" alt="EventTixx" className="lk-logo-img" />
            </Link>

            {!user && (
              <nav className="lk-nav-desktop" aria-label="Kategori dan menu utama">
                <NavLink to="/" end className="lk-nav-link">
                  Beranda
                </NavLink>
                <NavLink to="/events" className="lk-nav-link">
                  Jelajahi Event
                </NavLink>
              </nav>
            )}
          </div>

          <div className="lk-header-center">
            <form className="lk-header-search" onSubmit={onHeaderSearch} role="search">
              <span className="lk-header-search-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="9" cy="9" r="6" />
                  <path d="m13.5 13.5 4 4" strokeLinecap="round" />
                </svg>
              </span>
              <input
                type="search"
                value={headerQuery}
                onChange={(e) => setHeaderQuery(e.target.value)}
                placeholder="Cari event, konser musik, atau kota..."
                aria-label="Cari event"
              />
            </form>

            {!user && (
              <NavLink to="/kerjasama" className="lk-header-partner">
                <PartnerBadgeIcon />
                <span>Kerjasama dengan Kami</span>
              </NavLink>
            )}
          </div>

          <div className="lk-header-right">
            {user ? (
              <>
                {organizerPending ? (
                  <button type="button" className="lk-nav-cta" onClick={openPendingModal}>
                    {workspaceLabel}
                  </button>
                ) : canOpenWorkspace ? (
                  <Link to="/workspace" className="lk-nav-cta">
                    {workspaceLabel}
                  </Link>
                ) : (
                  <Link
                    to={needsOrganizerApplication ? '/daftar-organizer' : '/kerjasama'}
                    className="lk-nav-cta"
                  >
                    {workspaceLabel}
                  </Link>
                )}

                <NavLink to="/events" className="lk-nav-action">
                  Jelajah Event
                </NavLink>

                <div className="lk-account" ref={accountRef}>
                  <button
                    type="button"
                    className="lk-account-btn lk-account-btn-user lk-account-btn-icon"
                    aria-label="Menu akun"
                    aria-expanded={accountOpen}
                    aria-controls="account-dropdown"
                    onClick={() => setAccountOpen((open) => !open)}
                  >
                    <UserIcon />
                  </button>

                  {accountOpen && (
                    <div id="account-dropdown" className="lk-account-dropdown lk-account-dropdown-user">
                      <div className="lk-account-head">
                        <strong>{user.name}</strong>
                        <span>{accountRoleLabel}</span>
                      </div>
                      <Link to="/profile" className="lk-account-row" onClick={closeAccountMenu}>
                        Profil Saya
                      </Link>
                      <Link to="/profile/tickets" className="lk-account-row" onClick={closeAccountMenu}>
                        Tiket Saya
                      </Link>
                      {organizerCard}
                      <button type="button" className="lk-account-signout" onClick={handleSignOut}>
                        Keluar
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="lk-account" ref={accountRef}>
                <button
                  type="button"
                  className="lk-account-btn"
                  aria-expanded={accountOpen}
                  aria-controls="account-dropdown"
                  onClick={() => setAccountOpen((open) => !open)}
                >
                  <UserIcon />
                  <span>Akun</span>
                </button>

                {accountOpen && (
                  <div id="account-dropdown" className="lk-account-dropdown">
                    <Link
                      to="/register"
                      className="lk-account-opt lk-account-opt-secondary"
                      title="Buat akun EventTixx"
                      onClick={closeAccountMenu}
                    >
                      Daftar
                    </Link>
                    <Link
                      to="/login"
                      state={{ from: currentPath }}
                      className="lk-account-opt lk-account-opt-primary"
                      onClick={closeAccountMenu}
                    >
                      Masuk
                    </Link>
                  </div>
                )}
              </div>
            )}

            <button
              ref={menuButtonRef}
              type="button"
              className="lk-menu-toggle"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-panel"
              aria-label={mobileMenuOpen ? 'Tutup navigasi' : 'Buka navigasi'}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                {mobileMenuOpen ? (
                  <path d="M6 18 18 6M6 6l12 12" strokeLinecap="round" />
                ) : (
                  <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div id="mobile-nav-panel" className="lk-mobile-panel">
            <nav className="lk-mobile-nav" aria-label="Navigasi seluler">
              {user ? (
                <>
                  {organizerPending ? (
                    <button type="button" className="lk-mobile-nav-link lk-mobile-nav-button" onClick={openPendingModal}>
                      {workspaceLabel}
                    </button>
                  ) : canOpenWorkspace ? (
                    <Link to="/workspace" className="lk-mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
                      {workspaceLabel}
                    </Link>
                  ) : (
                    <Link to="/kerjasama" className="lk-mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
                      {workspaceLabel}
                    </Link>
                  )}
                  <NavLink to="/events" className="lk-mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
                    Jelajah Event
                  </NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/" end className="lk-mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
                    Beranda
                  </NavLink>
                  <NavLink to="/events" className="lk-mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
                    Jelajahi Event
                  </NavLink>
                  <NavLink to="/kerjasama" className="lk-mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
                    Kerjasama dengan Kami
                  </NavLink>
                </>
              )}
            </nav>

            {user ? (
              <div className="lk-mobile-account">
                <div className="lk-account-head">
                  <strong>{user.name}</strong>
                  <span>{accountRoleLabel}</span>
                </div>
                <Link to="/profile" className="lk-account-opt lk-account-opt-secondary" onClick={() => setMobileMenuOpen(false)}>
                  Profil Saya
                </Link>
                <Link to="/profile/tickets" className="lk-account-opt lk-account-opt-secondary" onClick={() => setMobileMenuOpen(false)}>
                  Tiket Saya
                </Link>
                {organizerCard}
                <button type="button" className="lk-account-opt lk-account-signout-mobile" onClick={handleSignOut}>
                  Keluar
                </button>
              </div>
            ) : (
              <div className="lk-mobile-account">
                <Link to="/register" className="lk-account-opt lk-account-opt-secondary" onClick={() => setMobileMenuOpen(false)}>
                  Daftar
                </Link>
                <Link
                  to="/login"
                  state={{ from: currentPath }}
                  className="lk-account-opt lk-account-opt-primary"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Masuk
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>

      {pendingModalOpen && (
        <Modal
          titleId="pending-organizer-title"
          title="Pengajuan organizer sedang ditinjau admin"
          onClose={() => setPendingModalOpen(false)}
        >
          <p>
            Pengajuan organizer Anda sedang ditinjau admin. Kami akan mengabari lewat email setelah
            pengajuanmu diverifikasi.
          </p>
          <p>Selama menunggu, Anda tetap bisa membeli tiket event sebagai customer.</p>
          <div className="modal-actions">
            <button
              type="button"
              className="lk-account-opt lk-account-opt-primary"
              onClick={() => setPendingModalOpen(false)}
            >
              Mengerti
            </button>
          </div>
        </Modal>
      )}

      <footer className="lk-footer">
        <div className="lk-footer-container">
          <div className="lk-footer-main">
            <div className="lk-footer-col lk-footer-brand-col">
              <Link to="/" className="lk-logo lk-logo-footer" aria-label="EventTixx beranda">
                <img src="/Logo.webp" alt="EventTixx" className="lk-logo-img lk-logo-img-footer" />
              </Link>
              <p className="lk-footer-desc">
                Platform tiket event dan konser di Indonesia. Temukan acara favoritmu dan beli tiket langsung sebagai tamu tanpa hambatan login.
              </p>
            </div>

            <div className="lk-footer-col">
              <h4 className="lk-footer-heading">Jelajah</h4>
              <ul className="lk-footer-links">
                <li><Link to="/">Beranda</Link></li>
                <li><Link to="/events">Semua Event</Link></li>
                <li><Link to="/events?q=Jakarta">Event Jakarta</Link></li>
                <li><Link to="/events?q=Bandung">Event Bandung</Link></li>
                <li><Link to="/kerjasama">Kerjasama dengan Kami</Link></li>
              </ul>
            </div>

            <div className="lk-footer-col">
              <h4 className="lk-footer-heading">Bantuan & Info</h4>
              <ul className="lk-footer-links">
                <li><Link to="/#faq">Tanya Jawab Checkout Tamu</Link></li>
                <li><Link to="/events">Panduan Pembelian</Link></li>
                <li><Link to="/events">Cari event dan kota</Link></li>
              </ul>
            </div>

            <div className="lk-footer-col">
              <h4 className="lk-footer-heading">Metode Pembayaran</h4>
              <p className="lk-footer-payment-text">
                Mendukung QRIS, Virtual Account (BCA, Mandiri, BNI, BRI), Kartu Debit/Kredit, dan e-Wallet via Midtrans Snap.
              </p>
              <div className="lk-payment-badges" aria-hidden="true">
                <span className="lk-pay-pill">QRIS</span>
                <span className="lk-pay-pill">BCA</span>
                <span className="lk-pay-pill">Mandiri</span>
                <span className="lk-pay-pill">BNI</span>
                <span className="lk-pay-pill">BRI</span>
              </div>
            </div>
          </div>

          <div className="lk-footer-bottom">
            <p>&copy; 2026 EventTixx. Platform tiket event mudah dan terpercaya.</p>
            <p className="lk-footer-note">Guest checkout ready · Transaksi instan & aman</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
