import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { validateApiResponse } from '@/api/validators'
import { env, shouldUseRealApi, type ApiGroup } from '@/config/env'
import { mockAdapter } from '@/mocks/adapter'
import { session, type Tokens } from './session'

const defaultNetworkAdapter = axios.getAdapter(axios.defaults.adapter)

/** Routes each request to the real Axios network adapter or mockAdapter based on VITE_USE_MOCK and VITE_REAL_API (R24). */
export function createSwitchingAdapter(options?: {
  useMock?: boolean
  realApiGroups?: ReadonlySet<ApiGroup>
  realAdapter?: AxiosAdapter
}): AxiosAdapter {
  const realAdapter = options?.realAdapter ?? defaultNetworkAdapter
  return (config) => {
    const useReal = shouldUseRealApi(config.url, {
      useMock: options?.useMock ?? env.useMock,
      realApiGroups: options?.realApiGroups ?? env.realApiGroups,
    })
    return useReal ? realAdapter(config) : mockAdapter(config)
  }
}

/** Shared Axios instance. Feature API modules import this, never axios directly. */
export const http = axios.create({
  baseURL: env.apiUrl,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
  // When VITE_USE_MOCK=false all requests hit the real network adapter;
  // when VITE_USE_MOCK=true each request is routed per path group via VITE_REAL_API.
  ...(env.useMock ? { adapter: createSwitchingAdapter() } : {}),
})

http.interceptors.request.use((config) => {
  const token = session.accessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// In development, validate registered endpoint responses against Zod schemas without ever throwing.
if (import.meta.env.DEV) {
  http.interceptors.response.use((response) => {
    validateApiResponse(response.config.method, response.config.url, response.data)
    return response
  })
}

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

export interface ApiError {
  code: string
  message: string
  status?: number
  fieldErrors: Record<string, string>
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

function defaultCodeForStatus(status?: number): string {
  switch (status) {
    case 400:
    case 422:
      return 'VALIDATION_ERROR'
    case 401:
      return 'UNAUTHORIZED'
    case 403:
      return 'FORBIDDEN'
    case 404:
      return 'NOT_FOUND'
    case 409:
      return 'CONFLICT'
    case 423:
      return 'LOCKED'
    case 429:
      return 'RATE_LIMITED'
    default:
      return status && status >= 500 ? 'INTERNAL_ERROR' : 'UNKNOWN_ERROR'
  }
}

function defaultMessageForStatus(status?: number): string {
  switch (status) {
    case 400:
    case 422:
      return 'ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง'
    case 401:
      return 'กรุณาเข้าสู่ระบบใหม่อีกครั้ง'
    case 403:
      return 'ไม่มีสิทธิ์ทำรายการนี้'
    case 404:
      return 'ไม่พบข้อมูลที่ต้องการ'
    case 409:
      return 'ข้อมูลมีการเปลี่ยนแปลง กรุณารีเฟรชแล้วลองใหม่'
    case 423:
      return 'บัญชีถูกล็อกชั่วคราว กรุณาลองใหม่ภายหลัง'
    case 429:
      return 'ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่'
    default:
      return status && status >= 500
        ? 'เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง'
        : 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'
  }
}

function extractFieldErrors(details: unknown): Record<string, string> {
  const fieldErrors: Record<string, string> = {}
  if (!Array.isArray(details)) return fieldErrors
  for (const item of details) {
    if (isRecord(item) && typeof item.field === 'string' && typeof item.message === 'string') {
      if (!(item.field in fieldErrors)) fieldErrors[item.field] = item.message
    }
  }
  return fieldErrors
}

/** Normalizes any thrown error into { code, message, status, fieldErrors } for UI display (R12, R13). */
export function toApiError(error: unknown): ApiError {
  if (error instanceof AxiosError) {
    if (!error.response) {
      const isTimeout = error.code === 'ECONNABORTED'
      return {
        code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
        message: isTimeout
          ? 'การเชื่อมต่อใช้เวลานานเกินกำหนด กรุณาลองใหม่'
          : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
        status: undefined,
        fieldErrors: {},
      }
    }

    const status = error.response.status
    const data: unknown = error.response.data
    const envelope = isRecord(data) && isRecord(data.error) ? data.error : undefined

    const rawCode = typeof envelope?.code === 'string' && envelope.code.trim() ? envelope.code : undefined
    const rawMessage =
      typeof envelope?.message === 'string' && envelope.message.trim()
        ? envelope.message
        : isRecord(data) && typeof data.message === 'string' && data.message.trim()
          ? data.message
          : undefined

    const code = rawCode ?? defaultCodeForStatus(status)
    const fieldErrors = extractFieldErrors(envelope?.details)

    // R12 & R13: 5xx and 429 always show generic Thai messages (never raw server/stack messages).
    const message =
      status >= 500 || status === 429
        ? defaultMessageForStatus(status)
        : (rawMessage ?? defaultMessageForStatus(status))

    return { code, message, status, fieldErrors }
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: 'เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่อีกครั้ง',
    status: undefined,
    fieldErrors: {},
  }
}
