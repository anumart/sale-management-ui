import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { env } from '@/config/env'
import { mockAdapter } from '@/mocks/adapter'
import { session, type Tokens } from './session'

/** Shared Axios instance. Feature API modules import this, never axios directly. */
export const http = axios.create({
  baseURL: env.apiUrl,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
  // In mock mode every request is answered by the in-memory API in src/mocks
  ...(env.useMock ? { adapter: mockAdapter } : {}),
})

http.interceptors.request.use((config) => {
  const token = session.accessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

/** One refresh at a time: requests that fail together share it */
let refreshing: Promise<void> | null = null

const refresh = () =>
  (refreshing ??= http
    .post<Tokens>('/auth/refresh', { refreshToken: session.refreshToken() })
    .then((r) => session.renew(r.data))
    .finally(() => (refreshing = null)))

// An expired access token is refreshed once and the request retried; if that fails, back to the login page.
http.interceptors.response.use(undefined, async (error: unknown) => {
  if (!(error instanceof AxiosError) || error.response?.status !== 401) throw error
  const config = error.config as (InternalAxiosRequestConfig & { retried?: boolean }) | undefined
  // A 401 from the auth endpoints themselves means wrong credentials or a dead refresh token
  if (!config || config.url?.startsWith('/auth/')) throw error
  if (!config.retried && session.refreshToken()) {
    config.retried = true
    const renewed = await refresh().then(
      () => true,
      () => false,
    )
    if (renewed) return http(config)
  }
  session.clear()
  const back = window.location.pathname + window.location.search
  window.location.assign(`/login?redirect=${encodeURIComponent(back)}`)
  throw error
})

export type ApiError = { message: string; status?: number }

/** Normalise any thrown value into { message, status } for UI display */
export function toApiError(error: unknown): ApiError {
  if (error instanceof AxiosError) {
    // The API answers { error: { code, message } }; the mock answers { message }
    const data = error.response?.data as { message?: string; error?: { message?: string } } | undefined
    return { message: data?.error?.message ?? data?.message ?? error.message, status: error.response?.status }
  }
  return { message: error instanceof Error ? error.message : 'Unexpected error' }
}
