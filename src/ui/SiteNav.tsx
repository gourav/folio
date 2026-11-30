import { NavLink } from 'react-router-dom'

/** Primary navigation between the library and the collected quotes. */
export function SiteNav() {
  return (
    <nav className="site-nav" aria-label="Main">
      <NavLink to="/" end className="site-nav__link">
        Library
      </NavLink>
      <NavLink to="/quotes" className="site-nav__link">
        Quotes
      </NavLink>
    </nav>
  )
}
