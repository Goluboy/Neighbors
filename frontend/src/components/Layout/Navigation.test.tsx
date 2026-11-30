import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import Navigation from './Navigation'
import styles from './Navigation.module.css'

function renderNavigation(initialPath = '/catalog', props: { unreadCount?: number } = {}) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Navigation {...props} />
    </MemoryRouter>,
  )
}

describe('Navigation', () => {
  it('рендерит лого-ссылку на /catalog', () => {
    renderNavigation()

    const logo = screen.getByRole('link', { name: 'neighbors' })
    expect(logo).toHaveAttribute('href', '/catalog')
  })

  it('рендерит выбор города с заглушкой «Екатеринбург»', () => {
    renderNavigation()

    expect(screen.getByText('Екатеринбург')).toBeInTheDocument()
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
      <MemoryRouter initialEntries={['/catalog']}>
        <Navigation unreadCount={3} />
      </MemoryRouter>,
    )
    expect(document.querySelector(`.${styles.unreadDot}`)).not.toBeNull()
  })
})
