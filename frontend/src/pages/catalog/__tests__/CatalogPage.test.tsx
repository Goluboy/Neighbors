import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { CatalogResponse, Category, UserProfile } from '../../../api/types'
import { catalogApi, categoriesApi, usersApi } from '../../../api/endpoints'
import CatalogPage from '../CatalogPage'

vi.mock('../../../api/endpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/endpoints')>()
  return {
    ...actual,
    catalogApi: { ...actual.catalogApi, list: vi.fn() },
    categoriesApi: { ...actual.categoriesApi, list: vi.fn() },
    usersApi: { ...actual.usersApi, me: vi.fn() },
  }
})

const mockedCatalogList = catalogApi.list as unknown as Mock
const mockedCategoriesList = categoriesApi.list as unknown as Mock
const mockedUsersMe = usersApi.me as unknown as Mock

const PROFILE: Pick<UserProfile, 'address_text'> = {
  address_text: 'г. Екатеринбург, ул. Ленина, 1',
}

const CATEGORIES: Category[] = [
  {
    id: 1,
    name: 'Ремонт',
    slug: 'repair',
    description: null,
    icon_url: null,
  },
]

function catalogPage(
  count: number,
  overrides: Partial<CatalogResponse> = {},
  indexOffset = 0,
): CatalogResponse {
  const items = Array.from({ length: count }, (_, index) => ({
    id: `item-${index + indexOffset}`,
    title: `Дрель ${index + indexOffset}`,
    description: '',
    category: {
      id: 1,
      name: 'Ремонт',
      slug: 'repair',
      description: null,
      icon_url: null,
    },
    deposit_amount: 500,
    format: 'free' as const,
    status: 'available' as const,
    main_photo_url: null,
    owner: {
      id: 'owner-1',
      name: 'Сосед',
      avatar_url: null,
      rating: 5,
      reviews_count: 2,
    },
    distance_m: 250,
  }))
  return {
    items,
    meta: { mode: 'local', next_cursor: null },
    ...overrides,
  }
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/catalog']}>
        <CatalogPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mockedCatalogList.mockReset()
  mockedCategoriesList.mockReset()
  mockedCategoriesList.mockResolvedValue(CATEGORIES)
  mockedUsersMe.mockReset()
  mockedUsersMe.mockResolvedValue(PROFILE)
})

describe('CatalogPage', () => {
  it('загружает и показывает вещи каталога', async () => {
    mockedCatalogList.mockResolvedValue(catalogPage(2))

    renderPage()

    expect(await screen.findByText('Дрель 0')).toBeInTheDocument()
    expect(screen.getByText('Дрель 1')).toBeInTheDocument()
    // limit 8 — по брифу.
    expect(mockedCatalogList).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 8, mode: 'local', radius_km: 1 }),
    )
    // Заголовок результатов со склонением.
    expect(screen.getByText('2 вещи напрокат рядом')).toBeInTheDocument()
  })

  it('при пустой локальной выдаче предлагает искать по всему городу', async () => {
    const user = userEvent.setup()
    mockedCatalogList
      .mockResolvedValueOnce(catalogPage(0))
      .mockResolvedValue(catalogPage(3, { meta: { mode: 'city', total_in_radius: 3 } }))

    renderPage()

    const cityButton = await screen.findByRole('button', { name: /Искать по всему городу/ })
    await user.click(cityButton)

    await screen.findByText('Дрель 0')
    expect(mockedCatalogList).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'city' }),
    )
    expect(mockedCatalogList).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ radius_km: expect.anything() }),
    )
  })

  it('догружает следующую страницу по «Показать ещё» из meta.next_cursor', async () => {
    const user = userEvent.setup()
    mockedCatalogList
      .mockResolvedValueOnce(catalogPage(2, { meta: { mode: 'local', next_cursor: 'cursor-1' } }))
      .mockResolvedValue(catalogPage(2, {}, 2))

    renderPage()

    const loadMore = await screen.findByRole('button', { name: 'Показать ещё' })
    await user.click(loadMore)

    await waitFor(() => {
      expect(mockedCatalogList).toHaveBeenLastCalledWith(
        expect.objectContaining({ cursor: 'cursor-1' }),
      )
    })
    expect(await screen.findByText('Дрель 2')).toBeInTheDocument()
    expect(screen.getByText('4 вещи напрокат рядом')).toBeInTheDocument()
  })

  it('при ошибке показывает «Повторить» и перезапрашивает', async () => {
    const user = userEvent.setup()
    mockedCatalogList.mockRejectedValueOnce(new Error('network')).mockResolvedValue(catalogPage(1))

    renderPage()

    const retry = await screen.findByRole('button', { name: 'Повторить' })
    await user.click(retry)

    expect(await screen.findByText('Дрель 0')).toBeInTheDocument()
  })

  it('выбор категории перезапрашивает каталог с category_id', async () => {
    const user = userEvent.setup()
    mockedCatalogList.mockResolvedValue(catalogPage(1))

    renderPage()

    await screen.findByText('Дрель 0')
    await user.click(screen.getByRole('button', { name: 'Ремонт' }))

    await waitFor(() => {
      expect(mockedCatalogList).toHaveBeenLastCalledWith(
        expect.objectContaining({ category_id: 1 }),
      )
    })
  })
})
