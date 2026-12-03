import { useQuery } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { queryClient } from '@/lib/queryClient'
import type { ChangePasswordRequest, LoginRequest, LoginResponse, User } from './types'

export const authApi = {
  me: () => http.get<User>('/me').then((r) => r.data),
  login: (body: LoginRequest) => http.post<LoginResponse>('/auth/login', body).then((r) => r.data),
  logout: () => http.post('/auth/logout'),
  changePassword: (body: ChangePasswordRequest) => http.post('/auth/change-password', body),
}

export const authKeys = { me: ['me'] as const }

export const meQuery = { queryKey: authKeys.me, queryFn: authApi.me, staleTime: Infinity }

/** Reads the signed-in user from the React Query cache of GET /me (works for both JWT and mock sessions). */
export const getCurrentMe = () => queryClient.getQueryData<User>(authKeys.me) ?? null

export const useMe = () => useQuery(meQuery)
