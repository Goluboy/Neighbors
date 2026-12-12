import type { HTMLAttributes, ReactNode } from 'react'
import styles from './Badge.module.css'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode
}

/** Бейдж («Бесплатно», «Бартер»): фон bg-soft, текст accent, pill 18. */
export default function Badge({ className, children, ...rest }: BadgeProps) {
  const classes = [styles.badge, 'h-label']
  if (className) {
    classes.push(className)
  }
  return (
    <span className={classes.join(' ')} {...rest}>
      {children}
    </span>
  )
}
