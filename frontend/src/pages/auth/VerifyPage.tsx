import { useCallback, useRef, useState, type ChangeEvent, type KeyboardEvent, type ClipboardEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import AuthShell from './AuthShell'
import styles from './VerifyPage.module.css'

const CODE_LENGTH = 4
const NETWORK_ERROR = 'Не удалось подтвердить код. Попробуйте снова.'
const EMPTY_CODE = ['', '', '', '']

/** Экран Verification (Figma 2026:8): 4 ячейки кода регистрации, авто-сабмит. */
export default function VerifyPage() {
  const { register, sendCode } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const state = location.state as {
    email?: unknown
    password?: unknown
    name?: unknown
  } | null
  const email = typeof state?.email === 'string' ? state.email : null
  const password = typeof state?.password === 'string' ? state.password : null
  const name = typeof state?.name === 'string' ? state.name : undefined

  const [digits, setDigits] = useState<string[]>(EMPTY_CODE)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const inputsRef = useRef<(HTMLInputElement | null)[]>([])
  const submittingRef = useRef(false)

  const submit = useCallback(
    async (code: string) => {
      if (submittingRef.current || email === null || password === null) {
        return
      }
      submittingRef.current = true
      setIsSubmitting(true)
      setError(null)
      try {
        await register(email, code, password, name)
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
    [register, navigate, email, password, name],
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

  if (email === null || password === null) {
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
            <span>{email}</span>.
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
          {isSubmitting ? 'Проверяем…' : 'Зарегистрироваться'}
        </button>

        <p className={styles.resend}>
          Нет кода?{' '}
          <button
            type="button"
            className={styles.resendButton}
            onClick={() => {
              sendCode(email).catch((resendError: unknown) => {
                setError(resendError instanceof ApiError ? resendError.message : NETWORK_ERROR)
              })
            }}
          >
            Прислать код снова
          </button>
        </p>

        <p className={styles.caption}>Код действует 5 минут.</p>
      </section>
    </AuthShell>
  )
}
