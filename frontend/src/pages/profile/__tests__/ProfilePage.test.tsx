import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { LocationUpdate, UserProfile } from '../../../api/types'
import { usersApi } from '../../../api/endpoints'
import ProfilePage from '../ProfilePage'

vi.mock('../../../api/endpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/endpoints')>()
  return {
    ...actual,
    usersApi: { ...actual.usersApi, me: vi.fn(), updateMe: vi.fn(), updateLocation: vi.fn() },
  }
})

const mockedMe = usersApi.me as unknown as Mock
const mockedUpdateMe = usersApi.updateMe as unknown as Mock
const mockedUpdateLocation = usersApi.updateLocation as unknown as Mock

const PROFILE: UserProfile = {
  id: 1,
  email: 'anna@example.com',
  phone: '+7 900 000-00-00',
  name: 'Анна',
  bio: 'Люблю кататься',
  latitude: 56.8389,
  longitude: 60.6057,
  address_text: 'г. Екатеринбург, ул. Ленина, 1',
  role: 'user',
  status: 'active',
  wallet_total: 800,
  wallet_held: 200,
  rating: 4.8,
  reviews_count: 12,
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <ProfilePage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mockedMe.mockReset()
  mockedUpdateMe.mockReset()
  mockedUpdateLocation.mockReset()
  mockedMe.mockResolvedValue(PROFILE)
  mockedUpdateMe.mockImplementation((patch: Partial<UserProfile>) =>
    Promise.resolve({ ...PROFILE, ...patch }),
  )
  mockedUpdateLocation.mockImplementation((location: LocationUpdate) =>
    Promise.resolve({
      ...PROFILE,
      latitude: location.lat,
      longitude: location.lon,
      address_text: location.address_text ?? null,
    }),
  )
})

describe('ProfilePage', () => {
  it('показывает данные профиля: имя, телефон, рейтинг, отзывы, био, адрес', async () => {
    renderPage()

    expect(await screen.findByText('Анна')).toBeInTheDocument()
    expect(screen.getByText('+7 900 000-00-00')).toBeInTheDocument()
    expect(screen.getByText(/4,8/)).toBeInTheDocument()
    expect(screen.getByText(/12 отзывов/)).toBeInTheDocument()
    expect(screen.getByText('Люблю кататься')).toBeInTheDocument()
    expect(screen.getByText(/ул\. Ленина, 1/)).toBeInTheDocument()
    expect(screen.getByText('Доступно: 800 ₽ · в залоге: 200 ₽')).toBeInTheDocument()
  })

  it('кнопка «Редактировать» включает режим редактирования', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Редактировать' }))

    expect(screen.getByLabelText('Имя')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeInTheDocument()
  })

  it('поле аватара неактивно с пометкой «Скоро»', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Редактировать' }))

    expect(screen.getByText('Скоро')).toBeInTheDocument()
  })

  it('сохранение вызывает PATCH /users/me с name и bio', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Редактировать' }))

    const nameInput = await screen.findByLabelText('Имя')
    await user.clear(nameInput)
    await user.type(nameInput, 'Мария')
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => {
      expect(mockedUpdateMe).toHaveBeenCalledWith({ name: 'Мария', bio: 'Люблю кататься' })
    })
  })

  it('сохранение вызывает PUT /users/me/location с адресом и координатами профиля', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Редактировать' }))

    const addressInput = await screen.findByLabelText('Адрес')
    await user.clear(addressInput)
    await user.type(addressInput, 'г. Екатеринбург, ул. Мира, 5')
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => {
      expect(mockedUpdateLocation).toHaveBeenCalledWith({
        lat: 56.8389,
        lon: 60.6057,
        address_text: 'г. Екатеринбург, ул. Мира, 5',
      })
    })
  })

  it('ошибка валидации: пустое имя не отправляет PATCH', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Редактировать' }))

    await user.clear(await screen.findByLabelText('Имя'))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Укажите имя')).toBeInTheDocument()
    expect(mockedUpdateMe).not.toHaveBeenCalled()
  })

  it('после сохранения возвращается в режим просмотра с новыми данными', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Редактировать' }))

    const nameInput = await screen.findByLabelText('Имя')
    await user.clear(nameInput)
    await user.type(nameInput, 'Мария')
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByRole('button', { name: 'Редактировать' })).toBeInTheDocument()
    expect(screen.getByText('Мария')).toBeInTheDocument()
  })
})
