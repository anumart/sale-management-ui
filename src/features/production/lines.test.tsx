import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findResponseValidator, pagedProductionLinesSchema, productionLineDtoSchema } from '@/api/validators'
import { authKeys } from '@/features/auth/api'
import type { User } from '@/features/auth/types'
import { http, toApiError } from '@/lib/http'
import { session } from '@/lib/session'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { productionLinesApi } from './api'
import { LineFormModal } from './LineFormModal'
import { LinesPage } from './LinesPage'
import type { ProductionLineInput } from './mappers'
import type { ProductionLine } from './types'

vi.mock('@/stores/confirmStore', () => ({ confirm: vi.fn() }))

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// Mock accounts u-1 (admin) and u-6 (production) from features/users/mockData; migrated files may not import mockData (ESLint, ใบงาน C6)
const adminMe: User = { id: 'u-1', firstName: 'วิภาวดี', lastName: 'ศรีสุข', phone: '0810000001', email: 'admin@example.com', role: 'admin', mustChangePassword: false }
const productionMe: User = { id: 'u-6', firstName: 'กัญญา', lastName: 'พรหมมา', phone: '0810000006', email: null, role: 'production', mustChangePassword: false }

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

const signInAs = (userId: string) => {
  session.clear()
  session.start({ accessToken: `mock-access-token:${userId}`, refreshToken: `mock-refresh-token:${userId}` }, false)
}

/** The ApiError a rejected request turns into (status + Thai message from the envelope). */
async function failureOf(request: Promise<unknown>) {
  try {
    await request
  } catch (err) {
    return toApiError(err)
  }
  throw new Error('request was expected to fail')
}

const newLine = (code: string, patch: Partial<ProductionLineInput> = {}): ProductionLineInput => ({
  code,
  name: `ไลน์ทดสอบ ${code}`,
  capacityPerHour: 20,
  compatibleFinishedGoodIds: ['fg-rose'],
  ...patch,
})

describe('production lines on the API (mock mode, ใบงาน C6)', () => {
  beforeEach(() => signInAs('u-1'))

  it('lists lines ordered by code with server paging and filters by status', async () => {
    const page = await productionLinesApi.list({ page: 1, limit: 10 })
    expect(page.items.map((l) => l.code)).toEqual([...page.items.map((l) => l.code)].sort())
    expect(page.items.find((l) => l.code === 'LINE-1')).toMatchObject({ id: 'line-a', status: 'available', capacityPerHour: 30 })
    expect((await productionLinesApi.list({ status: 'in_use', page: 1, limit: 10 })).items).toEqual([])

    const bad = await failureOf(http.get('/production-lines', { params: { status: 'broken' } }))
    expect([bad.status, bad.message]).toEqual([400, 'status ต้องเป็น available, in_use หรือ maintenance'])
  })

  it('creates and edits a line with a GUID id; a duplicate code is 409; the status is never sent', async () => {
    const postSpy = vi.spyOn(http, 'post')
    const created = await productionLinesApi.create(newLine('LINE-T100', { capacityPerHour: 12.5 }))
    expect(created.id).toMatch(GUID)
    expect(created).toMatchObject({ status: 'available', capacityPerHour: 12.5, compatibleFinishedGoodIds: ['fg-rose'] })
    expect(Object.keys(postSpy.mock.calls[0][1] as object).sort()).toEqual(['capacityPerHour', 'code', 'compatibleFinishedGoodIds', 'name'])

    const duplicate = await failureOf(productionLinesApi.create(newLine('LINE-T100')))
    expect([duplicate.status, duplicate.message]).toEqual([409, 'รหัสไลน์ผลิตนี้มีอยู่แล้ว'])

    const updated = await productionLinesApi.update(created.id, newLine('LINE-T100', { name: 'ไลน์แก้แล้ว', compatibleFinishedGoodIds: ['fg-tulip', 'fg-orchid'] }))
    expect(updated).toMatchObject({ id: created.id, name: 'ไลน์แก้แล้ว', status: 'available' })
    expect([...updated.compatibleFinishedGoodIds].sort()).toEqual(['fg-orchid', 'fg-tulip'])

    const taken = await failureOf(productionLinesApi.update(created.id, newLine('LINE-1')))
    expect([taken.status, taken.message]).toEqual([409, 'รหัสไลน์ผลิตนี้มีอยู่แล้ว'])
    const missing = await failureOf(productionLinesApi.update('nope', newLine('LINE-T999')))
    expect([missing.status, missing.message]).toEqual([404, 'ไม่พบไลน์ผลิต'])
  })

  it('answers 400 with the API messages and fields', async () => {
    const invalid = await failureOf(productionLinesApi.create(newLine(' ', { name: '', capacityPerHour: 0 })))
    expect(invalid.status).toBe(400)
    expect(invalid.fieldErrors).toEqual({ Code: 'กรอกรหัสไลน์ผลิต', Name: 'กรอกชื่อไลน์ผลิต', CapacityPerHour: 'ความจุต่อชั่วโมงต้องมากกว่า 0' })

    const unknownGood = await failureOf(productionLinesApi.create(newLine('LINE-T101', { compatibleFinishedGoodIds: ['fg-nope'] })))
    expect([unknownGood.status, unknownGood.fieldErrors]).toEqual([400, { compatibleFinishedGoodIds: 'ไม่พบสินค้าสำเร็จรูป fg-nope' }])
  })

  it('switches maintenance on and off; repeating either is 409', async () => {
    const line = await productionLinesApi.create(newLine('LINE-T102'))
    expect((await productionLinesApi.startMaintenance(line.id)).status).toBe('maintenance')
    const again = await failureOf(productionLinesApi.startMaintenance(line.id))
    expect([again.status, again.message]).toEqual([409, 'ไลน์ผลิตอยู่ในโหมดซ่อมบำรุงอยู่แล้ว'])

    expect((await productionLinesApi.endMaintenance(line.id)).status).toBe('available')
    const notInMaintenance = await failureOf(productionLinesApi.endMaintenance(line.id))
    expect([notInMaintenance.status, notInMaintenance.message]).toEqual([409, 'ไลน์ผลิตไม่ได้อยู่ในโหมดซ่อมบำรุง'])
    expect((await failureOf(productionLinesApi.startMaintenance('nope'))).message).toBe('ไม่พบไลน์ผลิต')
  })

  it('lets production staff read lines but answers 403 to every write, like ProductionWriter (จ-1)', async () => {
    signInAs('u-6')
    expect((await productionLinesApi.list({ page: 1, limit: 10 })).items.length).toBeGreaterThan(0)
    expect((await failureOf(productionLinesApi.startMaintenance('line-a'))).status).toBe(403)
    expect((await failureOf(productionLinesApi.endMaintenance('line-a'))).status).toBe(403)
    expect((await failureOf(productionLinesApi.create(newLine('LINE-T103')))).status).toBe(403)
    expect((await failureOf(productionLinesApi.update('line-a', newLine('LINE-1')))).status).toBe(403)

    signInAs('u-3')
    expect((await failureOf(productionLinesApi.list({ page: 1, limit: 10 }))).status).toBe(403)
  })

  it('registers a response validator for every production-line endpoint', () => {
    expect(findResponseValidator('GET', '/production-lines')?.schema).toBe(pagedProductionLinesSchema)
    for (const [method, path] of [
      ['POST', '/production-lines'],
      ['PUT', '/production-lines/abc'],
      ['POST', '/production-lines/abc/maintenance'],
      ['POST', '/production-lines/abc/end-maintenance'],
    ]) {
      expect(findResponseValidator(method, path)?.schema).toBe(productionLineDtoSchema)
    }
  })
})

describe('production lines page on React Query (mock mode, ใบงาน C6)', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    signInAs('u-1')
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

  async function renderAt(Page: () => React.JSX.Element, me: User = adminMe) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    qc.setQueryData(authKeys.me, me)
    const testRouter = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ['/production/lines'] }) })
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

  const waitFor = (check: () => void) => vi.waitFor(check, { timeout: 5000, interval: 50 })
  const waitForText = (text: string) => waitFor(() => expect(document.body.textContent).toContain(text))
  const button = (label: string) => document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)

  /** Types into a controlled input the way React listens for it. */
  function typeInto(input: HTMLInputElement, value: string) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  it('lists one API page with product names from the catalog API', async () => {
    const spy = vi.spyOn(productionLinesApi, 'list')
    await renderAt(LinesPage)
    await waitForText('LINE-1')
    await waitForText('ช่อกุหลาบแดง')
    expect(spy.mock.calls[0][0]).toMatchObject({ page: 1, limit: 10 })
    expect(button('แก้ไข LINE-1')).not.toBeNull()
  })

  it('shows the loading, empty and shared error states (R10)', async () => {
    vi.spyOn(productionLinesApi, 'list').mockReturnValue(new Promise(() => {}))
    await renderAt(LinesPage)
    await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).not.toBeNull())

    vi.restoreAllMocks()
    vi.spyOn(productionLinesApi, 'list').mockResolvedValue({ items: [], total: 0, page: 1, limit: 10 })
    await renderAt(LinesPage)
    await waitForText('ยังไม่มีไลน์ผลิต')

    vi.restoreAllMocks()
    vi.spyOn(productionLinesApi, 'list').mockRejectedValue(new Error('boom'))
    await renderAt(LinesPage)
    await waitForText('ลองใหม่ (Retry)')
  })

  it('hides add, edit and maintenance from production staff (จ-1)', async () => {
    signInAs('u-6')
    await renderAt(LinesPage, productionMe)
    await waitForText('LINE-1')
    expect(document.body.textContent).not.toContain('เพิ่มไลน์ผลิต')
    expect(button('แก้ไข LINE-1')).toBeNull()
    expect(button('ส่งซ่อมบำรุง LINE-1')).toBeNull()
  })

  it('shows no maintenance button for a line in use (จ-2)', async () => {
    const inUse: ProductionLine = { id: 'line-x', code: 'LINE-X', name: 'ไลน์กำลังผลิต', capacityPerHour: 10, compatibleFinishedGoodIds: [], status: 'in_use' }
    vi.spyOn(productionLinesApi, 'list').mockResolvedValue({ items: [inUse], total: 1, page: 1, limit: 10 })
    await renderAt(LinesPage)
    await waitForText('กำลังใช้งาน')
    expect(button('แก้ไข LINE-X')).not.toBeNull()
    expect(button('ส่งซ่อมบำรุง LINE-X')).toBeNull()
    expect(button('กลับมาใช้งาน LINE-X')).toBeNull()
  })

  it('sends a line to maintenance and back after confirming', async () => {
    const line = await productionLinesApi.create(newLine('LINE-T200'))
    vi.mocked(confirm).mockResolvedValue(true)
    const toastSuccess = vi.spyOn(toast, 'success')
    await renderAt(LinesPage)
    await waitFor(() => expect(button('ส่งซ่อมบำรุง LINE-T200')).not.toBeNull())
    await act(async () => {
      button('ส่งซ่อมบำรุง LINE-T200')!.click()
    })
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('LINE-T200 อยู่ระหว่างซ่อมบำรุง'))
    await waitFor(() => expect(button('กลับมาใช้งาน LINE-T200')).not.toBeNull())

    await act(async () => {
      button('กลับมาใช้งาน LINE-T200')!.click()
    })
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('LINE-T200 กลับมาใช้งานแล้ว'))
    expect((await productionLinesApi.list({ page: 1, limit: 50 })).items.find((l) => l.id === line.id)?.status).toBe('available')
  })

  it('a 409 on maintenance shows the Thai message from the envelope', async () => {
    const line = await productionLinesApi.create(newLine('LINE-T201'))
    vi.mocked(confirm).mockResolvedValue(true)
    const toastError = vi.spyOn(toast, 'error')
    await renderAt(LinesPage)
    await waitFor(() => expect(button('ส่งซ่อมบำรุง LINE-T201')).not.toBeNull())
    // Someone else sent it to maintenance after the page loaded
    await productionLinesApi.startMaintenance(line.id)
    await act(async () => {
      button('ส่งซ่อมบำรุง LINE-T201')!.click()
    })
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('ไลน์ผลิตอยู่ในโหมดซ่อมบำรุงอยู่แล้ว'))
  })

  it('LineFormModal saves through the API and shows a duplicate code (409) under the code field', async () => {
    const existing = await productionLinesApi.create(newLine('LINE-T300'))
    const onClose = vi.fn()
    const updateSpy = vi.spyOn(productionLinesApi, 'update')
    await renderAt(() => <LineFormModal open onClose={onClose} line={existing} />)
    await waitForText('ช่อกุหลาบแดง')

    const codeInput = document.body.querySelector<HTMLInputElement>('input[placeholder="LINE-2"]')!
    await act(async () => {
      typeInto(codeInput, 'LINE-1')
    })
    await act(async () => {
      Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent === 'บันทึก')!.click()
    })
    await waitForText('รหัสไลน์ผลิตนี้มีอยู่แล้ว')
    expect(updateSpy).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()

    await act(async () => {
      typeInto(codeInput, 'LINE-T301')
    })
    await act(async () => {
      Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent === 'บันทึก')!.click()
    })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect((await productionLinesApi.list({ page: 1, limit: 50 })).items.some((l) => l.code === 'LINE-T301')).toBe(true)
  })
})
