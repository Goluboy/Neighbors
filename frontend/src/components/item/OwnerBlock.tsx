import type { UserPublic } from '../../api/types'
import { pluralizeReviews } from '../../utils/format'
import { UserIcon } from '../icons'
import styles from './OwnerBlock.module.css'

interface OwnerBlockProps {
  owner: UserPublic
  /** Для владельца вещи показываем «Ваше объявление» (макет 2026-21). */
  isOwner: boolean
}

/** Блок автора объявления: имя (или «Ваше объявление»), рейтинг и число отзывов. */
export default function OwnerBlock({ owner, isOwner }: OwnerBlockProps) {
  return (
    <div className={styles.owner}>
      {owner.avatar_url !== null ? (
        <img src={owner.avatar_url} alt="" className={styles.avatar} />
      ) : (
        <span className={styles.avatarPlaceholder} aria-hidden="true">
          <UserIcon size={20} />
        </span>
      )}
      <div className={styles.info}>
        <p className={`h-body-small ${styles.name}`}>
          {isOwner ? 'Ваше объявление' : (owner.name ?? 'Сосед')}
        </p>
        <p className={`h-caption ${styles.meta}`}>
          Рейтинг {owner.rating ?? 0} · {owner.reviews_count} {pluralizeReviews(owner.reviews_count)}
        </p>
      </div>
    </div>
  )
}
