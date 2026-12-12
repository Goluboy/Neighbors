import { useQuery } from '@tanstack/react-query'
import { chatApi } from '../api/endpoints'

/**
 * Счётчик непрочитанных сообщений по всем сделкам (GET /chats/unread-count).
 * Не зависит от useAuth — используется в Layout для бейджа навигации.
 * Опрос раз в 30 секунд (WS появится позже).
 */
export function useUnreadCount(): number {
  const { data } = useQuery({
    queryKey: ['chats-unread-count'],
    queryFn: () => chatApi.unreadCount(),
    refetchInterval: 30_000,
  })
  return data?.total_unread ?? 0
}
