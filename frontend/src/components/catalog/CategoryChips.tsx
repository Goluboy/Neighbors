import type { Category, UUID } from '../../api/types'
import styles from './CategoryChips.module.css'

interface CategoryChipsProps {
  categories: Category[]
  /** Активная категория; null — «Все вещи». */
  activeId: UUID | null
  onSelect: (categoryId: UUID | null) => void
}

/** Чипы категорий: «Все вещи» + GET /categories; активный — accent bg, белый текст. */
export default function CategoryChips({ categories, activeId, onSelect }: CategoryChipsProps) {
  return (
    <div className={styles.chips} role="tablist" aria-label="Категории">
      <button
        type="button"
        role="tab"
        aria-selected={activeId === null}
        className={
          activeId === null ? `${styles.chip} ${styles.chipActive}` : styles.chip
        }
        onClick={() => onSelect(null)}
      >
        Все вещи
      </button>
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          role="tab"
          aria-selected={activeId === category.id}
          className={
            activeId === category.id
              ? `${styles.chip} ${styles.chipActive}`
              : styles.chip
          }
          onClick={() => onSelect(category.id)}
        >
          {category.name}
        </button>
      ))}
    </div>
  )
}
