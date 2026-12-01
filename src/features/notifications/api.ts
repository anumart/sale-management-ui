import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import type { Inbox } from './types'

export type InboxTab = 'all' | 'unread'
export const PAGE_SIZE = 20

export const notificationsApi = {
  list: (tab: InboxTab, limit: number) => http.get<Inbox>('/notifications', { params: { tab, limit } }).then((r) => r.data),
  markRead: (id: string) => http.post(`/notifications/${id}/read`),
  markAllRead: () => http.post('/notifications/read-all'),
}

export const notificationKeys = { all: ['notifications'] as const }

/** Newest first; `limit` grows by a page as the list is scrolled */
export const useNotifications = (tab: InboxTab, limit: number) =>
  useQuery({
    queryKey: [...notificationKeys.all, tab, limit],
    queryFn: () => notificationsApi.list(tab, limit),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })

function useInboxMutation<T>(mutationFn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => qc.invalidateQueries({ queryKey: notificationKeys.all }) })
}

export const useMarkNotificationRead = () => useInboxMutation(notificationsApi.markRead)
export const useMarkAllNotificationsRead = () => useInboxMutation<void>(notificationsApi.markAllRead)
