import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/auth-hook'
import { hasPermission } from '../features/auth/auth-session'
import { cn } from '../lib/cn'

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

function NavIcon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={cn('h-5 w-5 shrink-0', className)}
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
    { group: 'Operasional', label: 'Pengguna', href: '/workspace/users', icon: 'users', permissions: ['user.manage'] },
    { group: 'Operasional', label: 'Event', href: '/workspace/events', icon: 'calendar', permissions: ['event.approve'] },
    { group: 'Operasional', label: 'Organizer', href: '/workspace/admin/organizers', icon: 'shieldCheck', permissions: ['organizer.view_all'] },
    { group: 'Keuangan', label: 'Transaksi', href: '/workspace/transactions', icon: 'receipt', permissions: ['order.view_all'] },
    { group: 'Keuangan', label: 'Pembayaran', href: '/workspace/payments', icon: 'card', permissions: ['order.view_all'] },
    { group: 'Keuangan', label: 'Pencairan', href: '/workspace/settlements', icon: 'banknote', permissions: ['payout.approve'] },
    { group: 'Keuangan', label: 'Refund', href: '/workspace/refunds', icon: 'refund', permissions: ['refund.approve'] },
    { group: 'Keuangan', label: 'Komisi', href: '/workspace/platform-fee', icon: 'percent', permissions: ['commission.manage'] },
    { group: 'Keuangan', label: 'Aktivasi', href: '/workspace/event-activation', icon: 'clipboardCheck', permissions: ['report.view_all'] },
    { group: 'Keuangan', label: 'Laporan', href: '/workspace/reports', icon: 'barChart', permissions: ['report.view_all'] },
    { group: 'Sistem', label: 'Pengaturan', href: '/workspace/settings', icon: 'settings', permissions: ['report.view_all'] },
    { group: 'Sistem', label: 'Audit', href: '/workspace/audit-logs', icon: 'audit', permissions: ['audit_log.view'] },
  ],
  EVENT_ORGANIZER: [
    { group: 'Operasional', label: 'Dashboard', href: '/workspace', icon: 'dashboard', permissions: ['event.create'] },
    { group: 'Operasional', label: 'Event Saya', href: '/workspace/my-events', icon: 'calendar', permissions: ['event.create'] },
    { group: 'Operasional', label: 'Buat Event', href: '/workspace/my-events?create=1', icon: 'calendarPlus', permissions: ['event.create'] },
    { group: 'Operasional', label: 'Pesanan', href: '/workspace/customer-orders', icon: 'bag', permissions: ['order.view_event'] },
    { group: 'Operasional', label: 'Peserta', href: '/workspace/attendees', icon: 'users', permissions: ['order.view_event'] },
    { group: 'Operasional', label: 'Gate', href: '/workspace/gate-management', icon: 'gate', permissions: ['event.update'] },
    { group: 'Keuangan', label: 'Penjualan', href: '/workspace/sales-reports', icon: 'lineChart', permissions: ['report.view_event'] },
    { group: 'Keuangan', label: 'Laporan Keuangan', href: '/workspace/financial-reports', icon: 'document', permissions: ['finance.view_own'] },
    { group: 'Keuangan', label: 'Pencairan', href: '/workspace/settlement', icon: 'banknote', permissions: ['finance.view_own'] },
    { group: 'Akun', label: 'Profil', href: '/workspace/organizer', icon: 'user', permissions: ['organizer.manage'] },
    { group: 'Akun', label: 'Rekening', href: '/workspace/bank-accounts', icon: 'card', permissions: ['bank_account.manage'] },
    { group: 'Akun', label: 'Anggota', href: '/workspace/members', icon: 'users', permissions: ['organizer.manage'] },
    { group: 'Akun', label: 'Keamanan', href: '/workspace/keamanan', icon: 'lock' },
  ],
  GATE_OFFICER: [
    { group: 'Operasional', label: 'Cek Tiket', href: '/workspace#gate', icon: 'ticket', permissions: ['ticket.scan'] },
  ],
}

const legacyAliasTargets: Record<string, string> = {
  '/workspace/admin/events': '/workspace/events',
  '/workspace/admin/payouts': '/workspace/settlements',
  '/workspace/admin/refunds': '/workspace/refunds',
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

const focusRing =
  'focus-visible:[outline:3px_solid_rgba(11,98,168,0.24)] focus-visible:outline-offset-2'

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
            'sticky top-0 flex h-screen w-[264px] shrink-0 flex-col overflow-hidden border-r border-line bg-white [@media(max-width:900px)]:fixed [@media(max-width:900px)]:inset-y-0 [@media(max-width:900px)]:left-0 [@media(max-width:900px)]:z-40 [@media(max-width:900px)]:w-[280px] [@media(max-width:900px)]:max-w-[calc(100vw-48px)] [@media(max-width:900px)]:-translate-x-full [@media(max-width:900px)]:shadow-[4px_0_20px_rgba(0,0,0,0.12)] [@media(max-width:900px)]:transition-transform [@media(max-width:900px)]:duration-200',
            sidebarOpen && '[@media(max-width:900px)]:translate-x-0',
          )}
          aria-label={`Navigasi ${roleTitle}`}
        >
          <div className="shrink-0 px-[22px] pt-5 pb-3">
            <Link
              to="/workspace"
              className="inline-flex items-center"
              aria-label="EventTixx workspace"
              onClick={closeSidebar}
            >
              <img src="/Logo.webp" alt="EventTixx" className="block h-7 w-auto max-w-[140px] object-contain" />
            </Link>
          </div>

          <nav
            className="flex min-h-0 flex-1 flex-col gap-[2px] overflow-y-auto px-[10px] pt-1 pb-[18px]"
            aria-label={`Menu ${roleTitle}`}
          >
            {primaryLinks.map((item) => {
              const active = isNavItemActive(item.href, location.pathname, location.hash)
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    'relative flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-left text-[13px] font-medium text-secondary no-underline transition-colors duration-150 hover:bg-[#f1f5f9] hover:text-ink focus-visible:bg-[#f1f5f9] focus-visible:text-ink',
                    focusRing,
                    active && 'bg-[#eef5ff] font-semibold text-brand-deep hover:bg-[#eef5ff] hover:text-brand-deep before:absolute before:top-2 before:bottom-2 before:left-0 before:w-[3px] before:rounded-r-[3px] before:bg-brand-deep',
                  )}
                  aria-current={active ? 'page' : undefined}
                  onClick={closeSidebar}
                >
                  <NavIcon name={item.icon} className={active ? 'opacity-100' : 'opacity-[0.72]'} />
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
                <div className="grid gap-[2px]" key={group.label}>
                  <button
                    type="button"
                    className={cn(
                      'relative flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[10px] border-0 bg-transparent px-3 text-left text-[13px] font-medium text-secondary transition-colors duration-150 hover:bg-[#f1f5f9] hover:text-ink focus-visible:bg-[#f1f5f9] focus-visible:text-ink',
                      focusRing,
                      hasActive && 'font-semibold text-brand-deep',
                    )}
                    aria-expanded={open}
                    aria-controls={groupId}
                    onClick={() => toggleGroup(group.label)}
                  >
                    <NavIcon
                      name={navGroupIcons[group.label] ?? 'folder'}
                      className={open || hasActive ? 'opacity-100' : 'opacity-[0.72]'}
                    />
                    <span>{group.label}</span>
                    <svg
                      className={cn(
                        'ml-auto h-4 w-4 shrink-0 text-subtle transition-transform duration-200',
                        open && 'rotate-180',
                      )}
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
                    <div
                      id={groupId}
                      className="relative mt-[2px] mb-[6px] ml-[22px] grid gap-[2px] border-l border-line pt-[2px] pb-[6px] pl-[14px]"
                    >
                      {group.items.map((item) => {
                        const active = isNavItemActive(item.href, location.pathname, location.hash)
                        return (
                          <Link
                            key={item.href}
                            to={item.href}
                            className={cn(
                              'relative flex min-h-10 items-center rounded-lg px-[10px] text-[13px] font-[450] text-secondary no-underline transition-colors duration-150 before:absolute before:top-1/2 before:left-[-15px] before:w-3 before:border-t before:border-line hover:bg-[#f1f5f9] hover:text-ink focus-visible:bg-[#f1f5f9] focus-visible:text-ink [@media(max-width:900px)]:min-h-11',
                              focusRing,
                              active && 'bg-[#eef5ff] font-semibold text-brand-deep hover:bg-[#eef5ff] hover:text-brand-deep',
                            )}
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
            </div>

            <div className="relative shrink-0" ref={profileRef}>
              <button
                type="button"
                className={cn(
                  'inline-flex min-h-11 cursor-pointer items-center gap-[6px] border-0 bg-transparent px-[6px] py-1 text-ink',
                  focusRing,
                )}
                aria-label={`Menu profil ${user.name}`}
                aria-expanded={profileOpen}
                aria-controls="workspace-profile-menu"
                onClick={() => setProfileOpen((open) => !open)}
              >
                <span
                  className="grid h-[34px] w-[34px] shrink-0 place-items-center bg-transparent text-brand-deep"
                  aria-hidden="true"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21a8 8 0 0 1 16 0" />
                  </svg>
                </span>
                <svg
                  className={cn(
                    'h-4 w-4 shrink-0 text-subtle transition-transform duration-200',
                    profileOpen && 'rotate-180',
                  )}
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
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
