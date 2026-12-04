import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authKeys } from '@/features/auth/api'
import type { User } from '@/features/auth/types'
import { http, toApiError } from '@/lib/http'
import { session } from '@/lib/session'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { consignmentRoutesApi, customersApi, skuMapsApi } from './api'
import { ConsignmentRoutesPage } from './ConsignmentRoutesPage'
import { CustomerDetailPage } from './CustomerDetailPage'
import { CustomersPage } from './CustomersPage'
import type { CustomerInput } from './mappers'

vi.mock('@/stores/confirmStore', () => ({ confirm: vi.fn() }))

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// Mock admin account u-1 (features/users/mockData); migrated sales files may not import mockData (ESLint, ใบงาน C3)
const adminMe: User = { id: 'u-1', firstName: 'วิภาวดี', lastName: 'ศรีสุข', phone: '0810000001', email: 'admin@example.com', role: 'admin', mustChangePassword: false }

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** The ApiError a rejected request turns into (status + Thai message from the envelope). */
async function failureOf(request: Promise<unknown>) {
  try {
    await request
  } catch (err) {
    return toApiError(err)
  }
  throw new Error('request was expected to fail')
}

const newCustomer = (code: string, patch: Partial<CustomerInput> = {}): CustomerInput => ({
  code,
  name: `ลูกค้า ${code}`,
  type: 'direct',
  contactPerson: 'คุณทดสอบ',
  phone: '0800000000',
  email: '',
  address: 'กรุงเทพฯ',
  isActive: true,
  importProfile: null,
  chain: null,
  gpPercent: null,
  country: null,
  nameEn: null,
  addressEn: null,
  ...patch,
})

describe('sales master data on the API (mock mode, ใบงาน C3)', () => {
  beforeEach(() => {
    session.clear()
    session.start({ accessToken: 'mock-access-token:u-1', refreshToken: 'mock-refresh-token:u-1' }, false)
  })

  it('creates, edits and deletes a customer with a GUID id; a duplicate code is a 409', async () => {
    const created = await customersApi.create(newCustomer('C-T100', { email: 'a@example.com' }))
    expect(created.id).toMatch(GUID)
    expect(created.createdAt).toBeTruthy()

    const duplicate = await failureOf(customersApi.create(newCustomer('C-T100')))
    expect(duplicate.status).toBe(409)
    expect(duplicate.message).toBe('รหัสลูกค้านี้มีอยู่แล้ว')

    const updated = await customersApi.update(created.id, { ...newCustomer('C-T100'), name: 'ชื่อใหม่', email: '' })
    expect(updated.name).toBe('ชื่อใหม่')
    expect(updated.email).toBe('')

    await customersApi.delete(created.id)
    expect((await failureOf(customersApi.get(created.id))).status).toBe(404)
  })

  it('answers 400 with the field named like the API for a profile on a consignment shop', async () => {
    const profile = { senderEmail: 'x@example.com', fileType: 'xlsx' as const, headerRow: 1, productColumn: 'A', quantityColumn: 'B', deliveryDateCell: 'C1', skuMap: [] }
    // The mapper never sends a profile for a shop, so post the raw request the way another client could
    const err = await failureOf(http.post('/customers', { ...newCustomer('C-T101'), type: 'consignment', gpPercent: 30, importProfile: profile }))
    expect(err.status).toBe(400)
    expect(err.fieldErrors).toHaveProperty('ImportProfile')
  })

  it('refuses to delete a customer that is on a consignment route (409 with the reason)', async () => {
    const err = await failureOf(customersApi.delete('cus-ari'))
    expect(err.status).toBe(409)
    expect(err.message).toMatch(/^ลบไม่ได้ \(อยู่ในสายฝากขาย 1 สาย/)
    expect(err.message).toContain('ปิดการใช้งานแทน')
  })

  it('adds, edits and deletes a SKU map whose code has special characters (URL-encoded path)', async () => {
    // A customer without an import profile still keeps its SKU maps (separate table on the API)
    const customer = await customersApi.create(newCustomer('C-T102'))
    const putSpy = vi.spyOn(http, 'put')

    const created = await skuMapsApi.create(customer.id, { customerSku: ' a/b #1 ', finishedGoodId: 'fg-rose' })
    expect(created).toEqual({ customerSku: 'A/B #1', finishedGoodId: 'fg-rose' })
    expect((await failureOf(skuMapsApi.create(customer.id, { customerSku: 'A/B #1', finishedGoodId: 'fg-rose' }))).status).toBe(409)

    await skuMapsApi.update(customer.id, { customerSku: 'A/B #1', finishedGoodId: 'fg-tulip' })
    expect(putSpy.mock.calls[0][0]).toBe(`/customers/${customer.id}/sku-maps/A%2FB%20%231`)
    expect(await skuMapsApi.list(customer.id)).toEqual([{ customerSku: 'A/B #1', finishedGoodId: 'fg-tulip' }])

    // The code in the body must equal the one in the path
    const mismatch = await failureOf(http.put(`/customers/${customer.id}/sku-maps/${encodeURIComponent('A/B #1')}`, { customerSku: 'OTHER', finishedGoodId: 'fg-rose' }))
    expect(mismatch.status).toBe(400)
    expect(mismatch.fieldErrors).toHaveProperty('CustomerSku')
    expect((await failureOf(skuMapsApi.create(customer.id, { customerSku: 'X', finishedGoodId: 'fg-nope' }))).status).toBe(400)

    // Saving the import profile keeps the maps; GET /customers/{id} lists them in the profile
    const profile = { senderEmail: 'po@example.com', fileType: 'csv' as const, headerRow: 1, productColumn: 'a', quantityColumn: 'b', deliveryDateCell: 'c2', skuMap: [] }
    const saved = await customersApi.update(customer.id, { ...newCustomer('C-T102'), importProfile: profile })
    expect(saved.importProfile?.productColumn).toBe('A')
    expect((await customersApi.get(customer.id)).importProfile?.skuMap).toEqual([{ customerSku: 'A/B #1', finishedGoodId: 'fg-tulip' }])

    await skuMapsApi.delete(customer.id, 'A/B #1')
    expect(await skuMapsApi.list(customer.id)).toEqual([])
    expect((await failureOf(skuMapsApi.delete(customer.id, 'A/B #1'))).status).toBe(404)
  })

  it('answers the three route 409s with Thai messages (duplicate code, duplicate shop, no day)', async () => {
    const base = { code: 'CR-T1', name: 'สายทดสอบ', daysOfWeek: ['Mon' as const], customerIds: ['cus-ari'], isActive: true }
    const duplicateCode = await failureOf(consignmentRoutesApi.create({ ...base, code: 'cr-01' }))
    expect([duplicateCode.status, duplicateCode.message]).toEqual([409, 'รหัสสายนี้มีอยู่แล้ว'])
    const duplicateShop = await failureOf(consignmentRoutesApi.create({ ...base, customerIds: ['cus-ari', 'cus-ari'] }))
    expect([duplicateShop.status, duplicateShop.message]).toEqual([409, 'ร้านซ้ำในสายนี้'])
    const noDay = await failureOf(consignmentRoutesApi.create({ ...base, daysOfWeek: [] }))
    expect([noDay.status, noDay.message]).toEqual([409, 'ต้องเลือกวันในสัปดาห์อย่างน้อย 1 วัน'])
  })

  it('creates a route and replaces its stops by PUT (new stop ids, new order)', async () => {
    const created = await consignmentRoutesApi.create({ code: 'cr-t2', name: 'สายทดสอบ 2', daysOfWeek: ['Sat', 'Mon'], customerIds: ['cus-ari', 'cus-thonglor'], isActive: true })
    expect(created.id).toMatch(GUID)
    expect(created.code).toBe('CR-T2')
    expect(created.daysOfWeek).toEqual(['Mon', 'Sat'])
    expect(created.stops.map((s) => [s.sequence, s.customerId])).toEqual([
      [1, 'cus-ari'],
      [2, 'cus-thonglor'],
    ])

    const updated = await consignmentRoutesApi.update(created.id, { code: 'CR-T2', name: 'สายทดสอบ 2', daysOfWeek: ['Mon'], customerIds: ['cus-thonglor', 'cus-ari'], isActive: false })
    expect(updated.stops.map((s) => s.customerId)).toEqual(['cus-thonglor', 'cus-ari'])
    expect(updated.stops.some((s) => created.stops.some((old) => old.id === s.id))).toBe(false)
    expect(updated.isActive).toBe(false)
    expect((await consignmentRoutesApi.get(created.id)).isActive).toBe(false)
  })
})

describe('sales pages on React Query (mock mode, ใบงาน C3)', () => {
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

  it('CustomersPage lists one API page with server paging', async () => {
    const spy = vi.spyOn(customersApi, 'list')
    await renderAt('/sales/customers', CustomersPage)
    await waitForText('โรงแรมโลตัส ริเวอร์ไซด์')
    expect(container.textContent).toMatch(/พบ \d+ ราย/)
    expect(spy.mock.calls[0][0]).toMatchObject({ page: 1, limit: 10 })
  })

  it('CustomersPage shows the empty state and the shared error state (R10)', async () => {
    vi.spyOn(customersApi, 'list').mockResolvedValue({ items: [], total: 0, page: 1, limit: 10 })
    await renderAt('/sales/customers', CustomersPage)
    await waitForText('ไม่พบลูกค้า')

    vi.restoreAllMocks()
    vi.spyOn(customersApi, 'list').mockRejectedValue(new Error('boom'))
    await renderAt('/sales/customers', CustomersPage)
    await waitForText('ลองใหม่ (Retry)')
  })

  it('CustomerDetailPage shows the customer and its SKU maps from the API', async () => {
    await renderAt('/sales/customers/cus-lotus', () => <CustomerDetailPage customerId="cus-lotus" />)
    await waitForText('Format ไฟล์แนบในอีเมล')
    await waitForText('LRH-RR12')
  })

  it('CustomerDetailPage says the customer is not found on 404', async () => {
    await renderAt('/sales/customers/nope', () => <CustomerDetailPage customerId="nope" />)
    await waitForText('ไม่พบลูกค้า')
  })

  it('deleting a customer on a route shows the Thai 409 message from the envelope', async () => {
    vi.mocked(confirm).mockResolvedValue(true)
    const toastError = vi.spyOn(toast, 'error')
    await renderAt('/sales/customers/cus-ari', () => <CustomerDetailPage customerId="cus-ari" />)
    await waitForText('ข้อมูลลูกค้า')
    const deleteButton = [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'ลบ')!
    await act(async () => {
      deleteButton.click()
    })
    await vi.waitFor(() => expect(toastError).toHaveBeenCalled(), { timeout: 5000, interval: 50 })
    expect(toastError.mock.calls[0][0]).toMatch(/^ลบไม่ได้ \(อยู่ในสายฝากขาย/)
  })

  it('ConsignmentRoutesPage shows every route with shop names; deactivating asks first (Q10)', async () => {
    vi.mocked(confirm).mockResolvedValue(false)
    const updateSpy = vi.spyOn(consignmentRoutesApi, 'update')
    await renderAt('/sales/consignment-routes', ConsignmentRoutesPage)
    await waitForText('CR-01')
    await waitForText('ร้านดอกไม้หัวมุมอารีย์')
    const toggle = container.querySelector<HTMLInputElement>('input[type="checkbox"]:checked')!
    await act(async () => {
      toggle.click()
    })
    await vi.waitFor(() => expect(confirm).toHaveBeenCalled(), { timeout: 5000, interval: 50 })
    expect(updateSpy).not.toHaveBeenCalled()
  })
})
