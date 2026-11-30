import { useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import styles from './AuthShell.module.css'

interface AuthShellProps {
  children: ReactNode
}

/** Оболочка auth-страниц: упрощённый хедер (лого + «Назад») и центрированный контент. */
export default function AuthShell({ children }: AuthShellProps) {
  const navigate = useNavigate()

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.logo}>neighbors</span>
        <button type="button" className={styles.back} onClick={() => navigate(-1)}>
          Назад
        </button>
      </header>
      <main className={styles.main}>{children}</main>
    </div>
  )
}
