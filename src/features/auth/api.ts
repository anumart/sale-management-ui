import { useQuery } from '@tanstack/react-query'
import { http } from '@/lib/http'
import type { LoginRequest, LoginResponse, User } from './types'

export const authApi = {
  me: () => http.get<User>('/me').then((r) => r.data),
  login: (body: LoginRequest) => http.post<LoginResponse>('/auth/login', body).then((r) => r.data),
  logout: () => http.post('/auth/logout'),
  changePassword: (body: { newPassword: string; currentPassword?: string }) => http.post('/auth/change-password', body),
}

export const authKeys = { me: ['me'] as const }

export const meQuery = { queryKey: authKeys.me, queryFn: authApi.me, staleTime: Infinity }

export const useMe = () => useQuery(meQuery)
