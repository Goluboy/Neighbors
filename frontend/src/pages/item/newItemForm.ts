import type { ItemCreate, RentalFormat } from '../../api/types'

export interface NewItemFormValues {
  title: string
  description: string
  categoryId: string
  dealType: RentalFormat
  depositAmount: string
}

export type NewItemFormField = 'title' | 'categoryId' | 'dealType' | 'depositAmount'

export type NewItemFormErrors = Partial<Record<NewItemFormField, string>>

function parseAmount(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.')
  if (trimmed === '') {
    return null
  }
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

/** Клиентская валидация формы создания объявления; пустой залог допустим (0). */
export function validateNewItemForm(values: NewItemFormValues): NewItemFormErrors {
  const errors: NewItemFormErrors = {}

  if (values.title.trim() === '') {
    errors.title = 'Укажите название'
  }
  if (values.categoryId === '') {
    errors.categoryId = 'Выберите категорию'
  }

  if (values.depositAmount.trim() !== '') {
    const deposit = parseAmount(values.depositAmount)
    if (deposit === null || deposit < 0) {
      errors.depositAmount = 'Залог — неотрицательное число'
    }
  }

  return errors
}

/** Собирает тело POST /items по схеме бэкенда (поле format). */
export function buildItemCreate(values: NewItemFormValues): ItemCreate {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    category_id: values.categoryId,
    deposit_amount: parseAmount(values.depositAmount) ?? 0,
    format: values.dealType,
  }
}
