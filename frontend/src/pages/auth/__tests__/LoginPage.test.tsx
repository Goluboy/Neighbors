import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../api/errors'
import LoginPage from '../LoginPage'

const authMocks = vi.hoisted(() => ({
  login: vi.fn(),
  sendCode: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({
  useAuth: () => authMocks,
}))

/** Пробник: показывает, куда произошёл переход и с каким state. */
function LocationProbe() {
  const location = useLocation()
  const phone = (location.state as { phone?: string } | null)?.phone
  return <div data-testid="probe" data-pathname={location.pathname} data-phone={phone ?? ''} />
}

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

function typePhone(value: string) {
  fireEvent.change(screen.getByLabelText('Телефон'), { target: { value } })
}

beforeEach(() => {
  authMocks.login.mockReset()
  authMocks.sendCode.mockReset()
})

describe('LoginPage', () => {
  it('рендерит заголовок, поле телефона и кнопку «Получить код»', () => {
    renderLogin()

    expect(screen.getByRole('heading', { name: 'Войти' })).toBeInTheDocument()
    expect(screen.getByLabelText('Телефон')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Получить код' })).toBeInTheDocument()
  })

  it('кнопка disabled при пустом и невалидном телефоне', () => {
    renderLogin()

    const button = screen.getByRole('button', { name: 'Получить код' })
    expect(button).toBeDisabled()

    typePhone('123')
    expect(button).toBeDisabled()
  })

  it('показывает ошибку валидации под полем для мусорного ввода', () => {
    renderLogin()

    typePhone('abc')
    expect(screen.getByText(/корректн/i)).toBeInTheDocument()
  })

  it('сабмит нормализует телефон и вызывает sendCode', async () => {
    authMocks.sendCode.mockResolvedValue(undefined)
    renderLogin()

    typePhone('8 (912) 345-67-89')
    fireEvent.click(screen.getByRole('button', { name: 'Получить код' }))

    await waitFor(() => {
      expect(authMocks.sendCode).toHaveBeenCalledWith('+79123456789')
    })
  })

  it('после успешного sendCode переходит на /verify со state.phone', async () => {
    authMocks.sendCode.mockResolvedValue(undefined)
    renderLogin()

    typePhone('+79123456789')
    fireEvent.click(screen.getByRole('button', { name: 'Получить код' }))

    await waitFor(() => {
      expect(screen.getByTestId('probe')).toHaveAttribute('data-pathname', '/verify')
    })
    expect(screen.getByTestId('probe')).toHaveAttribute('data-phone', '+79123456789')
  })

  it('при ошибке API показывает message и остаётся на /login', async () => {
    authMocks.sendCode.mockRejectedValue(new ApiError(429, 'rate_limited', 'Слишком часто'))
    renderLogin()

    typePhone('+79123456789')
    fireEvent.click(screen.getByRole('button', { name: 'Получить код' }))

    await waitFor(() => {
      expect(screen.getByText('Слишком часто')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('probe')).toBeNull()
    expect(screen.getByRole('button', { name: 'Получить код' })).toBeEnabled()
  })

  it('ошибка сети показывает общий текст', async () => {
    authMocks.sendCode.mockRejectedValue(new Error('network down'))
    renderLogin()

    typePhone('+79123456789')
    fireEvent.click(screen.getByRole('button', { name: 'Получить код' }))

    await waitFor(() => {
      expect(screen.getByText(/не удалось отправить код/i)).toBeInTheDocument()
    })
  })
})
