import { useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/auth-hook'
import { hasPermission } from '../features/auth/auth-session'

const roleTitles: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  EVENT_MANAGER: 'Event Manager',
  GATE_OFFICER: 'Gate Officer',
}

const navigation: Record<string, { label: string; href: string; permissions?: string[] }[]> = {
  SUPER_ADMIN: [
    { label: 'Ringkasan', href: '#overview', permissions: ['report.view_all'] },
    { label: 'Pengguna', href: '#users', permissions: ['user.manage'] },
    { label: 'Event', href: '#events', permissions: ['event.create'] },
    { label: 'Voucher', href: '#vouchers', permissions: ['voucher.manage'] },
    { label: 'Transaksi', href: '#orders', permissions: ['order.view_all'] },
    { label: 'Role & permission', href: '#roles', permissions: ['role.manage', 'permission.manage'] },
    { label: 'Email log', href: '#email-logs', permissions: ['report.view_all'] },
    { label: 'Audit log', href: '#audit-logs', permissions: ['audit_log.view'] },
    { label: 'Harga checkout', href: '/workspace/checkout-pricing' },
  ],
  EVENT_MANAGER: [
    { label: 'Ringkasan', href: '#overview', permissions: ['event.create'] },
    { label: 'Event', href: '#events', permissions: ['event.create'] },
    { label: 'Voucher', href: '#vouchers', permissions: ['voucher.manage'] },
  ],
  GATE_OFFICER: [
    { label: 'Pemeriksaan tiket', href: '#gate', permissions: ['ticket.scan'] },
  ],
}

export function StaffWorkspaceLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  if (!user) {
    return <Navigate to="/login" state={{ from: '/workspace' }} replace />
  }
  if (user.role === 'CUSTOMER') {
    return <Navigate to="/" replace />
  }

  const links = (navigation[user.role] ?? []).filter((item) =>
    !item.permissions || item.permissions.every((permission) => hasPermission(user, permission)),
  )

  const handleSignOut = async () => {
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

  return (
    <div className="workspace-app">
      {/* Mobile Topbar */}
      <header className="workspace-mobile-bar">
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
        <Link to="/workspace" className="workspace-brand" aria-label="EventTixx workspace">
          <img src="/Logo.webp" alt="EventTixx" className="workspace-brand-logo" />
        </Link>
        <span className="workspace-mobile-role">{roleTitles[user.role] ?? 'Staff'}</span>
      </header>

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
              <span className="workspace-role-pill">{roleTitles[user.role] ?? 'Staff'}</span>
              <span className="workspace-account-name">{user.name}</span>
              <span className="workspace-account-email">{user.email}</span>
            </div>
          </div>

          <div className="workspace-nav-label">Menu Navigasi</div>
          <nav className="workspace-nav" aria-label={`Menu ${roleTitles[user.role] ?? 'staff'}`}>
            {links.map((item) => {
              const isPath = item.href.startsWith('/')
              const isCurrent = isPath ? location.pathname === item.href : false
              return isPath ? (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`workspace-nav-link ${isCurrent ? 'is-active' : ''}`}
                  onClick={closeSidebar}
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  className="workspace-nav-link"
                  onClick={closeSidebar}
                >
                  {item.label}
                </a>
              )
            })}
          </nav>

          <div className="workspace-sidebar-foot">
            <button type="button" className="workspace-signout" onClick={handleSignOut}>
              Keluar
            </button>
          </div>
        </aside>

        {/* Main Content Pane */}
        <main className="workspace-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
