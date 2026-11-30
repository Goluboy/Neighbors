import { useEffect, useRef, useState } from 'react'
import { SearchIcon } from '../icons'
import styles from './SearchBar.module.css'

interface SearchBarProps {
  /** Применённое (дебаунснутое) значение запроса. */
  value: string
  /** Вызывается через 300 мс после остановки ввода. */
  onChange: (q: string) => void
}

const DEBOUNCE_MS = 300

/** Строка поиска каталога: bg-soft, h 52, чип «⌘ K», debounce 300 мс, фокус по Ctrl/Cmd+K. */
export default function SearchBar({ value, onChange }: SearchBarProps) {
  const [draft, setDraft] = useState(value)
  const [prevValue, setPrevValue] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)

  // Синхронизация при внешнем изменении (сброс фильтров и т.п.) — паттерн
  // «adjust state during render», без эффекта.
  if (value !== prevValue) {
    setDraft(value)
    setPrevValue(value)
  }

  // Debounce ввода → параметр q.
  useEffect(() => {
    if (draft === value) {
      return
    }
    const timer = window.setTimeout(() => onChange(draft), DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [draft, value, onChange])

  // Ctrl/Cmd+K — фокус на поиск.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className={styles.search}>
      <SearchIcon className={styles.icon} />
      <input
        ref={inputRef}
        type="search"
        className={styles.input}
        placeholder="Что вы ищете?"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        aria-label="Поиск вещей"
      />
      <span className={styles.shortcut} aria-hidden="true">
        ⌘ K
      </span>
    </div>
  )
}
