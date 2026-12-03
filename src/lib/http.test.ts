import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { validateApiResponse } from '@/api/validators'
import { parseRealApiGroups } from '@/config/env'
import { createSwitchingAdapter, toApiError } from './http'

function makeAxiosError(status: number | undefined, data?: unknown, code = 'ERR_BAD_REQUEST'): AxiosError {
  const config: InternalAxiosRequestConfig = { headers: new AxiosHeaders() }
  const response: AxiosResponse | undefined =
    status !== undefined
      ? {
          status,
          statusText: String(status),
          headers: {},
          config,
          data,
        }
      : undefined
  return new AxiosError('Request failed', code, config, null, response)
}

describe('toApiError', () => {
  it('parses standard 400 VALIDATION_ERROR envelope with details into fieldErrors', () => {
    const err = makeAxiosError(400, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'ข้อมูลไม่ถูกต้อง',
        details: [
          { field: 'phone', message: 'เบอร์โทรนี้มีผู้ใช้แล้ว' },
          { field: 'firstName', message: 'กรุณากรอกชื่อ' },
          { field: 'phone', message: 'ข้อผิดพลาดลำดับสองไม่ควรทับอันแรก' },
        ],
      },
    })

    expect(toApiError(err)).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'ข้อมูลไม่ถูกต้อง',
      status: 400,
      fieldErrors: {
        phone: 'เบอร์โทรนี้มีผู้ใช้แล้ว',
        firstName: 'กรุณากรอกชื่อ',
      },
    })
  })

  it('parses 401 UNAUTHORIZED envelope', () => {
    const err = makeAxiosError(401, {
      error: { code: 'UNAUTHORIZED', message: 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง', details: null },
    })

    expect(toApiError(err)).toEqual({
      code: 'UNAUTHORIZED',
      message: 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง',
      status: 401,
      fieldErrors: {},
    })
  })

  it('falls back to Thai default for 403 FORBIDDEN and 404 NOT_FOUND when message is absent', () => {
    expect(toApiError(makeAxiosError(403, { error: { code: 'FORBIDDEN', message: '', details: null } }))).toEqual({
      code: 'FORBIDDEN',
      message: 'ไม่มีสิทธิ์ทำรายการนี้',
      status: 403,
      fieldErrors: {},
    })

    expect(toApiError(makeAxiosError(404, undefined))).toEqual({
      code: 'NOT_FOUND',
      message: 'ไม่พบข้อมูลที่ต้องการ',
      status: 404,
      fieldErrors: {},
    })
  })

  it('parses 409 CONFLICT with API message', () => {
    const err = makeAxiosError(409, {
      error: { code: 'CONFLICT', message: 'เบอร์โทรนี้มีผู้ใช้แล้ว', details: null },
    })

    expect(toApiError(err)).toEqual({
      code: 'CONFLICT',
      message: 'เบอร์โทรนี้มีผู้ใช้แล้ว',
      status: 409,
      fieldErrors: {},
    })
  })

  it('returns generic Thai message for 429 and 5xx without leaking raw server text', () => {
    const err429 = makeAxiosError(429, { error: { code: 'RATE_LIMITED', message: 'Too many requests', details: null } })
    const res429 = toApiError(err429)
    expect(res429.code).toBe('RATE_LIMITED')
    expect(res429.status).toBe(429)
    expect(res429.message).not.toContain('Too many requests')
    expect(res429.message).toMatch(/[ก-๛]/)

    const err500 = makeAxiosError(500, {
      error: { code: 'INTERNAL_ERROR', message: 'NullReferenceException at line 42', details: null },
    })
    const res500 = toApiError(err500)
    expect(res500.code).toBe('INTERNAL_ERROR')
    expect(res500.status).toBe(500)
    expect(res500.message).not.toContain('NullReferenceException')
    expect(res500.message).toMatch(/[ก-๛]/)
  })

  it('keeps backwards compatibility with legacy { message } mock shape', () => {
    const err = makeAxiosError(422, { message: 'กรุณากรอกชื่อ' })
    expect(toApiError(err)).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'กรุณากรอกชื่อ',
      status: 422,
      fieldErrors: {},
    })
  })

  it('returns Thai message for network error and timeout', () => {
    const networkErr = makeAxiosError(undefined, undefined, 'ERR_NETWORK')
    expect(toApiError(networkErr)).toEqual({
      code: 'NETWORK_ERROR',
      message: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
      status: undefined,
      fieldErrors: {},
    })

    const timeoutErr = makeAxiosError(undefined, undefined, 'ECONNABORTED')
    expect(toApiError(timeoutErr)).toEqual({
      code: 'TIMEOUT',
      message: 'การเชื่อมต่อใช้เวลานานเกินกำหนด กรุณาลองใหม่',
      status: undefined,
      fieldErrors: {},
    })
  })

  it('returns generic Thai message for unknown non-Axios errors without leaking English text', () => {
    const res = toApiError(new Error('Something crashed in JS'))
    expect(res).toEqual({
      code: 'UNKNOWN_ERROR',
      message: 'เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่อีกครั้ง',
      status: undefined,
      fieldErrors: {},
    })
    expect(toApiError('raw string').code).toBe('UNKNOWN_ERROR')
    expect(toApiError(null).code).toBe('UNKNOWN_ERROR')
  })
})

describe('validateApiResponse', () => {
  it('logs console.error with path and invalid fields without throwing or logging response body', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(() =>
        validateApiResponse('POST', '/auth/login', {
          accessToken: 'secret-token-value',
          refreshToken: 'secret-refresh-value',
          mustChangePassword: 'not-a-boolean',
        }),
      ).not.toThrow()

      expect(spy).toHaveBeenCalledTimes(1)
      const loggedText = JSON.stringify(spy.mock.calls[0])
      expect(loggedText).toContain('/auth/login')
      expect(loggedText).toContain('user')
      expect(loggedText).toContain('mustChangePassword')
      // R18: must never log token values
      expect(loggedText).not.toContain('secret-token-value')
      expect(loggedText).not.toContain('secret-refresh-value')
    } finally {
      spy.mockRestore()
    }
  })

  it('does not log when payload is valid or endpoint is not registered', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      validateApiResponse('GET', '/unregistered-endpoint', { anything: true })
      expect(spy).not.toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })
})

describe('createSwitchingAdapter', () => {
  const makeConfig = (method: string, url: string): InternalAxiosRequestConfig => ({
    method,
    url,
    headers: new AxiosHeaders(),
  })

  it('routes auth paths to realAdapter while keeping other paths on mockAdapter', async () => {
    const realAdapter = vi.fn<AxiosAdapter>(async (config) => ({
      data: { from: 'real', url: config.url },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }))

    const adapter = createSwitchingAdapter({
      useMock: true,
      realApiGroups: parseRealApiGroups('auth'),
      realAdapter,
    })

    const meRes = await adapter(makeConfig('get', '/me'))
    expect(meRes.data).toEqual({ from: 'real', url: '/me' })
    expect(realAdapter).toHaveBeenCalledTimes(1)

    const loginRes = await adapter(makeConfig('post', '/auth/login'))
    expect(loginRes.data).toEqual({ from: 'real', url: '/auth/login' })
    expect(realAdapter).toHaveBeenCalledTimes(2)

    // Non-auth path (/locations) still resolves via mockAdapter
    const locationsRes = await adapter(makeConfig('get', '/locations'))
    expect(Array.isArray(locationsRes.data)).toBe(true)
    expect(realAdapter).toHaveBeenCalledTimes(2)

    // /media must NOT match /me (stays on mockAdapter -> 404 mock route)
    await expect(adapter(makeConfig('get', '/media'))).rejects.toThrow()
    expect(realAdapter).toHaveBeenCalledTimes(2)
  })

  it('routes all requests to realAdapter when useMock is false', async () => {
    const realAdapter = vi.fn<AxiosAdapter>(async (config) => ({
      data: { from: 'real', url: config.url },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }))

    const adapter = createSwitchingAdapter({
      useMock: false,
      realApiGroups: parseRealApiGroups(''),
      realAdapter,
    })

    const res = await adapter(makeConfig('get', '/locations'))
    expect(res.data).toEqual({ from: 'real', url: '/locations' })
    expect(realAdapter).toHaveBeenCalledTimes(1)
  })
})
