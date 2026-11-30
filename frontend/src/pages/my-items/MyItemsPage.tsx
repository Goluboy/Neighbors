import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { itemsApi } from '../../api/endpoints'
import type { Item } from '../../api/types'
import { BoxIcon, PlusIcon } from '../../components/icons'
import Button from '../../components/ui/Button'
import { ACTIVE_TAB, HIDDEN_TAB, isActiveItem, mineQueryFor, type MyItemsTab } from './tabs'
import styles from './MyItemsPage.module.css'

const SKELETON_COUNT = 4

/**
 * Ответ GET /items/me может прийти массивом (текущая реализация бэка) или
 * { items, next_cursor } (контракт docs/openapi.yaml) — нормализуем оба варианта
 * (аналогично списку чатов).
 */
function extractItems(response: unknown): Item[] {
  if (Array.isArray(response)) {
    return response as Item[]
  }
  const maybe = response as { items?: Item[] } | null
  return maybe?.items ?? []
}

/** Серый скелетон строки карточки на время загрузки. */
function SkeletonRow() {
  return (
    <div className={styles.card} aria-hidden="true">
      <div className={`${styles.photo} ${styles.skeletonPhoto}`} />
      <div className={styles.details}>
        <div className={`${styles.skeletonLine} ${styles.skeletonTitle}`} />
        <div className={`${styles.skeletonLine} ${styles.skeletonActions}`} />
      </div>
    </div>
  )
}
/** Подпись статуса вещи в карточке владельца. */
function formatItemStatus(status: Item['status']): string {
  switch (status) {
    case 'available':
      return 'Доступна'
    case 'booked':
      return 'Забронирована'
    case 'rented':
      return 'В аренде'
    case 'hidden':
      return 'Скрыта'
  }
}

interface MyItemCardProps {
  item: Item
  onToggleVisibility: (item: Item) => void
  onRemove: (item: Item) => void
  busy: boolean
}

/** Карточка вещи владельца (макет 2026-56): компактный вариант с действиями. */
function MyItemCard({ item, onToggleVisibility, onRemove, busy }: MyItemCardProps) {
  const hidden = item.status === 'hidden'
  return (
    <article className={styles.card}>
      <Link to={`/items/${item.id}`} className={styles.photo} aria-label={item.title}>
        {item.main_photo_url !== null ? (
          <img src={item.main_photo_url} alt="" className={styles.photoImage} />
        ) : (
          <div className={styles.photoPlaceholder} aria-hidden="true">
            <BoxIcon size={28} />
          </div>
        )}
      </Link>
      <div className={styles.details}>
        <div className={styles.titleRow}>
          <Link to={`/items/${item.id}`} className={`h-title ${styles.titleLink}`}>
            {item.title}
          </Link>
          <span
            className={`${styles.statusBadge} ${hidden ? styles.statusHidden : styles.statusActive}`}
          >
            {formatItemStatus(item.status)}
          </span>
        </div>
        <div className={styles.actions}>
          <Button
            variant="secondary"
            onClick={() => onToggleVisibility(item)}
            disabled={busy}
            className={styles.action}
          >
            {hidden ? 'Показать' : 'Скрыть'}
          </Button>
          <Button
            variant="secondary"
            className={styles.action}
            disabled
            title="Редактирование появится позже"
          >
            Редактировать
          </Button>
          <Button
            variant="secondary"
            onClick={() => onRemove(item)}
            disabled={busy}
            className={styles.action}
          >
            Удалить
          </Button>
        </div>
      </div>
    </article>
  )
}

/** Экран «Мои вещи» (макет 2026-56): табы по статусам контракта + карточки с действиями. */
export default function MyItemsPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<MyItemsTab>(ACTIVE_TAB)
  const [actionError, setActionError] = useState<string | null>(null)

  const itemsQuery = useQuery({
    queryKey: ['items', 'me', tab.id],
    queryFn: () => itemsApi.mine(mineQueryFor(tab)),
  })

  const invalidateItems = () => queryClient.invalidateQueries({ queryKey: ['items', 'me'] })

  const hideMutation = useMutation({
    mutationFn: (id: string) => itemsApi.hide(id),
    onSuccess: invalidateItems,
    onError: () => setActionError('Не удалось скрыть объявление'),
  })
  const showMutation = useMutation({
    mutationFn: (id: string) => itemsApi.show(id),
    onSuccess: invalidateItems,
    onError: () => setActionError('Не удалось показать объявление'),
  })
  const removeMutation = useMutation({
    mutationFn: (id: string) => itemsApi.remove(id),
    onSuccess: invalidateItems,
    onError: () => setActionError('Не удалось удалить объявление'),
  })

  const busy = hideMutation.isPending || showMutation.isPending || removeMutation.isPending

  function toggleVisibility(item: Item) {
    setActionError(null)
    if (item.status === 'hidden') {
      showMutation.mutate(item.id)
    } else {
      hideMutation.mutate(item.id)
    }
  }

  function removeItem(item: Item) {
    if (!window.confirm('Удалить объявление безвозвратно?')) {
      return
    }
    setActionError(null)
    removeMutation.mutate(item.id)
  }

  const isLoading = itemsQuery.isLoading
  const isError = itemsQuery.isError
  const items = extractItems(itemsQuery.data).filter((item) =>
    tab.id === 'hidden' ? !isActiveItem(item) : isActiveItem(item),
  )
  const isEmpty = !isLoading && !isError && items.length === 0

  return (
    <main className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.heading}>Мои вещи</h1>
        <Link to="/items/new" className={styles.shareButton}>
          <PlusIcon size={16} />
          <span>Поделиться вещью</span>
        </Link>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Статусы объявлений">
        {[ACTIVE_TAB, HIDDEN_TAB].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === tab.id}
            className={`${styles.tab} ${t.id === tab.id ? styles.tabActive : ''}`}
            onClick={() => setTab(t)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className={styles.list} aria-label="Загрузка объявлений">
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <SkeletonRow key={index} />
          ))}
        </div>
      )}

      {isError && (
        <div className={styles.error}>
          <p className={styles.errorText}>Не удалось загрузить объявления. Попробуйте ещё раз.</p>
          <button type="button" className={styles.retryButton} onClick={() => itemsQuery.refetch()}>
            Повторить
          </button>
        </div>
      )}

      {isEmpty && (
        <div className={styles.empty}>
          <div className={styles.emptyCircle} aria-hidden="true">
            <BoxIcon size={40} />
          </div>
          <p className={styles.emptyTitle}>
            {tab.id === 'hidden' ? 'Скрытых объявлений нет' : 'Здесь пока ничего нет'}
          </p>
          <p className={`h-body-small ${styles.emptyText}`}>
            {tab.id === 'hidden'
              ? 'Скрытые из каталога объявления появятся здесь.'
              : 'Поделитесь вещью — соседи наверняка оценят.'}
          </p>
          {tab.id === 'active' && (
            <Link to="/items/new" className={styles.shareButton}>
              <PlusIcon size={16} />
              <span>Поделиться вещью</span>
            </Link>
          )}
        </div>
      )}

      {!isLoading && !isError && items.length > 0 && (
        <div className={styles.list}>
          {items.map((item) => (
            <MyItemCard
              key={item.id}
              item={item}
              onToggleVisibility={toggleVisibility}
              onRemove={removeItem}
              busy={busy}
            />
          ))}
        </div>
      )}

      {actionError !== null && (
        <p className={`h-body-small ${styles.actionError}`} role="alert">
          {actionError}
        </p>
      )}
    </main>
  )
}
