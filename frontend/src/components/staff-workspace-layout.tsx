import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/auth-hook'
import { hasPermission } from '../features/auth/auth-session'

const roleTitles: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  EVENT_MANAGER: 'Event Manager',
  GATE_OFFICER: 'Gate Officer',
}

type NavItem = { label: string; href: string; permissions?: string[]; group?: string }

const navigation: Record<string, NavItem[]> = {
  SUPER_ADMIN: [
    { group: 'Operasional', label: 'Ringkasan', href: '/workspace#overview', permissions: ['report.view_all'] },
    { label: 'Pengguna', href: '/workspace#users', permissions: ['user.manage'] },
    { label: 'Event', href: '/workspace#events', permissions: ['event.create'] },
    { label: 'Voucher', href: '/workspace#vouchers', permissions: ['voucher.manage'] },
    { label: 'Transaksi', href: '/workspace#orders', permissions: ['order.view_all'] },
    { label: 'Role & permission', href: '/workspace#roles', permissions: ['role.manage', 'permission.manage'] },
    { label: 'Email log', href: '/workspace#email-logs', permissions: ['report.view_all'] },
    { label: 'Audit log', href: '/workspace#audit-logs', permissions: ['audit_log.view'] },
    { group: 'Marketplace', label: 'Organizer', href: '/workspace/admin/organizers', permissions: ['organizer.view_all'] },
    { label: 'Review event', href: '/workspace/admin/events', permissions: ['event.approve'] },
    { label: 'Pencairan', href: '/workspace/admin/payouts', permissions: ['payout.approve'] },
    { label: 'Refund', href: '/workspace/admin/refunds', permissions: ['refund.approve'] },
    { group: 'Akun', label: 'Keamanan', href: '/workspace/keamanan' },
  ],
  EVENT_MANAGER: [
    { group: 'Operasional', label: 'Ringkasan', href: '/workspace#overview', permissions: ['event.create'] },
    { label: 'Event', href: '/workspace#events', permissions: ['event.create'] },
    { label: 'Voucher', href: '/workspace#vouchers', permissions: ['voucher.manage'] },
    { group: 'Organizer', label: 'Profil organizer', href: '/workspace/organizer', permissions: ['organizer.manage'] },
    { label: 'Rekening', href: '/workspace/bank-accounts', permissions: ['bank_account.manage'] },
    { label: 'Anggota', href: '/workspace/members', permissions: ['organizer.manage'] },
    { label: 'Keuangan', href: '/workspace/finance', permissions: ['finance.view_own'] },
    { group: 'Akun', label: 'Keamanan', href: '/workspace/keamanan' },
  ],
  GATE_OFFICER: [
    { group: 'Operasional', label: 'Pemeriksaan tiket', href: '/workspace#gate', permissions: ['ticket.scan'] },
  ],
}

const isNavItemActive = (href: string, pathname: string, hash: string) => {
  const [path, anchor] = href.split('#')
  if (anchor) return pathname === path && hash === `#${anchor}`
  return pathname === href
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

  useEffect(() => {
    if (!location.hash) return
    const targetId = location.hash.slice(1)
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [location.pathname, location.hash, location.key])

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

  if (!user) {
    return <Navigate to="/login" state={{ from: '/workspace' }} replace />
  }
  if (user.role === 'CUSTOMER') {
    return <Navigate to="/" replace />
  }

  const links = (navigation[user.role] ?? []).filter((item) =>
    !item.permissions || item.permissions.every((permission) => hasPermission(user, permission)),
  )
  const roleTitle = roleTitles[user.role] ?? 'Staff'
  const canOpenOrganizerProfile = Boolean(user.organizer) || hasPermission(user, 'organizer.manage')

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
        <aside className={`workspace-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
          <div className="workspace-sidebar-head">
            <Link to="/workspace" className="workspace-brand" aria-label="EventTixx workspace" onClick={closeSidebar}>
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
              return (
                <Fragment key={item.href}>
                  {groupLabel && <div className="workspace-nav-label">{groupLabel}</div>}
                  <Link
                    to={item.href}
                    className={`workspace-nav-link ${isNavItemActive(item.href, location.pathname, location.hash) ? 'is-active' : ''}`}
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
                type="button"
                className="workspace-menu-toggle"
                aria-label={sidebarOpen ? 'Tutup navigasi' : 'Buka navigasi'}
                aria-expanded={sidebarOpen}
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
              <span className="workspace-topbar-context">
                {user.organizer?.name ?? 'EventTixx Workspace'}
              </span>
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
