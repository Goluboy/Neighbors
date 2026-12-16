import { Fragment } from 'react'
import type { Message, UUID } from '../../api/types'
import { formatMessageTime } from '../../utils/format'
import styles from './MessageList.module.css'

interface MessageListProps {
  messages: Message[]
  /** id текущего пользователя — его сообщения считаются исходящими. */
  currentUserId: UUID
  /** Есть более новые страницы истории (кнопка «Показать ещё»). */
  hasMore: boolean
  isLoadingMore: boolean
  onLoadMore: () => void
}

/**
 * Лента сообщений (макет 2026:35): исходящие справа на bg-soft,
 * входящие слева на bg-subtle, время мелким caption в пузыре.
 */
export default function MessageList({
  messages,
  currentUserId,
  hasMore,
  isLoadingMore,
  onLoadMore,
}: MessageListProps) {
  if (messages.length === 0) {
    return (
      <div className={styles.empty} role="status">
        <p className={`h-body-small ${styles.emptyText}`}>
          Сообщений пока нет — напишите первым.
        </p>
      </div>
    )
  }

  return (
    <div className={styles.list}>
      {hasMore && (
        <button
          type="button"
          className={styles.loadMore}
          onClick={onLoadMore}
          disabled={isLoadingMore}
        >
          {isLoadingMore ? 'Загрузка…' : 'Показать ещё сообщения'}
        </button>
      )}
      {messages.map((message) => (
        <Fragment key={message.id}>
          <div
            className={
              message.sender_id === currentUserId
                ? `${styles.row} ${styles.outgoing}`
                : styles.row
            }
          >
            <div
              className={
                message.sender_id === currentUserId
                  ? `${styles.bubble} ${styles.bubbleOutgoing}`
                  : `${styles.bubble} ${styles.bubbleIncoming}`
              }
            >
              <p className={`h-body-small ${styles.content}`}>{message.content}</p>
              <p className={styles.time}>{formatMessageTime(message.created_at)}</p>
            </div>
          </div>
        </Fragment>
      ))}
    </div>
  )
}
