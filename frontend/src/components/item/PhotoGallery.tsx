import { useState } from 'react'
import type { Photo } from '../../api/types'
import { BoxIcon } from '../icons'
import styles from './PhotoGallery.module.css'

interface PhotoGalleryProps {
  photos: Photo[]
  /** Подпись под галереей (например, «3 фото · Все аксессуары в комплекте»). */
  caption?: string
  /** Название вещи — alt главного фото. */
  title: string
}

/** Галерея фото (макет 2026-14): главное фото + миниатюры, активная с акцентной рамкой. */
export default function PhotoGallery({ photos, caption, title }: PhotoGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const activePhoto = photos[activeIndex]

  return (
    <div className={styles.gallery}>
      <div className={styles.main}>
        {activePhoto !== undefined ? (
          <img src={activePhoto.url} alt={title} className={styles.mainImage} />
        ) : (
          <div className={styles.placeholder} aria-hidden="true">
            <BoxIcon size={48} />
          </div>
        )}
      </div>
      {photos.length > 0 && (
        <div className={styles.thumbnails}>
          {photos.map((photo, index) => (
            <button
              key={photo.id}
              type="button"
              className={index === activeIndex ? `${styles.thumb} ${styles.thumbActive}` : styles.thumb}
              onClick={() => setActiveIndex(index)}
              aria-label={`Фото ${index + 1}`}
              aria-current={index === activeIndex}
            >
              <img src={photo.url} alt="" className={styles.thumbImage} />
            </button>
          ))}
        </div>
      )}
      {caption !== undefined && caption !== '' && (
        <p className={`${styles.caption} h-caption`}>{caption}</p>
      )}
    </div>
  )
}
