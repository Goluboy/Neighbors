import { useMemo, useState } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { categoriesApi, catalogApi } from '../../api/endpoints'
import type { CatalogItem, CatalogMode, UUID } from '../../api/types'
import { useMyProfile } from '../../hooks/useMyProfile'
import { cityFromProfile } from '../../utils/city'
import { ChevronDownIcon, FilterIcon, PinIcon } from '../../components/icons'
import CategoryChips from '../../components/catalog/CategoryChips'
import EmptyState from '../../components/catalog/EmptyState'
import FiltersDrawer from '../../components/catalog/FiltersDrawer'
import ItemCard, { SkeletonCard } from '../../components/catalog/ItemCard'
import SearchBar from '../../components/catalog/SearchBar'
import { formatDistance, pluralizeThings } from '../../utils/format'
import {
  DEFAULT_FILTERS,
  applyClientFilters,
  buildCatalogQuery,
  type CatalogFilters,
} from './filters'
import styles from './CatalogPage.module.css'

const PAGE_SIZE = 8

/** Экран Catalog (макеты 2005:2 / 2005:4 / 4019:89). */
export default function CatalogPage() {
  const [categoryId, setCategoryId] = useState<UUID | null>(null)
  const [q, setQ] = useState('')
  const [filters, setFilters] = useState<CatalogFilters>(DEFAULT_FILTERS)
  const [isFiltersOpen, setIsFiltersOpen] = useState(false)
  const { data: profile } = useMyProfile()
  const city = cityFromProfile(profile ?? null)

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  })

  const catalogQuery = useInfiniteQuery({
    queryKey: ['catalog', { categoryId, q, filters }],
    queryFn: ({ pageParam }) =>
      catalogApi.list(
        buildCatalogQuery(filters, q || undefined, categoryId, PAGE_SIZE, pageParam),
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? lastPage.meta.next_cursor ?? undefined,
  })

  const items = useMemo(
    () => applyClientFilters(catalogQuery.data?.pages.flatMap((page) => page.items) ?? [], filters),
    [catalogQuery.data, filters],
  )

  const meta = catalogQuery.data?.pages[0]?.meta
  const responseMode: CatalogMode = meta?.mode ?? (filters.radiusKm === null ? 'city' : 'local')
  const isLoading = catalogQuery.isLoading
  const isError = catalogQuery.isError

  const isEmpty = !isLoading && !isError && items.length === 0
  const showCityButton = isEmpty && responseMode === 'local'

  const radiusText =
    filters.radiusKm === null ? 'Весь город' : `В радиусе ${formatDistance(filters.radiusKm * 1000)}`

  const resultsTitle = isEmpty
    ? filters.radiusKm === null
      ? 'По всему городу пока ничего нет'
      : `В радиусе ${formatDistance(filters.radiusKm * 1000)} ничего нет`
    : `${items.length} ${pluralizeThings(items.length)} напрокат рядом`

  function searchAcrossCity() {
    setFilters((current) => ({ ...current, radiusKm: null }))
  }

  return (
    <main className={styles.page}>
      {/* Intro (top 120) */}
      <section className={styles.intro}>
        <div>
          <h1 className={styles.introTitle}>Чуть ближе. Гораздо больше общего.</h1>
          <p className={styles.introSubtitle}>
            Берите нужное. Делитесь лишним. Прямо в своём районе.
          </p>
        </div>
        <div className={styles.neighborhoodBadge}>
          <PinIcon size={16} />
          <span>Хорошие вещи — рядом</span>
        </div>
      </section>

      {/* Поиск и категории (top 244) */}
      <section className={styles.controls}>
        <div className={styles.searchRow}>
          <SearchBar value={q} onChange={setQ} />
          <button
            type="button"
            className={styles.filtersButton}
            onClick={() => setIsFiltersOpen(true)}
          >
            <FilterIcon size={20} />
            <span>Фильтры</span>
          </button>
        </div>
        <div className={styles.chipsRow}>
          <CategoryChips
            categories={categoriesQuery.data ?? []}
            activeId={categoryId}
            onSelect={setCategoryId}
          />
          <span className={styles.radiusLabel}>
            <PinIcon size={15} />
            <span>{radiusText}</span>
          </span>
        </div>
      </section>

      {/* Результаты (top 388) */}
      <section>
        <div className={styles.resultsHead}>
          <p className={styles.resultsTitle}>{resultsTitle}</p>
          <span className={styles.sort}>
            Сортировка: сначала ближайшие
            <ChevronDownIcon size={14} />
          </span>
        </div>

        {isLoading && (
          <div className={styles.grid} role="status" aria-label="Загрузка каталога">
            {Array.from({ length: PAGE_SIZE }, (_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        )}

        {isError && (
          <div className={styles.error}>
            <p className={styles.errorText}>Не удалось загрузить каталог. Попробуйте ещё раз.</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={() => catalogQuery.refetch()}
            >
              Повторить
            </button>
          </div>
        )}

        {isEmpty && (
          <EmptyState city={city} showCityButton={showCityButton} onSearchCity={searchAcrossCity} />
        )}

        {!isLoading && !isError && items.length > 0 && (
          <>
            <div className={styles.grid}>
              {items.map((item: CatalogItem) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>

            <div className={styles.pagination}>
                {catalogQuery.hasNextPage && (
                  <button
                    type="button"
                    className={styles.loadMore}
                    onClick={() => catalogQuery.fetchNextPage()}
                    disabled={catalogQuery.isFetchingNextPage}
                  >
                    {catalogQuery.isFetchingNextPage ? 'Загрузка…' : 'Показать ещё'}
                  </button>
                )}
                <p className={styles.shownCount}>
                  {meta?.total_in_radius !== undefined
                    ? `Показано ${items.length} из ${meta.total_in_radius} вещей рядом`
                    : `Показано ${items.length}`}
                </p>
              </div>
          </>
        )}
      </section>

      {/* Community footer (top 1232) */}
      <footer className={styles.community}>
        <span>Меньше покупок. Больше обмена.</span>
        <span>Создано для более дружного района.</span>
      </footer>

      <FiltersDrawer
        open={isFiltersOpen}
        filters={filters}
        onApply={setFilters}
        onClose={() => setIsFiltersOpen(false)}
      />
    </main>
  )
}
