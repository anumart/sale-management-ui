import { z } from 'zod'
import type { components } from './schema'

type UserDto = components['schemas']['UserDto']
type MeResponse = components['schemas']['MeResponse']
type LoginResponse = components['schemas']['LoginResponse']
type PagedResultOfUserDto = components['schemas']['PagedResultOfUserDto']

/** User DTO schema aligned with src/api/openapi.json (id uses z.string() for mock seed compatibility). */
export const userDtoSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  role: z.string(),
  status: z.string(),
  lockedUntil: z.string().nullable(),
  mustChangePassword: z.boolean(),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
  lineUserId: z.string().nullable(),
  lineDisplayName: z.string().nullable(),
  linePictureUrl: z.string().nullable(),
})

export const meResponseSchema = userDtoSchema.extend({
  permissions: z.array(z.string()),
})

export const loginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: userDtoSchema,
  mustChangePassword: z.boolean(),
})

/** Paged user list schema; total/page/limit use z.coerce.number().int() per OpenAPI int|string contract. */
export const pagedUsersResponseSchema = z.object({
  items: z.array(userDtoSchema),
  total: z.coerce.number().int(),
  page: z.coerce.number().int(),
  limit: z.coerce.number().int(),
})

// Compile-time checks ensuring schema outputs match generated OpenAPI types
type AssertAssignable<T, U extends T> = [T, U]
type _SchemaContractChecks = [
  AssertAssignable<UserDto, z.output<typeof userDtoSchema>>,
  AssertAssignable<MeResponse, z.output<typeof meResponseSchema>>,
  AssertAssignable<LoginResponse, z.output<typeof loginResponseSchema>>,
  AssertAssignable<PagedResultOfUserDto, z.output<typeof pagedUsersResponseSchema>>,
]
export type SchemaContractChecks = _SchemaContractChecks

export interface ResponseValidatorEntry {
  method: string
  pattern: string
  schema: z.ZodType
}

/**
 * Registry mapping (HTTP method + path pattern) to its Zod response schema (R23).
 * Registered endpoints: /auth/login, /me, /users (list).
 */
export const responseValidators: readonly ResponseValidatorEntry[] = [
  { method: 'POST', pattern: '/auth/login', schema: loginResponseSchema },
  { method: 'GET', pattern: '/me', schema: meResponseSchema },
  { method: 'GET', pattern: '/users', schema: pagedUsersResponseSchema },
]

/** Normalizes a request URL to a path like "/users" without origin, query string, or "/api" prefix. */
export function normalizeApiPath(url?: string): string {
  const raw = (url ?? '').split('?')[0].replace(/^https?:\/\/[^/]+/, '').replace(/^\/api(?=\/|$)/, '')
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : withSlash
}

function matchesPattern(pattern: string, path: string): boolean {
  const regex = new RegExp(`^${pattern.replace(/:(\w+)/g, '[^/]+')}$`)
  return regex.test(path)
}

export function findResponseValidator(method?: string, url?: string): ResponseValidatorEntry | undefined {
  const normalizedMethod = (method ?? 'GET').toUpperCase()
  const path = normalizeApiPath(url)
  return responseValidators.find((entry) => entry.method === normalizedMethod && matchesPattern(entry.pattern, path))
}

/**
 * Validates an API response against its registered schema in dev mode.
 * Logs path and failing field names via console.error without logging response bodies (R18) and never throws.
 */
export function validateApiResponse(method: string | undefined, url: string | undefined, data: unknown): void {
  try {
    const entry = findResponseValidator(method, url)
    if (!entry) return
    const result = entry.schema.safeParse(data)
    if (!result.success) {
      const path = normalizeApiPath(url)
      const issues = result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      console.error(`[API schema mismatch] ${entry.method} ${path}`, issues)
    }
  } catch (err) {
    console.error('[API schema validator error]', err instanceof Error ? err.message : 'unknown')
  }
}
