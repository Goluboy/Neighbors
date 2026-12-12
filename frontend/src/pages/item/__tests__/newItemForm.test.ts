import { describe, expect, it } from 'vitest'
import { buildItemCreate, validateNewItemForm } from '../newItemForm'

const base = {
  title: 'Шуруповёрт',
  description: 'С двумя батареями',
  categoryId: 'cat-1',
  dealType: 'money' as const,
  pricePerDay: '500',
  depositAmount: '2000',
}

describe('validateNewItemForm', () => {
  it('не находит ошибок у корректной money-формы', () => {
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

  it('для money требует цену за день', () => {
    const errors = validateNewItemForm({ ...base, pricePerDay: '' })
    expect(errors.pricePerDay).toBeTruthy()
  })

  it('для money цена должна быть положительным числом', () => {
    expect(validateNewItemForm({ ...base, pricePerDay: '0' }).pricePerDay).toBeTruthy()
    expect(validateNewItemForm({ ...base, pricePerDay: '-5' }).pricePerDay).toBeTruthy()
    expect(validateNewItemForm({ ...base, pricePerDay: 'abc' }).pricePerDay).toBeTruthy()
  })

  it('для free/barter цена не требуется', () => {
    expect(validateNewItemForm({ ...base, dealType: 'free', pricePerDay: '' })).toEqual({})
    expect(validateNewItemForm({ ...base, dealType: 'barter', pricePerDay: '' })).toEqual({})
  })

  it('залог — неотрицательное число (пустое допустимо)', () => {
    expect(validateNewItemForm({ ...base, depositAmount: '' })).toEqual({})
    expect(validateNewItemForm({ ...base, depositAmount: '-1' }).depositAmount).toBeTruthy()
    expect(validateNewItemForm({ ...base, depositAmount: 'десять' }).depositAmount).toBeTruthy()
  })
})

describe('buildItemCreate', () => {
  it('собирает тело money-запроса по контракту', () => {
    expect(buildItemCreate(base)).toEqual({
      title: 'Шуруповёрт',
      description: 'С двумя батареями',
      category_id: 'cat-1',
      deposit_amount: 2000,
      deal_type: 'money',
      price_per_day: 500,
    })
  })

  it('для free не отправляет price_per_day', () => {
    const body = buildItemCreate({ ...base, dealType: 'free', pricePerDay: '' })
    expect(body.price_per_day).toBeUndefined()
    expect(body.deal_type).toBe('free')
  })

  it('пустой залог превращает в 0, описание обрезается', () => {
    const body = buildItemCreate({ ...base, dealType: 'free', pricePerDay: '', depositAmount: '', description: '  текст  ' })
    expect(body.deposit_amount).toBe(0)
    expect(body.description).toBe('текст')
  })

  it('не отправляет photo_ids', () => {
    expect(buildItemCreate(base).photo_ids).toBeUndefined()
  })
})
