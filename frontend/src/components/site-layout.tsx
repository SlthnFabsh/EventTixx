import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/auth-hook'

export function SiteLayout() {
  const [headerQuery, setHeaderQuery] = useState('')
  const [menu, setMenu] = useState({ open: false, path: '' })
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const currentPath = `${location.pathname}${location.search}`

  const mobileMenuOpen = menu.open && menu.path === location.pathname
  const setMobileMenuOpen = (open: boolean | ((prev: boolean) => boolean)) => {
    setMenu((prev) => {
      const nextOpen = typeof open === 'function' ? open(prev.open && prev.path === location.pathname) : open
      return { open: nextOpen, path: location.pathname }
    })
  }

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenu({ open: false, path: location.pathname })
        menuButtonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileMenuOpen, location.pathname])

  if (user && user.role !== 'CUSTOMER') {
    return <Navigate to="/workspace" replace />
  }

  const onHeaderSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = headerQuery.trim()
    navigate(trimmed ? `/events?q=${encodeURIComponent(trimmed)}` : '/events')
  }

  return (
    <div className="lk-app">
      <a className="skip-link" href="#main">
        Langsung ke konten
      </a>

      <header className="lk-header">
        <div className="lk-header-container">
          <div className="lk-header-left">
            <Link to="/" className="lk-logo" aria-label="EventTixx beranda">
              <img src="/Logo.webp" alt="EventTixx" className="lk-logo-img" />
            </Link>

            <nav className="lk-nav-desktop" aria-label="Kategori dan menu utama">
              <NavLink to="/" end className="lk-nav-link">
                Beranda
              </NavLink>
              <NavLink to="/events" className="lk-nav-link">
                Jelajahi Event
              </NavLink>
            </nav>
          </div>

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

          <div className="lk-header-right">
            {user ? (
              <Link to="/profile" className="lk-profile-pill">Profil</Link>
            ) : (
              <>
                <Link to="/register" className="lk-register-pill" title="Buat akun customer EventTixx">
                  Daftar
                </Link>
                <Link to="/login" state={{ from: currentPath }} className="lk-login-link">Masuk</Link>
              </>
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
            <form className="lk-mobile-search" onSubmit={onHeaderSearch} role="search">
              <input
                type="search"
                value={headerQuery}
                onChange={(e) => setHeaderQuery(e.target.value)}
                placeholder="Cari event atau kota..."
                aria-label="Cari event"
              />
              <button type="submit" className="lk-mobile-search-btn">
                Cari
              </button>
            </form>
            <nav className="lk-mobile-nav" aria-label="Navigasi seluler">
              <NavLink to="/" end className="lk-mobile-nav-link">
                Beranda
              </NavLink>
              <NavLink to="/events" className="lk-mobile-nav-link">
                Jelajahi Event
              </NavLink>
              {user ? (
                <NavLink to="/profile" className="lk-mobile-nav-link">
                  Profil
                </NavLink>
              ) : (
                <NavLink to="/register" className="lk-mobile-nav-link">
                  Daftar
                </NavLink>
              )}
            </nav>
            <div className="lk-mobile-guest-tip">
              <strong>{user ? `Halo, ${user.name}` : 'Guest Checkout Aktif'}</strong>
              <p>
                {user
                  ? 'Lihat tiket dan kelola akunmu dari menu Profil.'
                  : 'Pilih tiket dan langsung bayar tanpa wajib register.'}
              </p>
            </div>
          </div>
        )}
      </header>

      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>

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
