import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { itemsApi } from '../../api/endpoints'
import { ApiError } from '../../api/errors'
import type { ItemDetails } from '../../api/types'
import Button from '../ui/Button'
import styles from './OwnerPanel.module.css'

interface OwnerPanelProps {
  item: ItemDetails
}

/** Панель управления владельца (макет 2026-21): скрыть/показать, удалить. */
export default function OwnerPanel({ item }: OwnerPanelProps) {
  const navigate = useNavigate()
  const [status, setStatus] = useState(item.status)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hidden = status === 'hidden'

  async function toggleVisibility() {
    setBusy(true)
    setError(null)
    try {
      if (hidden) {
        await itemsApi.show(item.id)
        setStatus('available')
      } else {
        await itemsApi.hide(item.id)
        setStatus('hidden')
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось изменить видимость')
    } finally {
      setBusy(false)
    }
  }

  async function removeItem(event: FormEvent) {
    event.preventDefault()
    if (!window.confirm('Удалить объявление безвозвратно?')) {
      return
    }
    setBusy(true)
    setError(null)
    try {
      await itemsApi.remove(item.id)
      navigate('/my-items')
    } catch (err) {
      setBusy(false)
      setError(err instanceof ApiError ? err.message : 'Не удалось удалить объявление')
    }
  }

  return (
    <div className={styles.panel}>
      <p className={`h-title ${styles.heading}`}>Управление объявлением</p>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={toggleVisibility} disabled={busy} className={styles.action}>
          {hidden ? 'Показать' : 'Скрыть'}
        </Button>
        <Button
          variant="secondary"
          className={styles.action}
          disabled
          title="Редактирование появится позже"
        >
          Редактировать
        </Button>
        <Button variant="secondary" onClick={removeItem} disabled={busy} className={styles.action}>
          Удалить
        </Button>
      </div>
      {hidden && <p className={`h-body-small ${styles.note}`}>Объявление скрыто из каталога.</p>}
      {error !== null && (
        <p className={`h-body-small ${styles.errorText}`} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
