import { Link, NavLink, Outlet } from 'react-router-dom'

export function SiteLayout() {
  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <Link className="brand" to="/" aria-label="EventTixx beranda">
            <span className="brand-mark" aria-hidden="true">
              e
            </span>
            <span>
              event<span>tixx</span>
            </span>
          </Link>
          <nav className="main-nav" aria-label="Navigasi utama">
            <NavLink to="/" end>
              Beranda
            </NavLink>
            <NavLink to="/events">Jelajahi Event</NavLink>
          </nav>
          <Link className="header-cta" to="/events">
            Temukan tiket <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="shell footer-inner">
          <Link className="brand footer-brand" to="/">
            <span className="brand-mark" aria-hidden="true">
              e
            </span>
            <span>
              event<span>tixx</span>
            </span>
          </Link>
          <p>Temukan momen yang layak dikenang.</p>
          <span className="footer-copy">© 2026 EventTixx</span>
        </div>
      </footer>
    </>
  )
}
