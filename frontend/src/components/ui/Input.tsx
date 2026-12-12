import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import styles from './Input.module.css'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Подпись над полем. */
  label?: ReactNode
}

/** Поле ввода с опциональным label: бордер --color-border, радиус md, focus-ring accent. */
export default function Input({ label, className, ...rest }: InputProps) {
  const autoId = useId()
  const id = rest.id ?? autoId
  const classes = [styles.input]
  if (className) {
    classes.push(className)
  }
  return (
    <div className={styles.field}>
      {label !== undefined && (
        <label className={`h-label ${styles.label}`} htmlFor={id}>
          {label}
        </label>
      )}
      <input id={id} className={classes.join(' ')} {...rest} />
    </div>
  )
}
