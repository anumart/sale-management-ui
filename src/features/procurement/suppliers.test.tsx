import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authKeys } from '@/features/auth/api'
import type { User } from '@/features/auth/types'
import { session } from '@/lib/session'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { suppliersApi } from './api'
import { SupplierDetailPage } from './SupplierDetailPage'
import { SuppliersListPage } from './SuppliersListPage'

vi.mock('@/stores/confirmStore', () => ({ confirm: vi.fn() }))

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// Mock admin account u-1 (features/users/mockData); supplier files may not import mockData (ESLint, ใบงาน C2)
const adminMe: User = { id: 'u-1', firstName: 'วิภาวดี', lastName: 'ศรีสุข', phone: '0810000001', email: 'admin@example.com', role: 'admin', mustChangePassword: false }

describe('supplier pages on React Query (mock mode, ใบงาน C2)', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    session.clear()
    session.start({ accessToken: 'mock-access-token:u-1', refreshToken: 'mock-refresh-token:u-1' }, false)
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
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

  async function renderAt(path: string, Page: () => React.JSX.Element) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    qc.setQueryData(authKeys.me, adminMe)
    const testRouter = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: [path] }) })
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
  }

  const waitForText = (text: string) => vi.waitFor(() => expect(container.textContent).toContain(text), { timeout: 5000, interval: 50 })

  it('SuppliersListPage lists one API page with counts from each row detail', async () => {
    const spy = vi.spyOn(suppliersApi, 'list')
    await renderAt('/procurement/suppliers', SuppliersListPage)
    await waitForText('ปทุมมา')
    expect(container.textContent).toMatch(/พบ \d+ ราย/)
    // Server paging: the request carries page/limit (R8)
    expect(spy.mock.calls[0][0]).toMatchObject({ page: 1, limit: 10 })
    // Pickup point counts come from GET /suppliers/{id} per row (Q3)
    await waitForText('จุด')
  })

  it('shows the empty state when the API returns no rows', async () => {
    vi.spyOn(suppliersApi, 'list').mockResolvedValue({ items: [], total: 0, page: 1, limit: 10 })
    await renderAt('/procurement/suppliers', SuppliersListPage)
    await waitForText('ไม่พบซัพพลายเออร์')
  })

  it('shows the shared error state with retry when the list fails (R10)', async () => {
    vi.spyOn(suppliersApi, 'list').mockRejectedValue(new Error('boom'))
    await renderAt('/procurement/suppliers', SuppliersListPage)
    await waitForText('ลองใหม่ (Retry)')
    expect(container.textContent).toContain('เกิดข้อผิดพลาดที่ไม่คาดคิด')
  })

  it('SupplierDetailPage shows pickup points with the server address and offers with catalog names', async () => {
    await renderAt('/procurement/suppliers/sup-chatuchak', () => <SupplierDetailPage supplierId="sup-chatuchak" />)
    await waitForText('จุดรับสินค้า')
    await waitForText('กุหลาบแดง')
    expect(container.textContent).toContain('375')
  })

  it('SupplierDetailPage says the supplier is not found on 404', async () => {
    await renderAt('/procurement/suppliers/nope', () => <SupplierDetailPage supplierId="nope" />)
    await waitForText('ไม่พบซัพพลายเออร์')
  })

  it('deleting a supplier still in use shows the Thai 409 message from the envelope', async () => {
    vi.mocked(confirm).mockResolvedValue(true)
    const toastError = vi.spyOn(toast, 'error')
    await renderAt('/procurement/suppliers/sup-chatuchak', () => <SupplierDetailPage supplierId="sup-chatuchak" />)
    await waitForText('ลบ')
    const deleteButton = [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'ลบ')!
    await act(async () => {
      deleteButton.click()
    })
    await vi.waitFor(() => expect(toastError).toHaveBeenCalled(), { timeout: 5000, interval: 50 })
    expect(toastError.mock.calls[0][0]).toMatch(/^ลบไม่ได้ \(มีจุดรับ/)
    expect(toastError.mock.calls[0][0]).toContain('ปิดการใช้งานแทน')
  })
})
