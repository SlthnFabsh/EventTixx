import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/auth-hook'
import { hasPermission } from '../features/auth/auth-session'

const roleTitles: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  EVENT_ORGANIZER: 'Event Organizer',
  GATE_OFFICER: 'Gate Officer',
}

type NavItem = { label: string; href: string; permissions?: string[]; group?: string }

const navigation: Record<string, NavItem[]> = {
  SUPER_ADMIN: [
    { group: 'Operasional', label: 'Dashboard', href: '/workspace', permissions: ['report.view_all'] },
    { label: 'User Management', href: '/workspace/users', permissions: ['user.manage'] },
    { label: 'Event Management', href: '/workspace/events', permissions: ['event.approve'] },
    { label: 'Verifikasi Organizer', href: '/workspace/admin/organizers', permissions: ['organizer.view_all'] },
    { group: 'Keuangan', label: 'Transaction', href: '/workspace/transactions', permissions: ['order.view_all'] },
    { label: 'Payment Management', href: '/workspace/payments', permissions: ['order.view_all'] },
    { label: 'Settlement', href: '/workspace/settlements', permissions: ['payout.approve'] },
    { label: 'Refund Management', href: '/workspace/refunds', permissions: ['refund.approve'] },
    { label: 'Platform Fee', href: '/workspace/platform-fee', permissions: ['commission.manage'] },
    { label: 'Aktivasi Event', href: '/workspace/event-activation', permissions: ['report.view_all'] },
    { label: 'Reports', href: '/workspace/reports', permissions: ['report.view_all'] },
    { group: 'Sistem', label: 'Settings', href: '/workspace/settings', permissions: ['report.view_all'] },
    { label: 'Audit Logs', href: '/workspace/audit-logs', permissions: ['audit_log.view'] },
  ],
  EVENT_ORGANIZER: [
    { group: 'Operasional', label: 'Dashboard', href: '/workspace', permissions: ['event.create'] },
    { label: 'My Events', href: '/workspace/my-events', permissions: ['event.create'] },
    { label: 'Create Event', href: '/workspace/my-events?create=1', permissions: ['event.create'] },
    { label: 'Customer Orders', href: '/workspace/customer-orders', permissions: ['order.view_event'] },
    { label: 'Attendee List', href: '/workspace/attendees', permissions: ['order.view_event'] },
    { label: 'Gate Management', href: '/workspace/gate-management', permissions: ['event.update'] },
    { group: 'Keuangan', label: 'Sales Reports', href: '/workspace/sales-reports', permissions: ['report.view_event'] },
    { label: 'Financial Reports', href: '/workspace/financial-reports', permissions: ['finance.view_own'] },
    { label: 'Settlement', href: '/workspace/settlement', permissions: ['finance.view_own'] },
    { group: 'Akun', label: 'Profile', href: '/workspace/organizer', permissions: ['organizer.manage'] },
    { label: 'Rekening pencairan', href: '/workspace/bank-accounts', permissions: ['bank_account.manage'] },
    { label: 'Anggota', href: '/workspace/members', permissions: ['organizer.manage'] },
    { label: 'Keamanan', href: '/workspace/keamanan' },
  ],
  GATE_OFFICER: [
    { group: 'Operasional', label: 'Pemeriksaan tiket', href: '/workspace#gate', permissions: ['ticket.scan'] },
  ],
}

const legacyAliasTargets: Record<string, string> = {
  '/workspace/admin/events': '/workspace/events',
  '/workspace/admin/payouts': '/workspace/settlements',
  '/workspace/admin/refunds': '/workspace/refunds',
}

const legacyPageTitles: Record<string, string> = {
  '/workspace/admin/events': 'Event Management',
  '/workspace/admin/payouts': 'Settlement',
  '/workspace/admin/refunds': 'Refund Management',
  '/workspace/admin/organizers': 'Verifikasi Organizer',
  '/workspace/keamanan': 'Keamanan',
  '/workspace/organizer': 'Profil Organizer',
  '/workspace/my-events': 'My Events',
  '/workspace/customer-orders': 'Customer Orders',
  '/workspace/attendees': 'Attendee List',
  '/workspace/gate-management': 'Gate Management',
  '/workspace/sales-reports': 'Sales Reports',
  '/workspace/financial-reports': 'Financial Reports',
  '/workspace/settlement': 'Settlement',
  '/workspace/bank-accounts': 'Rekening Pencairan',
  '/workspace/members': 'Anggota Organizer',
}

const normalizeActivePath = (pathname: string) => legacyAliasTargets[pathname] ?? pathname

const isNavItemActive = (href: string, pathname: string, hash: string) => {
  const [rawHref, anchor] = href.split('#')
  const rawPath = rawHref.split('?')[0]
  const path = normalizeActivePath(rawPath)
  const currentPath = normalizeActivePath(pathname)
  if (anchor) {
    if (currentPath !== path) return false
    if (anchor === 'gate') return hash === '' || hash === '#gate'
    return hash === `#${anchor}`
  }
  if (path === '/workspace') {
    return currentPath === '/workspace' && (hash === '' || hash === '#overview')
  }
  return currentPath === path || currentPath.startsWith(`${path}/`)
}

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')

export function StaffWorkspaceLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const menuToggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!location.hash) return
    const targetId = location.hash.slice(1)
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [location.pathname, location.hash, location.key])

  useEffect(() => {
    setSidebarOpen(false)
    setProfileOpen(false)
  }, [location.pathname, location.hash])

  useEffect(() => {
    if (!profileOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [profileOpen])

  useEffect(() => {
    if (!sidebarOpen) return
    const sidebar = sidebarRef.current
    const toggle = menuToggleRef.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const getFocusable = () =>
      Array.from(
        sidebar?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [],
      ).filter((element) => element.offsetParent !== null)

    const focusTimer = window.setTimeout(() => {
      getFocusable()[0]?.focus()
    }, 30)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setSidebarOpen(false)
        toggle?.focus()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = getFocusable()
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [sidebarOpen])

  if (!user) {
    return <Navigate to="/login" state={{ from: '/workspace' }} replace />
  }
  if (user.role === 'CUSTOMER') {
    return <Navigate to="/" replace />
  }
  if (
    user.role === 'EVENT_ORGANIZER' &&
    (!user.organizer || user.organizer.status !== 'VERIFIED')
  ) {
    return <Navigate to="/daftar-organizer" replace />
  }

  const links = (navigation[user.role] ?? []).filter((item) =>
    !item.permissions || item.permissions.every((permission) => hasPermission(user, permission)),
  )
  const roleTitle = roleTitles[user.role] ?? 'Staff'
  const canOpenOrganizerProfile = Boolean(user.organizer) || hasPermission(user, 'organizer.manage')
  const activeNavItem = links.find((item) =>
    isNavItemActive(item.href, location.pathname, location.hash),
  )
  const topbarContext =
    user.role === 'SUPER_ADMIN'
      ? legacyPageTitles[location.pathname] ?? activeNavItem?.label ?? 'Workspace'
      : user.organizer?.name ?? roleTitle

  const handleSignOut = async () => {
    setProfileOpen(false)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      navigate('/login', {
        replace: true,
        state: { message: 'Sesi lokal sudah ditutup, tetapi server gagal mencatat logout.' },
      })
    }
  }

  const closeSidebar = () => setSidebarOpen(false)
  const closeProfile = () => setProfileOpen(false)

  return (
    <div className="workspace-app">
      {/* Backdrop for mobile drawer */}
      {sidebarOpen ? (
        <div className="workspace-backdrop" onClick={closeSidebar} aria-hidden="true" />
      ) : null}

      <div className="workspace-shell">
        {/* Left Sidebar */}
        <aside
          id="workspace-sidebar"
          ref={sidebarRef}
          className={`workspace-sidebar ${sidebarOpen ? 'is-open' : ''}`}
          aria-label={`Navigasi ${roleTitle}`}
        >
          <div className="workspace-sidebar-head">
            <Link
              to="/workspace"
              className="workspace-brand"
              aria-label="EventTixx workspace"
              onClick={closeSidebar}
            >
              <img src="/Logo.webp" alt="EventTixx" className="workspace-brand-logo" />
            </Link>
          </div>

          <div className="workspace-sidebar-account">
            <div className="workspace-account-badge">
              <span className="workspace-role-pill">{roleTitle}</span>
              <span className="workspace-account-name">{user.name}</span>
              <span className="workspace-account-email">{user.email}</span>
            </div>
          </div>

          <nav className="workspace-nav" aria-label={`Menu ${roleTitle}`}>
            {links.map((item, index) => {
              const groupLabel = item.group && item.group !== links[index - 1]?.group ? item.group : ''
              const active = isNavItemActive(item.href, location.pathname, location.hash)
              return (
                <Fragment key={item.href}>
                  {groupLabel && <div className="workspace-nav-label">{groupLabel}</div>}
                  <Link
                    to={item.href}
                    className={`workspace-nav-link ${active ? 'is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={closeSidebar}
                  >
                    {item.label}
                  </Link>
                </Fragment>
              )
            })}
          </nav>

          <div className="workspace-sidebar-foot">
            <button type="button" className="workspace-signout" onClick={handleSignOut}>
              Keluar
            </button>
          </div>
        </aside>

        {/* Topbar + Main Content Pane */}
        <div className="workspace-main">
          <header className="workspace-topbar">
            <div className="workspace-topbar-left">
              <button
                ref={menuToggleRef}
                type="button"
                className="workspace-menu-toggle"
                aria-label={sidebarOpen ? 'Tutup navigasi' : 'Buka navigasi'}
                aria-expanded={sidebarOpen}
                aria-controls="workspace-sidebar"
                onClick={() => setSidebarOpen((prev) => !prev)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {sidebarOpen ? (
                    <>
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </>
                  ) : (
                    <>
                      <line x1="3" y1="12" x2="21" y2="12" />
                      <line x1="3" y1="6" x2="21" y2="6" />
                      <line x1="3" y1="18" x2="21" y2="18" />
                    </>
                  )}
                </svg>
              </button>
              <Link to="/workspace" className="workspace-brand workspace-topbar-brand" aria-label="EventTixx workspace">
                <img src="/Logo.webp" alt="EventTixx" className="workspace-brand-logo" />
              </Link>
              <span className="workspace-topbar-context">{topbarContext}</span>
            </div>

            <div className="workspace-profile" ref={profileRef}>
              <button
                type="button"
                className="workspace-profile-btn"
                aria-label={`Menu profil ${user.name}`}
                aria-expanded={profileOpen}
                aria-controls="workspace-profile-menu"
                onClick={() => setProfileOpen((open) => !open)}
              >
                <span className="workspace-profile-avatar" aria-hidden="true">
                  {getInitials(user.name)}
                </span>
                <span className="workspace-profile-meta">
                  <strong>{user.name}</strong>
                  <small>{roleTitle}</small>
                </span>
                <svg className="workspace-profile-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {profileOpen && (
                <div id="workspace-profile-menu" className="workspace-profile-menu">
                  <div className="workspace-profile-menu-head">
                    <strong>{user.name}</strong>
                    <span>{user.email}</span>
                  </div>
                  {canOpenOrganizerProfile && (
                    <Link to="/workspace/organizer" className="workspace-profile-item" onClick={closeProfile}>
                      Profil organizer
                    </Link>
                  )}
                  <Link to="/workspace/keamanan" className="workspace-profile-item" onClick={closeProfile}>
                    Keamanan
                  </Link>
                  <Link to="/" className="workspace-profile-item" onClick={closeProfile}>
                    Masuk ke halaman customer
                  </Link>
                  <button type="button" className="workspace-profile-signout" onClick={handleSignOut}>
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </header>

          <main className="workspace-content">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
