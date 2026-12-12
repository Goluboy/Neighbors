import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { Category, Item } from '../../../api/types'
import { categoriesApi, itemsApi } from '../../../api/endpoints'
import NewItemPage from '../NewItemPage'

vi.mock('../../../api/endpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/endpoints')>()
  return {
    ...actual,
    categoriesApi: { ...actual.categoriesApi, list: vi.fn() },
    itemsApi: { ...actual.itemsApi, create: vi.fn() },
  }
})

vi.mock('../../../auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

import { useAuth } from '../../../auth/AuthContext'

const mockedCategoriesList = categoriesApi.list as unknown as Mock
const mockedCreate = itemsApi.create as unknown as Mock
const mockedUseAuth = useAuth as unknown as Mock

const CATEGORIES: Category[] = [
  {
    id: 'cat-1',
    name: 'Ремонт',
    slug: 'repair',
    description: null,
    icon_url: null,
    is_active: true,
    sort_order: 1,
  },
]

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/items/new']}>
        <Routes>
          <Route path="/items/new" element={<NewItemPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mockedCategoriesList.mockReset().mockResolvedValue(CATEGORIES)
  mockedCreate.mockReset()
  mockedUseAuth.mockReturnValue({
    user: {
      id: 'user-2',
      name: 'Пётр',
      avatar_url: null,
      rating: 5,
      reviews_count: 1,
      distance_m: null,
    },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    sendCode: vi.fn(),
    logout: vi.fn(),
  })
})

async function fillMoneyForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Название'), 'Шуруповёрт')
  await user.type(screen.getByLabelText('Описание'), 'С двумя батареями')
  await user.selectOptions(screen.getByLabelText('Категория'), 'cat-1')
  await user.click(screen.getByRole('radio', { name: 'Деньги' }))
  await user.type(screen.getByLabelText('Цена за день'), '500')
  await user.type(screen.getByLabelText('Залог'), '2000')
}

describe('NewItemPage', () => {
  it('загружает категории в select', async () => {
    renderPage()
    await screen.findByRole('option', { name: 'Ремонт' })
    expect(mockedCategoriesList).toHaveBeenCalled()
  })

  it('показывает ошибки валидации и не отправляет пустую форму', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))

    expect(screen.getByText('Укажите название')).toBeInTheDocument()
    // «Выберите категорию» — и placeholder option, и текст ошибки (role=alert).
    expect(screen.getAllByText('Выберите категорию')).toHaveLength(2)
    expect(mockedCreate).not.toHaveBeenCalled()
  })

  it('для money требует цену за день', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.type(screen.getByLabelText('Название'), 'Шуруповёрт')
    await user.selectOptions(screen.getByLabelText('Категория'), 'cat-1')
    await user.click(screen.getByRole('radio', { name: 'Деньги' }))
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))

    expect(screen.getByText('Укажите цену за день')).toBeInTheDocument()
    expect(mockedCreate).not.toHaveBeenCalled()
  })

  it('успешный сабмит money вызывает itemsApi.create с телом по контракту', async () => {
    const user = userEvent.setup()
    mockedCreate.mockResolvedValue({ id: 'created-1' } as Item)
    renderPage()
    await fillMoneyForm(user)
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))

    await waitFor(() => {
      expect(mockedCreate).toHaveBeenCalledWith({
        title: 'Шуруповёрт',
        description: 'С двумя батареями',
        category_id: 'cat-1',
        deposit_amount: 2000,
        deal_type: 'money',
        price_per_day: 500,
      })
    })
  })

  it('для free цена за день не отправляется', async () => {
    const user = userEvent.setup()
    mockedCreate.mockResolvedValue({ id: 'created-1' } as Item)
    renderPage()
    await user.type(screen.getByLabelText('Название'), 'Стремянка')
    await user.selectOptions(screen.getByLabelText('Категория'), 'cat-1')
    await user.click(screen.getByRole('radio', { name: 'Бесплатно' }))
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))

    await waitFor(() => {
      expect(mockedCreate).toHaveBeenCalledWith(
        expect.not.objectContaining({ price_per_day: expect.anything() }),
      )
    })
    expect(mockedCreate).toHaveBeenCalledWith(
      expect.objectContaining({ deal_type: 'free' }),
    )
  })

  it('поле фото неактивно с подписью «Скоро»', () => {
    renderPage()
    expect(screen.getByText('Скоро')).toBeInTheDocument()
  })
})
