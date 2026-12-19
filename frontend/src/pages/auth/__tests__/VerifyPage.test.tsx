import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../api/errors'
import VerifyPage from '../VerifyPage'

const authMocks = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  sendCode: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({
  useAuth: () => authMocks,
}))

const EMAIL = 'anna@example.com'
const PASSWORD = 'secret123'

function renderVerify(state?: { email: string; password: string; name?: string }) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/verify', state }]}>
      <Routes>
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/login" element={<div>Форма входа</div>} />
        <Route path="/catalog" element={<div>Каталог открыт</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

function cell(index: number) {
  return screen.getByLabelText(`Цифра ${index + 1}`) as HTMLInputElement
}

beforeEach(() => {
  authMocks.login.mockReset()
  authMocks.register.mockReset()
  authMocks.sendCode.mockReset()
})

describe('VerifyPage', () => {
  it('без email и пароля в location.state редиректит на /login', () => {
    renderVerify()

    expect(screen.getByText('Форма входа')).toBeInTheDocument()
  })

  it('показывает email в подписи', () => {
    renderVerify({ email: EMAIL, password: PASSWORD })

    expect(screen.getByText(EMAIL)).toBeInTheDocument()
  })

  it('ввод четырёх цифр вызывает register с email, кодом, паролем и именем', async () => {
    authMocks.register.mockResolvedValue(undefined)
    renderVerify({ email: EMAIL, password: PASSWORD, name: 'Анна' })

    '1234'.split('').forEach((digit, index) => {
      fireEvent.change(cell(index), { target: { value: digit } })
    })

    await waitFor(() => {
      expect(authMocks.register).toHaveBeenCalledWith(EMAIL, '1234', PASSWORD, 'Анна')
    })
    expect(await screen.findByText('Каталог открыт')).toBeInTheDocument()
  })

  it('вставка 4 цифр из буфера заполняет ячейки и подтверждает', async () => {
    authMocks.register.mockResolvedValue(undefined)
    renderVerify({ email: EMAIL, password: PASSWORD })

    fireEvent.paste(cell(0), {
      clipboardData: { getData: () => '9876' } as unknown as DataTransfer,
    })

    expect(cell(0)).toHaveValue('9')
    expect(cell(3)).toHaveValue('6')
    await waitFor(() => {
      expect(authMocks.register).toHaveBeenCalledWith(EMAIL, '9876', PASSWORD, undefined)
    })
  })

  it('backspace в пустой ячейке возвращает фокус в предыдущую', () => {
    renderVerify({ email: EMAIL, password: PASSWORD })

    fireEvent.change(cell(0), { target: { value: '1' } })
    fireEvent.change(cell(1), { target: { value: '2' } })
    expect(cell(2)).toHaveFocus()

    fireEvent.keyDown(cell(2), { key: 'Backspace' })
    expect(cell(1)).toHaveFocus()
  })

  it('при неверном коде показывает ошибку и очищает ячейки', async () => {
    authMocks.register.mockRejectedValue(new ApiError(400, 'INVALID_CODE', 'Неверный или истёкший код'))
    renderVerify({ email: EMAIL, password: PASSWORD })

    '9999'.split('').forEach((digit, index) => {
      fireEvent.change(cell(index), { target: { value: digit } })
    })

    await waitFor(() => {
      expect(screen.getByText('Неверный или истёкший код')).toBeInTheDocument()
    })
    expect(cell(0)).toHaveValue('')
    expect(cell(3)).toHaveValue('')
    expect(screen.queryByText('Каталог открыт')).toBeNull()
  })

  it('«Прислать код снова» повторно вызывает sendCode с email', async () => {
    authMocks.sendCode.mockResolvedValue(undefined)
    renderVerify({ email: EMAIL, password: PASSWORD })

    fireEvent.click(screen.getByRole('button', { name: 'Прислать код снова' }))

    await waitFor(() => {
      expect(authMocks.sendCode).toHaveBeenCalledWith(EMAIL)
    })
  })
})
