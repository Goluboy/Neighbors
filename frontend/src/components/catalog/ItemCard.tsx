import { Link } from 'react-router-dom'
import type { CatalogItem } from '../../api/types'
import { formatDealBadge, formatDeposit, formatDistance, formatPrice } from '../../utils/format'
import { BoxIcon, HeartIcon, PinIcon } from '../icons'
import styles from './ItemCard.module.css'

/** Серый скелетон карточки на время загрузки. */
export function SkeletonCard() {
  return (
    <div className={styles.card} aria-hidden="true">
      <div className={`${styles.photo} ${styles.skeletonPhoto}`} />
      <div className={styles.details}>
        <div className={`${styles.skeletonLine} ${styles.skeletonTitle}`} />
        <div className={`${styles.skeletonLine} ${styles.skeletonDistance}`} />
        <div className={styles.divider} />
        <div className={`${styles.skeletonLine} ${styles.skeletonTerms}`} />
      </div>
    </div>
  )
}

interface ItemCardProps {
  item: CatalogItem
}

/** Карточка вещи каталога (макет 2005:2): фото 212, чип формата, title, дистанция, цена/залог. */
export default function ItemCard({ item }: ItemCardProps) {
  const distance = formatDistance(item.distance_m ?? null)
  const format = item.format ?? 'free'
  return (
    <Link to={`/items/${item.id}`} className={styles.card}>
      <div className={styles.photo}>
        {item.main_photo_url !== null ? (
          <img src={item.main_photo_url} alt={item.title} className={styles.photoImage} />
        ) : (
          <div className={styles.photoPlaceholder} aria-hidden="true">
            <BoxIcon size={32} />
          </div>
        )}
        <span className={styles.formatChip}>{formatDealBadge(format)}</span>
        <span className={styles.heart} aria-hidden="true">
          <HeartIcon size={18} />
        </span>
      </div>
      <div className={styles.details}>
        <p className={styles.title}>{item.title}</p>
        {distance !== '' && (
          <p className={styles.distance}>
            <PinIcon size={14} />
            <span>{distance}</span>
          </p>
        )}
        <div className={styles.divider} />
        <div className={styles.terms}>
          <span className={styles.price}>{formatPrice(format, null)}</span>
          <span className={styles.deposit}>{formatDeposit(item.deposit_amount)}</span>
        </div>
      </div>
    </Link>
  )
}
