import { useCallback, useRef, useState, type ChangeEvent, type KeyboardEvent, type ClipboardEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import { parseRuPhone } from '../../utils/phone'
import AuthShell from './AuthShell'
import styles from './VerifyPage.module.css'

const CODE_LENGTH = 4
const NETWORK_ERROR = 'Не удалось подтвердить код. Попробуйте снова.'
const EMPTY_CODE = ['', '', '', '']

/** Экран Verification (Figma 2026:8): 4 ячейки кода, авто-сабмит. */
export default function VerifyPage() {
  const { login, sendCode } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const statePhone = (location.state as { phone?: unknown } | null)?.phone
  const phone =
    typeof statePhone === 'string' && parseRuPhone(statePhone) !== null ? parseRuPhone(statePhone)! : null

  const [digits, setDigits] = useState<string[]>(EMPTY_CODE)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const inputsRef = useRef<(HTMLInputElement | null)[]>([])
  const submittingRef = useRef(false)

  const submit = useCallback(
    async (code: string) => {
      if (submittingRef.current || phone === null) {
        return
      }
      submittingRef.current = true
      setIsSubmitting(true)
      setError(null)
      try {
        await login(phone, code)
        navigate('/catalog', { replace: true })
      } catch (submitError) {
        setDigits(EMPTY_CODE)
        setError(submitError instanceof ApiError ? submitError.message : NETWORK_ERROR)
        inputsRef.current[0]?.focus()
      } finally {
        submittingRef.current = false
        setIsSubmitting(false)
      }
    },
    [login, navigate, phone],
  )

  /** Записывает цифры начиная с ячейки index; при полном коде — авто-сабмит. */
  function fillFrom(index: number, raw: string) {
    const chars = raw.replace(/\D/g, '').split('')
    if (chars.length === 0) {
      setDigits((prev) => prev.map((digit, i) => (i === index ? '' : digit)))
      return
    }
    const next = [...digits]
    let cursor = index
    for (const char of chars) {
      if (cursor >= CODE_LENGTH) {
        break
      }
      next[cursor] = char
      cursor += 1
    }
    setDigits(next)
    const target = Math.min(cursor, CODE_LENGTH - 1)
    inputsRef.current[target]?.focus()
    if (next.every((digit) => digit !== '')) {
      void submit(next.join(''))
    }
  }

  function handleChange(index: number, event: ChangeEvent<HTMLInputElement>) {
    fillFrom(index, event.target.value)
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault()
    const text = event.clipboardData.getData('text')
    fillFrom(index, text)
  }

  /** Backspace в пустой ячейке возвращает фокус в предыдущую. */
  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Backspace' || digits[index] !== '') {
      return
    }
    const previous = index - 1
    if (previous >= 0) {
      inputsRef.current[previous]?.focus()
    }
  }

  if (phone === null) {
    return <Navigate to="/login" replace />
  }

  return (
    <AuthShell>
      <section className={styles.card}>
        <div className={styles.heading}>
          <h1 className={styles.title}>Подтверждение</h1>
          <p className={styles.subtitle}>
            Введите код, отправленный на
            <br />
            {phone}.
          </p>
        </div>

        <div className={styles.cells}>
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(node) => {
                inputsRef.current[index] = node
              }}
              className={digit !== '' ? styles.cellFilled : styles.cell}
              value={digit}
              onChange={(event) => handleChange(index, event)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              onPaste={(event) => handlePaste(index, event)}
              aria-label={`Цифра ${index + 1}`}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={CODE_LENGTH}
              type="text"
            />
          ))}
        </div>

        {error !== null && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button
          type="button"
          className={styles.submit}
          onClick={() => void submit(digits.join(''))}
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Проверяем…' : 'Войти'}
        </button>

        <p className={styles.resend}>
          Нет кода?{' '}
          <button
            type="button"
            className={styles.resendButton}
            onClick={() => {
              sendCode(phone).catch((resendError: unknown) => {
                setError(resendError instanceof ApiError ? resendError.message : NETWORK_ERROR)
              })
            }}
          >
            Прислать код снова
          </button>
        </p>

        <p className={styles.caption}>Код действует 10 минут.</p>
      </section>
    </AuthShell>
  )
}
