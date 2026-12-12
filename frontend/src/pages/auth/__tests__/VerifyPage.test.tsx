import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../api/errors'
import VerifyPage from '../VerifyPage'

const authMocks = vi.hoisted(() => ({
  login: vi.fn(),
  sendCode: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({
  useAuth: () => authMocks,
}))

const PHONE = '+79123456789'

function renderVerify(state?: { phone: string }) {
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
  authMocks.sendCode.mockReset()
})

describe('VerifyPage', () => {
  it('без phone в location.state редиректит на /login', () => {
    renderVerify()

    expect(screen.getByText('Форма входа')).toBeInTheDocument()
  })

  it('показывает телефон в подписи', () => {
    renderVerify({ phone: PHONE })

    expect(screen.getByText(new RegExp(PHONE.replace('+', '\\+')))).toBeInTheDocument()
  })

  it('ввод четырёх цифр вызывает авто-verify с phone и кодом', async () => {
    authMocks.login.mockResolvedValue(undefined)
    renderVerify({ phone: PHONE })

    '1234'.split('').forEach((digit, index) => {
      fireEvent.change(cell(index), { target: { value: digit } })
    })

    await waitFor(() => {
      expect(authMocks.login).toHaveBeenCalledWith(PHONE, '1234')
    })
    expect(await screen.findByText('Каталог открыт')).toBeInTheDocument()
  })

  it('вставка 4 цифр из буфера заполняет ячейки и подтверждает', async () => {
    authMocks.login.mockResolvedValue(undefined)
    renderVerify({ phone: PHONE })

    fireEvent.paste(cell(0), {
      clipboardData: { getData: () => '9876' } as unknown as DataTransfer,
    })

    expect(cell(0)).toHaveValue('9')
    expect(cell(3)).toHaveValue('6')
    await waitFor(() => {
      expect(authMocks.login).toHaveBeenCalledWith(PHONE, '9876')
    })
  })

  it('backspace в пустой ячейке возвращает фокус в предыдущую', () => {
    renderVerify({ phone: PHONE })

    fireEvent.change(cell(0), { target: { value: '1' } })
    fireEvent.change(cell(1), { target: { value: '2' } })
    expect(cell(2)).toHaveFocus()

    fireEvent.keyDown(cell(2), { key: 'Backspace' })
    expect(cell(1)).toHaveFocus()
  })

  it('при неверном коде показывает ошибку и очищает ячейки', async () => {
    authMocks.login.mockRejectedValue(new ApiError(400, 'invalid_code', 'Неверный код'))
    renderVerify({ phone: PHONE })

    '9999'.split('').forEach((digit, index) => {
      fireEvent.change(cell(index), { target: { value: digit } })
    })

    await waitFor(() => {
      expect(screen.getByText('Неверный код')).toBeInTheDocument()
    })
    expect(cell(0)).toHaveValue('')
    expect(cell(3)).toHaveValue('')
    expect(screen.queryByText('Каталог открыт')).toBeNull()
  })

  it('«Прислать код снова» повторно вызывает sendCode', async () => {
    authMocks.sendCode.mockResolvedValue(undefined)
    renderVerify({ phone: PHONE })

    fireEvent.click(screen.getByRole('button', { name: 'Прислать код снова' }))

    await waitFor(() => {
      expect(authMocks.sendCode).toHaveBeenCalledWith(PHONE)
    })
  })
})
