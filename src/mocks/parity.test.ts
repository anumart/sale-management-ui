import { beforeEach, describe, expect, it } from 'vitest'
import {
  bomVersionDtoSchema,
  bomVersionListSchema,
  categoryListSchema,
  finishedGoodDtoSchema,
  loginResponseSchema,
  meResponseSchema,
  pagedFinishedGoodsSchema,
  pagedMaterialFamiliesSchema,
  pagedRawMaterialsSchema,
  pagedUsersResponseSchema,
  rawMaterialDtoSchema,
  supplierRawMaterialListSchema,
} from '@/api/validators'
import { authApi } from '@/features/auth/api'
import { DEMO_PASSWORD, initialUsers } from '@/features/users/mockData'
import { toApiError } from '@/lib/http'
import { session } from '@/lib/session'
import { mockAdapter } from './adapter'

type MockAdapterConfig = Parameters<typeof mockAdapter>[0]

function callMock(
  method: string,
  url: string,
  options: { data?: unknown; params?: Record<string, unknown> } = {},
) {
  const config = {
    method,
    url,
    data: options.data,
    params: options.params,
    headers: {},
  } as unknown as MockAdapterConfig
  return mockAdapter(config)
}

describe('mock parity against Zod response schemas', () => {
  const admin = initialUsers[0]

  beforeEach(() => {
    session.clear()
  })

  it('POST /auth/login response matches loginResponseSchema', async () => {
    const res = await callMock('POST', '/auth/login', {
      data: { phone: admin.phone, password: DEMO_PASSWORD },
    })

    expect(res.status).toBe(200)
    const parsed = loginResponseSchema.safeParse(res.data)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true)
  })

  it('GET /me response matches meResponseSchema', async () => {
    const loginRes = await callMock('POST', '/auth/login', {
      data: { phone: admin.phone, password: DEMO_PASSWORD },
    })
    session.start(loginRes.data as { accessToken: string; refreshToken: string }, false)

    const res = await callMock('GET', '/me')

    expect(res.status).toBe(200)
    const parsed = meResponseSchema.safeParse(res.data)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true)
  })

  it('GET /users response matches pagedUsersResponseSchema', async () => {
    const loginRes = await callMock('POST', '/auth/login', {
      data: { phone: admin.phone, password: DEMO_PASSWORD },
    })
    session.start(loginRes.data as { accessToken: string; refreshToken: string }, false)

    const res = await callMock('GET', '/users', { params: { page: 1, limit: 5 } })

    expect(res.status).toBe(200)
    const parsed = pagedUsersResponseSchema.safeParse(res.data)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true)
    if (parsed.success) {
      expect(parsed.data.items.length).toBeLessThanOrEqual(5)
      expect(parsed.data.total).toBeGreaterThanOrEqual(parsed.data.items.length)
      expect(parsed.data.page).toBe(1)
      expect(parsed.data.limit).toBe(5)
    }
  })

  it('returns standard ErrorEnvelope on wrong login password and preserves Thai message via authApi.login', async () => {
    let caught: unknown
    try {
      await authApi.login({ phone: admin.phone, password: 'wrong-password' })
    } catch (err) {
      caught = err
    }

    expect(caught).toBeDefined()
    const responseData = (caught as { response?: { status: number; data: unknown } }).response?.data
    expect(responseData).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง',
        details: null,
      },
    })
    expect(toApiError(caught)).toEqual({
      code: 'UNAUTHORIZED',
      message: 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง',
      status: 401,
      fieldErrors: {},
    })
  })

  it('returns standard ErrorEnvelope for 404 unknown route and 422 validation error', async () => {
    let notFoundErr: unknown
    try {
      await callMock('GET', '/not-a-real-endpoint')
    } catch (err) {
      notFoundErr = err
    }

    expect((notFoundErr as { response?: { data: unknown } }).response?.data).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'ไม่พบข้อมูลที่ต้องการ',
        details: null,
      },
    })

    let validationErr: unknown
    try {
      await callMock('POST', '/properties', { data: { name: '   ' } })
    } catch (err) {
      validationErr = err
    }

    expect((validationErr as { response?: { data: unknown } }).response?.data).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'กรุณากรอกชื่อ',
        details: [{ field: 'name', message: 'กรุณากรอกชื่อ' }],
      },
    })
    expect(toApiError(validationErr)).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'กรุณากรอกชื่อ',
      status: 422,
      fieldErrors: { name: 'กรุณากรอกชื่อ' },
    })
  })

  it('returns empty inbox (200, not 401) for mock notifications when holding a real API JWT', async () => {
    session.start({ accessToken: 'eyJhbGciOiJIUzI1NiJ9.payload.sig', refreshToken: 'real-refresh-token' }, false)

    const inboxRes = await callMock('GET', '/notifications', { params: { tab: 'all', limit: 20 } })
    expect(inboxRes.status).toBe(200)
    expect(inboxRes.data).toEqual({ items: [], unread: 0, hasMore: false })

    const readRes = await callMock('POST', '/notifications/read-all')
    expect(readRes.status).toBe(200)
  })

  it('supports mock login and notification bell inbox when VITE_REAL_API is empty', async () => {
    const loginRes = await authApi.login({ phone: admin.phone, password: DEMO_PASSWORD })
    session.start(loginRes, false)

    const inboxRes = await callMock('GET', '/notifications', { params: { tab: 'all', limit: 20 } })
    expect(inboxRes.status).toBe(200)
    const inbox = inboxRes.data as { items: unknown[]; unread: number; hasMore: boolean }
    expect(Array.isArray(inbox.items)).toBe(true)
    expect(typeof inbox.unread).toBe('number')
  })
})

describe('catalog mock parity (ใบงาน C1)', () => {
  const admin = initialUsers[0]
  const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

  async function signIn() {
    const loginRes = await callMock('POST', '/auth/login', { data: { phone: admin.phone, password: DEMO_PASSWORD } })
    session.start(loginRes.data as { accessToken: string; refreshToken: string }, false)
  }

  async function callError(method: string, url: string, options: { data?: unknown; params?: Record<string, unknown> } = {}) {
    try {
      await callMock(method, url, options)
    } catch (err) {
      return err
    }
    throw new Error(`${method} ${url} was expected to fail`)
  }

  function expectParsed(schema: { safeParse: (v: unknown) => { success: boolean; error?: { issues: unknown } } }, data: unknown) {
    const parsed = schema.safeParse(data)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error?.issues)).toBe(true)
  }

  beforeEach(async () => {
    session.clear()
    await signIn()
  })

  it('list endpoints match their Zod schemas and the paged envelope', async () => {
    expectParsed(categoryListSchema, (await callMock('GET', '/categories')).data)

    const families = await callMock('GET', '/material-families', { params: { page: 1, limit: 2 } })
    expectParsed(pagedMaterialFamiliesSchema, families.data)
    expect(families.data).toMatchObject({ page: 1, limit: 2 })

    const rms = await callMock('GET', '/raw-materials', { params: { page: 1, limit: 3, isActive: true } })
    expectParsed(pagedRawMaterialsSchema, rms.data)
    const rmPage = rms.data as { items: { sku: string }[]; total: number }
    expect(rmPage.items.length).toBeLessThanOrEqual(3)
    expect(rmPage.items.map((r) => r.sku)).toEqual([...rmPage.items.map((r) => r.sku)].sort())

    expectParsed(pagedFinishedGoodsSchema, (await callMock('GET', '/finished-goods', { params: { page: 1, limit: 50 } })).data)
    expectParsed(bomVersionListSchema, (await callMock('GET', '/finished-goods/fg-mixed/bom-versions')).data)
  })

  it('filters categories by kind and searches raw materials on the API fields only', async () => {
    const rawKinds = (await callMock('GET', '/categories', { params: { kind: 'raw_material' } })).data as { kind: string }[]
    expect(rawKinds.length).toBeGreaterThan(0)
    expect(rawKinds.every((c) => c.kind === 'raw_material')).toBe(true)

    const byCustomerName = (await callMock('GET', '/raw-materials', { params: { search: 'ก้านยาว' } })).data as { items: { id: string }[] }
    expect(byCustomerName.items.map((r) => r.id)).toEqual(['rm-rose'])
    // grade / size are not API search fields
    const bySize = (await callMock('GET', '/raw-materials', { params: { search: '60 ซม.' } })).data as { total: number }
    expect(bySize.total).toBe(0)
  })

  it('GET /raw-materials/{id}/suppliers answers [] like the real API stub (D-22)', async () => {
    const res = await callMock('GET', '/raw-materials/rm-rose/suppliers')
    expect(res.data).toEqual([])
    expectParsed(supplierRawMaterialListSchema, res.data)
  })

  it('creates, reads, updates and deletes a raw material with a GUID id', async () => {
    const created = await callMock('POST', '/raw-materials', {
      data: { sku: 'RM-TEST-001', familyId: null, nameTh: 'ทดสอบ', nameEn: null, customerName: null, categoryId: 'rmc-supply', unit: 'ชิ้น', grade: null, size: null, color: null, description: null, barcode: null, reorderPoint: 5, standardCost: null, isSellable: false, sellPrice: null, isActive: true },
    })
    expectParsed(rawMaterialDtoSchema, created.data)
    const id = (created.data as { id: string }).id
    expect(id).toMatch(GUID)

    const updated = await callMock('PUT', `/raw-materials/${id}`, { data: { ...(created.data as object), nameTh: 'ทดสอบแก้ไข', isActive: false } })
    expect(updated.data).toMatchObject({ id, nameTh: 'ทดสอบแก้ไข', isActive: false, onHandQuantity: 0 })

    await callMock('DELETE', `/raw-materials/${id}`)
    const gone = await callError('GET', `/raw-materials/${id}`)
    expect(toApiError(gone)).toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'ไม่พบวัตถุดิบ' })
  })

  it('answers 409 envelopes for duplicate SKU and referenced deletes', async () => {
    const duplicate = await callError('POST', '/finished-goods', {
      data: { sku: 'FG-BQ-001', name: 'ซ้ำ', categoryId: 'fgc-bouquet', unit: 'ช่อ', standardPrice: 1, description: null, imageUrl: null, isActive: true },
    })
    expect((duplicate as { response?: { data: unknown } }).response?.data).toEqual({ error: { code: 'CONFLICT', message: 'SKU นี้มีอยู่แล้วในระบบ', details: null } })

    expect(toApiError(await callError('DELETE', '/raw-materials/rm-rose'))).toMatchObject({ status: 409, code: 'CONFLICT' })
    expect(toApiError(await callError('DELETE', '/finished-goods/fg-rose')).message).toContain('มี BOM')
    expect(toApiError(await callError('DELETE', '/material-families/fam-rose'))).toMatchObject({ status: 409, code: 'CONFLICT' })
  })

  it('answers 400 with field details named like the real API', async () => {
    const err = await callError('POST', '/raw-materials', { data: { sku: '', nameTh: '', categoryId: '', unit: '', isSellable: false, isActive: true } })
    const apiErr = toApiError(err)
    expect(apiErr.status).toBe(400)
    expect(apiErr.code).toBe('VALIDATION_ERROR')
    expect(Object.keys(apiErr.fieldErrors)).toEqual(expect.arrayContaining(['Sku', 'NameTh', 'CategoryId', 'Unit']))

    const wrongKind = toApiError(await callError('POST', '/material-families', { data: { code: 'X', nameTh: 'x', nameEn: null, categoryId: 'fgc-bouquet', color: null, isActive: true } }))
    expect(wrongKind.fieldErrors).toEqual({ CategoryId: 'ตระกูลวัตถุดิบต้องอยู่ในหมวด raw_material' })
  })

  it('creates a BOM draft with its effectiveFrom and activation keeps that date while archiving the old version', async () => {
    const draft = await callMock('POST', '/finished-goods/fg-tulip/bom-versions', {
      data: { effectiveFrom: '2027-01-15', note: null, items: [{ rawMaterialId: 'rm-tulip', quantityPerUnit: 11 }, { rawMaterialId: 'rm-foam', quantityPerUnit: 0.2 }] },
    })
    expectParsed(bomVersionDtoSchema, draft.data)
    const draftDto = draft.data as { id: string; version: number; status: string; effectiveFrom: string }
    expect(draftDto).toMatchObject({ status: 'draft', version: 2, effectiveFrom: '2027-01-15' })

    const activated = await callMock('POST', `/bom-versions/${draftDto.id}/activate`)
    expect(activated.data).toMatchObject({ id: draftDto.id, status: 'active', effectiveFrom: '2027-01-15' })

    const versions = (await callMock('GET', '/finished-goods/fg-tulip/bom-versions')).data as { version: number; status: string }[]
    expect(versions.map((v) => [v.version, v.status])).toEqual([
      [2, 'active'],
      [1, 'archived'],
    ])

    expect(toApiError(await callError('PUT', `/bom-versions/${draftDto.id}`, { data: { effectiveFrom: '2027-01-15', note: null, items: [{ rawMaterialId: 'rm-tulip', quantityPerUnit: 1 }] } }))).toMatchObject({
      status: 409,
      message: 'แก้ไขได้เฉพาะ BOM สถานะ draft',
    })
    expect(toApiError(await callError('POST', '/finished-goods/fg-tulip/bom-versions', { data: { effectiveFrom: '2027-01-15', note: null, items: [] } }))).toMatchObject({ status: 400 })
  })

  it('finished good detail matches its schema; unknown id is a 404 envelope', async () => {
    expectParsed(finishedGoodDtoSchema, (await callMock('GET', '/finished-goods/fg-rose')).data)
    expect(toApiError(await callError('GET', '/finished-goods/nope'))).toMatchObject({ status: 404, message: 'ไม่พบสินค้าสำเร็จรูป' })
  })

  it('requires sign-in (401) and an editor role for writes (403)', async () => {
    // (With no token at all, VITE_SKIP_LOGIN may stand in for the first admin, so use a token of an unknown account.)
    session.clear()
    session.start({ accessToken: 'mock-access-token:u-missing', refreshToken: 'mock-refresh-token:u-missing' }, false)
    expect(toApiError(await callError('GET', '/raw-materials'))).toMatchObject({ status: 401, code: 'UNAUTHORIZED' })

    const production = initialUsers.find((u) => u.role === 'production' && u.isActive)!
    const loginRes = await callMock('POST', '/auth/login', { data: { phone: production.phone, password: DEMO_PASSWORD } })
    session.start(loginRes.data as { accessToken: string; refreshToken: string }, false)
    expect((await callMock('GET', '/raw-materials')).status).toBe(200)
    expect(toApiError(await callError('DELETE', '/raw-materials/rm-paper'))).toMatchObject({ status: 403 })
  })
})
