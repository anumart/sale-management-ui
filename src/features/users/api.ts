import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getCurrentMe } from '@/features/auth/api'
import { http } from '@/lib/http'
import { useIsOffice } from '@/lib/permissions'
import { queryClient } from '@/lib/queryClient'
import { roles, type CreatedUserResponse, type PagedUsersResponse, type Role, type UserInput, type UserLookupItem, type UserRecord, type UserStatus } from './types'

const PAGE_LIMIT = 200

export const userKeys = {
  all: ['users'] as const,
  list: () => [...userKeys.all, 'list'] as const,
  lookup: (role: Role) => [...userKeys.all, 'lookup', role] as const,
}

export const usersApi = {
  listPage: (params: { page?: number; limit?: number; q?: string; role?: Role; status?: UserStatus }) =>
    http.get<PagedUsersResponse>('/users', { params }).then((r) => r.data),

  /** Fetches all user pages at limit=200 until every item up to total is loaded (client-side search/filter). */
  async listAll(): Promise<UserRecord[]> {
    const first = await usersApi.listPage({ page: 1, limit: PAGE_LIMIT })
    const items = [...first.items]
    const total = Number(first.total)
    let page = 2
    while (items.length < total) {
      const next = await usersApi.listPage({ page, limit: PAGE_LIMIT })
      if (next.items.length === 0) break
      items.push(...next.items)
      page += 1
    }
    return items
  },

  create: (body: UserInput) => http.post<CreatedUserResponse>('/users', body).then((r) => r.data),
  update: (id: string, body: UserInput) => http.put<UserRecord>(`/users/${id}`, body).then((r) => r.data),
  resetPassword: (id: string) => http.post<{ temporaryPassword: string }>(`/users/${id}/reset-password`).then((r) => r.data),
  unlock: (id: string) => http.post(`/users/${id}/unlock`).then(() => undefined),
  activate: (id: string) => http.post(`/users/${id}/activate`).then(() => undefined),
  deactivate: (id: string) => http.post(`/users/${id}/deactivate`).then(() => undefined),
  lookup: (role: Role) => http.get<UserLookupItem[]>('/users/lookup', { params: { role } }).then((r) => r.data),
}

export const useUsers = () =>
  useQuery({
    queryKey: userKeys.list(),
    queryFn: usersApi.listAll,
  })

/** Active users for pickers. Only admin and staff may call /users/lookup; other roles skip the request to avoid 403. */
export function useUserLookup(role: Role, enabled = true) {
  const isOffice = useIsOffice()
  return useQuery({
    queryKey: userKeys.lookup(role),
    queryFn: () => usersApi.lookup(role),
    enabled: enabled && isOffice,
    staleTime: 60_000,
  })
}

export function useCreateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all }),
  })
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UserInput }) => usersApi.update(id, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all }),
  })
}

export function useResetPassword() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: usersApi.resetPassword,
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all }),
  })
}

export function useUnlockUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: usersApi.unlock,
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all }),
  })
}

export function useActivateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: usersApi.activate,
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all }),
  })
}

export function useDeactivateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: usersApi.deactivate,
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all }),
  })
}

/** Looks up a user's basic snapshot fields (id, firstName, lastName, phone) from React Query caches (/me, lookup, list). */
export function findCachedUser(id: string | null | undefined): UserLookupItem | null {
  if (!id) return null
  const me = getCurrentMe()
  if (me?.id === id) return { id: me.id, firstName: me.firstName, lastName: me.lastName, phone: me.phone }

  for (const role of roles) {
    const looked = queryClient.getQueryData<UserLookupItem[]>(userKeys.lookup(role))
    const hit = looked?.find((u) => u.id === id)
    if (hit) return hit
  }

  const list = queryClient.getQueryData<UserRecord[]>(userKeys.list())
  const fromList = list?.find((u) => u.id === id)
  if (fromList) return { id: fromList.id, firstName: fromList.firstName, lastName: fromList.lastName, phone: fromList.phone }

  return null
}
