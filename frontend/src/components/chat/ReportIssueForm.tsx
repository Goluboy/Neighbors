import { useState, type FormEvent } from 'react'
import type { BookingIssueType } from '../../api/types'
import Button from '../ui/Button'
import Input from '../ui/Input'
import styles from './ReportIssueForm.module.css'

const ISSUE_TYPES: { value: BookingIssueType; label: string }[] = [
  { value: 'damage', label: 'Повреждение вещи' },
  { value: 'overdue', label: 'Просрочка возврата' },
  { value: 'other', label: 'Другое' },
]

interface ReportIssueFormProps {
  /** Создать спор (POST /bookings/{id}/report-issue). Резолв — спор создан. */
  onSubmit: (issue: { issue_type: BookingIssueType; reason: string }) => Promise<unknown>
  onCancel: () => void
}

/** Форма «Открыть спор»: тип проблемы + причина → статус брони disputed. */
export default function ReportIssueForm({ onSubmit, onCancel }: ReportIssueFormProps) {
  const [issueType, setIssueType] = useState<BookingIssueType>('damage')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = reason.trim()
    if (trimmed === '') {
      setError('Опишите проблему')
      return
    }
    setIsSubmitting(true)
    setError(null)
    try {
      await onSubmit({ issue_type: issueType, reason: trimmed })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отправить обращение')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)}>
      <p className={`h-label ${styles.title}`}>Сообщить о проблеме</p>

      <fieldset className={styles.typeGroup}>
        <legend className={`h-caption ${styles.typeLegend}`}>Тип проблемы</legend>
        {ISSUE_TYPES.map(({ value, label }) => (
          <label key={value} className={styles.typeOption}>
            <input
              type="radio"
              name="issue_type"
              value={value}
              checked={issueType === value}
              onChange={() => setIssueType(value)}
            />
            <span className={`h-body-small ${styles.typeLabel}`}>{label}</span>
          </label>
        ))}
      </fieldset>

      <Input
        label="Что случилось?"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Опишите проблему — подключится модератор"
        maxLength={2000}
      />

      {error !== null && (
        <p role="alert" className={`h-body-small ${styles.error}`}>
          {error}
        </p>
      )}

      <div className={styles.actions}>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Отправка…' : 'Открыть спор'}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
