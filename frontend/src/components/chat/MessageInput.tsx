import { useState, type FormEvent } from 'react'
import { PaperclipIcon, SendIcon } from '../icons'
import styles from './MessageInput.module.css'

interface MessageInputProps {
  /** Отправить сообщение (мутация из ChatPage). Резолв — сообщение доставлено. */
  onSend: (content: string) => Promise<unknown>
  disabled?: boolean
}

/** Поле ввода сообщения (макет 2026:35): клип, input, кнопка отправки. */
export default function MessageInput({ onSend, disabled = false }: MessageInputProps) {
  const [content, setContent] = useState('')
  const [isSending, setIsSending] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = content.trim()
    if (trimmed === '' || isSending) {
      return
    }
    setIsSending(true)
    try {
      await onSend(trimmed)
      setContent('')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <form className={styles.composer} onSubmit={(event) => void handleSubmit(event)}>
      <button
        type="button"
        className={styles.attach}
        aria-label="Прикрепить файл"
        disabled
        title="Вложения появятся позже"
      >
        <PaperclipIcon size={20} />
      </button>
      <input
        className={styles.input}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder="Сообщение..."
        aria-label="Сообщение"
        maxLength={2000}
        disabled={disabled}
      />
      <button
        type="submit"
        className={styles.send}
        aria-label="Отправить"
        disabled={disabled || isSending || content.trim() === ''}
      >
        <SendIcon size={20} />
      </button>
    </form>
  )
}
