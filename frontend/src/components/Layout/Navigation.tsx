import { NavLink } from 'react-router-dom'
import { useMyProfile } from '../../hooks/useMyProfile'
import { cityFromProfile } from '../../utils/city'
import {
  BellIcon,
  BoxIcon,
  ChevronDownIcon,
  GridIcon,
  MessageIcon,
  PinIcon,
  PlusIcon,
  UserIcon,
} from '../icons'
import styles from './Navigation.module.css'

const NAV_LINKS = [
  { to: '/catalog', label: 'Каталог', Icon: GridIcon },
  { to: '/my-items', label: 'Мои вещи', Icon: BoxIcon },
  { to: '/chats', label: 'Сообщения', Icon: MessageIcon },
] as const

interface NavigationProps {
  /** Количество непрочитанных уведомлений (точка у колокольчика). */
  unreadCount?: number
}

/** Шапка (макет 2005:8): лого, город, табы, колокольчик, аватар, CTA. Высота 80. */
export default function Navigation({ unreadCount = 0 }: NavigationProps) {
  const { data: profile } = useMyProfile()
  const city = cityFromProfile(profile ?? null)

  return (
    <div className={styles.nav}>
      <NavLink to="/catalog" className={styles.logo}>
        neighbors
      </NavLink>

      <button type="button" className={styles.location} aria-label="Выбрать город">
        <PinIcon className={styles.iconMuted} />
        <span className={styles.locationCity}>{city}</span>
        <ChevronDownIcon size={16} className={styles.iconMuted} />
      </button>

      <nav className={styles.tabs} aria-label="Основная навигация">
        {NAV_LINKS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => (isActive ? `${styles.tab} ${styles.active}` : styles.tab)}
          >
            <Icon className={styles.tabIcon} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.bell}
          aria-label={unreadCount > 0 ? `Уведомления, ${unreadCount} непрочитанных` : 'Уведомления'}
        >
          <BellIcon size={22} />
          {unreadCount > 0 && <span className={styles.unreadDot} aria-hidden="true" />}
        </button>
        <NavLink to="/profile" className={styles.avatar} aria-label="Профиль">
          <UserIcon className={styles.avatarIcon} />
        </NavLink>
        <NavLink to="/items/new" className={styles.shareButton}>
          <PlusIcon className={styles.shareIcon} />
          <span>Поделиться вещью</span>
        </NavLink>
      </div>
    </div>
  )
}
