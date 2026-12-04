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
  pagedSuppliersSchema,
  supplierDetailDtoSchema,
  supplierDtoSchema,
  supplierRawMaterialDtoSchema,
  supplierRawMaterialListSchema,
  supplierRouteDetailDtoSchema,
  supplierRouteDtoSchema,
  supplierRouteListSchema,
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

describe('supplier mock parity (ใบงาน C2)', () => {
  const admin = initialUsers[0]
  const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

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

  const companyBody = {
    supplierType: 'company',
    title: null,
    firstName: null,
    lastName: null,
    companyName: 'บริษัท ทดสอบ จำกัด',
    branchCode: '00000',
    taxId: null,
    contactPerson: 'คุณทดสอบ',
    phone: '02-000-0000',
    email: null,
    address: '1 ถนนทดสอบ',
    isActive: true,
  }

  const routeBody = (supplierId: string, routeCode: string, province = 'กรุงเทพมหานคร') => ({
    supplierId,
    routeCode,
    routeName: 'จุดรับทดสอบ',
    addressLine: '99/1 ถนนนวมินทร์',
    subdistrict: 'คลองจั่น',
    district: 'บางกะปิ',
    province,
    postalCode: '10240',
    latitude: null,
    longitude: null,
    mapUrl: null,
    directions: null,
    contactPerson: 'คุณทดสอบ',
    phone: '02-000-0000',
    operatingHours: null,
    isActive: true,
  })

  beforeEach(async () => {
    session.clear()
    const loginRes = await callMock('POST', '/auth/login', { data: { phone: admin.phone, password: DEMO_PASSWORD } })
    session.start(loginRes.data as { accessToken: string; refreshToken: string }, false)
  })

  it('GET endpoints match their Zod schemas and the paged envelope', async () => {
    const list = await callMock('GET', '/suppliers', { params: { page: 1, limit: 3 } })
    expectParsed(pagedSuppliersSchema, list.data)
    expect(list.data).toMatchObject({ page: 1, limit: 3 })
    expect((list.data as { items: unknown[] }).items.length).toBeLessThanOrEqual(3)

    const detail = await callMock('GET', '/suppliers/sup-patumma')
    expectParsed(supplierDetailDtoSchema, detail.data)
    expect((detail.data as { routes: unknown[] }).routes.length).toBeGreaterThan(0)

    expectParsed(supplierRouteListSchema, (await callMock('GET', '/suppliers/sup-patumma/routes')).data)
    expectParsed(supplierRawMaterialListSchema, (await callMock('GET', '/suppliers/sup-chatuchak/raw-materials')).data)
    expectParsed(supplierRouteDetailDtoSchema, (await callMock('GET', '/supplier-routes/sr-1')).data)
  })

  it('filters by type, status and the API search fields', async () => {
    const companies = (await callMock('GET', '/suppliers', { params: { supplierType: 'company', limit: 200 } })).data as { items: { supplierType: string }[] }
    expect(companies.items.length).toBeGreaterThan(0)
    expect(companies.items.every((s) => s.supplierType === 'company')).toBe(true)
    const inactive = (await callMock('GET', '/suppliers', { params: { isActive: false, limit: 200 } })).data as { items: { isActive: boolean }[] }
    expect(inactive.items.every((s) => !s.isActive)).toBe(true)
    const none = (await callMock('GET', '/suppliers', { params: { search: 'ไม่มีชื่อนี้แน่นอน' } })).data as { total: number }
    expect(none.total).toBe(0)
  })

  it('creates, updates and deletes a supplier with a GUID id and a server-composed name', async () => {
    const created = await callMock('POST', '/suppliers', {
      data: { ...companyBody, supplierType: 'individual', title: 'นาย', firstName: 'สมชาย', lastName: 'ใจดี', companyName: null, branchCode: null },
    })
    expectParsed(supplierDtoSchema, created.data)
    const id = (created.data as { id: string }).id
    expect(id).toMatch(GUID)
    expect(created.data).toMatchObject({ name: 'นายสมชาย ใจดี', companyName: null })

    const updated = await callMock('PUT', `/suppliers/${id}`, { data: { ...companyBody, isActive: false } })
    expect(updated.data).toMatchObject({ id, supplierType: 'company', name: 'บริษัท ทดสอบ จำกัด', firstName: null, isActive: false })

    await callMock('DELETE', `/suppliers/${id}`)
    expect(toApiError(await callError('GET', `/suppliers/${id}`))).toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'ไม่พบซัพพลายเออร์' })
  })

  it('composes the pickup address from the parts like formatRouteAddress (Bangkok vs province)', async () => {
    const supplier = (await callMock('POST', '/suppliers', { data: companyBody })).data as { id: string }
    const bkk = await callMock('POST', '/supplier-routes', { data: { ...routeBody(supplier.id, 'SR-T-BKK'), address: 'ignored' } })
    expectParsed(supplierRouteDtoSchema, bkk.data)
    expect((bkk.data as { id: string }).id).toMatch(GUID)
    expect((bkk.data as { address: string }).address).toBe('99/1 ถนนนวมินทร์ แขวงคลองจั่น เขตบางกะปิ กรุงเทพมหานคร 10240')

    const upcountry = await callMock('POST', '/supplier-routes', { data: { ...routeBody(supplier.id, 'SR-T-CM', 'เชียงใหม่'), subdistrict: 'แม่แรม', district: 'แม่ริม', postalCode: '50180' } })
    expect((upcountry.data as { address: string }).address).toBe('99/1 ถนนนวมินทร์ ตำบลแม่แรม อำเภอแม่ริม จังหวัดเชียงใหม่ 50180')

    const routeId = (bkk.data as { id: string }).id
    const edited = await callMock('PUT', `/supplier-routes/${routeId}`, { data: { ...routeBody(supplier.id, 'SR-T-BKK'), latitude: 13.8, longitude: 100.6, isActive: false } })
    expect(edited.data).toMatchObject({ id: routeId, latitude: 13.8, longitude: 100.6, isActive: false })
  })

  it('answers 409 envelopes for duplicate codes/offers and referenced deletes', async () => {
    await callMock('POST', '/supplier-routes', { data: routeBody('sup-chatuchak', 'SR-T-DUP-SEED') })
    const duplicate = await callError('POST', '/supplier-routes', { data: routeBody('sup-chatuchak', 'SR-T-DUP-SEED') })
    expect((duplicate as { response?: { data: unknown } }).response?.data).toEqual({ error: { code: 'CONFLICT', message: 'รหัสจุดรับนี้มีอยู่แล้ว', details: null } })

    const dupOffer = toApiError(
      await callError('POST', '/suppliers/sup-chatuchak/raw-materials', { data: { rawMaterialId: 'rm-rose', supplierUnit: 'มัด', unitsPerSupplierUnit: 25, pricePerSupplierUnit: 1 } }),
    )
    expect(dupOffer).toMatchObject({ status: 409, message: 'วัตถุดิบนี้มีในรายการของซัพพลายเออร์แล้ว' })

    const supplierInUse = toApiError(await callError('DELETE', '/suppliers/sup-chatuchak'))
    expect(supplierInUse.status).toBe(409)
    expect(supplierInUse.message).toMatch(/^ลบไม่ได้ \(มีจุดรับ \d+ แห่ง · มีรายการวัตถุดิบที่ขาย \d+ รายการ/)
    expect(supplierInUse.message).toContain('ปิดการใช้งานแทน')
    expect(toApiError(await callError('DELETE', '/supplier-routes/sr-1'))).toMatchObject({ status: 409, code: 'CONFLICT' })
  })

  it('adds, edits and removes an offer; the body raw material must match the path', async () => {
    const supplier = (await callMock('POST', '/suppliers', { data: companyBody })).data as { id: string }
    const offer = await callMock('POST', `/suppliers/${supplier.id}/raw-materials`, {
      data: { rawMaterialId: 'rm-rose', supplierUnit: 'มัด (25 ก้าน)', unitsPerSupplierUnit: 25, pricePerSupplierUnit: 300.5 },
    })
    expectParsed(supplierRawMaterialDtoSchema, offer.data)

    const edited = await callMock('PUT', `/suppliers/${supplier.id}/raw-materials/rm-rose`, {
      data: { rawMaterialId: 'rm-rose', supplierUnit: 'กล่อง', unitsPerSupplierUnit: 100, pricePerSupplierUnit: 1200 },
    })
    expect(edited.data).toMatchObject({ supplierId: supplier.id, rawMaterialId: 'rm-rose', supplierUnit: 'กล่อง', unitsPerSupplierUnit: 100 })
    const mismatch = toApiError(
      await callError('PUT', `/suppliers/${supplier.id}/raw-materials/rm-rose`, { data: { rawMaterialId: 'rm-tulip', supplierUnit: 'x', unitsPerSupplierUnit: 1, pricePerSupplierUnit: 1 } }),
    )
    expect(mismatch).toMatchObject({ status: 400, fieldErrors: { RawMaterialId: 'วัตถุดิบใน body ไม่ตรงกับใน path' } })

    // Still has an offer -> 409; after removing it the supplier can go
    expect(toApiError(await callError('DELETE', `/suppliers/${supplier.id}`)).status).toBe(409)
    await callMock('DELETE', `/suppliers/${supplier.id}/raw-materials/rm-rose`)
    expect(((await callMock('GET', `/suppliers/${supplier.id}/raw-materials`)).data as unknown[]).length).toBe(0)
    await callMock('DELETE', `/suppliers/${supplier.id}`)
  })

  it('answers 400 with field details named like the real API (type-specific rules included)', async () => {
    const individual = toApiError(await callError('POST', '/suppliers', { data: { ...companyBody, supplierType: 'individual', firstName: null, lastName: '' } }))
    expect(individual).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
    expect(Object.keys(individual.fieldErrors)).toEqual(expect.arrayContaining(['FirstName', 'LastName']))

    const company = toApiError(await callError('POST', '/suppliers', { data: { ...companyBody, companyName: '', branchCode: '12', taxId: '123' } }))
    expect(company.fieldErrors).toMatchObject({ CompanyName: 'กรอกชื่อบริษัท', BranchCode: 'รหัสสาขาต้องเป็นตัวเลข 5 หลัก', TaxId: 'เลขประจำตัวต้องเป็นตัวเลข 13 หลัก' })

    const route = toApiError(await callError('POST', '/supplier-routes', { data: { ...routeBody('sup-chatuchak', ''), postalCode: '1' } }))
    expect(route.fieldErrors).toMatchObject({ RouteCode: 'กรอกรหัสจุดรับ', PostalCode: 'รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก' })
  })

  it('unknown ids are 404 envelopes; sign-in (401) and an editor role (403) are required', async () => {
    expect(toApiError(await callError('GET', '/suppliers/nope'))).toMatchObject({ status: 404, message: 'ไม่พบซัพพลายเออร์' })
    expect(toApiError(await callError('GET', '/supplier-routes/nope'))).toMatchObject({ status: 404, message: 'ไม่พบจุดรับ' })

    session.clear()
    session.start({ accessToken: 'mock-access-token:u-missing', refreshToken: 'mock-refresh-token:u-missing' }, false)
    expect(toApiError(await callError('GET', '/suppliers'))).toMatchObject({ status: 401, code: 'UNAUTHORIZED' })

    const production = initialUsers.find((u) => u.role === 'production' && u.isActive)!
    const loginRes = await callMock('POST', '/auth/login', { data: { phone: production.phone, password: DEMO_PASSWORD } })
    session.start(loginRes.data as { accessToken: string; refreshToken: string }, false)
    expect(toApiError(await callError('POST', '/suppliers', { data: companyBody }))).toMatchObject({ status: 403 })
  })
})
