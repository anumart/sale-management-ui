import { beforeEach, describe, expect, it } from 'vitest'
import { loginResponseSchema, meResponseSchema, pagedUsersResponseSchema } from '@/api/validators'
import { authApi } from '@/features/auth/api'
import { DEMO_PASSWORD, initialUsers } from '@/features/users/mockData'
import { toApiError } from '@/lib/http'
import { session } from '@/lib/session'
import { mockAdapter } from './adapter'

type MockAdapterConfig = Parameters<typeof mockAdapter>[0]

function callMock(
  method: string,
  url: string,
  options: { data?: unknown; params?: Record<string, unknown> } = {},
) {
  const config = {
    method,
    url,
    data: options.data,
    params: options.params,
    headers: {},
  } as unknown as MockAdapterConfig
  return mockAdapter(config)
}

describe('mock parity against Zod response schemas', () => {
  const admin = initialUsers[0]

  beforeEach(() => {
    session.clear()
  })

  it('POST /auth/login response matches loginResponseSchema', async () => {
    const res = await callMock('POST', '/auth/login', {
      data: { phone: admin.phone, password: DEMO_PASSWORD },
    })

    expect(res.status).toBe(200)
    const parsed = loginResponseSchema.safeParse(res.data)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true)
  })

  it('GET /me response matches meResponseSchema', async () => {
    const loginRes = await callMock('POST', '/auth/login', {
      data: { phone: admin.phone, password: DEMO_PASSWORD },
    })
    session.start(loginRes.data as { accessToken: string; refreshToken: string }, false)

    const res = await callMock('GET', '/me')

    expect(res.status).toBe(200)
    const parsed = meResponseSchema.safeParse(res.data)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true)
  })

  it('GET /users response matches pagedUsersResponseSchema', async () => {
    const loginRes = await callMock('POST', '/auth/login', {
      data: { phone: admin.phone, password: DEMO_PASSWORD },
    })
    session.start(loginRes.data as { accessToken: string; refreshToken: string }, false)

    const res = await callMock('GET', '/users', { params: { page: 1, limit: 5 } })

    expect(res.status).toBe(200)
    const parsed = pagedUsersResponseSchema.safeParse(res.data)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true)
    if (parsed.success) {
      expect(parsed.data.items.length).toBeLessThanOrEqual(5)
      expect(parsed.data.total).toBeGreaterThanOrEqual(parsed.data.items.length)
      expect(parsed.data.page).toBe(1)
      expect(parsed.data.limit).toBe(5)
    }
  })

  it('returns standard ErrorEnvelope on wrong login password and preserves Thai message via authApi.login', async () => {
    let caught: unknown
    try {
      await authApi.login({ phone: admin.phone, password: 'wrong-password' })
    } catch (err) {
      caught = err
    }

    expect(caught).toBeDefined()
    const responseData = (caught as { response?: { status: number; data: unknown } }).response?.data
    expect(responseData).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง',
        details: null,
      },
    })
    expect(toApiError(caught)).toEqual({
      code: 'UNAUTHORIZED',
      message: 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง',
      status: 401,
      fieldErrors: {},
    })
  })

  it('returns standard ErrorEnvelope for 404 unknown route and 422 validation error', async () => {
    let notFoundErr: unknown
    try {
      await callMock('GET', '/not-a-real-endpoint')
    } catch (err) {
      notFoundErr = err
    }

    expect((notFoundErr as { response?: { data: unknown } }).response?.data).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'ไม่พบข้อมูลที่ต้องการ',
        details: null,
      },
    })

    let validationErr: unknown
    try {
      await callMock('POST', '/properties', { data: { name: '   ' } })
    } catch (err) {
      validationErr = err
    }

    expect((validationErr as { response?: { data: unknown } }).response?.data).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'กรุณากรอกชื่อ',
        details: [{ field: 'name', message: 'กรุณากรอกชื่อ' }],
      },
    })
    expect(toApiError(validationErr)).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'กรุณากรอกชื่อ',
      status: 422,
      fieldErrors: { name: 'กรุณากรอกชื่อ' },
    })
  })

  it('returns empty inbox (200, not 401) for mock notifications when holding a real API JWT', async () => {
    session.start({ accessToken: 'eyJhbGciOiJIUzI1NiJ9.payload.sig', refreshToken: 'real-refresh-token' }, false)

    const inboxRes = await callMock('GET', '/notifications', { params: { tab: 'all', limit: 20 } })
    expect(inboxRes.status).toBe(200)
    expect(inboxRes.data).toEqual({ items: [], unread: 0, hasMore: false })

    const readRes = await callMock('POST', '/notifications/read-all')
    expect(readRes.status).toBe(200)
  })

  it('supports mock login and notification bell inbox when VITE_REAL_API is empty', async () => {
    const loginRes = await authApi.login({ phone: admin.phone, password: DEMO_PASSWORD })
    session.start(loginRes, false)

    const inboxRes = await callMock('GET', '/notifications', { params: { tab: 'all', limit: 20 } })
    expect(inboxRes.status).toBe(200)
    const inbox = inboxRes.data as { items: unknown[]; unread: number; hasMore: boolean }
    expect(Array.isArray(inbox.items)).toBe(true)
    expect(typeof inbox.unread).toBe('number')
  })
})
