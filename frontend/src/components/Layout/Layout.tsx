import { Outlet } from 'react-router-dom'
import Navigation from './Navigation'
import styles from './Layout.module.css'

/** Каркас страницы: фиксированный хедер сверху, контент маршрута ниже. */
export default function Layout() {
  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <Navigation />
      </header>
      <main className={styles.content}>
        <Outlet />
      </main>
    </div>
  )
}
