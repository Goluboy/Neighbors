import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { Booking } from '../../../api/types'
import { bookingsApi, itemsApi } from '../../../api/endpoints'
import { ApiError } from '../../../api/errors'
import { makeItemDetails } from '../../../components/item/__tests__/fixtures'
import ItemDetailPage from '../ItemDetailPage'

vi.mock('../../../api/endpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/endpoints')>()
  return {
    ...actual,
    itemsApi: { ...actual.itemsApi, get: vi.fn() },
    bookingsApi: { ...actual.bookingsApi, create: vi.fn() },
  }
})

vi.mock('../../../auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

import { useAuth } from '../../../auth/AuthContext'

const mockedGet = itemsApi.get as unknown as Mock
const mockedCreateBooking = bookingsApi.create as unknown as Mock
const mockedUseAuth = useAuth as unknown as Mock

const RENTER = {
  id: 'user-2',
  name: 'Пётр',
  avatar_url: null,
  rating: 5,
  reviews_count: 1,
  distance_m: null,
}
const OWNER = { ...RENTER, id: 'owner-1', name: 'Иван Иванов' }

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/items/item-1']}>
        <Routes>
          <Route path="/items/:id" element={<ItemDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function setAuthUser(user: typeof RENTER | null) {
  mockedUseAuth.mockReturnValue({
    user,
    isAuthenticated: user !== null,
    isLoading: false,
    login: vi.fn(),
    sendCode: vi.fn(),
    logout: vi.fn(),
  })
}

beforeEach(() => {
  mockedGet.mockReset()
  mockedCreateBooking.mockReset()
  setAuthUser(RENTER)
})

describe('ItemDetailPage — арендатор', () => {
  it('показывает вещь, владельца и форму запроса брони', async () => {
    mockedGet.mockResolvedValue(makeItemDetails({ ownerId: 'owner-1' }))
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Шуруповёрт' })).toBeInTheDocument()
    expect(screen.getByText('Иван Иванов')).toBeInTheDocument()
    expect(screen.getByLabelText('Дата начала')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Запросить в аренду' })).toBeInTheDocument()
    expect(screen.queryByText('Управление объявлением')).not.toBeInTheDocument()
  })

  it('не падает, когда бэкенд не возвращает массив photos', async () => {
    const itemWithoutPhotos = makeItemDetails({ ownerId: 'owner-1' })
    delete itemWithoutPhotos.photos
    mockedGet.mockResolvedValue(itemWithoutPhotos)
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Шуруповёрт' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Запросить в аренду' })).toBeInTheDocument()
  })

  it('валидирует даты: возврат не раньше начала', async () => {
    const user = userEvent.setup()
    mockedGet.mockResolvedValue(makeItemDetails({ ownerId: 'owner-1' }))
    renderPage()

    await screen.findByRole('button', { name: 'Запросить в аренду' })
    fireEvent.change(screen.getByLabelText('Дата начала'), { target: { value: '2026-12-06' } })
    fireEvent.change(screen.getByLabelText('Дата возврата'), { target: { value: '2026-12-04' } })
    await user.click(screen.getByRole('button', { name: 'Запросить в аренду' }))

    expect(screen.getByText('Дата возврата не может быть раньше даты начала')).toBeInTheDocument()
    expect(mockedCreateBooking).not.toHaveBeenCalled()
  })

  it('успешный сабмит отправляет бронь и очищает форму', async () => {
    const user = userEvent.setup()
    mockedGet.mockResolvedValue(makeItemDetails({ ownerId: 'owner-1' }))
    mockedCreateBooking.mockResolvedValue({ id: 'booking-1' } as Booking)
    renderPage()

    await screen.findByRole('button', { name: 'Запросить в аренду' })
    fireEvent.change(screen.getByLabelText('Дата начала'), { target: { value: '2026-12-04' } })
    fireEvent.change(screen.getByLabelText('Дата возврата'), { target: { value: '2026-12-06' } })
    await user.click(screen.getByRole('button', { name: 'Запросить в аренду' }))

    await waitFor(() => {
      expect(mockedCreateBooking).toHaveBeenCalledWith({
        item_id: 'item-1',
        start_date: '2026-12-04T00:00:00Z',
        end_date: '2026-12-06T23:59:59Z',
      })
    })
    expect(await screen.findByText(/Запрос отправлен/)).toBeInTheDocument()
    expect(screen.getByLabelText('Дата начала')).toHaveValue('')
  })
})

describe('ItemDetailPage — владелец', () => {
  it('показывает панель управления вместо формы брони', async () => {
    setAuthUser(OWNER)
    mockedGet.mockResolvedValue(makeItemDetails({ ownerId: 'owner-1' }))
    renderPage()

    expect(await screen.findByText('Ваше объявление')).toBeInTheDocument()
    expect(screen.getByText('Управление объявлением')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Скрыть' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Запросить в аренду' }),
    ).not.toBeInTheDocument()
  })
})

describe('ItemDetailPage — ошибка загрузки', () => {
  it('404 показывает empty-стейт со ссылкой в каталог', async () => {
    const notFound = new ApiError(404, 'not_found', 'Not Found')
    mockedGet.mockRejectedValue(notFound)
    renderPage()

    expect(await screen.findByText('Объявление не найдено')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Вернуться в каталог/ })).toHaveAttribute('href', '/catalog')
  })
})
