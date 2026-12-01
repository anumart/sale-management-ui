/**
 * Mock REST endpoints. Each handler receives parsed params/body and returns the JSON body.
 * Throw MockHttpError to return an error status.
 */
import type { LoginRequest, User } from '@/features/auth/types'
import { useNotificationStore } from '@/features/notifications/store'
import type { Inbox } from '@/features/notifications/types'
import { useUsersStore, userById } from '@/features/users/store'
import type { AppUser } from '@/features/users/types'
import { logAudit } from '@/features/audit/store'
import { env } from '@/config/env'
import { session } from '@/lib/session'
import type { NewProperty, Property, PropertyQuery } from '@/features/properties/types'
import type { Paged } from '@/types/api'
import * as db from './db'

export class MockHttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export interface MockRequest {
  params: Record<string, string>
  query: Record<string, unknown>
  body: unknown
}

type Handler = (req: MockRequest) => unknown

const tokensFor = (userId: string) => ({ accessToken: `mock-access-token:${userId}`, refreshToken: `mock-refresh-token:${userId}` })

/** The signed-in account; a deactivated one is signed out at once. With VITE_SKIP_LOGIN and no token it is the first admin. */
function currentUser(): AppUser {
  const user = userById(session.userId() ?? (env.skipLogin ? 'u-1' : null))
  if (!user?.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ')
  return user
}

const toMe = ({ id, firstName, lastName, phone, email, role, mustChangePassword }: AppUser): User => ({ id, firstName, lastName, phone, email, role, mustChangePassword })

/** "METHOD /path/:param" -> handler */
export const handlers: Record<string, Handler> = {
  'GET /me': () => toMe(currentUser()),

  // Demo accounts and their password are in features/users/mockData.ts
  'POST /auth/login': ({ body }) => {
    const { phone, password } = body as LoginRequest
    const res = useUsersStore.getState().authenticate(phone, password)
    if (!res.ok) throw new MockHttpError(401, res.message)
    return { ...tokensFor(res.user.id), mustChangePassword: res.user.mustChangePassword }
  },
  'POST /auth/refresh': ({ body }) => {
    const id = (body as { refreshToken?: string } | undefined)?.refreshToken?.split(':')[1]
    if (!userById(id)?.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ')
    return tokensFor(id!)
  },
  'POST /auth/logout': () => {
    const user = userById(session.userId())
    if (user) logAudit({ action: 'logout', entityType: 'User', entityId: user.id, entityLabel: `${user.firstName} ${user.lastName}`, summary: 'ออกจากระบบ' })
    return {}
  },
  'POST /auth/change-password': ({ body }) => {
    const { newPassword, currentPassword } = body as { newPassword: string; currentPassword?: string }
    const user = currentUser()
    // Only a forced change may skip the current password
    const res = useUsersStore.getState().changePassword(user.id, newPassword, user.mustChangePassword ? undefined : (currentPassword ?? ''))
    // 422, not 401: a wrong current password must not sign the user out
    if (!res.ok) throw new MockHttpError(422, res.message)
    return {}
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
    if (!input?.name?.trim()) throw new MockHttpError(422, 'กรุณากรอกชื่อ')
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
    const { id } = currentUser()
    const { notifications, recipients } = useNotificationStore.getState()
    const mine = new Map(recipients.filter((r) => r.userId === id).map((r) => [r.notificationId, r]))
    const all = notifications.filter((n) => mine.has(n.id)).map((n) => ({ ...n, read: !!mine.get(n.id)!.readAt }))
    const list = (query.tab === 'unread' ? all.filter((n) => !n.read) : all).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const limit = Number(query.limit ?? 20)
    return { items: list.slice(0, limit), unread: all.filter((n) => !n.read).length, hasMore: list.length > limit }
  },
  'POST /notifications/:id/read': ({ params }) => {
    useNotificationStore.getState().markRead(currentUser().id, params.id)
    return {}
  },
  'POST /notifications/read-all': () => {
    useNotificationStore.getState().markAllRead(currentUser().id)
    return {}
  },
}
