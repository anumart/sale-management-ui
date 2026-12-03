import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { handlers, MockHttpError, type MockErrorEnvelope, type MockRequest, type MockValidationError } from './handlers'

const LATENCY_MS = 350

function errorEnvelope(code: string, message: string, details: MockValidationError[] | null = null): MockErrorEnvelope {
  return { error: { code, message, details } }
}

/** Match "/notifications/5/read" against "/notifications/:id/read" */
function matchRoute(method: string, path: string) {
  for (const [key, handler] of Object.entries(handlers)) {
    const [m, pattern] = key.split(' ')
    if (m !== method) continue
    const names: string[] = []
    const regex = new RegExp(
      '^' + pattern.replace(/:(\w+)/g, (_, name: string) => (names.push(name), '([^/]+)')) + '$',
    )
    const hit = path.match(regex)
    if (hit) {
      const params = Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(hit[i + 1])]))
      return { handler, params }
    }
  }
  return null
}

function parseQuery(url: string | undefined, params: unknown): Record<string, unknown> {
  const fromUrl: Record<string, unknown> = {}
  const qs = (url ?? '').split('?')[1]
  if (qs) {
    for (const [key, value] of new URLSearchParams(qs).entries()) {
      fromUrl[key] = value
    }
  }
  return { ...fromUrl, ...((params ?? {}) as Record<string, unknown>) }
}

/** Axios adapter that answers requests from the in-memory mock API */
export const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  await new Promise((r) => setTimeout(r, LATENCY_MS))
  const method = (config.method ?? 'get').toUpperCase()
  const path = (config.url ?? '').split('?')[0].replace(/^https?:\/\/[^/]+/, '').replace(/^\/api(?=\/|$)/, '')
  const route = matchRoute(method, path)

  const respond = (status: number, data: unknown): AxiosResponse => ({
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
  })

  if (!route) {
    const message = 'ไม่พบข้อมูลที่ต้องการ'
    const res = respond(404, errorEnvelope('NOT_FOUND', message, null))
    throw new AxiosError(message, 'ERR_BAD_REQUEST', config, null, res)
  }

  const req: MockRequest = {
    params: route.params,
    query: parseQuery(config.url, config.params),
    body: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
  }

  try {
    // structuredClone so callers never mutate the mock "database" by reference
    return respond(200, structuredClone(route.handler(req)))
  } catch (e) {
    const status = e instanceof MockHttpError ? e.status : 500
    const code = e instanceof MockHttpError ? e.code : 'INTERNAL_ERROR'
    const message = e instanceof MockHttpError ? e.message : 'เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง'
    const details = e instanceof MockHttpError ? e.details : null
    const res = respond(status, errorEnvelope(code, message, details))
    throw new AxiosError(message, String(status), config, null, res)
  }
}
