import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logAudit, useAuditStore } from '@/features/audit/store'
import { queryClient } from '@/lib/queryClient'
import { session } from '@/lib/session'
import { authApi, authKeys, getCurrentMe } from './api'
import { SetPasswordForm } from './components/SetPasswordForm'
import { ProfilePage } from './ProfilePage'
import type { User } from './types'

// Enable React 19 act() support in jsdom
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('auth UI flows (D-06, ProfilePage with GUID, meQuery cache)', () => {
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
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    vi.restoreAllMocks()
  })

  it('SetPasswordForm with currentPassword from login state hides temp field and submits it', async () => {
    const spy = vi.spyOn(authApi, 'changePassword').mockResolvedValue({} as never)
    const onDone = vi.fn()
    const qc = new QueryClient()

    await act(async () => {
      root.render(
        <QueryClientProvider client={qc}>
          <SetPasswordForm currentPassword="Tmp-From-State" onDone={onDone} onCancel={() => {}} />
        </QueryClientProvider>,
      )
    })

    const labels = Array.from(container.querySelectorAll('label')).map((l) => l.textContent?.trim())
    expect(labels).not.toContain('รหัสชั่วคราว')
    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="password"]')
    expect(inputs.length).toBe(2)

    await act(async () => {
      setInputValue(inputs[0], 'NewSecret123')
      setInputValue(inputs[1], 'NewSecret123')
    })

    const form = container.querySelector('form')!
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(spy).toHaveBeenCalledWith({ currentPassword: 'Tmp-From-State', newPassword: 'NewSecret123' }, expect.anything())
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('SetPasswordForm without currentPassword (after reload) renders "รหัสชั่วคราว" field and requires it', async () => {
    const spy = vi.spyOn(authApi, 'changePassword').mockResolvedValue({} as never)
    const onDone = vi.fn()
    const qc = new QueryClient()

    await act(async () => {
      root.render(
        <QueryClientProvider client={qc}>
          <SetPasswordForm onDone={onDone} onCancel={() => {}} />
        </QueryClientProvider>,
      )
    })

    expect(container.textContent).toContain('รหัสชั่วคราว')
    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="password"]')
    expect(inputs.length).toBe(3)

    const form = container.querySelector('form')!
    await act(async () => {
      setInputValue(inputs[1], 'NewSecret123')
      setInputValue(inputs[2], 'NewSecret123')
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    expect(spy).not.toHaveBeenCalled()
    expect(container.textContent).toContain('กรุณากรอกรหัสชั่วคราว')

    await act(async () => {
      setInputValue(inputs[0], 'Tmp-Typed-After-Reload')
    })
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(spy).toHaveBeenCalledWith(
      { currentPassword: 'Tmp-Typed-After-Reload', newPassword: 'NewSecret123' },
      expect.anything(),
    )
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('ProfilePage renders account info from /me and disabled LINE card for GUID user not in mock store', async () => {
    const guidUser: User = {
      id: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      firstName: 'สมหญิง',
      lastName: 'ทดสอบจริง',
      phone: '0810000001',
      email: 'admin@bkf.local',
      role: 'admin',
      mustChangePassword: false,
    }
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    qc.setQueryData(authKeys.me, guidUser)
    const rootRoute = createRootRoute({ component: ProfilePage })
    const testRouter = createRouter({
      routeTree: rootRoute,
      history: createMemoryHistory({ initialEntries: ['/profile'] }),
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

    expect(container.textContent).toContain('สมหญิง ทดสอบจริง')
    expect(container.textContent).toContain('081-000-0001')
    expect(container.textContent).toContain('ผู้ดูแลระบบ')
    expect(container.textContent).toContain('ยังไม่เชื่อมต่อ')
    expect(container.textContent).toContain('ยังไม่เปิดใช้งาน')
    expect(container.textContent).toContain('เปลี่ยนรหัสผ่าน')

    const lineBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('เชื่อมต่อ LINE'))
    expect(lineBtn).toBeDefined()
    expect(lineBtn?.disabled).toBe(true)
  })

  it('getCurrentMe and logAudit resolve the signed-in GUID user from meQuery cache', () => {
    const guidUser: User = {
      id: '11111111-2222-3333-4444-555555555555',
      firstName: 'ผู้ดูแล',
      lastName: 'ระบบ',
      phone: '0810000001',
      email: null,
      role: 'admin',
      mustChangePassword: false,
    }
    queryClient.setQueryData(authKeys.me, guidUser)
    expect(getCurrentMe()?.id).toBe(guidUser.id)

    logAudit({ action: 'update', entityType: 'TestEntity', entityId: 'e-1', summary: 'ทดสอบ audit' })
    const latest = useAuditStore.getState().logs[0]
    expect(latest.actorUserId).toBe(guidUser.id)
    expect(latest.actorName).toBe('ผู้ดูแล ระบบ')
    expect(latest.actorRole).toBe('admin')
  })
})
