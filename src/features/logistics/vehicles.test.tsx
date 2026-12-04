import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findResponseValidator, vehicleRouteStopDtoSchema, vehicleRouteStopListSchema } from '@/api/validators'
import { authKeys } from '@/features/auth/api'
import type { User } from '@/features/auth/types'
import { http, toApiError } from '@/lib/http'
import { session } from '@/lib/session'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { vehicleRoutesApi, vehiclesApi } from './api'
import { AddVehicleModal } from './AddVehicleModal'
import type { VehicleInput } from './mappers'
import { VehicleRoutesPage } from './VehicleRoutesPage'
import { VehiclesListPage } from './VehiclesListPage'

vi.mock('@/stores/confirmStore', () => ({ confirm: vi.fn() }))

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// Mock admin account u-1 (features/users/mockData); migrated logistics files may not import mockData (ESLint, ใบงาน C5)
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

const newVehicle = (code: string, patch: Partial<VehicleInput> = {}): VehicleInput => ({
  code,
  licensePlate: `ทะเบียน ${code}`,
  vehicleType: 'รถกระบะ',
  capacityKg: 1200,
  status: 'active',
  ...patch,
})

describe('reorder path matching (ใบงาน C5 ง-5)', () => {
  it('the mock answers PUT …/stops/reorder with the reorder handler, not PUT …/stops/:stopId', async () => {
    session.clear()
    session.start({ accessToken: 'mock-access-token:u-1', refreshToken: 'mock-refresh-token:u-1' }, false)
    // The `:stopId` handler would answer 404 "ไม่พบจุดแวะ" for a stop called "reorder"; the reorder handler
    // answers the whole list (seed route vr-2 has one stop, st-4)
    const stops = await vehicleRoutesApi.reorderStops('vr-2', ['st-4'])
    expect(stops).toEqual([{ id: 'st-4', sequence: 1, pickupPointId: 'sr-4' }])
  })

  it('the response validator of PUT …/stops/reorder is the stop list, of PUT …/stops/{id} one stop', () => {
    expect(findResponseValidator('PUT', '/vehicle-routes/abc/stops/reorder')?.schema).toBe(vehicleRouteStopListSchema)
    expect(findResponseValidator('PUT', '/vehicle-routes/abc/stops/st-1')?.schema).toBe(vehicleRouteStopDtoSchema)
  })
})

describe('vehicles and vehicle routes on the API (mock mode, ใบงาน C5)', () => {
  beforeEach(() => {
    session.clear()
    session.start({ accessToken: 'mock-access-token:u-1', refreshToken: 'mock-refresh-token:u-1' }, false)
  })

  it('creates, edits and deletes a vehicle with a GUID id; duplicate code / plate are 409', async () => {
    const created = await vehiclesApi.create(newVehicle('VH-T100'))
    expect(created.id).toMatch(GUID)
    expect(created.vehicleType).toBe('รถกระบะ')

    const duplicateCode = await failureOf(vehiclesApi.create(newVehicle('VH-T100', { licensePlate: 'อื่น' })))
    expect(duplicateCode.status).toBe(409)
    expect(duplicateCode.message).toBe('รหัสรถนี้มีอยู่แล้ว')
    const duplicatePlate = await failureOf(vehiclesApi.create(newVehicle('VH-T101', { licensePlate: 'ทะเบียน VH-T100' })))
    expect(duplicatePlate.status).toBe(409)
    expect(duplicatePlate.message).toBe('ป้ายทะเบียนนี้มีอยู่แล้ว')

    const updated = await vehiclesApi.update(created.id, newVehicle('VH-T100', { vehicleType: 'รถ 6 ล้อ', status: 'inactive' }))
    expect(updated).toMatchObject({ vehicleType: 'รถ 6 ล้อ', status: 'inactive' })

    await vehiclesApi.delete(created.id)
    expect((await failureOf(vehiclesApi.get(created.id))).status).toBe(404)
  })

  it('answers 400 with the API messages and fields, and sends no driver fields', async () => {
    const postSpy = vi.spyOn(http, 'post')
    const invalid = await failureOf(vehiclesApi.create(newVehicle('', { licensePlate: ' ', vehicleType: '', capacityKg: 0 })))
    expect(invalid.status).toBe(400)
    expect(invalid.fieldErrors).toEqual({
      Code: 'กรอกรหัสรถ',
      LicensePlate: 'กรอกป้ายทะเบียน',
      VehicleType: 'กรอกประเภทรถ',
      CapacityKg: 'น้ำหนักบรรทุกต้องมากกว่า 0',
    })
    const body = postSpy.mock.calls[0][1] as Record<string, unknown>
    expect(Object.keys(body).sort()).toEqual(['capacityKg', 'code', 'isActive', 'licensePlate', 'vehicleType'])
  })

  it('refuses to delete a vehicle on a run sheet (409 with the reason, like the API)', async () => {
    const failed = await failureOf(vehiclesApi.delete('v-1'))
    expect(failed.status).toBe(409)
    expect(failed.message).toMatch(/^ลบไม่ได้ \(ถูกอ้างในใบวิ่งรถ \d+ ใบ.*\) ปิดการใช้งานแทน$/)
  })

  it('searches and filters vehicles on the server with paging', async () => {
    const page = await vehiclesApi.list({ search: 'vh-00', isActive: false, page: 1, limit: 10 })
    expect(page.items.map((v) => v.code)).toEqual(['VH-003'])
    expect(page.total).toBe(1)
  })

  it('creates a route, adds / reorders / deletes stops; the API does not renumber after a delete', async () => {
    const route = await vehicleRoutesApi.create({ routeName: 'เส้นทางทดสอบ', description: ' ', runDays: ['Fri', 'Mon'], isActive: true })
    expect(route.id).toMatch(GUID)
    expect(route.description).toBeUndefined()
    expect(route.runDays).toEqual(['Mon', 'Fri'])

    const a = await vehicleRoutesApi.addStop(route.id, 1, 'sr-1')
    const b = await vehicleRoutesApi.addStop(route.id, 2, 'sr-2')
    const c = await vehicleRoutesApi.addStop(route.id, 3, 'sr-3')
    expect(a.id).toMatch(GUID)

    const taken = await failureOf(vehicleRoutesApi.addStop(route.id, 2, 'sr-4'))
    expect([taken.status, taken.message]).toEqual([409, 'ลำดับจุดแวะนี้มีอยู่แล้ว'])
    const inactive = await failureOf(vehicleRoutesApi.addStop(route.id, 9, 'sr-8'))
    expect([inactive.status, inactive.message]).toEqual([409, 'จุดรับนี้ปิดการใช้งานอยู่'])
    const missing = await failureOf(vehicleRoutesApi.addStop(route.id, 9, 'nope'))
    expect([missing.status, missing.fieldErrors]).toEqual([400, { SupplierRouteId: 'ไม่พบจุดรับที่เลือก' }])

    // reorder reaches the reorder handler (not PUT …/stops/:stopId) and needs every stop
    const reordered = await vehicleRoutesApi.reorderStops(route.id, [c.id, a.id, b.id])
    expect(reordered.map((s) => [s.id, s.sequence])).toEqual([
      [c.id, 1],
      [a.id, 2],
      [b.id, 3],
    ])
    const partial = await failureOf(vehicleRoutesApi.reorderStops(route.id, [c.id, a.id]))
    expect([partial.status, partial.message]).toEqual([400, 'ต้องส่งจุดแวะครบทุกจุดของเส้นทาง'])

    await vehicleRoutesApi.deleteStop(route.id, a.id)
    expect((await vehicleRoutesApi.get(route.id)).stops.map((s) => s.sequence)).toEqual([1, 3])
    expect((await failureOf(vehicleRoutesApi.deleteStop(route.id, a.id))).message).toBe('ไม่พบจุดแวะ')

    const updated = await vehicleRoutesApi.update(route.id, { routeName: 'เส้นทางทดสอบ', runDays: ['Sun'], isActive: false })
    expect(updated).toMatchObject({ isActive: false, runDays: ['Sun'] })
    expect(updated.stops).toHaveLength(2)
  })

  it('answers the route validation messages of the API', async () => {
    const noName = await failureOf(vehicleRoutesApi.create({ routeName: ' ', runDays: [], isActive: true }))
    expect(noName.fieldErrors).toEqual({ RouteName: 'กรอกชื่อเส้นทาง', RunDays: 'เลือกวันวิ่งอย่างน้อย 1 วัน' })
    expect((await failureOf(vehicleRoutesApi.get('nope'))).message).toBe('ไม่พบเส้นทางรถ')
  })
})

describe('logistics pages on React Query (mock mode, ใบงาน C5)', () => {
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

  it('VehiclesListPage lists one API page with server paging and the vehicle type', async () => {
    const spy = vi.spyOn(vehiclesApi, 'list')
    await renderAt('/logistics/vehicles', VehiclesListPage)
    await waitForText('VH-002')
    await waitForText('รถกระบะ')
    expect(container.textContent).toMatch(/พบ \d+ คัน/)
    expect(spy.mock.calls[0][0]).toMatchObject({ page: 1, limit: 10 })
  })

  it('VehiclesListPage shows the empty state and the shared error state (R10)', async () => {
    vi.spyOn(vehiclesApi, 'list').mockResolvedValue({ items: [], total: 0, page: 1, limit: 10 })
    await renderAt('/logistics/vehicles', VehiclesListPage)
    await waitForText('ไม่พบรถ')

    vi.restoreAllMocks()
    vi.spyOn(vehiclesApi, 'list').mockRejectedValue(new Error('boom'))
    await renderAt('/logistics/vehicles', VehiclesListPage)
    await waitForText('ลองใหม่ (Retry)')
  })

  it('deleting a vehicle on a run sheet shows the Thai 409 message from the envelope', async () => {
    vi.mocked(confirm).mockResolvedValue(true)
    const toastError = vi.spyOn(toast, 'error')
    await renderAt('/logistics/vehicles', VehiclesListPage)
    await waitForText('VH-001')
    const deleteButton = container.querySelector<HTMLButtonElement>('button[aria-label="ลบ VH-001"]')!
    await act(async () => {
      deleteButton.click()
    })
    await vi.waitFor(() => expect(toastError).toHaveBeenCalled(), { timeout: 5000, interval: 50 })
    expect(toastError.mock.calls[0][0]).toMatch(/^ลบไม่ได้ \(ถูกอ้างในใบวิ่งรถ/)
  })

  it('AddVehicleModal has a required vehicle type and no driver fields (D-04)', async () => {
    await renderAt('/logistics/vehicles', () => <AddVehicleModal open onClose={() => {}} />)
    await vi.waitFor(() => expect(document.body.textContent).toContain('ประเภทรถ (Vehicle type)'), { timeout: 5000, interval: 50 })
    expect(document.body.textContent).not.toMatch(/คนขับ.*เบอร์|ชื่อคนขับ|เบอร์คนขับ/)
    expect(document.body.querySelector('input[name*="driver" i]')).toBeNull()
  })

  it('VehicleRoutesPage shows routes with pickup point names; deactivating asks first', async () => {
    vi.mocked(confirm).mockResolvedValue(false)
    const updateSpy = vi.spyOn(vehicleRoutesApi, 'update')
    const listSpy = vi.spyOn(vehicleRoutesApi, 'list')
    await renderAt('/logistics/vehicle-routes', VehicleRoutesPage)
    await waitForText('เส้นทาง A (วนเหนือ)')
    await waitForText('จุดรับสินค้าตลาดจตุจักร (หลัก)')
    expect(listSpy.mock.calls[0][0]).toMatchObject({ page: 1, limit: 10 })
    const toggle = container.querySelector<HTMLButtonElement>('button[aria-label="ปิดใช้งาน เส้นทาง A (วนเหนือ)"]')!
    await act(async () => {
      toggle.click()
    })
    await vi.waitFor(() => expect(confirm).toHaveBeenCalled(), { timeout: 5000, interval: 50 })
    expect(updateSpy).not.toHaveBeenCalled()
  })

  it('VehicleRoutesPage shows the empty state and the shared error state (R10)', async () => {
    vi.spyOn(vehicleRoutesApi, 'list').mockResolvedValue({ items: [], total: 0, page: 1, limit: 10 })
    await renderAt('/logistics/vehicle-routes', VehicleRoutesPage)
    await waitForText('ยังไม่มีเส้นทาง')

    vi.restoreAllMocks()
    vi.spyOn(vehicleRoutesApi, 'list').mockRejectedValue(new Error('boom'))
    await renderAt('/logistics/vehicle-routes', VehicleRoutesPage)
    await waitForText('ลองใหม่ (Retry)')
  })
})
