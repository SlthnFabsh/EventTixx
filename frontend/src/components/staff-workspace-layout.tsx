import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/auth-hook'
import { hasPermission } from '../features/auth/auth-session'

const roleTitles: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  EVENT_ORGANIZER: 'Event Organizer',
  GATE_OFFICER: 'Gate Officer',
}

type IconName =
  | 'dashboard'
  | 'users'
  | 'calendar'
  | 'shieldCheck'
  | 'receipt'
  | 'card'
  | 'banknote'
  | 'refund'
  | 'percent'
  | 'clipboardCheck'
  | 'barChart'
  | 'settings'
  | 'audit'
  | 'calendarPlus'
  | 'bag'
  | 'gate'
  | 'lineChart'
  | 'document'
  | 'user'
  | 'lock'
  | 'ticket'
  | 'wallet'
  | 'folder'

const navIcons: Record<IconName, ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </>
  ),
  shieldCheck: (
    <>
      <path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  card: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18" />
    </>
  ),
  banknote: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M7 12h.01M17 12h.01" />
    </>
  ),
  refund: (
    <>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </>
  ),
  percent: (
    <>
      <path d="M19 5 5 19" />
      <circle cx="7" cy="7" r="2.5" />
      <circle cx="17" cy="17" r="2.5" />
    </>
  ),
  clipboardCheck: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1" />
      <path d="m9 13 2 2 4-4" />
    </>
  ),
  barChart: (
    <>
      <path d="M4 20h16" />
      <path d="M7 20v-6M12 20V8M17 20v-9" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
    </>
  ),
  audit: (
    <>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3 6h.01M3 12h.01M3 18h.01" />
    </>
  ),
  calendarPlus: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18M12 14v5M9.5 16.5h5" />
    </>
  ),
  bag: (
    <>
      <path d="M6 8h12l1 13H5L6 8z" />
      <path d="M9 8a3 3 0 0 1 6 0" />
    </>
  ),
  gate: (
    <>
      <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
      <path d="M7 12h10" />
    </>
  ),
  lineChart: (
    <>
      <path d="M4 19h16" />
      <path d="m5 15 4-4 3 3 6-7" />
    </>
  ),
  document: (
    <>
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5M10 13h6M10 17h6" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  ticket: (
    <>
      <path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z" />
      <path d="M10 9v6" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7a2 2 0 0 1 2-2h12v4" />
      <rect x="4" y="7" width="17" height="12" rx="2" />
      <path d="M16 13h2" />
    </>
  ),
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />,
}

function NavIcon({ name }: { name: IconName }) {
  return (
    <svg
      className="workspace-nav-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {navIcons[name]}
    </svg>
  )
}

const navGroupIcons: Record<string, IconName> = {
  Keuangan: 'wallet',
  Sistem: 'settings',
  Akun: 'user',
}

type NavItem = { label: string; href: string; icon: IconName; permissions?: string[]; group?: string }

const navigation: Record<string, NavItem[]> = {
  SUPER_ADMIN: [
    { group: 'Operasional', label: 'Dashboard', href: '/workspace', icon: 'dashboard', permissions: ['report.view_all'] },
    { group: 'Operasional', label: 'User Management', href: '/workspace/users', icon: 'users', permissions: ['user.manage'] },
    { group: 'Operasional', label: 'Event Management', href: '/workspace/events', icon: 'calendar', permissions: ['event.approve'] },
    { group: 'Operasional', label: 'Verifikasi Organizer', href: '/workspace/admin/organizers', icon: 'shieldCheck', permissions: ['organizer.view_all'] },
    { group: 'Keuangan', label: 'Transaction', href: '/workspace/transactions', icon: 'receipt', permissions: ['order.view_all'] },
    { group: 'Keuangan', label: 'Payment Management', href: '/workspace/payments', icon: 'card', permissions: ['order.view_all'] },
    { group: 'Keuangan', label: 'Settlement', href: '/workspace/settlements', icon: 'banknote', permissions: ['payout.approve'] },
    { group: 'Keuangan', label: 'Refund Management', href: '/workspace/refunds', icon: 'refund', permissions: ['refund.approve'] },
    { group: 'Keuangan', label: 'Platform Fee', href: '/workspace/platform-fee', icon: 'percent', permissions: ['commission.manage'] },
    { group: 'Keuangan', label: 'Aktivasi Event', href: '/workspace/event-activation', icon: 'clipboardCheck', permissions: ['report.view_all'] },
    { group: 'Keuangan', label: 'Reports', href: '/workspace/reports', icon: 'barChart', permissions: ['report.view_all'] },
    { group: 'Sistem', label: 'Settings', href: '/workspace/settings', icon: 'settings', permissions: ['report.view_all'] },
    { group: 'Sistem', label: 'Audit Logs', href: '/workspace/audit-logs', icon: 'audit', permissions: ['audit_log.view'] },
  ],
  EVENT_ORGANIZER: [
    { group: 'Operasional', label: 'Dashboard', href: '/workspace', icon: 'dashboard', permissions: ['event.create'] },
    { group: 'Operasional', label: 'My Events', href: '/workspace/my-events', icon: 'calendar', permissions: ['event.create'] },
    { group: 'Operasional', label: 'Create Event', href: '/workspace/my-events?create=1', icon: 'calendarPlus', permissions: ['event.create'] },
    { group: 'Operasional', label: 'Customer Orders', href: '/workspace/customer-orders', icon: 'bag', permissions: ['order.view_event'] },
    { group: 'Operasional', label: 'Attendee List', href: '/workspace/attendees', icon: 'users', permissions: ['order.view_event'] },
    { group: 'Operasional', label: 'Gate Management', href: '/workspace/gate-management', icon: 'gate', permissions: ['event.update'] },
    { group: 'Keuangan', label: 'Sales Reports', href: '/workspace/sales-reports', icon: 'lineChart', permissions: ['report.view_event'] },
    { group: 'Keuangan', label: 'Financial Reports', href: '/workspace/financial-reports', icon: 'document', permissions: ['finance.view_own'] },
    { group: 'Keuangan', label: 'Settlement', href: '/workspace/settlement', icon: 'banknote', permissions: ['finance.view_own'] },
    { group: 'Akun', label: 'Profile', href: '/workspace/organizer', icon: 'user', permissions: ['organizer.manage'] },
    { group: 'Akun', label: 'Rekening pencairan', href: '/workspace/bank-accounts', icon: 'card', permissions: ['bank_account.manage'] },
    { group: 'Akun', label: 'Anggota', href: '/workspace/members', icon: 'users', permissions: ['organizer.manage'] },
    { group: 'Akun', label: 'Keamanan', href: '/workspace/keamanan', icon: 'lock' },
  ],
  GATE_OFFICER: [
    { group: 'Operasional', label: 'Pemeriksaan tiket', href: '/workspace#gate', icon: 'ticket', permissions: ['ticket.scan'] },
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
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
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

  useEffect(() => {
    if (!user) return
    const roleLinks = (navigation[user.role] ?? []).filter(
      (item) => !item.permissions || item.permissions.every((permission) => hasPermission(user, permission)),
    )
    const current = roleLinks.find((item) => isNavItemActive(item.href, location.pathname, location.hash))
    const group = current?.group
    if (!group || group === 'Operasional') return
    setOpenGroups((prev) => (prev[group] ? prev : { ...prev, [group]: true }))
  }, [user, location.pathname, location.hash])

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

  const primaryLinks = links.filter((item) => item.group === 'Operasional')
  const accordionGroups: { label: string; items: NavItem[] }[] = []
  for (const item of links) {
    if (!item.group || item.group === 'Operasional') continue
    const existing = accordionGroups.find((group) => group.label === item.group)
    if (existing) existing.items.push(item)
    else accordionGroups.push({ label: item.group, items: [item] })
  }
  const toggleGroup = (group: string) => {
    setOpenGroups((prev) => ({ ...prev, [group]: !(prev[group] ?? false) }))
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

          <nav className="workspace-nav" aria-label={`Menu ${roleTitle}`}>
            {primaryLinks.map((item) => {
              const active = isNavItemActive(item.href, location.pathname, location.hash)
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`workspace-nav-link ${active ? 'is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={closeSidebar}
                >
                  <NavIcon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              )
            })}

            {accordionGroups.map((group) => {
              const open = Boolean(openGroups[group.label])
              const groupId = `workspace-nav-group-${group.label.toLowerCase()}`
              const hasActive = group.items.some((item) =>
                isNavItemActive(item.href, location.pathname, location.hash),
              )
              return (
                <div className="workspace-nav-group" key={group.label}>
                  <button
                    type="button"
                    className={`workspace-nav-group-toggle ${hasActive ? 'has-active' : ''}`}
                    aria-expanded={open}
                    aria-controls={groupId}
                    onClick={() => toggleGroup(group.label)}
                  >
                    <NavIcon name={navGroupIcons[group.label] ?? 'folder'} />
                    <span>{group.label}</span>
                    <svg
                      className={`workspace-nav-chevron ${open ? 'is-open' : ''}`}
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path d="m6 9 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {open && (
                    <div className="workspace-nav-children" id={groupId}>
                      {group.items.map((item) => {
                        const active = isNavItemActive(item.href, location.pathname, location.hash)
                        return (
                          <Link
                            key={item.href}
                            to={item.href}
                            className={`workspace-nav-child ${active ? 'is-active' : ''}`}
                            aria-current={active ? 'page' : undefined}
                            onClick={closeSidebar}
                          >
                            {item.label}
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>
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
