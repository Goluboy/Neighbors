import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './Button.module.css'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  children: ReactNode
}

/** Базовая кнопка. Pill-радиус 18, отступы px 14 / py 8 (Figma 4022:10). */
export default function Button({
  variant = 'primary',
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [styles.button, styles[variant], 'h-button']
  if (className) {
    classes.push(className)
  }
  return (
    <button className={classes.join(' ')} {...rest}>
      {children}
    </button>
  )
}
