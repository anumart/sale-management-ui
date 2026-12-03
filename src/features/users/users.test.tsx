import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authApi, authKeys } from '@/features/auth/api'
import type { User } from '@/features/auth/types'
import { toApiError } from '@/lib/http'
import { queryClient } from '@/lib/queryClient'
import { session } from '@/lib/session'
import { findCachedUser, userKeys, usersApi, useUserLookup } from './api'
import { DEMO_PASSWORD, initialUsers } from './mockData'
import { driverSnapshot } from './store'
import type { Role, UserLookupItem, UserRecord } from './types'
import { UsersPage } from './UsersPage'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function LookupProbe({ role, onItems }: { role: Role; onItems: (items: UserLookupItem[]) => void }) {
  const { data } = useUserLookup(role)
  if (data) onItems(data)
  return <div data-testid="count">{data?.length ?? 0}</div>
}

describe('users API, lookup gating, mock parity, and UsersPage', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    session.clear()
    queryClient.clear()
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
    window.scrollTo = vi.fn()
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    vi.restoreAllMocks()
  })

  it('usersApi.listAll loops pages at limit=200 until all items up to total are loaded', async () => {
    const makeItem = (i: number): UserRecord => ({
      id: `guid-${i}`,
      firstName: `User${i}`,
      lastName: 'Test',
      phone: `081000${String(i).padStart(4, '0')}`,
      email: null,
      role: 'staff',
      status: 'active',
      lockedUntil: null,
      mustChangePassword: false,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
      lineUserId: null,
      lineDisplayName: null,
      linePictureUrl: null,
    })

    const spy = vi
      .spyOn(usersApi, 'listPage')
      .mockResolvedValueOnce({ items: [makeItem(1), makeItem(2)], total: 3, page: 1, limit: 200 })
      .mockResolvedValueOnce({ items: [makeItem(3)], total: 3, page: 2, limit: 200 })

    const all = await usersApi.listAll()
    expect(spy).toHaveBeenNthCalledWith(1, { page: 1, limit: 200 })
    expect(spy).toHaveBeenNthCalledWith(2, { page: 2, limit: 200 })
    expect(all.map((u) => u.id)).toEqual(['guid-1', 'guid-2', 'guid-3'])
  })

  it('supports mock CRUD, 409 duplicate phone, reset-password, deactivate/activate, and lookup via usersApi', async () => {
    const admin = initialUsers[0]
    const login = await authApi.login({ phone: admin.phone, password: DEMO_PASSWORD })
    session.start(login, false)

    const list = await usersApi.listAll()
    expect(list.length).toBeGreaterThanOrEqual(initialUsers.length)
    expect('password' in list[0]).toBe(false)

    // Create + duplicate phone 409
    const phone = `089${String(Date.now()).slice(-7)}`
    const created = await usersApi.create({ firstName: 'ทดสอบ', lastName: 'ผู้ใช้', phone, email: null, role: 'driver' })
    expect(created.temporaryPassword.length).toBeGreaterThan(0)
    expect(created.user.phone).toBe(phone)

    let dupErr: unknown
    try {
      await usersApi.create({ firstName: 'ซ้ำ', lastName: 'เบอร์', phone, email: null, role: 'staff' })
    } catch (e) {
      dupErr = e
    }
    expect(toApiError(dupErr).status).toBe(409)

    // Update, reset-password, deactivate, activate
    const updated = await usersApi.update(created.user.id, { firstName: 'แก้ไข', lastName: 'ชื่อ', phone, email: 'a@b.com', role: 'driver' })
    expect(updated.firstName).toBe('แก้ไข')

    const reset = await usersApi.resetPassword(created.user.id)
    expect(reset.temporaryPassword.length).toBeGreaterThan(0)

    await usersApi.deactivate(created.user.id)
    await usersApi.activate(created.user.id)

    // Lookup driver returns active drivers including created user
    const drivers = await usersApi.lookup('driver')
    expect(drivers.some((d) => d.id === created.user.id)).toBe(true)

    // Mock lookup rejects production role with 403
    const prod = initialUsers.find((u) => u.role === 'production')!
    const prodLogin = await authApi.login({ phone: prod.phone, password: DEMO_PASSWORD })
    session.start(prodLogin, false)
    let forbiddenErr: unknown
    try {
      await usersApi.lookup('driver')
    } catch (e) {
      forbiddenErr = e
    }
    expect(toApiError(forbiddenErr).status).toBe(403)
  })

  it('resolves driverSnapshot and findCachedUser from lookup React Query cache for real GUIDs', () => {
    const guid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
    queryClient.setQueryData<UserLookupItem[]>(userKeys.lookup('driver'), [
      { id: guid, firstName: 'คนขับ', lastName: 'จริง', phone: '0891112222' },
    ])

    expect(findCachedUser(guid)).toEqual({ id: guid, firstName: 'คนขับ', lastName: 'จริง', phone: '0891112222' })
    expect(driverSnapshot(guid)).toEqual({
      driverUserId: guid,
      driverName: 'คนขับ จริง',
      driverPhone: '0891112222',
    })
  })

  it('useUserLookup does not call /users/lookup when signed in as production role (prevents 403)', async () => {
    const lookupSpy = vi.spyOn(usersApi, 'lookup').mockResolvedValue([])
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const prodMe: User = {
      id: 'prod-guid-1',
      firstName: 'พนักงาน',
      lastName: 'ผลิต',
      phone: '0810000006',
      email: null,
      role: 'production',
      mustChangePassword: false,
    }
    qc.setQueryData(authKeys.me, prodMe)

    await act(async () => {
      root.render(
        <QueryClientProvider client={qc}>
          <LookupProbe role="production" onItems={() => {}} />
        </QueryClientProvider>,
      )
    })

    expect(lookupSpy).not.toHaveBeenCalled()
  })

  it('useUserLookup calls /users/lookup when signed in as staff role', async () => {
    const lookupSpy = vi
      .spyOn(usersApi, 'lookup')
      .mockResolvedValue([{ id: 'drv-guid-1', firstName: 'สมชาย', lastName: 'ขับดี', phone: '0812345678' }])
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const staffMe: User = {
      id: 'staff-guid-1',
      firstName: 'พนักงาน',
      lastName: 'ออฟฟิศ',
      phone: '0810000002',
      email: null,
      role: 'staff',
      mustChangePassword: false,
    }
    qc.setQueryData(authKeys.me, staffMe)
    let received: UserLookupItem[] = []

    await act(async () => {
      root.render(
        <QueryClientProvider client={qc}>
          <LookupProbe role="driver" onItems={(items) => (received = items)} />
        </QueryClientProvider>,
      )
    })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })

    expect(lookupSpy).toHaveBeenCalledWith('driver')
    expect(received.map((d) => d.id)).toEqual(['drv-guid-1'])
  })

  it('UsersPage displays status, lineUserId link state, own badge, and hides own deactivate button', async () => {
    const meUser: User = {
      id: 'guid-admin',
      firstName: 'ผู้ดูแล',
      lastName: 'ระบบ',
      phone: '0810000001',
      email: null,
      role: 'admin',
      mustChangePassword: false,
    }
    const records: UserRecord[] = [
      {
        ...meUser,
        status: 'active',
        lockedUntil: null,
        lastLoginAt: '2026-12-03T10:00:00Z',
        createdAt: '2026-12-01T00:00:00Z',
        lineUserId: 'U-line-1',
        lineDisplayName: 'Admin',
        linePictureUrl: null,
      },
      {
        id: 'guid-locked',
        firstName: 'ผู้ใช้',
        lastName: 'ถูกล็อก',
        phone: '0810000002',
        email: null,
        role: 'staff',
        status: 'locked',
        lockedUntil: '2026-12-03T12:00:00Z',
        mustChangePassword: false,
        lastLoginAt: null,
        createdAt: '2026-12-01T00:00:00Z',
        lineUserId: null,
        lineDisplayName: null,
        linePictureUrl: null,
      },
    ]

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    qc.setQueryData(authKeys.me, meUser)
    qc.setQueryData(userKeys.list(), records)

    const rootRoute = createRootRoute({ component: UsersPage })
    const testRouter = createRouter({
      routeTree: rootRoute,
      history: createMemoryHistory({ initialEntries: ['/admin/users'] }),
    })

    await act(async () => {
      root.render(
        <QueryClientProvider client={qc}>
          <RouterProvider router={testRouter} />
        </QueryClientProvider>,
      )
    })
    await act(async () => {
      await testRouter.load()
    })

    expect(container.textContent).toContain('(คุณ)')
    expect(container.textContent).toContain('เชื่อมแล้ว')
    expect(container.textContent).toContain('ยังไม่เชื่อม')
    expect(container.querySelector('button[aria-label="ปลดล็อก ผู้ใช้ ถูกล็อก"]')).not.toBeNull()
    expect(container.querySelector('button[aria-label="ปิดบัญชี ผู้ดูแล ระบบ"]')).toBeNull()
    expect(container.querySelector('button[aria-label="ปิดบัญชี ผู้ใช้ ถูกล็อก"]')).not.toBeNull()
  })
})
