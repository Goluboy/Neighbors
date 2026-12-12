import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { parseRuPhone } from '../../utils/phone'
import AuthShell from './AuthShell'
import styles from './LoginPage.module.css'

const NETWORK_ERROR = 'Не удалось отправить код. Попробуйте позже.'

/** Экран Log in (Figma 2026:2): телефон + SMS-код, без пароля. */
export default function LoginPage() {
  const { sendCode } = useAuth()
  const navigate = useNavigate()
  const [rawPhone, setRawPhone] = useState('')
  const [apiError, setApiError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const phone = parseRuPhone(rawPhone)
  const showValidationError = rawPhone.trim() !== '' && phone === null

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (phone === null || isSubmitting) {
      return
    }
    setApiError(null)
    setIsSubmitting(true)
    try {
      await sendCode(phone)
      navigate('/verify', { state: { phone } })
    } catch (error) {
      setApiError(error instanceof ApiError ? error.message : NETWORK_ERROR)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <section className={styles.card}>
        <div className={styles.heading}>
          <h1 className={styles.title}>Войти</h1>
          <p className={styles.subtitle}>Соседство начинается с одного сообщения.</p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <Input
            label="Телефон"
            value={rawPhone}
            onChange={(event) => setRawPhone(event.target.value)}
            placeholder="Введите телефон"
            className={styles.phoneInput}
            inputMode="tel"
            autoComplete="tel"
            autoFocus
          />
          {showValidationError && (
            <p className={styles.error} role="alert">
              Введите корректный российский телефон, например +7 912 345-67-89
            </p>
          )}
          {apiError !== null && (
            <p className={styles.error} role="alert">
              {apiError}
            </p>
          )}
          <Button type="submit" className={styles.submit} disabled={phone === null || isSubmitting}>
            {isSubmitting ? 'Отправляем…' : 'Получить код'}
          </Button>
        </form>

        <p className={styles.caption}>
          Пароль не нужен. Мы пришлём SMS с кодом из четырёх цифр.
        </p>
      </section>
    </AuthShell>
  )
}
