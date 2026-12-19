import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { UserPublic } from '../../../api/types'
import { bookingsApi, chatApi, itemsApi, usersApi } from '../../../api/endpoints'
import {
  makeBookingDetails,
  makeItemDetails,
  makeMessage,
  makeUserPublic,
} from '../../../components/chat/__tests__/fixtures'
import ChatPage from '../ChatPage'

vi.mock('../../../api/endpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/endpoints')>()
  return {
    ...actual,
    bookingsApi: { ...actual.bookingsApi, get: vi.fn(), action: vi.fn(), reportIssue: vi.fn() },
    itemsApi: { ...actual.itemsApi, get: vi.fn() },
    usersApi: { ...actual.usersApi, getPublic: vi.fn() },
    chatApi: {
      ...actual.chatApi,
      listMessages: vi.fn(),
      sendMessage: vi.fn(),
      markRead: vi.fn(),
      unreadCount: vi.fn(),
    },
  }
})

vi.mock('../../../auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

import { useAuth } from '../../../auth/AuthContext'

const mockedGetBooking = bookingsApi.get as unknown as Mock
const mockedAction = bookingsApi.action as unknown as Mock
const mockedReportIssue = bookingsApi.reportIssue as unknown as Mock
const mockedItemGet = itemsApi.get as unknown as Mock
const mockedGetPublic = usersApi.getPublic as unknown as Mock
const mockedListMessages = chatApi.listMessages as unknown as Mock
const mockedSendMessage = chatApi.sendMessage as unknown as Mock
const mockedMarkRead = chatApi.markRead as unknown as Mock
const mockedUseAuth = useAuth as unknown as Mock

const RENTER = {
  id: 'user-2',
  name: 'Пётр Петров',
  avatar_url: null,
  rating: 4.8,
  reviews_count: 12,
}
const OWNER = { ...RENTER, id: 'owner-1', name: 'Иван Иванов' }

function mockBookingGraph(overrides: Parameters<typeof makeBookingDetails>[0] = {}) {
  const details = makeBookingDetails(overrides)
  mockedGetBooking.mockResolvedValue({
    id: details.id,
    item_id: details.item_id,
    renter_id: details.renter_id,
    status: details.status,
    deposit_held_amount: details.deposit_held_amount,
    start_date: details.start_date,
    end_date: details.end_date,
    created_at: details.created_at,
  })
  mockedItemGet.mockResolvedValue(details.item)
  mockedGetPublic.mockImplementation(async (id: string) =>
    id === details.owner.id ? details.owner : details.renter,
  )
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/chats/booking-1']}>
        <Routes>
          <Route path="/chats/:bookingId" element={<ChatPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function setAuthUser(user: UserPublic | null) {
  mockedUseAuth.mockReturnValue({
    user,
    isAuthenticated: user !== null,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    sendCode: vi.fn(),
    logout: vi.fn(),
  })
}

beforeEach(() => {
  mockedGetBooking.mockReset()
  mockedAction.mockReset()
  mockedReportIssue.mockReset()
  mockedItemGet.mockReset()
  mockedGetPublic.mockReset()
  mockedListMessages.mockReset()
  mockedSendMessage.mockReset()
  mockedMarkRead.mockReset()
  mockedListMessages.mockResolvedValue([])
  mockedMarkRead.mockResolvedValue(undefined)
  mockedAction.mockImplementation((_id: string) => Promise.resolve({ id: 'booking-1' }))
  setAuthUser(RENTER)
})

describe('ChatPage — рендер по роли', () => {
  it('арендатор: видит вещь, контрагента и свои действия по approved-брони', async () => {
    mockBookingGraph({ status: 'approved' })
    mockedListMessages.mockResolvedValue([
      makeMessage(),
      makeMessage({ id: 'msg-2', sender_id: 'user-2', content: 'Буду в 18:30' }),
    ])
    renderPage()

    expect(await screen.findByText('Шуруповёрт')).toBeInTheDocument()
    expect(screen.getByText('Иван Иванов')).toBeInTheDocument()
    expect(screen.getByText('Отменить заявку')).toBeInTheDocument()
    expect(screen.getByText('Вещь у меня')).toBeInTheDocument()
    expect(screen.getByText('Отказаться от аренды')).toBeInTheDocument()
    expect(screen.queryByText('Одобрить')).not.toBeInTheDocument()
    expect(screen.getByText('Привет! Шуруповёрт готов. Забирайте в пятницу после 18.')).toBeInTheDocument()
    expect(screen.getByText('Буду в 18:30')).toBeInTheDocument()
  })

  it('владелец: по pending-брони видит Одобрить/Отклонить, а не действия арендатора', async () => {
    setAuthUser(OWNER)
    mockBookingGraph({ status: 'pending' })
    renderPage()

    expect(await screen.findByText('Одобрить')).toBeInTheDocument()
    expect(screen.getByText('Отклонить')).toBeInTheDocument()
    expect(screen.queryByText('Вещь у меня')).not.toBeInTheDocument()
    expect(screen.queryByText('Отменить заявку')).not.toBeInTheDocument()
  })

  it('посторонний пользователь видит «Нет доступа к этой сделке»', async () => {
    setAuthUser({ ...RENTER, id: 'stranger-1' })
    mockBookingGraph({ status: 'pending' })
    renderPage()

    expect(await screen.findByText('Нет доступа к этой сделке')).toBeInTheDocument()
  })
})

describe('ChatPage — отправка сообщения', () => {
  it('вызывает chatApi.sendMessage и чистит input', async () => {
    const user = userEvent.setup()
    mockBookingGraph({ status: 'approved' })
    mockedSendMessage.mockResolvedValue(makeMessage({ id: 'msg-new', sender_id: 'user-2' }))
    renderPage()

    const input = await screen.findByLabelText('Сообщение')
    await user.type(input, 'Заберу в пятницу')
    await user.click(screen.getByRole('button', { name: 'Отправить' }))

    await waitFor(() => {
      expect(mockedSendMessage).toHaveBeenCalledWith('booking-1', 'Заберу в пятницу')
    })
    expect(input).toHaveValue('')
  })
})

describe('ChatPage — действия по брони', () => {
  it('клик по действию вызывает bookingsApi.action', async () => {
    const user = userEvent.setup()
    setAuthUser(OWNER)
    mockBookingGraph({ status: 'pending' })
    renderPage()

    await user.click(await screen.findByText('Одобрить'))

    await waitFor(() => {
      expect(mockedAction).toHaveBeenCalledWith('booking-1', 'approve')
    })
  })

  it('ошибка действия показывает message из ApiError', async () => {
    const user = userEvent.setup()
    setAuthUser(OWNER)
    mockBookingGraph({ status: 'pending' })
    mockedAction.mockRejectedValue(new Error('Нельзя одобрить в текущем статусе'))
    renderPage()

    await user.click(await screen.findByText('Одобрить'))

    expect(await screen.findByText('Нельзя одобрить в текущем статусе')).toBeInTheDocument()
  })

  it('«Вернуть вещь» вызывает initiate-return и показывает подтверждение при неизменном статусе rented', async () => {
    const user = userEvent.setup()
    mockBookingGraph({ status: 'rented' })
    mockedAction.mockResolvedValue({ id: 'booking-1', status: 'rented' })
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Вернуть вещь' }))

    await waitFor(() => {
      expect(mockedAction).toHaveBeenCalledWith('booking-1', 'initiate-return')
    })
    expect(await screen.findByText(/Запрос на возврат отправлен владельцу/)).toHaveAttribute(
      'role',
      'status',
    )
    expect(screen.queryByRole('button', { name: 'Вернуть вещь' })).not.toBeInTheDocument()
    expect(screen.getByText('В аренде')).toBeInTheDocument()
  })

  it('Открыть спор раскрывает форму report-issue и отправляет её', async () => {
    const user = userEvent.setup()
    setAuthUser(OWNER)
    mockBookingGraph({ status: 'rented' })
    mockedReportIssue.mockResolvedValue({ id: 'booking-1' })
    renderPage()

    await user.click(await screen.findByText('Открыть спор'))
    await user.type(await screen.findByLabelText('Что случилось?'), 'Вещь возвращена сломанной')
    await user.click(screen.getByRole('button', { name: 'Открыть спор' }))

    await waitFor(() => {
      expect(mockedReportIssue).toHaveBeenCalledWith('booking-1', {
        issue_type: 'damage',
        reason: 'Вещь возвращена сломанной',
      })
    })
  })
})

describe('ChatPage — числовые идентификаторы бэкенда', () => {
  it('определяет роль владельца по числовым id', async () => {
    setAuthUser({ ...OWNER, id: 1 })
    const owner = makeUserPublic({ id: 1, name: 'Иван Иванов' })
    const renter = makeUserPublic({ id: 2, name: 'Пётр Петров' })
    const item = makeItemDetails({ id: 10, owner })
    mockedGetBooking.mockResolvedValue({
      id: 100,
      item_id: 10,
      renter_id: 2,
      status: 'pending',
      deposit_held_amount: 0,
      start_date: null,
      end_date: null,
      created_at: '2026-12-01T10:00:00Z',
    })
    mockedItemGet.mockResolvedValue(item)
    mockedGetPublic.mockImplementation(async (id: number) => (id === 1 ? owner : renter))
    renderPage()

    expect(await screen.findByText('Одобрить')).toBeInTheDocument()
    expect(screen.getByText('Отклонить')).toBeInTheDocument()
  })
})
