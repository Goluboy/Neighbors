import type { ReactNode } from 'react'
import styles from './EmptyState.module.css'

interface EmptyStateProps {
  /** Иконка в круге-плейсхолдере; без иконки круг не рисуется. */
  icon?: ReactNode
  title: string
  text?: string
  /** Действие (кнопка/ссылка) под текстом. */
  children?: ReactNode
  /** Дополнительный класс контейнера (например, карточная подложка). */
  className?: string
}

/** Общий empty-стейт: круг с иконкой, заголовок, подсказка и слот действия. */
export default function EmptyState({ icon, title, text, children, className }: EmptyStateProps) {
  return (
    <div className={className !== undefined ? `${styles.empty} ${className}` : styles.empty}>
      {icon !== undefined && (
        <div className={styles.circle} aria-hidden="true">
          {icon}
        </div>
      )}
      <p className={styles.title}>{title}</p>
      {text !== undefined && <p className={`h-body-small ${styles.text}`}>{text}</p>}
      {children}
    </div>
  )
}
