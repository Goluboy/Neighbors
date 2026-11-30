import { NavLink } from 'react-router-dom'
import styles from './Navigation.module.css'

const NAV_LINKS = [
  { to: '/catalog', label: 'Catalog' },
  { to: '/my-items', label: 'My Items' },
  { to: '/chats', label: 'Messages' },
] as const

function PinIcon() {
  return (
    <svg
      className={styles.icon}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg
      className={styles.iconChevron}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function BellIcon() {
  return (
    <svg
      className={styles.icon}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
  )
}

function BurgerIcon() {
  return (
    <svg
      className={styles.icon}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
    </svg>
  )
}

/** Шапка приложения: лого, выбор локации, навигация, уведомления, профиль, CTA. */
export default function Navigation() {
  return (
    <div className={styles.nav}>
      <NavLink to="/catalog" className={styles.logo}>
        neighbors
      </NavLink>

      <button type="button" className={styles.location} aria-label="Choose location">
        <PinIcon />
        <span className={styles.locationCity}>Moscow</span>
        <ChevronIcon />
      </button>

      <ul className={styles.links}>
        {NAV_LINKS.map(({ to, label }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) => (isActive ? `${styles.link} ${styles.active}` : styles.link)}
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>

      <div className={styles.actions}>
        <button type="button" className={styles.iconButton} aria-label="Notifications">
          <BellIcon />
        </button>
        <NavLink
          to="/profile"
          className={({ isActive }) => (isActive ? `${styles.link} ${styles.active}` : styles.link)}
        >
          Profile
        </NavLink>
        <NavLink to="/items/new" className={styles.shareButton}>
          Share an item
        </NavLink>
        <button type="button" className={styles.burger} aria-label="Open menu">
          <BurgerIcon />
        </button>
      </div>
    </div>
  )
}
