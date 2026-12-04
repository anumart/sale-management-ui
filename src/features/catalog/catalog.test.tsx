import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authKeys } from '@/features/auth/api'
import type { User } from '@/features/auth/types'
import { session } from '@/lib/session'
import { catalogApi } from './api'
import { FamiliesPage } from './FamiliesPage'
import { FinishedGoodDetailPage } from './FinishedGoodDetailPage'
import { FinishedGoodsCatalogPage } from './FinishedGoodsCatalogPage'
import { RawMaterialsPage } from './RawMaterialsPage'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// Mock admin account u-1 (features/users/mockData); catalog files may not import mockData (ESLint, ใบงาน C1)
const adminMe: User = { id: 'u-1', firstName: 'วิภาวดี', lastName: 'ศรีสุข', phone: '0810000001', email: 'admin@example.com', role: 'admin', mustChangePassword: false }

describe('catalog pages on React Query (mock mode, ใบงาน C1)', () => {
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

  it('RawMaterialsPage lists the API page with category, family and stock', async () => {
    const spy = vi.spyOn(catalogApi, 'listRawMaterials')
    await renderAt('/catalog/raw-materials', RawMaterialsPage)
    await waitForText('RM-FL-001')
    expect(container.textContent).toContain('กุหลาบแดง (ก้าน)')
    expect(container.textContent).toContain('ดอกไม้สด')
    expect(container.textContent).toContain('พบ 7 รายการ')
    // Server paging: the first request carries page/limit (R8)
    expect(spy.mock.calls[0][0]).toMatchObject({ page: 1, limit: 10 })
  })

  it('shows the shared error state with retry when the list fails (R10)', async () => {
    vi.spyOn(catalogApi, 'listRawMaterials').mockRejectedValue(new Error('boom'))
    await renderAt('/catalog/raw-materials', RawMaterialsPage)
    await waitForText('ลองใหม่ (Retry)')
    expect(container.textContent).toContain('เกิดข้อผิดพลาดที่ไม่คาดคิด')
  })

  it('FamiliesPage counts SKUs per family from the raw-material list', async () => {
    await renderAt('/catalog/families', FamiliesPage)
    await waitForText('ROSE-RED')
    // fam-rose has two SKUs: long and short stem
    await waitForText('ก้านยาว 60 ซม. · ก้านสั้น 40 ซม.')
  })

  it('FinishedGoodsCatalogPage shows the active BOM version per row', async () => {
    await renderAt('/catalog/finished-goods', FinishedGoodsCatalogPage)
    await waitForText('FG-VS-001')
    await waitForText('เวอร์ชัน 2')
  })

  it('FinishedGoodDetailPage shows versions with their effective date and decimal quantities', async () => {
    await renderAt('/catalog/finished-goods/fg-mixed', () => <FinishedGoodDetailPage finishedGoodId="fg-mixed" />)
    await waitForText('แจกันดอกไม้ตามฤดูกาล')
    await waitForText('เวอร์ชัน 2')
    expect(container.textContent).toContain('เริ่มใช้')
    await waitForText('0.5')
  })

  it('FinishedGoodDetailPage says the product is not found on 404', async () => {
    await renderAt('/catalog/finished-goods/nope', () => <FinishedGoodDetailPage finishedGoodId="nope" />)
    await waitForText('ไม่พบสินค้า')
  })
})
