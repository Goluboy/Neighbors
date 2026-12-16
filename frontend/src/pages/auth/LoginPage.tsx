import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import AuthShell from './AuthShell'
import styles from './LoginPage.module.css'

const NETWORK_ERROR = 'Не удалось выполнить запрос. Попробуйте позже.'

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

/** Экран входа и регистрации по email и паролю (UC-1). */
export default function LoginPage() {
  const { login, sendCode } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [apiError, setApiError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const normalizedEmail = email.trim().toLowerCase()
  const emailValid = isValidEmail(normalizedEmail)
  const showEmailError = email.trim() !== '' && !emailValid
  const passwordValid = mode === 'login' ? password.length > 0 : password.length >= 8
  const showPasswordError = mode === 'register' && password !== '' && password.length < 8
  const canSubmit = emailValid && passwordValid && !isSubmitting

  function switchMode(nextMode: 'login' | 'register') {
    setMode(nextMode)
    setApiError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) {
      return
    }
    setApiError(null)
    setIsSubmitting(true)
    try {
      if (mode === 'login') {
        await login(normalizedEmail, password)
        navigate('/catalog', { replace: true })
      } else {
        await sendCode(normalizedEmail)
        navigate('/verify', {
          state: { email: normalizedEmail, password, name: name.trim() || undefined },
        })
      }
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
          <h1 className={styles.title}>{mode === 'login' ? 'Войти' : 'Регистрация'}</h1>
          <p className={styles.subtitle}>Соседство начинается с одного сообщения.</p>
        </div>

        <div className={styles.modeSwitch}>
          <Button
            type="button"
            variant={mode === 'login' ? 'primary' : 'secondary'}
            onClick={() => switchMode('login')}
          >
            Вход
          </Button>
          <Button
            type="button"
            variant={mode === 'register' ? 'primary' : 'secondary'}
            onClick={() => switchMode('register')}
          >
            Регистрация
          </Button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <Input
              label="Имя"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Как вас зовут"
              className={styles.phoneInput}
              autoComplete="name"
            />
          )}
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Введите email"
            className={styles.phoneInput}
            autoComplete="email"
            autoFocus
          />
          {showEmailError && (
            <p className={styles.error} role="alert">
              Введите корректный email, например neighbor@example.com
            </p>
          )}
          <Input
            label="Пароль"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={mode === 'register' ? 'Минимум 8 символов' : 'Введите пароль'}
            className={styles.phoneInput}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
          {showPasswordError && (
            <p className={styles.error} role="alert">
              Пароль должен быть не короче 8 символов
            </p>
          )}
          {apiError !== null && (
            <p className={styles.error} role="alert">
              {apiError}
            </p>
          )}
          <Button type="submit" className={styles.submit} disabled={!canSubmit}>
            {isSubmitting ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Получить код'}
          </Button>
        </form>

        <p className={styles.caption}>
          {mode === 'login'
            ? 'Войдите по email и паролю или переключитесь на регистрацию.'
            : 'Мы отправим код подтверждения на email.'}
        </p>
      </section>
    </AuthShell>
  )
}
