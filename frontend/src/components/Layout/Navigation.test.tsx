import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import Navigation from './Navigation'
import styles from './Navigation.module.css'

function renderNavigation(initialPath = '/catalog') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Navigation />
    </MemoryRouter>,
  )
}

describe('Navigation', () => {
  it('рендерит лого-ссылку на /catalog', () => {
    renderNavigation()

    const logo = screen.getByRole('link', { name: 'neighbors' })
    expect(logo).toHaveAttribute('href', '/catalog')
  })

  it('рендерит три ссылки навигации с нужными маршрутами', () => {
    renderNavigation()

    expect(screen.getByRole('link', { name: 'Catalog' })).toHaveAttribute('href', '/catalog')
    expect(screen.getByRole('link', { name: 'My Items' })).toHaveAttribute('href', '/my-items')
    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute('href', '/chats')
  })

  it('выделяет активную ссылку', () => {
    renderNavigation('/my-items')

    expect(screen.getByRole('link', { name: 'My Items' })).toHaveClass(styles.active)
  })

  it('рендерит ссылку Profile и кнопку Share an item', () => {
    renderNavigation()

    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')
    expect(screen.getByRole('link', { name: /share an item/i })).toHaveAttribute(
      'href',
      '/items/new',
    )
  })
})
