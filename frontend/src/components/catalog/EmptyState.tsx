import { ArrowRightIcon, SearchIcon } from '../icons'
import styles from './EmptyState.module.css'

interface EmptyStateProps {
  /** Город для текста-подсказки. */
  city: string
  /** Показывать кнопку «Искать по всему городу» (только в режиме local). */
  showCityButton: boolean
  onSearchCity: () => void
}

/** Empty state (макет 2005:4): круг с иконкой, заголовок, подсказка, кнопка city-фолбэка. */
export default function EmptyState({ city, showCityButton, onSearchCity }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <div className={styles.circle} aria-hidden="true">
        <SearchIcon size={40} />
      </div>
      <h2 className={styles.title}>Возможно, стоит поискать чуть дальше.</h2>
      <p className={styles.text}>
        Пока рядом ничего нет. Попробуйте искать по всему {city} или расширить радиус в фильтрах.
      </p>
      {showCityButton && (
        <button type="button" className={styles.cityButton} onClick={onSearchCity}>
          Искать по всему городу
          <ArrowRightIcon size={18} />
        </button>
      )}
      <p className={styles.caption}>Ещё пара кварталов — и возможностей в разы больше.</p>
    </div>
  )
}
