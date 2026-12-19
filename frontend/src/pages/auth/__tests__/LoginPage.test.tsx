import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../api/errors'
import LoginPage from '../LoginPage'

const authMocks = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  sendCode: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({
  useAuth: () => authMocks,
}))

function LocationProbe() {
  const location = useLocation()
  const state = location.state as { email?: string; password?: string; name?: string } | null
  return (
    <div
      data-testid="probe"
      data-pathname={location.pathname}
      data-email={state?.email ?? ''}
      data-password={state?.password ?? ''}
      data-name={state?.name ?? ''}
    />
  )
}

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify" element={<LocationProbe />} />
        <Route path="/catalog" element={<div>Каталог открыт</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  authMocks.login.mockReset()
  authMocks.register.mockReset()
  authMocks.sendCode.mockReset()
})

describe('LoginPage', () => {
  it('рендерит форму входа по email и паролю', () => {
    renderLogin()

    expect(screen.getByRole('heading', { name: 'Войти' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Пароль')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Войти' })).toBeDisabled()
  })

  it('блокирует вход при некорректном email', () => {
    renderLogin()

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'not-an-email' } })
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'secret123' } })

    expect(screen.getByText(/корректный email/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Войти' })).toBeDisabled()
  })

  it('успешный вход вызывает login и переходит в каталог', async () => {
    authMocks.login.mockResolvedValue(undefined)
    renderLogin()

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' User@Example.com ' } })
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'secret123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Войти' }))

    await waitFor(() => {
      expect(authMocks.login).toHaveBeenCalledWith('user@example.com', 'secret123')
    })
    expect(await screen.findByText('Каталог открыт')).toBeInTheDocument()
  })

  it('при ошибке входа показывает message из ApiError', async () => {
    authMocks.login.mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'Неверный email или пароль'))
    renderLogin()

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } })
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'wrongpass' } })
    fireEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(await screen.findByText('Неверный email или пароль')).toBeInTheDocument()
    expect(screen.queryByText('Каталог открыт')).toBeNull()
  })

  it('при сетевой ошибке входа показывает общий текст', async () => {
    authMocks.login.mockRejectedValue(new Error('network down'))
    renderLogin()

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } })
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'secret123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(await screen.findByText(/не удалось выполнить запрос/i)).toBeInTheDocument()
  })

  it('в режиме регистрации требует пароль от 8 символов', () => {
    renderLogin()

    fireEvent.click(screen.getByRole('button', { name: 'Регистрация' }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.com' } })
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'short' } })

    expect(screen.getByText(/не короче 8 символов/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Получить код' })).toBeDisabled()
  })

  it('регистрация отправляет код и переходит на /verify с данными формы', async () => {
    authMocks.sendCode.mockResolvedValue(undefined)
    renderLogin()

    fireEvent.click(screen.getByRole('button', { name: 'Регистрация' }))
    fireEvent.change(screen.getByLabelText('Имя'), { target: { value: 'Анна' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.com' } })
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'secret123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Получить код' }))

    await waitFor(() => {
      expect(authMocks.sendCode).toHaveBeenCalledWith('new@example.com')
    })
    const probe = await screen.findByTestId('probe')
    expect(probe).toHaveAttribute('data-pathname', '/verify')
    expect(probe).toHaveAttribute('data-email', 'new@example.com')
    expect(probe).toHaveAttribute('data-password', 'secret123')
    expect(probe).toHaveAttribute('data-name', 'Анна')
  })

  it('при ошибке отправки кода остаётся на /login и показывает message', async () => {
    authMocks.sendCode.mockRejectedValue(new ApiError(429, 'RESEND_TOO_SOON', 'Код уже отправлен, попробуйте позже'))
    renderLogin()

    fireEvent.click(screen.getByRole('button', { name: 'Регистрация' }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.com' } })
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'secret123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Получить код' }))

    expect(await screen.findByText('Код уже отправлен, попробуйте позже')).toBeInTheDocument()
    expect(screen.queryByTestId('probe')).toBeNull()
  })
})
