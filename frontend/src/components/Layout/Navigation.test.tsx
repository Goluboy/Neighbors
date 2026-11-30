import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { UserProfile } from '../../api/types'
import { usersApi } from '../../api/endpoints'
import Navigation from './Navigation'
import styles from './Navigation.module.css'

vi.mock('../../api/endpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/endpoints')>()
  return {
    ...actual,
    usersApi: { ...actual.usersApi, me: vi.fn() },
  }
})

const mockedUsersMe = usersApi.me as unknown as Mock

const PROFILE_WITHOUT_CITY: Pick<UserProfile, 'location'> = { location: null }
const PROFILE_WITH_CITY: Pick<UserProfile, 'location'> = {
  location: { lat: 56.8389, lon: 60.6057, address_text: 'г. Верхняя Пышма, ул. Ленина, 1' },
}

function renderNavigation(initialPath = '/catalog', props: { unreadCount?: number } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Navigation {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mockedUsersMe.mockReset()
  mockedUsersMe.mockResolvedValue(PROFILE_WITHOUT_CITY)
})

describe('Navigation', () => {
  it('рендерит лого-ссылку на /catalog', () => {
    renderNavigation()

    const logo = screen.getByRole('link', { name: 'neighbors' })
    expect(logo).toHaveAttribute('href', '/catalog')
  })

  it('рендерит выбор города с заглушкой «Екатеринбург», пока город не загружен', () => {
    renderNavigation()

    expect(screen.getByText('Екатеринбург')).toBeInTheDocument()
  })

  it('показывает город из профиля, когда он есть', async () => {
    mockedUsersMe.mockResolvedValue(PROFILE_WITH_CITY)

    renderNavigation()

    expect(await screen.findByText('Верхняя Пышма')).toBeInTheDocument()
  })

  it('рендерит три таба с нужными маршрутами', () => {
    renderNavigation()

    expect(screen.getByRole('link', { name: /Каталог/ })).toHaveAttribute('href', '/catalog')
    expect(screen.getByRole('link', { name: /Мои вещи/ })).toHaveAttribute('href', '/my-items')
    expect(screen.getByRole('link', { name: /Сообщения/ })).toHaveAttribute('href', '/chats')
  })

  it('выделяет активный таб по маршруту', () => {
    renderNavigation('/my-items')

    expect(screen.getByRole('link', { name: /Мои вещи/ })).toHaveClass(styles.active)
    expect(screen.getByRole('link', { name: /Каталог/ })).not.toHaveClass(styles.active)
  })

  it('рендерит аватар-ссылку на /profile и кнопку «Поделиться вещью» на /items/new', () => {
    renderNavigation()

    expect(screen.getByRole('link', { name: 'Профиль' })).toHaveAttribute('href', '/profile')
    expect(screen.getByRole('link', { name: /Поделиться вещью/ })).toHaveAttribute(
      'href',
      '/items/new',
    )
  })

  it('показывает красную точку у колокольчика только при unreadCount > 0', () => {
    const { rerender } = renderNavigation('/catalog', { unreadCount: 0 })
    expect(document.querySelector(`.${styles.unreadDot}`)).toBeNull()

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/catalog']}>
          <Navigation unreadCount={3} />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(document.querySelector(`.${styles.unreadDot}`)).not.toBeNull()
  })
})
