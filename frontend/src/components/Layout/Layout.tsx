import { Outlet } from 'react-router-dom'
import { useUnreadCount } from '../../hooks/useUnreadCount'
import Navigation from './Navigation'
import styles from './Layout.module.css'

/** Каркас страницы: фиксированный хедер сверху, контент маршрута ниже. */
export default function Layout() {
  const unreadCount = useUnreadCount()
  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <Navigation unreadCount={unreadCount} />
      </header>
      <main className={styles.content}>
        <Outlet />
      </main>
    </div>
  )
}
