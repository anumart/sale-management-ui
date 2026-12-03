/**
 * Mock REST endpoints. Each handler receives parsed params/body and returns the JSON body.
 * Throw MockHttpError to return an error status with the standard ErrorEnvelope.
 */
import type { LoginRequest, User } from '@/features/auth/types'
import { useNotificationStore } from '@/features/notifications/store'
import type { Inbox } from '@/features/notifications/types'
import { settingDefinitions, validateSettings, type SettingKey, type Settings } from '@/features/settings/definitions'
import { useSettingsStore } from '@/features/settings/store'
import { useUsersStore, userById } from '@/features/users/store'
import { roles, type AppUser, type Role, type UserInput } from '@/features/users/types'
import { isLocked, normalizePhone } from '@/features/users/utils'
import { logAudit } from '@/features/audit/store'
import { env } from '@/config/env'
import { session } from '@/lib/session'
import type { NewProperty, Property, PropertyQuery } from '@/features/properties/types'
import type { Paged } from '@/types/api'
import * as db from './db'

export interface MockValidationError {
  field: string
  message: string
}

export interface MockErrorEnvelope {
  error: {
    code: string
    message: string
    details: MockValidationError[] | null
  }
}

function defaultErrorCode(status: number): string {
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
    case 429:
      return 'RATE_LIMITED'
    default:
      return 'INTERNAL_ERROR'
  }
}

export class MockHttpError extends Error {
  public readonly code: string
  public readonly details: MockValidationError[] | null

  constructor(
    public status: number,
    message: string,
    code?: string,
    details: MockValidationError[] | null = null,
  ) {
    super(message)
    this.code = code ?? defaultErrorCode(status)
    this.details = details
  }
}

export interface MockRequest {
  params: Record<string, string>
  query: Record<string, unknown>
  body: unknown
}

type Handler = (req: MockRequest) => unknown

const tokensFor = (userId: string) => ({ accessToken: `mock-access-token:${userId}`, refreshToken: `mock-refresh-token:${userId}` })

const rolePermissions: Record<Role, string[]> = {
  admin: ['*'],
  staff: ['catalog:edit', 'procurement:edit', 'logistics:edit', 'production:edit', 'sales:edit'],
  driver: ['my_jobs:view', 'logistics:view', 'sales_visits:edit'],
  production: ['catalog:view', 'production:edit'],
}

function userStatus(u: AppUser): 'active' | 'inactive' | 'locked' {
  if (!u.isActive) return 'inactive'
  if (isLocked(u)) return 'locked'
  return 'active'
}

/** Projects a mock AppUser to the OpenAPI UserDto shape while keeping all existing fields intact. */
function toUserDto(u: AppUser) {
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    phone: u.phone,
    email: u.email,
    role: u.role,
    status: userStatus(u),
    lockedUntil: u.lockedUntil ?? null,
    mustChangePassword: u.mustChangePassword,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    lineUserId: u.lineStatus === 'linked' ? `U-mock-${u.id}` : null,
    lineDisplayName: u.lineDisplayName,
    linePictureUrl: null,
  }
}

const MOCK_TOKEN_PREFIX = 'mock-access-token:'

/** Extracts the mock user id only from mock tokens; returns null for real JWT tokens. */
function mockTokenUserId(): string | null {
  const token = session.accessToken()
  return token?.startsWith(MOCK_TOKEN_PREFIX) ? token.slice(MOCK_TOKEN_PREFIX.length) : null
}

/**
 * Resolves the signed-in mock user when using mock tokens (or VITE_SKIP_LOGIN with no token).
 * Returns null when signed in with a real API JWT so remaining mock handlers do not throw 401.
 */
function optionalMockUser(): AppUser | null {
  if (session.accessToken()) {
    const id = mockTokenUserId()
    return id ? (userById(id) ?? null) : null
  }
  return env.skipLogin ? (userById('u-1') ?? null) : null
}

/** The signed-in mock account; a deactivated one is signed out at once. With VITE_SKIP_LOGIN and no token it is the first admin. */
function currentUser(): AppUser {
  const user = optionalMockUser()
  if (!user?.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
  return user
}

const toMe = (u: AppUser): User & ReturnType<typeof toUserDto> & { permissions: string[] } => ({
  ...toUserDto(u),
  permissions: rolePermissions[u.role],
})

/** "METHOD /path/:param" -> handler */
export const handlers: Record<string, Handler> = {
  'GET /me': () => toMe(currentUser()),

  // Demo accounts and their password are in features/users/mockData.ts
  'POST /auth/login': ({ body }) => {
    const { phone, password } = body as LoginRequest
    const res = useUsersStore.getState().authenticate(phone, password)
    if (!res.ok) throw new MockHttpError(401, res.message, 'UNAUTHORIZED')
    return {
      ...tokensFor(res.user.id),
      user: toUserDto(res.user),
      mustChangePassword: res.user.mustChangePassword,
    }
  },
  'POST /auth/refresh': ({ body }) => {
    const id = (body as { refreshToken?: string } | undefined)?.refreshToken?.split(':')[1]
    if (!userById(id)?.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    return tokensFor(id!)
  },
  'POST /auth/logout': () => {
    const user = optionalMockUser()
    if (user) logAudit({ action: 'logout', entityType: 'User', entityId: user.id, entityLabel: `${user.firstName} ${user.lastName}`, summary: 'ออกจากระบบ' })
    return {}
  },
  'POST /auth/change-password': ({ body }) => {
    const { newPassword, currentPassword } = body as { newPassword: string; currentPassword?: string }
    const user = currentUser()
    // D-06: both regular and forced password changes send currentPassword (the temporary password on first login).
    const res = useUsersStore.getState().changePassword(user.id, newPassword, currentPassword ?? '')
    // 422, not 401: a wrong current password must not sign the user out
    if (!res.ok) throw new MockHttpError(422, res.message, 'VALIDATION_ERROR')
    return {}
  },

  'GET /users': ({ query }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const q = String(query.q ?? '').trim().toLowerCase()
    const role = String(query.role ?? '').trim()
    const status = String(query.status ?? '').trim()
    const page = Math.max(1, Number(query.page ?? 1) || 1)
    const limit = Math.max(1, Number(query.limit ?? 20) || 20)

    const filtered = useUsersStore.getState().users.filter((u) => {
      if (role && u.role !== role) return false
      if (status && userStatus(u) !== status) return false
      if (q) {
        const haystack = `${u.firstName} ${u.lastName} ${u.phone} ${u.email ?? ''}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })

    return {
      items: filtered.slice((page - 1) * limit, page * limit).map(toUserDto),
      total: filtered.length,
      page,
      limit,
    }
  },
  'GET /users/lookup': ({ query }) => {
    const actor = currentUser()
    if (actor.role !== 'admin' && actor.role !== 'staff') {
      throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    }
    const role = String(query.role ?? '').trim() as Role
    if (!roles.includes(role)) {
      throw new MockHttpError(400, 'กรุณาระบุ role ที่ถูกต้อง', 'VALIDATION_ERROR', [{ field: 'role', message: 'กรุณาระบุ role ที่ถูกต้อง' }])
    }
    return useUsersStore
      .getState()
      .users.filter((u) => u.isActive && u.role === role)
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'th'))
      .map(({ id, firstName, lastName, phone }) => ({ id, firstName, lastName, phone }))
  },
  'POST /users': ({ body }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const input = body as UserInput
    const res = useUsersStore.getState().createUser(input)
    if (!res.ok) {
      const isConflict = res.message.includes('ถูกใช้แล้ว') || res.message.includes('มีผู้ใช้แล้ว')
      throw new MockHttpError(isConflict ? 409 : 400, res.message, isConflict ? 'CONFLICT' : 'VALIDATION_ERROR')
    }
    const phone = normalizePhone(input.phone)
    const created = useUsersStore.getState().users.find((u) => u.phone === phone)
    if (!created) throw new MockHttpError(500, 'เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง', 'INTERNAL_ERROR')
    return { user: toUserDto(created), temporaryPassword: res.password }
  },
  'PUT /users/:id': ({ params, body }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const res = useUsersStore.getState().updateUser(params.id, body as UserInput)
    if (!res.ok) {
      if (res.message === 'ไม่พบผู้ใช้') throw new MockHttpError(404, res.message, 'NOT_FOUND')
      const isConflict = res.message.includes('ถูกใช้แล้ว') || res.message.includes('มีผู้ใช้แล้ว') || res.message.includes('ตัวเอง') || res.message.includes('ผู้ดูแลระบบ')
      throw new MockHttpError(isConflict ? 409 : 400, res.message, isConflict ? 'CONFLICT' : 'VALIDATION_ERROR')
    }
    const updated = userById(params.id)
    if (!updated) throw new MockHttpError(404, 'ไม่พบผู้ใช้', 'NOT_FOUND')
    return toUserDto(updated)
  },
  'POST /users/:id/reset-password': ({ params }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const res = useUsersStore.getState().resetPassword(params.id)
    if (!res.ok) throw new MockHttpError(404, res.message, 'NOT_FOUND')
    return { temporaryPassword: res.password }
  },
  'POST /users/:id/unlock': ({ params }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    if (!userById(params.id)) throw new MockHttpError(404, 'ไม่พบผู้ใช้', 'NOT_FOUND')
    useUsersStore.getState().unlockUser(params.id)
    return {}
  },
  'POST /users/:id/deactivate': ({ params }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const res = useUsersStore.getState().setActive(params.id, false)
    if (!res.ok) {
      if (res.message === 'ไม่พบผู้ใช้') throw new MockHttpError(404, res.message, 'NOT_FOUND')
      throw new MockHttpError(409, res.message, 'CONFLICT')
    }
    return {}
  },
  'POST /users/:id/activate': ({ params }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const res = useUsersStore.getState().setActive(params.id, true)
    if (!res.ok) {
      if (res.message === 'ไม่พบผู้ใช้') throw new MockHttpError(404, res.message, 'NOT_FOUND')
      throw new MockHttpError(409, res.message, 'CONFLICT')
    }
    return {}
  },

  'GET /settings': () => {
    const user = optionalMockUser()
    if (!user && !session.isSignedIn()) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    if (user && !user.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    const values = useSettingsStore.getState().values
    return settingDefinitions.map((d) => ({
      key: d.key,
      group: d.group,
      value: values[d.key],
      defaultValue: d.defaultValue,
      unit: d.unit,
      min: d.min,
      max: d.max,
    }))
  },
  'PUT /settings': ({ body }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const incoming = (body as { values?: Partial<Record<SettingKey, number>> } | undefined)?.values
    if (!incoming || typeof incoming !== 'object') {
      throw new MockHttpError(400, 'ข้อมูลการตั้งค่าไม่ถูกต้อง', 'VALIDATION_ERROR')
    }
    const merged: Settings = { ...useSettingsStore.getState().values }
    for (const d of settingDefinitions) {
      if (d.key in incoming) {
        const raw = incoming[d.key]
        merged[d.key] = typeof raw === 'number' ? raw : Number(raw)
      }
    }
    const errors = validateSettings(merged)
    const details = Object.entries(errors)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .map(([field, message]) => ({ field, message }))
    if (details.length > 0) {
      throw new MockHttpError(400, details[0].message, 'VALIDATION_ERROR', details)
    }
    useSettingsStore.getState().save(merged)
    const saved = useSettingsStore.getState().values
    return settingDefinitions.map((d) => ({
      key: d.key,
      group: d.group,
      value: saved[d.key],
      defaultValue: d.defaultValue,
      unit: d.unit,
      min: d.min,
      max: d.max,
    }))
  },

  'GET /properties': ({ query }): Paged<Property> => {
    const q = query as unknown as Partial<PropertyQuery>
    const page = Number(q.page ?? 1)
    const size = Number(q.size ?? 10)
    const text = (q.q ?? '').toString().trim().toLowerCase()
    let list = db.properties.filter(
      (p) =>
        (!q.status || p.status === q.status) &&
        (!text || `${p.code} ${p.name} ${p.type} ${p.city} ${p.status}`.toLowerCase().includes(text)),
    )
    if (q.sortKey) {
      const key = q.sortKey
      const dir = q.sortDir === 'desc' ? -1 : 1
      list = [...list].sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * dir)
    }
    return { items: list.slice((page - 1) * size, page * size), total: list.length }
  },

  'POST /properties': ({ body }) => {
    const input = body as NewProperty
    if (!input?.name?.trim()) {
      throw new MockHttpError(422, 'กรุณากรอกชื่อ', 'VALIDATION_ERROR', [{ field: 'name', message: 'กรุณากรอกชื่อ' }])
    }
    const id = Math.max(0, ...db.properties.map((p) => p.id)) + 1
    const property: Property = {
      id,
      code: db.makeCode(id),
      name: input.name.trim(),
      type: input.type,
      city: input.city,
      price: input.price,
      bedrooms: input.bedrooms,
      description: input.description,
      status: 'available',
    }
    db.properties.unshift(property)
    return property
  },

  'POST /properties/bulk-delete': ({ body }) => {
    const ids = new Set((body as { ids: number[] }).ids)
    for (let i = db.properties.length - 1; i >= 0; i--) {
      if (ids.has(db.properties[i].id)) db.properties.splice(i, 1)
    }
    return { deleted: ids.size }
  },

  'GET /locations': ({ query }) => {
    const text = String(query.q ?? '').trim().toLowerCase()
    return db.cities.filter((c) => c.toLowerCase().includes(text)).slice(0, 8)
  },

  'GET /notifications': ({ query }): Inbox => {
    const user = optionalMockUser()
    // When auth uses real API (JWT token), return an empty inbox instead of 401 so the session stays intact.
    if (!user) {
      if (session.isSignedIn()) return { items: [], unread: 0, hasMore: false }
      throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    }
    if (!user.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    const { notifications, recipients } = useNotificationStore.getState()
    const mine = new Map(recipients.filter((r) => r.userId === user.id).map((r) => [r.notificationId, r]))
    const all = notifications.filter((n) => mine.has(n.id)).map((n) => ({ ...n, read: !!mine.get(n.id)!.readAt }))
    const list = (query.tab === 'unread' ? all.filter((n) => !n.read) : all).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const limit = Number(query.limit ?? 20)
    return { items: list.slice(0, limit), unread: all.filter((n) => !n.read).length, hasMore: list.length > limit }
  },
  'POST /notifications/:id/read': ({ params }) => {
    const user = optionalMockUser()
    if (!user) {
      if (session.isSignedIn()) return {}
      throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    }
    if (!user.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    useNotificationStore.getState().markRead(user.id, params.id)
    return {}
  },
  'POST /notifications/read-all': () => {
    const user = optionalMockUser()
    if (!user) {
      if (session.isSignedIn()) return {}
      throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    }
    if (!user.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    useNotificationStore.getState().markAllRead(user.id)
    return {}
  },
}
