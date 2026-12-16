import { useEffect, useRef } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import type { Message, UUID } from '../api/types'
import { chatApi } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { extractListItems } from '../utils/listResponse'

const PAGE_SIZE = 50
/** Защита от бесконечной докачки на длинных историях. */
const MAX_AUTO_PAGES = 10

/**
 * Абстракция источника сообщений чата над бронированием.
 * Сейчас — REST-поллинг (refetchInterval 5 c) с постраничной историей по next_cursor;
 * позже заменяется на WebSocket без переделки UI: наружу — messages, status flags,
 * fetchNextPage (подгрузка истории) и sendMessage (мутация + инвалидация).
 */
export function useBookingMessages(bookingId: UUID) {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  const query = useInfiniteQuery({
    queryKey: ['booking-messages', bookingId],
    queryFn: ({ pageParam }) =>
      chatApi.listMessages(bookingId, {
        cursor: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      Array.isArray(lastPage) ? undefined : (lastPage.next_cursor ?? undefined),
    refetchInterval: 5_000,
    enabled: bookingId !== '',
  })

  const messages: Message[] =
    query.data?.pages.flatMap((page) => extractListItems<Message>(page)) ?? []
  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : undefined

  // Долистываем историю вперёд по next_cursor до последних сообщений
  // (курсор контракта идёт от старых к новым).
  useEffect(() => {
    if (
      query.hasNextPage &&
      !query.isFetchingNextPage &&
      (query.data?.pages.length ?? 0) < MAX_AUTO_PAGES
    ) {
      void query.fetchNextPage()
    }
  }, [query])

  // Отмечаем чужие сообщения прочитанными (until_message_id — последнее).
  const markedRef = useRef<UUID | null>(null)
  useEffect(() => {
    if (
      lastMessage !== undefined &&
      user !== null &&
      lastMessage.sender_id !== user.id &&
      markedRef.current !== lastMessage.id
    ) {
      markedRef.current = lastMessage.id
      void chatApi.markRead(bookingId, lastMessage.id)
    }
  }, [lastMessage, user, bookingId])

  const sendMessage = (content: string) =>
    chatApi.sendMessage(bookingId, content).then((message) => {
      // Отправленное сразу в кэш — не ждём следующего тика поллинга.
      queryClient.setQueryData<{ pages: { items: Message[]; next_cursor: string | null }[] }>(
        ['booking-messages', bookingId],
        (cached) =>
          cached === undefined
            ? cached
            : {
                ...cached,
                pages: cached.pages.map((page, index) =>
                  index === cached.pages.length - 1 && page.next_cursor === null
                    ? { ...page, items: [...page.items, message] }
                    : page,
                ),
              },
      )
      return message
    })

  return {
    messages,
    isLoading: query.isLoading,
    /** Есть более новые страницы (история не долистана до конца). */
    hasMoreHistory: query.hasNextPage ?? false,
    isLoadingMore: query.isFetchingNextPage,
    fetchNextHistory: () => void query.fetchNextPage(),
    sendMessage,
    /** Идёт докачка/опрос — для индикатора в UI. */
    isPolling: query.isFetching && !query.isLoading,
  }
}
