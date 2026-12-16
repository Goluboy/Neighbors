import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { Booking } from '../../../api/types'
import { bookingsApi, itemsApi, usersApi } from '../../../api/endpoints'
import ChatsPage from '../ChatsPage'

vi.mock('../../../api/endpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/endpoints')>()
  return {
    ...actual,
    bookingsApi: { ...actual.bookingsApi, mine: vi.fn() },
    itemsApi: { ...actual.itemsApi, get: vi.fn() },
    usersApi: { ...actual.usersApi, getPublic: vi.fn() },
  }
})

vi.mock('../../../auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

import { useAuth } from '../../../auth/AuthContext'

const mockedMine = bookingsApi.mine as unknown as Mock
const mockedItemGet = itemsApi.get as unknown as Mock
const mockedGetPublic = usersApi.getPublic as unknown as Mock
const mockedUseAuth = useAuth as unknown as Mock

const USER = {
  id: 'user-2',
  name: 'Пётр Петров',
  avatar_url: null,
  rating: 4.8,
  reviews_count: 12,
  distance_m: null,
}

function makeBooking(overrides: Partial<Booking>): Booking {
  return {
    id: 'booking-1',
    item_id: 'item-1',
    renter_id: 'user-2',
    owner_id: 'owner-1',
    status: 'pending',
    deposit_held_amount: 2000,
    start_date: '2026-12-04T00:00:00Z',
    end_date: '2026-12-06T23:59:59Z',
    created_at: '2026-12-01T10:00:00Z',
    ...overrides,
  }
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/chats']}>
        <Routes>
          <Route path="/chats" element={<ChatsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mockedMine.mockReset()
  mockedItemGet.mockReset()
  mockedGetPublic.mockReset()
  mockedUseAuth.mockReturnValue({
    user: USER,
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    sendCode: vi.fn(),
    logout: vi.fn(),
  })
})

describe('ChatsPage — список бронирований-чатов', () => {
  it('показывает брони в роли арендатора и владельца с вещью и контрагентом', async () => {
    mockedMine.mockImplementation(async ({ as_role }: { as_role?: string }) => {
      if (as_role === 'owner') {
        return [makeBooking({ id: 'booking-2', renter_id: 'user-2', item_id: 'item-2', status: 'rented' })]
      }
      return [makeBooking({ id: 'booking-1', item_id: 'item-1', status: 'pending' })]
    })
    mockedItemGet.mockImplementation(async (id: string) => ({
      id,
      title: id === 'item-1' ? 'Шуруповёрт' : 'Проектор',
      main_photo_url: null,
      owner: { id: id === 'item-1' ? 'owner-1' : 'user-2' },
    }))
    mockedGetPublic.mockImplementation(async (id: string) => ({
      id,
      name: id === 'owner-1' ? 'Иван Иванов' : 'Полина Ермолаева',
      avatar_url: null,
      rating: 5,
      reviews_count: 3,
      distance_m: null,
    }))
    renderPage()

    expect(await screen.findByText('Шуруповёрт')).toBeInTheDocument()
    expect(screen.getByText('Проектор')).toBeInTheDocument()
    expect(screen.getByText('Иван Иванов')).toBeInTheDocument()
    expect(screen.getByText('Полина Ермолаева')).toBeInTheDocument()
    expect(screen.getByText('Ожидает подтверждения')).toBeInTheDocument()
    expect(screen.getByText('В аренде')).toBeInTheDocument()
  })

  it('пустой список — empty-стейт со ссылкой в каталог', async () => {
    mockedMine.mockResolvedValue([])
    renderPage()

    expect(await screen.findByText('Диалогов пока нет')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'В каталог' })).toHaveAttribute('href', '/catalog')
  })
})
