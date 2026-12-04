import { describe, expect, it } from 'vitest'
import {
  customerToInput,
  fromDayNumber,
  routeToInput,
  toConsignmentRoute,
  toConsignmentRouteRequest,
  toCreateSkuMapRequest,
  toCustomer,
  toCustomerRequest,
  toCustomerTypeParam,
  toDayNumber,
  toUpdateSkuMapRequest,
} from './mappers'

const customerDto = {
  id: '0190a1b2-0000-7000-8000-000000000001',
  code: 'C-D900',
  name: 'ลูกค้าทดสอบ',
  nameEn: null,
  type: 'direct',
  chain: null,
  gpPercent: null,
  contactPerson: 'คุณเอ',
  phone: '0810000000',
  email: null,
  address: 'กรุงเทพฯ',
  addressEn: null,
  country: null,
  isActive: true,
  importProfile: {
    senderEmail: 'po@example.com',
    fileType: 'csv',
    headerRow: '2',
    productColumn: 'B',
    quantityColumn: 'D',
    deliveryDateCell: 'B2',
    skuMap: null,
  },
  createdAt: '2026-12-04T03:00:00Z',
}

const routeDto = {
  id: '0190a1b2-0000-7000-8000-0000000000aa',
  code: 'CR-09',
  name: 'สายทดสอบ',
  daysOfWeek: ['6', 1, 3],
  isActive: true,
  createdAt: '2026-12-04T03:00:00Z',
  stops: [
    { id: 's-2', sequence: '2', customerId: 'cus-b' },
    { id: 's-1', sequence: 1, customerId: 'cus-a' },
  ],
}

describe('days of week (D-03: 1 = Monday ... 7 = Sunday)', () => {
  it('maps Mon..Sun to 1..7 and back', () => {
    expect((['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const).map(toDayNumber)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect([1, 2, 3, 4, 5, 6, 7].map(fromDayNumber)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  })

  it('fails loudly on a day outside 1-7', () => {
    expect(() => fromDayNumber(0)).toThrow()
    expect(() => fromDayNumber(8)).toThrow()
    expect(() => toConsignmentRoute({ ...routeDto, daysOfWeek: [8] })).toThrow()
  })
})

describe('customer mappers', () => {
  it('turns null email into "" and coerces numbers that arrive as strings', () => {
    const c = toCustomer(customerDto)
    expect(c.email).toBe('')
    expect(c.importProfile?.headerRow).toBe(2)
    // skuMap is null outside GET /customers/{id}
    expect(c.importProfile?.skuMap).toEqual([])
    expect(c.createdAt).toBe('2026-12-04T03:00:00Z')
    expect(toCustomer({ ...customerDto, type: 'consignment', gpPercent: '25.5', importProfile: null }).gpPercent).toBe(25.5)
  })

  it('fails loudly on an unknown customer type or file type', () => {
    expect(() => toCustomer({ ...customerDto, type: 'wholesale' })).toThrow()
    expect(() => toCustomer({ ...customerDto, importProfile: { ...customerDto.importProfile, fileType: 'doc' } })).toThrow()
  })

  it('sends every request key; empty text goes out as null and the code keeps its case', () => {
    const input = { ...customerToInput(toCustomer(customerDto)), code: ' c-d900 ', nameEn: '  ' }
    const req = toCustomerRequest(input)
    expect(Object.keys(req).sort()).toEqual(
      ['address', 'addressEn', 'chain', 'code', 'contactPerson', 'country', 'email', 'gpPercent', 'importProfile', 'isActive', 'name', 'nameEn', 'phone', 'type'].sort(),
    )
    expect(req.code).toBe('c-d900')
    expect(req.email).toBeNull()
    expect(req.nameEn).toBeNull()
    expect(req.chain).toBeNull()
    expect(req.gpPercent).toBeNull()
    // The profile request has no skuMap (sku-maps have their own endpoints)
    expect(req.importProfile).toEqual({ senderEmail: 'po@example.com', fileType: 'csv', headerRow: 2, productColumn: 'B', quantityColumn: 'D', deliveryDateCell: 'B2' })
  })

  it('sends chain / GP only for a consignment shop and the import profile only for a direct customer', () => {
    const shop = customerToInput(toCustomer(customerDto))
    const req = toCustomerRequest({ ...shop, type: 'consignment', chain: 'Tops', gpPercent: 30 })
    expect(req.chain).toBe('Tops')
    expect(req.gpPercent).toBe(30)
    expect(req.importProfile).toBeNull()
    expect(toCustomerRequest({ ...shop, chain: 'Tops', gpPercent: 30 })).toMatchObject({ chain: null, gpPercent: null })
  })

  it('maps the type filter: all = no filter', () => {
    expect(toCustomerTypeParam('all')).toBeUndefined()
    expect(toCustomerTypeParam('direct')).toBe('direct')
  })
})

describe('sku map requests', () => {
  it('normalizes a new code (trim + upper case, ใบงาน C3 Q2)', () => {
    expect(toCreateSkuMapRequest({ customerSku: ' a/b #1 ', finishedGoodId: 'fg-1' })).toEqual({ customerSku: 'A/B #1', finishedGoodId: 'fg-1' })
  })

  it('sends an existing code exactly as stored so it matches the path', () => {
    expect(toUpdateSkuMapRequest({ customerSku: 'lower/case', finishedGoodId: 'fg-2' })).toEqual({ customerSku: 'lower/case', finishedGoodId: 'fg-2' })
  })
})

describe('consignment route mappers', () => {
  it('orders days Monday-first and stops by sequence', () => {
    const route = toConsignmentRoute(routeDto)
    expect(route.daysOfWeek).toEqual(['Mon', 'Wed', 'Sat'])
    expect(route.stops.map((s) => s.customerId)).toEqual(['cus-a', 'cus-b'])
    expect(route.stops[1].sequence).toBe(2)
  })

  it('sends stops as customer ids in visiting order (D-27) and days as 1-7', () => {
    const req = toConsignmentRouteRequest({ ...routeToInput(toConsignmentRoute(routeDto)), code: ' cr-09 ', daysOfWeek: ['Sat', 'Mon', 'Wed'] })
    expect(req).toEqual({ code: 'CR-09', name: 'สายทดสอบ', daysOfWeek: [1, 3, 6], stops: ['cus-a', 'cus-b'], isActive: true })
    expect(req.stops.every((s) => typeof s === 'string')).toBe(true)
  })
})
