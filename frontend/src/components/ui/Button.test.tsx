import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Button from './Button'

describe('Button', () => {
  it('рендерит текст и по умолчанию primary', () => {
    render(<Button>Запросить в аренду</Button>)

    const button = screen.getByRole('button', { name: 'Запросить в аренду' })
    expect(button).toBeInTheDocument()
    expect(button.className).toContain('primary')
  })

  it('применяет заданный variant', () => {
    render(<Button variant="secondary">Показать ещё</Button>)

    expect(screen.getByRole('button').className).toContain('secondary')
  })

  it('вызывает onClick по клику', () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Click</Button>)

    fireEvent.click(screen.getByRole('button'))

    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
