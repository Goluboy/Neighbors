import type { ItemCreate, RentalFormat } from '../../api/types'

export interface NewItemFormValues {
  title: string
  description: string
  categoryId: string
  dealType: RentalFormat
  pricePerDay: string
  depositAmount: string
}

export type NewItemFormField = 'title' | 'categoryId' | 'dealType' | 'pricePerDay' | 'depositAmount'

export type NewItemFormErrors = Partial<Record<NewItemFormField, string>>

function parseAmount(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.')
  if (trimmed === '') {
    return null
  }
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

/**
 * Клиентская валидация формы создания объявления.
 * Цена за день обязательна только для deal_type = money; пустой залог допустим (0).
 */
export function validateNewItemForm(values: NewItemFormValues): NewItemFormErrors {
  const errors: NewItemFormErrors = {}

  if (values.title.trim() === '') {
    errors.title = 'Укажите название'
  }
  if (values.categoryId === '') {
    errors.categoryId = 'Выберите категорию'
  }

  if (values.dealType === 'money') {
    const price = parseAmount(values.pricePerDay)
    if (price === null) {
      errors.pricePerDay = 'Укажите цену за день'
    } else if (price <= 0) {
      errors.pricePerDay = 'Цена должна быть больше нуля'
    }
  }

  if (values.depositAmount.trim() !== '') {
    const deposit = parseAmount(values.depositAmount)
    if (deposit === null || deposit < 0) {
      errors.depositAmount = 'Залог — неотрицательное число'
    }
  }

  return errors
}

/** Собирает тело POST /items по контракту; photo_ids не отправляется (загрузка фото — позже). */
export function buildItemCreate(values: NewItemFormValues): ItemCreate {
  const body: ItemCreate = {
    title: values.title.trim(),
    description: values.description.trim(),
    category_id: values.categoryId,
    deposit_amount: parseAmount(values.depositAmount) ?? 0,
    deal_type: values.dealType,
  }
  if (values.dealType === 'money') {
    body.price_per_day = parseAmount(values.pricePerDay) ?? 0
  }
  return body
}
