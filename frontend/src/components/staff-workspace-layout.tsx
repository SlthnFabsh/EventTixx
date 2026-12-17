import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/auth-hook'
import { hasPermission } from '../features/auth/auth-session'
import { cn } from '../lib/cn'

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

const focusRing =
  'focus-visible:[outline:3px_solid_rgba(11,98,168,0.24)] focus-visible:outline-offset-2'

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
    <div className="min-h-screen bg-[#f8fafc] text-primary">
      {/* Backdrop for mobile drawer */}
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-[39] hidden bg-[rgba(15,23,42,0.4)] [@media(max-width:900px)]:block"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      ) : null}

      <div className="flex min-h-screen [@media(max-width:900px)]:flex-col">
        {/* Left Sidebar */}
        <aside
          id="workspace-sidebar"
          ref={sidebarRef}
          className={cn(
            'sticky top-0 flex h-screen w-[250px] shrink-0 flex-col overflow-y-auto border-r border-line bg-white [@media(max-width:900px)]:fixed [@media(max-width:900px)]:inset-y-0 [@media(max-width:900px)]:left-0 [@media(max-width:900px)]:z-40 [@media(max-width:900px)]:w-[270px] [@media(max-width:900px)]:-translate-x-full [@media(max-width:900px)]:shadow-[4px_0_16px_rgba(0,0,0,0.08)] [@media(max-width:900px)]:transition-transform [@media(max-width:900px)]:duration-200',
            sidebarOpen && '[@media(max-width:900px)]:translate-x-0',
          )}
          aria-label={`Navigasi ${roleTitle}`}
        >
          <div className="border-b border-line px-5 pt-5 pb-4">
            <Link
              to="/workspace"
              className="inline-flex items-center"
              aria-label="EventTixx workspace"
              onClick={closeSidebar}
            >
              <img src="/Logo.webp" alt="EventTixx" className="block h-7 w-auto max-w-[140px] object-contain" />
            </Link>
          </div>

          <div className="border-b border-line px-[18px] py-[14px]">
            <div className="flex flex-col gap-[3px]">
              <span className="inline-flex self-start rounded bg-brand-light px-2 py-[2px] text-[11px] font-medium text-brand-deep">
                {roleTitle}
              </span>
              <span className="truncate text-[13px] font-medium text-ink">{user.name}</span>
              <span className="truncate text-[11px] text-muted">{user.email}</span>
            </div>
          </div>

          <nav className="flex flex-1 flex-col gap-[2px] px-[10px]" aria-label={`Menu ${roleTitle}`}>
            {links.map((item, index) => {
              const groupLabel = item.group && item.group !== links[index - 1]?.group ? item.group : ''
              const active = isNavItemActive(item.href, location.pathname, location.hash)
              return (
                <Fragment key={item.href}>
                  {groupLabel && (
                    <div className="px-5 pt-4 pb-[6px] text-[10px] font-medium tracking-[0.06em] text-subtle uppercase">
                      {groupLabel}
                    </div>
                  )}
                  <Link
                    to={item.href}
                    className={cn(
                      'flex min-h-9 items-center rounded-md px-3 text-[13px] font-[450] text-secondary transition-colors duration-150 hover:bg-[#f1f5f9] hover:text-ink focus-visible:bg-[#f1f5f9] focus-visible:text-ink',
                      active && 'bg-brand-light font-medium text-brand-deep hover:bg-brand-light hover:text-brand-deep',
                    )}
                    aria-current={active ? 'page' : undefined}
                    onClick={closeSidebar}
                  >
                    {item.label}
                  </Link>
                </Fragment>
              )
            })}
          </nav>

          <div className="mt-auto border-t border-line px-4 py-[14px]">
            <button
              type="button"
              className="min-h-[34px] w-full cursor-pointer rounded-md border border-line bg-white px-3 text-center text-xs font-medium text-secondary transition-colors duration-150 hover:bg-[#f8fafc] hover:text-ink"
              onClick={handleSignOut}
            >
              Keluar
            </button>
          </div>
        </aside>

        {/* Topbar + Main Content Pane */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-line bg-white px-9 py-[10px] [@media(max-width:900px)]:px-4 [@media(max-width:900px)]:py-2">
            <div className="flex min-w-0 items-center gap-3">
              <button
                ref={menuToggleRef}
                type="button"
                className={cn(
                  'hidden h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-line bg-white p-0 text-ink [@media(max-width:900px)]:flex',
                  focusRing,
                )}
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
              <Link
                to="/workspace"
                className="hidden items-center [@media(max-width:900px)]:inline-flex"
                aria-label="EventTixx workspace"
              >
                <img src="/Logo.webp" alt="EventTixx" className="block h-7 w-auto max-w-[140px] object-contain" />
              </Link>
              <span className="truncate text-[13px] font-semibold text-brand-navy [@media(max-width:900px)]:hidden">
                {topbarContext}
              </span>
            </div>

            <div className="relative shrink-0" ref={profileRef}>
              <button
                type="button"
                className={cn(
                  'inline-flex min-h-11 cursor-pointer items-center gap-[10px] rounded-md border border-line bg-white py-1 pr-[10px] pl-1 text-ink transition-[background-color,border-color] duration-150 hover:border-brand-border hover:bg-brand-light [@media(max-width:560px)]:pr-2',
                  focusRing,
                  profileOpen && 'border-brand-border bg-brand-light',
                )}
                aria-label={`Menu profil ${user.name}`}
                aria-expanded={profileOpen}
                aria-controls="workspace-profile-menu"
                onClick={() => setProfileOpen((open) => !open)}
              >
                <span
                  className={cn(
                    'grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-brand-light text-xs font-bold text-brand-deep',
                    profileOpen && 'bg-white',
                  )}
                  aria-hidden="true"
                >
                  {getInitials(user.name)}
                </span>
                <span className="grid min-w-0 text-left [@media(max-width:560px)]:hidden">
                  <strong className="max-w-[160px] truncate text-xs font-semibold text-brand-navy">
                    {user.name}
                  </strong>
                  <small className="text-[10px] text-subtle">{roleTitle}</small>
                </span>
                <svg className="h-4 w-4 shrink-0 text-subtle" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {profileOpen && (
                <div
                  id="workspace-profile-menu"
                  className="absolute top-[calc(100%+8px)] right-0 z-50 flex w-[260px] flex-col gap-1 rounded-md border border-line bg-white p-3 shadow-[0_12px_32px_rgba(16,24,40,0.14)]"
                >
                  <div className="mb-1 grid gap-[2px] border-b border-line-light px-[10px] pt-[6px] pb-[10px]">
                    <strong className="truncate text-[13px] font-semibold text-brand-navy">{user.name}</strong>
                    <span className="text-[11px] text-subtle [overflow-wrap:anywhere]">{user.email}</span>
                  </div>
                  {canOpenOrganizerProfile && (
                    <Link
                      to="/workspace/organizer"
                      className={cn(
                        'flex min-h-11 items-center rounded-sm px-[10px] text-[13px] font-medium text-secondary transition-colors duration-150 hover:bg-[#f1f5f9] hover:text-ink',
                        focusRing,
                      )}
                      onClick={closeProfile}
                    >
                      Profil organizer
                    </Link>
                  )}
                  <Link
                    to="/workspace/keamanan"
                    className={cn(
                      'flex min-h-11 items-center rounded-sm px-[10px] text-[13px] font-medium text-secondary transition-colors duration-150 hover:bg-[#f1f5f9] hover:text-ink',
                      focusRing,
                    )}
                    onClick={closeProfile}
                  >
                    Keamanan
                  </Link>
                  <Link
                    to="/"
                    className={cn(
                      'flex min-h-11 items-center rounded-sm px-[10px] text-[13px] font-medium text-secondary transition-colors duration-150 hover:bg-[#f1f5f9] hover:text-ink',
                      focusRing,
                    )}
                    onClick={closeProfile}
                  >
                    Masuk ke halaman customer
                  </Link>
                  <button
                    type="button"
                    className={cn(
                      'mt-1 flex min-h-11 cursor-pointer items-center rounded-b-sm border-0 border-t border-line-light bg-transparent px-[10px] text-left text-[13px] font-semibold text-[#a63d42] hover:bg-[#fff3f3]',
                      focusRing,
                    )}
                    onClick={handleSignOut}
                  >
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </header>

          <main className="min-w-0 max-w-[1280px] flex-1 px-9 pt-7 pb-16 [@media(max-width:900px)]:px-4 [@media(max-width:900px)]:pt-5 [@media(max-width:900px)]:pb-12">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
