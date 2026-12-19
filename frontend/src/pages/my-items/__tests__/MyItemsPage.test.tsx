import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { Item } from '../../../api/types'
import { itemsApi } from '../../../api/endpoints'
import MyItemsPage from '../MyItemsPage'

vi.mock('../../../api/endpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/endpoints')>()
  return {
    ...actual,
    itemsApi: { ...actual.itemsApi, mine: vi.fn(), hide: vi.fn(), show: vi.fn(), remove: vi.fn() },
  }
})

const mockedMine = itemsApi.mine as unknown as Mock
const mockedHide = itemsApi.hide as unknown as Mock
const mockedShow = itemsApi.show as unknown as Mock
const mockedRemove = itemsApi.remove as unknown as Mock

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    title: 'Дрель',
    description: '',
    category: {
      id: 'cat-1',
      name: 'Ремонт',
      slug: 'repair',
      description: null,
      icon_url: null,
    },
    deposit_amount: 500,
    format: 'free',
    status: 'available',
    main_photo_url: null,
    owner: {
      id: 'owner-1',
      name: 'Владелец',
      avatar_url: null,
      rating: null,
      reviews_count: 0,
    },
    ...overrides,
  }
}

function minePage(items: Item[]) {
  return { items, next_cursor: null }
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/my-items']}>
        <MyItemsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mockedMine.mockReset()
  mockedHide.mockReset()
  mockedShow.mockReset()
  mockedRemove.mockReset()
  mockedHide.mockResolvedValue(undefined)
  mockedShow.mockResolvedValue(undefined)
  mockedRemove.mockResolvedValue(undefined)
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

describe('MyItemsPage', () => {
  it('показывает табы «Активные»/«Скрытые» и вещи активного таба', async () => {
    mockedMine.mockResolvedValue(minePage([item({ title: 'Дрель' }), item({ id: 'i2', title: 'Палатка', status: 'rented' })]))

    renderPage()

    expect(screen.getByRole('button', { name: 'Активные' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Скрытые' })).toBeInTheDocument()
    expect(await screen.findByText('Дрель')).toBeInTheDocument()
    expect(screen.getByText('Палатка')).toBeInTheDocument()
    // Таб «Активные» запрашивает весь список (без status), hidden фильтруется на клиенте.
    expect(mockedMine).toHaveBeenCalledWith({})
  })

  it('скрытые вещи не попадают в таб «Активные»', async () => {
    mockedMine.mockResolvedValue(minePage([item({ title: 'Дрель' }), item({ id: 'i2', title: 'Скрытая', status: 'hidden' })]))

    renderPage()

    expect(await screen.findByText('Дрель')).toBeInTheDocument()
    expect(screen.queryByText('Скрытая')).not.toBeInTheDocument()
  })

  it('таб «Скрытые» запрашивает status=hidden и показывает кнопку «Показать»', async () => {
    const user = userEvent.setup()
    mockedMine.mockImplementation(({ status }: { status?: string }) =>
      Promise.resolve(minePage(status === 'hidden' ? [item({ title: 'Скрытая', status: 'hidden' })] : [item({ title: 'Дрель' })])),
    )

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Скрытые' }))

    expect(await screen.findByText('Скрытая')).toBeInTheDocument()
    expect(mockedMine).toHaveBeenLastCalledWith({ status: 'hidden' })
    expect(screen.getByRole('button', { name: 'Показать' })).toBeInTheDocument()
  })

  it('«Скрыть» вызывает itemsApi.hide и перезапрашивает список', async () => {
    const user = userEvent.setup()
    mockedMine.mockResolvedValue(minePage([item({ title: 'Дрель' })]))

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Скрыть' }))

    expect(mockedHide).toHaveBeenCalledWith('item-1')
    await waitFor(() => {
      expect(mockedMine).toHaveBeenCalledTimes(2)
    })
  })

  it('«Показать» в табе «Скрытые» вызывает itemsApi.show', async () => {
    const user = userEvent.setup()
    mockedMine.mockImplementation(({ status }: { status?: string }) =>
      Promise.resolve(minePage(status === 'hidden' ? [item({ title: 'Скрытая', status: 'hidden' })] : [])),
    )

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Скрытые' }))
    await user.click(await screen.findByRole('button', { name: 'Показать' }))

    expect(mockedShow).toHaveBeenCalledWith('item-1')
  })

  it('«Удалить» вызывает itemsApi.remove', async () => {
    const user = userEvent.setup()
    mockedMine.mockResolvedValue(minePage([item({ title: 'Дрель' })]))

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Удалить' }))

    expect(mockedRemove).toHaveBeenCalledWith('item-1')
  })

  it('«Редактировать» неактивна с подсказкой «позже»', async () => {
    mockedMine.mockResolvedValue(minePage([item({ title: 'Дрель' })]))

    renderPage()

    const edit = await screen.findByRole('button', { name: 'Редактировать' })
    expect(edit).toBeDisabled()
    expect(edit).toHaveAttribute('title', 'Редактирование появится позже')
  })

  it('пустой таб показывает empty state с ссылкой «Поделиться вещью»', async () => {
    mockedMine.mockResolvedValue(minePage([]))

    renderPage()

    expect(await screen.findByText(/пока ничего нет/)).toBeInTheDocument()
    // Ссылки на создание объявления — в шапке и в empty state.
    const shareLinks = screen.getAllByRole('link', { name: /Поделиться вещью/ })
    expect(shareLinks.length).toBeGreaterThan(0)
    for (const link of shareLinks) {
      expect(link).toHaveAttribute('href', '/items/new')
    }
  })

  it('при ошибке показывает «Повторить» и перезапрашивает', async () => {
    const user = userEvent.setup()
    mockedMine.mockRejectedValueOnce(new Error('network')).mockResolvedValue(minePage([item({ title: 'Дрель' })]))

    renderPage()

    const retry = await screen.findByRole('button', { name: 'Повторить' })
    await user.click(retry)

    expect(await screen.findByText('Дрель')).toBeInTheDocument()
  })
})
