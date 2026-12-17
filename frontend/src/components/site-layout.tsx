import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Modal } from './modal'
import { useAuth } from '../features/auth/auth-hook'
import { isOrganizerActive, isOrganizerPending } from '../features/auth/auth-session'
import { cn } from '../lib/cn'

const staffRoleTitles: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  EVENT_ORGANIZER: 'Event Organizer',
  GATE_OFFICER: 'Gate Officer',
}

const focusRing =
  'focus-visible:[outline:3px_solid_rgba(11,98,168,0.28)] focus-visible:outline-offset-2'

function UserIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="10" r="3" />
      <path d="M6.2 18.4c1.2-2.3 3.2-3.4 5.8-3.4s4.6 1.1 5.8 3.4" strokeLinecap="round" />
    </svg>
  )
}

function PartnerBadgeIcon() {
  return (
    <svg className="h-[21px] w-[21px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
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

const accountCardClass =
  'grid gap-1 rounded-md border border-brand-border bg-brand-light p-3 [&_p]:m-0 [&_p]:text-[12.5px] [&_p]:leading-[1.45] [&_p]:text-secondary'
const accountCardTagClass = 'text-[11px] font-bold tracking-[0.02em] text-brand-deep'
const accountCardLinkClass =
  'inline-flex min-h-8 items-center text-[13.5px] font-bold text-brand-navy hover:text-brand-deep hover:underline'
const accountOptBase =
  'flex min-h-[46px] w-full items-center justify-center rounded-[10px] px-4 text-center text-[14.5px] font-bold transition-colors duration-150'
const accountOptSecondary = cn(accountOptBase, 'bg-brand-light text-brand-deep hover:bg-[#d3e4f5]')
const accountOptPrimary = cn(accountOptBase, 'bg-brand-deep text-white hover:bg-brand-deep-hover')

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

  const organizerCard = (inMobile = false) => {
    const card = cn(accountCardClass, inMobile ? 'mt-0' : 'mt-1')
    return organizerActive ? (
    <div
      className={cn(
        card,
        'block transition-[background,border-color] duration-150 hover:border-brand-deep hover:bg-[#e2f1fe]',
      )}
    >
      <Link to="/workspace" onClick={closeAccountMenu}>
        <span className={accountCardTagClass}>Organizer [Aktif]</span>
        <strong className="mt-[2px] block text-[13.5px] font-bold text-brand-navy">
          Buka Organizer Dashboard
        </strong>
      </Link>
      <p>
        Jika organisasi lama masih terhubung ke akun Customer, minta Superadmin memindahkan
        kepemilikannya ke akun Organizer terpisah.
      </p>
    </div>
  ) : organizerPending ? (
    <div className={cn(card, 'border-[#f0dfb8] bg-[#fff8e8]')}>
      <span className="text-[11px] font-bold tracking-[0.02em] text-[#8d5c08]">
        Organizer • Menunggu verifikasi
      </span>
      <p>Cek email untuk kabar berikutnya.</p>
    </div>
  ) : user?.organizer ? (
    <div className={cn(card, 'border-[#f0dfb8] bg-[#fff8e8]')}>
      <span className="text-[11px] font-bold tracking-[0.02em] text-[#8d5c08]">Organizer ditangguhkan</span>
      <p>Hubungi admin EventTixx untuk informasi lebih lanjut.</p>
    </div>
  ) : needsOrganizerApplication ? (
    <div className={card}>
      <p>Akun Event Organizer belum memiliki profil organisasi.</p>
      <Link to="/daftar-organizer" className={accountCardLinkClass} onClick={closeAccountMenu}>
        Lanjutkan Pengajuan
      </Link>
    </div>
  ) : (
    <div className={card}>
      <p>Ingin menyelenggarakan konser?</p>
      <Link to="/daftar-organizer" className={accountCardLinkClass} onClick={closeAccountMenu}>
        Daftar Menjadi Organizer →
      </Link>
    </div>
  )
  }

  return (
    <div className="flex min-h-screen flex-col [--lk-banner-max-width:1800px] [--lk-max-width:1320px]">
      <a className="skip-link" href="#main">
        Langsung ke konten
      </a>

      <header className="sticky top-0 z-[100] border-b border-line-light bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
        <div
          className={cn(
            'mx-auto flex max-w-[var(--lk-max-width)] items-center justify-between gap-5 px-5 py-3 [@media(max-width:900px)]:flex-wrap [@media(max-width:900px)]:gap-y-3 [@media(max-width:900px)]:px-4 [@media(max-width:900px)]:pt-3 [@media(max-width:900px)]:pb-[14px]',
          )}
        >
          <div
            className={cn(
              'flex items-center gap-7 [@media(max-width:1080px)]:gap-4 [@media(max-width:900px)]:order-1 [@media(max-width:900px)]:flex-1',
              user && '[@media(min-width:901px)]:flex-[1_1_0]',
            )}
          >
            <Link to="/" className="inline-flex items-center" aria-label="EventTixx beranda">
              <img
                src="/Logo.webp"
                alt="EventTixx"
                className="block h-8 w-auto max-w-[150px] object-contain"
              />
            </Link>

            {!user && (
              <nav
                className="flex items-center gap-5 [@media(max-width:1080px)]:gap-3 [@media(max-width:900px)]:hidden"
                aria-label="Kategori dan menu utama"
              >
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    cn(
                      'rounded-sm px-1 py-[6px] text-[14.5px] font-semibold text-secondary transition-colors duration-150 hover:text-brand-navy [@media(max-width:1080px)]:text-[13.5px]',
                      isActive && 'text-brand-navy',
                    )
                  }
                >
                  Beranda
                </NavLink>
                <NavLink
                  to="/events"
                  className={({ isActive }) =>
                    cn(
                      'rounded-sm px-1 py-[6px] text-[14.5px] font-semibold text-secondary transition-colors duration-150 hover:text-brand-navy [@media(max-width:1080px)]:text-[13.5px]',
                      isActive && 'text-brand-navy',
                    )
                  }
                >
                  Jelajahi Event
                </NavLink>
              </nav>
            )}
          </div>

          <div
            className={cn(
              'flex min-w-0 flex-1 items-center gap-[10px] [@media(max-width:900px)]:order-3 [@media(max-width:900px)]:max-w-none [@media(max-width:900px)]:flex-[1_1_100%]',
              user &&
                '[@media(min-width:901px)]:[flex:0_1_560px] [@media(min-width:901px)_and_(max-width:1180px)]:flex-[0_1_340px] [@media(min-width:901px)_and_(max-width:980px)]:flex-[0_1_260px]',
            )}
          >
            <form
              className="relative flex min-w-0 max-w-[560px] flex-1 items-center [@media(max-width:900px)]:max-w-none [@media(max-width:900px)]:flex-[1_1_100%]"
              onSubmit={onHeaderSearch}
              role="search"
            >
              <span
                className="pointer-events-none absolute left-[14px] flex items-center text-subtle [@media(max-width:900px)]:right-4 [@media(max-width:900px)]:left-auto"
                aria-hidden="true"
              >
                <svg
                  className="h-[17px] w-[17px] [@media(max-width:900px)]:h-5 [@media(max-width:900px)]:w-5"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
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
                className="h-[42px] w-full rounded-sm border border-transparent bg-[#f3f5f8] pr-4 pl-[42px] text-sm text-primary outline-none transition-all duration-200 placeholder:text-subtle focus:border-brand-deep focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)] [@media(max-width:900px)]:h-[46px] [@media(max-width:900px)]:pr-12 [@media(max-width:900px)]:pl-4"
              />
            </form>

            {!user && (
              <NavLink
                to="/kerjasama"
                className={({ isActive }) =>
                  cn(
                    'inline-flex min-h-11 flex-none items-center gap-2 rounded-[10px] px-[14px] text-sm font-bold whitespace-nowrap text-brand-navy transition-colors duration-150 hover:bg-[#e9f1fb] focus-visible:[outline:3px_solid_rgba(11,98,168,0.28)] focus-visible:outline-offset-2 [@media(max-width:900px)]:hidden',
                    isActive && 'bg-[#e9f1fb] text-brand-navy',
                  )
                }
              >
                <PartnerBadgeIcon />
                <span>Kerjasama dengan Kami</span>
              </NavLink>
            )}
          </div>

          <div
            className={cn(
              'flex items-center gap-3 [@media(max-width:900px)]:order-2 [@media(max-width:900px)]:ml-auto',
              user && '[@media(min-width:901px)]:flex-[1_1_0] [@media(min-width:901px)]:justify-end',
            )}
          >
            {user ? (
              <>
                {organizerPending ? (
                  <button
                    type="button"
                    className={cn(
                      'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border-0 bg-transparent px-[10px] text-sm font-bold whitespace-nowrap text-brand-navy transition-colors duration-150 hover:bg-brand-light hover:text-brand-deep',
                      focusRing,
                    )}
                    onClick={openPendingModal}
                  >
                    {workspaceLabel}
                  </button>
                ) : canOpenWorkspace ? (
                  <Link
                    to="/workspace"
                    className={cn(
                      'inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border-0 bg-transparent px-[10px] text-sm font-bold whitespace-nowrap text-brand-navy transition-colors duration-150 hover:bg-brand-light hover:text-brand-deep',
                      focusRing,
                    )}
                  >
                    {workspaceLabel}
                  </Link>
                ) : (
                  <Link
                    to={needsOrganizerApplication ? '/daftar-organizer' : '/kerjasama'}
                    className={cn(
                      'inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border-0 bg-transparent px-[10px] text-sm font-bold whitespace-nowrap text-brand-navy transition-colors duration-150 hover:bg-brand-light hover:text-brand-deep',
                      focusRing,
                    )}
                  >
                    {workspaceLabel}
                  </Link>
                )}

                <NavLink
                  to="/events"
                  className={({ isActive }) =>
                    cn(
                      'inline-flex min-h-11 items-center gap-2 rounded-sm px-[10px] text-sm font-bold whitespace-nowrap text-brand-navy transition-colors duration-150 hover:bg-brand-light hover:text-brand-deep [@media(max-width:900px)]:hidden',
                      focusRing,
                      isActive && 'bg-brand-light text-brand-deep',
                    )
                  }
                >
                  Jelajah Event
                </NavLink>

                <div className="relative [@media(max-width:900px)]:hidden" ref={accountRef}>
                  <button
                    type="button"
                    className={cn(
                      'inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-brand-navy p-0 text-white transition-[background,transform] duration-150 hover:bg-brand-navy-hover active:translate-y-px',
                    )}
                    aria-label="Menu akun"
                    aria-expanded={accountOpen}
                    aria-controls="account-dropdown"
                    onClick={() => setAccountOpen((open) => !open)}
                  >
                    <UserIcon />
                  </button>

                  {accountOpen && (
                    <div
                      id="account-dropdown"
                      className="absolute top-[calc(100%+10px)] right-0 z-[120] flex w-[300px] flex-col gap-[6px] rounded-lg border border-line-light bg-white p-[14px] shadow-[0_12px_32px_rgba(16,24,40,0.18)] animate-[lk-account-pop_0.15s_ease]"
                    >
                      <div className="grid gap-[2px] border-b border-line-light px-1 pt-1 pb-[10px]">
                        <strong className="truncate text-sm font-[650] text-brand-navy">{user.name}</strong>
                        <span className="text-xs text-subtle [overflow-wrap:anywhere]">{accountRoleLabel}</span>
                      </div>
                      <Link
                        to="/profile"
                        className={cn(
                          'flex min-h-11 items-center rounded-sm px-[10px] text-sm font-[550] text-secondary transition-colors duration-150 hover:bg-[#f1f5f9] hover:text-brand-navy',
                          focusRing,
                        )}
                        onClick={closeAccountMenu}
                      >
                        Profil Saya
                      </Link>
                      <Link
                        to="/profile/tickets"
                        className={cn(
                          'flex min-h-11 items-center rounded-sm px-[10px] text-sm font-[550] text-secondary transition-colors duration-150 hover:bg-[#f1f5f9] hover:text-brand-navy',
                          focusRing,
                        )}
                        onClick={closeAccountMenu}
                      >
                        Tiket Saya
                      </Link>
                      {organizerCard()}
                      <button
                        type="button"
                        className={cn(
                          'mt-[2px] flex min-h-11 w-full cursor-pointer items-center justify-center rounded-[10px] border border-line bg-white px-[14px] text-sm font-[650] text-[#8f302a] transition-[background,border-color] duration-150 hover:border-[#e8c9c7] hover:bg-[#fff8f7]',
                          focusRing,
                        )}
                        onClick={handleSignOut}
                      >
                        Keluar
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="relative [@media(max-width:900px)]:hidden" ref={accountRef}>
                <button
                  type="button"
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-0 bg-brand-navy px-[18px] pl-[14px] text-sm font-bold text-white transition-[background,transform] duration-150 hover:bg-brand-navy-hover active:translate-y-px"
                  aria-expanded={accountOpen}
                  aria-controls="account-dropdown"
                  onClick={() => setAccountOpen((open) => !open)}
                >
                  <UserIcon />
                  <span>Akun</span>
                </button>

                {accountOpen && (
                  <div
                    id="account-dropdown"
                    className="absolute top-[calc(100%+10px)] right-0 z-[120] flex w-[260px] flex-col gap-[10px] rounded-lg border border-line-light bg-white p-4 shadow-[0_12px_32px_rgba(16,24,40,0.18)] animate-[lk-account-pop_0.15s_ease]"
                  >
                    <Link
                      to="/register"
                      className={cn(accountOptSecondary, focusRing)}
                      title="Buat akun EventTixx"
                      onClick={closeAccountMenu}
                    >
                      Daftar
                    </Link>
                    <Link
                      to="/login"
                      state={{ from: currentPath }}
                      className={cn(accountOptPrimary, focusRing)}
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
              className="hidden h-11 w-11 cursor-pointer items-center justify-center rounded-none border-0 bg-transparent p-0 text-brand-navy [@media(max-width:900px)]:flex"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-panel"
              aria-label={mobileMenuOpen ? 'Tutup navigasi' : 'Buka navigasi'}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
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
          <div
            id="mobile-nav-panel"
            className="hidden border-t border-line-light bg-white px-5 pt-4 pb-6 [@media(max-width:900px)]:block"
          >
            <nav className="flex flex-col gap-[6px]" aria-label="Navigasi seluler">
              {user ? (
                <>
                  {organizerPending ? (
                    <button
                      type="button"
                      className="flex min-h-11 w-full cursor-pointer items-center border-0 border-b border-line-light bg-transparent px-1 py-[10px] text-left text-[15px] font-semibold text-primary"
                      onClick={openPendingModal}
                    >
                      {workspaceLabel}
                    </button>
                  ) : canOpenWorkspace ? (
                    <Link
                      to="/workspace"
                      className="flex min-h-11 items-center border-b border-line-light px-1 py-[10px] text-[15px] font-semibold text-primary"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {workspaceLabel}
                    </Link>
                  ) : (
                    <Link
                      to="/kerjasama"
                      className="flex min-h-11 items-center border-b border-line-light px-1 py-[10px] text-[15px] font-semibold text-primary"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {workspaceLabel}
                    </Link>
                  )}
                  <NavLink
                    to="/events"
                    className="flex min-h-11 items-center border-b border-line-light px-1 py-[10px] text-[15px] font-semibold text-primary"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Jelajah Event
                  </NavLink>
                </>
              ) : (
                <>
                  <NavLink
                    to="/"
                    end
                    className="flex min-h-11 items-center border-b border-line-light px-1 py-[10px] text-[15px] font-semibold text-primary"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Beranda
                  </NavLink>
                  <NavLink
                    to="/events"
                    className="flex min-h-11 items-center border-b border-line-light px-1 py-[10px] text-[15px] font-semibold text-primary"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Jelajahi Event
                  </NavLink>
                  <NavLink
                    to="/kerjasama"
                    className="flex min-h-11 items-center border-b border-line-light px-1 py-[10px] text-[15px] font-semibold text-primary"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Kerjasama dengan Kami
                  </NavLink>
                </>
              )}
            </nav>

            {user ? (
              <div className="mt-4 flex flex-col gap-[10px]">
                <div className="grid gap-[2px] border-b border-line-light px-[2px] pt-0 pb-2">
                  <strong className="truncate text-sm font-[650] text-brand-navy">{user.name}</strong>
                  <span className="text-xs text-subtle [overflow-wrap:anywhere]">{accountRoleLabel}</span>
                </div>
                <Link
                  to="/profile"
                  className={cn(accountOptSecondary, 'mt-0')}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Profil Saya
                </Link>
                <Link
                  to="/profile/tickets"
                  className={cn(accountOptSecondary, 'mt-0')}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Tiket Saya
                </Link>
                {organizerCard(true)}
                <button
                  type="button"
                  className={cn(
                    accountOptBase,
                    'border border-[#e8c9c7] text-[#8f302a] hover:bg-[#fff8f7]',
                  )}
                  onClick={handleSignOut}
                >
                  Keluar
                </button>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-[10px]">
                <Link
                  to="/register"
                  className={accountOptSecondary}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Daftar
                </Link>
                <Link
                  to="/login"
                  state={{ from: currentPath }}
                  className={accountOptPrimary}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Masuk
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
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
          <div className="mt-[18px] flex justify-end">
            <button
              type="button"
              className={cn(accountOptPrimary, focusRing)}
              onClick={() => setPendingModalOpen(false)}
            >
              Mengerti
            </button>
          </div>
        </Modal>
      )}

      <footer className="mt-auto border-t border-line-light bg-white pt-12 pb-6">
        <div className="mx-auto max-w-[var(--lk-max-width)] px-5">
          <div className="grid grid-cols-[1.6fr_1fr_1fr_1.4fr] gap-10 border-b border-line-light pb-9 [@media(max-width:900px)]:grid-cols-2 [@media(max-width:900px)]:gap-8 [@media(max-width:560px)]:grid-cols-1 [@media(max-width:560px)]:gap-7">
            <div>
              <Link to="/" className="inline-flex items-center" aria-label="EventTixx beranda">
                <img
                  src="/Logo.webp"
                  alt="EventTixx"
                  className="block h-[30px] w-auto max-w-[150px] object-contain"
                />
              </Link>
              <p className="mt-[14px] mb-0 max-w-[320px] text-[13.5px] leading-[1.6] text-secondary">
                Platform tiket event dan konser di Indonesia. Temukan acara favoritmu dan beli tiket langsung sebagai tamu tanpa hambatan login.
              </p>
            </div>

            <div>
              <h4 className="m-0 mb-4 text-sm font-bold tracking-[0.04em] text-brand-navy uppercase">Jelajah</h4>
              <ul className="m-0 flex list-none flex-col gap-[10px] p-0">
                <li><Link to="/" className="text-[13.5px] text-secondary transition-colors duration-150 hover:text-brand-deep">Beranda</Link></li>
                <li><Link to="/events" className="text-[13.5px] text-secondary transition-colors duration-150 hover:text-brand-deep">Semua Event</Link></li>
                <li><Link to="/events?q=Jakarta" className="text-[13.5px] text-secondary transition-colors duration-150 hover:text-brand-deep">Event Jakarta</Link></li>
                <li><Link to="/events?q=Bandung" className="text-[13.5px] text-secondary transition-colors duration-150 hover:text-brand-deep">Event Bandung</Link></li>
                <li><Link to="/kerjasama" className="text-[13.5px] text-secondary transition-colors duration-150 hover:text-brand-deep">Kerjasama dengan Kami</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="m-0 mb-4 text-sm font-bold tracking-[0.04em] text-brand-navy uppercase">Bantuan & Info</h4>
              <ul className="m-0 flex list-none flex-col gap-[10px] p-0">
                <li><Link to="/#faq" className="text-[13.5px] text-secondary transition-colors duration-150 hover:text-brand-deep">Tanya Jawab Checkout Tamu</Link></li>
                <li><Link to="/events" className="text-[13.5px] text-secondary transition-colors duration-150 hover:text-brand-deep">Panduan Pembelian</Link></li>
                <li><Link to="/events" className="text-[13.5px] text-secondary transition-colors duration-150 hover:text-brand-deep">Cari event dan kota</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="m-0 mb-4 text-sm font-bold tracking-[0.04em] text-brand-navy uppercase">Metode Pembayaran</h4>
              <p className="m-0 mb-3 text-[13px] leading-[1.5] text-subtle">
                Mendukung QRIS, Virtual Account (BCA, Mandiri, BNI, BRI), Kartu Debit/Kredit, dan e-Wallet via Midtrans Snap.
              </p>
              <div className="flex flex-wrap gap-[6px]" aria-hidden="true">
                {['QRIS', 'BCA', 'Mandiri', 'BNI', 'BRI'].map((label) => (
                  <span
                    key={label}
                    className="rounded border border-line-light bg-page px-[10px] py-1 text-[11px] font-bold text-brand-navy"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-5 text-[12.5px] text-subtle">
            <p className="m-0">&copy; 2026 EventTixx. Platform tiket event mudah dan terpercaya.</p>
            <p className="m-0 font-medium text-brand-deep">Guest checkout ready · Transaksi instan & aman</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
