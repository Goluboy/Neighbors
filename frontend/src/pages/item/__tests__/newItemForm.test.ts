import { describe, expect, it } from 'vitest'
import { buildItemCreate, validateNewItemForm } from '../newItemForm'

const base = {
  title: 'Шуруповёрт',
  description: 'С двумя батареями',
  categoryId: 'cat-1',
  dealType: 'barter' as const,
  depositAmount: '2000',
}

describe('validateNewItemForm', () => {
  it('не находит ошибок у корректной формы', () => {
    expect(validateNewItemForm(base)).toEqual({})
  })

  it('требует название', () => {
    const errors = validateNewItemForm({ ...base, title: '   ' })
    expect(errors.title).toBeTruthy()
  })

  it('требует категорию', () => {
    const errors = validateNewItemForm({ ...base, categoryId: '' })
    expect(errors.categoryId).toBeTruthy()
  })

  it('принимает форматы free и barter', () => {
    expect(validateNewItemForm({ ...base, dealType: 'free' })).toEqual({})
    expect(validateNewItemForm({ ...base, dealType: 'barter' })).toEqual({})
  })

  it('залог — неотрицательное число (пустое допустимо)', () => {
    expect(validateNewItemForm({ ...base, depositAmount: '' })).toEqual({})
    expect(validateNewItemForm({ ...base, depositAmount: '-1' }).depositAmount).toBeTruthy()
    expect(validateNewItemForm({ ...base, depositAmount: 'десять' }).depositAmount).toBeTruthy()
  })
})

describe('buildItemCreate', () => {
  it('собирает тело запроса с полем format по схеме бэкенда', () => {
    expect(buildItemCreate(base)).toEqual({
      title: 'Шуруповёрт',
      description: 'С двумя батареями',
      category_id: 'cat-1',
      deposit_amount: 2000,
      format: 'barter',
    })
  })

  it('пустой залог превращает в 0, описание обрезается', () => {
    const body = buildItemCreate({
      ...base,
      dealType: 'free',
      depositAmount: '',
      description: '  текст  ',
    })
    expect(body.deposit_amount).toBe(0)
    expect(body.description).toBe('текст')
    expect(body.format).toBe('free')
  })
})
