import { useMutation, useQuery } from '@tanstack/react-query'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { categoriesApi, itemsApi } from '../../api/endpoints'
import { ApiError } from '../../api/errors'
import type { ItemCreate, RentalFormat } from '../../api/types'
import { InfoIcon, UploadIcon } from '../../components/icons'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { useAuth } from '../../auth/AuthContext'
import { buildItemCreate, validateNewItemForm, type NewItemFormErrors, type NewItemFormValues } from './newItemForm'
import styles from './NewItemPage.module.css'

const DEAL_OPTIONS: Array<{ value: RentalFormat; label: string }> = [
  { value: 'free', label: 'Бесплатно' },
  { value: 'barter', label: 'Бартер' },
  { value: 'money', label: 'Деньги' },
]

const INITIAL_VALUES: NewItemFormValues = {
  title: '',
  description: '',
  categoryId: '',
  dealType: 'free',
  pricePerDay: '',
  depositAmount: '',
}

/** Экран создания объявления (макет 2026-28). */
export default function NewItemPage() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [values, setValues] = useState<NewItemFormValues>(INITIAL_VALUES)
  const [errors, setErrors] = useState<NewItemFormErrors>({})
  const [apiErrorMessage, setApiErrorMessage] = useState<string | null>(null)

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  })

  const createMutation = useMutation({
    mutationFn: (data: ItemCreate) => itemsApi.create(data),
    onSuccess: (created) => {
      navigate(`/items/${created.id}`)
    },
    onError: (error) => {
      setApiErrorMessage(
        error instanceof ApiError ? error.message : 'Не удалось опубликовать объявление. Попробуйте ещё раз.',
      )
    },
  })

  function setField<K extends keyof NewItemFormValues>(field: K, value: NewItemFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (user === null) {
      return
    }
    const nextErrors = validateNewItemForm(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }
    setApiErrorMessage(null)
    createMutation.mutate(buildItemCreate(values))
  }

  function handleDealChange(event: ChangeEvent<HTMLInputElement>) {
    setField('dealType', event.target.value as RentalFormat)
  }

  return (
    <main className={styles.page}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.heading}>
          <h1 className={styles.title}>Новая вещь</h1>
          <p className={`h-body ${styles.subtitle}`}>Поделитесь полезной вещью с соседями.</p>
        </div>

        {/* Фото: POST файлов в контракте пока нет — поле неактивно. */}
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <p className={`h-label ${styles.sectionLabel}`}>Фото</p>
            <span className={`h-caption ${styles.sectionNote}`}>Скоро</span>
          </div>
          <div className={styles.photoUpload} aria-disabled="true">
            <UploadIcon size={24} />
            <p className={`h-label ${styles.photoUploadTitle}`}>Добавить фото</p>
            <p className={`h-caption ${styles.photoUploadNote}`}>
              Загрузка фото появится позже · JPG или PNG
            </p>
          </div>
        </section>

        <Input
          label="Название"
          value={values.title}
          onChange={(event) => setField('title', event.target.value)}
          placeholder="Шуруповёрт"
          aria-invalid={errors.title !== undefined}
        />
        {errors.title !== undefined && (
          <p className={`h-caption ${styles.errorText}`} role="alert">
            {errors.title}
          </p>
        )}

        <section className={styles.section}>
          <p className={`h-label ${styles.sectionLabel}`} id="description-label">
            Описание
          </p>
          <textarea
            className={styles.textarea}
            value={values.description}
            onChange={(event) => setField('description', event.target.value)}
            placeholder="Шуруповёрт с двумя батареями, зарядкой и набором бит."
            rows={4}
            aria-labelledby="description-label"
          />
        </section>

        <section className={styles.section}>
          <label className={`h-label ${styles.sectionLabel}`} htmlFor="new-item-category">
            Категория
          </label>
          <select
            id="new-item-category"
            className={styles.select}
            value={values.categoryId}
            onChange={(event) => setField('categoryId', event.target.value)}
            aria-invalid={errors.categoryId !== undefined}
          >
            <option value="">Выберите категорию</option>
            {(categoriesQuery.data ?? []).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {errors.categoryId !== undefined && (
            <p className={`h-caption ${styles.errorText}`} role="alert">
              {errors.categoryId}
            </p>
          )}
        </section>

        <fieldset className={styles.fieldset}>
          <legend className={`h-label ${styles.sectionLabel}`}>Формат</legend>
          <div className={styles.dealOptions}>
            {DEAL_OPTIONS.map((option) => {
              const selected = values.dealType === option.value
              return (
                <label
                  key={option.value}
                  className={selected ? `${styles.dealOption} ${styles.dealOptionActive}` : styles.dealOption}
                >
                  <input
                    type="radio"
                    name="deal_type"
                    value={option.value}
                    checked={selected}
                    onChange={handleDealChange}
                    className={styles.dealRadio}
                  />
                  {option.label}
                </label>
              )
            })}
          </div>
        </fieldset>

        {values.dealType === 'money' && (
          <div className={styles.moneyFields}>
            <section className={styles.section}>
              <label className={`h-label ${styles.sectionLabel}`} htmlFor="new-item-price">
                Цена за день
              </label>
              <input
                id="new-item-price"
                className={styles.amountInput}
                type="number"
                min="1"
                inputMode="numeric"
                value={values.pricePerDay}
                onChange={(event) => setField('pricePerDay', event.target.value)}
                placeholder="500"
              />
              {errors.pricePerDay !== undefined && (
                <p className={`h-caption ${styles.errorText}`} role="alert">
                  {errors.pricePerDay}
                </p>
              )}
            </section>
          </div>
        )}

        <section className={styles.section}>
          <label className={`h-label ${styles.sectionLabel}`} htmlFor="new-item-deposit">
            Залог
          </label>
          <input
            id="new-item-deposit"
            className={styles.amountInput}
            type="number"
            min="0"
            inputMode="numeric"
            value={values.depositAmount}
            onChange={(event) => setField('depositAmount', event.target.value)}
            placeholder="2000"
          />
          {errors.depositAmount !== undefined && (
            <p className={`h-caption ${styles.errorText}`} role="alert">
              {errors.depositAmount}
            </p>
          )}
          <p className={`h-caption ${styles.depositHint}`}>Залог возвращается после возврата вещи.</p>
        </section>

        <div className={styles.safetyNote}>
          <InfoIcon size={20} />
          <p className={`h-caption ${styles.safetyText}`}>
            Публикуйте только исправные вещи. Заранее описывайте повреждения.
          </p>
        </div>

        {apiErrorMessage !== null && (
          <p className={`h-body-small ${styles.errorText}`} role="alert">
            {apiErrorMessage}
          </p>
        )}

        <Button type="submit" className={styles.publish} disabled={createMutation.isPending}>
          {createMutation.isPending ? 'Публикуем…' : 'Опубликовать'}
        </Button>
      </form>
    </main>
  )
}
