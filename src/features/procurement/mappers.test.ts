import { describe, expect, it } from 'vitest'
import {
  routeToInput,
  supplierToInput,
  toRouteRequest,
  toSupplier,
  toSupplierDetail,
  toSupplierOffer,
  toSupplierRawMaterialRequest,
  toSupplierRequest,
  toSupplierRoute,
  toSupplierTypeParam,
} from './mappers'
import { formatRouteAddress } from './utils'

const GUID = '0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b'

const companyDto = {
  id: GUID,
  supplierType: 'company',
  name: 'บริษัท ปทุมมาฟาร์ม จำกัด',
  title: null,
  firstName: null,
  lastName: null,
  companyName: 'บริษัท ปทุมมาฟาร์ม จำกัด',
  branchCode: '00000',
  taxId: null,
  contactPerson: 'คุณสมหญิง',
  phone: '02-731-5588',
  email: null,
  address: '99/1 ถนนนวมินทร์',
  isActive: true,
  createdAt: '2026-01-02T03:04:05Z',
}

const individualDto = {
  ...companyDto,
  supplierType: 'individual',
  name: 'นายสมชาย ใจดี',
  title: 'นาย',
  firstName: 'สมชาย',
  lastName: 'ใจดี',
  companyName: null,
  branchCode: null,
  taxId: '3101201234567',
  email: 'somchai@example.com',
}

const routeDto = {
  id: GUID,
  supplierId: GUID,
  routeCode: 'SR-001',
  routeName: 'สวนแม่ริม',
  addressLine: '45/2 หมู่ 3',
  subdistrict: 'แม่แรม',
  district: 'แม่ริม',
  province: 'เชียงใหม่',
  postalCode: '50180',
  address: '45/2 หมู่ 3 ตำบลแม่แรม อำเภอแม่ริม จังหวัดเชียงใหม่ 50180',
  latitude: '18.9055',
  longitude: 98.942,
  mapUrl: null,
  directions: null,
  contactPerson: 'คุณสมหญิง',
  phone: '053-201-4477',
  operatingHours: null,
  isActive: true,
  createdAt: '2026-01-02T03:04:05Z',
}

const offerDto = { supplierId: GUID, rawMaterialId: GUID, supplierUnit: 'มัด (25 ก้าน)', unitsPerSupplierUnit: '25', pricePerSupplierUnit: '375.50' }

describe('supplier mappers (ใบงาน C2)', () => {
  it('maps a company DTO: nulls become undefined, other-type fields are dropped', () => {
    const s = toSupplier(companyDto)
    expect(s).toEqual({
      id: GUID,
      supplierType: 'company',
      name: 'บริษัท ปทุมมาฟาร์ม จำกัด',
      companyName: 'บริษัท ปทุมมาฟาร์ม จำกัด',
      branchCode: '00000',
      taxId: undefined,
      contactPerson: 'คุณสมหญิง',
      phone: '02-731-5588',
      email: undefined,
      address: '99/1 ถนนนวมินทร์',
      isActive: true,
      createdAt: '2026-01-02T03:04:05Z',
    })
  })

  it('maps an individual DTO and shows the server-composed name as is', () => {
    const s = toSupplier(individualDto)
    expect(s).toMatchObject({ supplierType: 'individual', name: 'นายสมชาย ใจดี', title: 'นาย', firstName: 'สมชาย', lastName: 'ใจดี', taxId: '3101201234567' })
    expect(s).not.toHaveProperty('companyName')
  })

  it('fails loudly on an unknown supplierType or missing type-specific fields (Q7)', () => {
    expect(() => toSupplier({ ...companyDto, supplierType: 'farm' })).toThrow()
    expect(() => toSupplier({ ...individualDto, firstName: null })).toThrow()
    expect(() => toSupplier({ ...companyDto, branchCode: null })).toThrow()
  })

  it('maps a route: decimals sent as strings become numbers, null optionals become undefined', () => {
    const r = toSupplierRoute(routeDto)
    expect(r.latitude).toBe(18.9055)
    expect(r.longitude).toBe(98.942)
    expect(r.mapUrl).toBeUndefined()
    expect(r.operatingHours).toBeUndefined()
    expect(r.address).toBe(routeDto.address)
    expect(toSupplierRoute({ ...routeDto, latitude: null, longitude: null })).toMatchObject({ latitude: undefined, longitude: undefined })
  })

  it('maps offers with decimal strings and the detail with routes and offers', () => {
    expect(toSupplierOffer(offerDto)).toEqual({ supplierId: GUID, rawMaterialId: GUID, supplierUnit: 'มัด (25 ก้าน)', unitsPerSupplierUnit: 25, pricePerSupplierUnit: 375.5 })
    const detail = toSupplierDetail({ ...companyDto, routes: [routeDto], rawMaterials: [offerDto] })
    expect(detail.supplier.name).toBe(companyDto.name)
    expect(detail.routes).toHaveLength(1)
    expect(detail.offers[0].unitsPerSupplierUnit).toBe(25)
  })

  it('sends every SupplierRequest key; the other type is null and an individual is their own contact', () => {
    const company = toSupplierRequest({
      supplierType: 'company',
      companyName: ' บริษัท ก ',
      branchCode: '00001',
      contactPerson: ' คุณเอ ',
      phone: '02',
      email: '',
      address: 'ที่อยู่',
      taxId: undefined,
      isActive: true,
    })
    expect(company).toEqual({
      supplierType: 'company',
      title: null,
      firstName: null,
      lastName: null,
      companyName: 'บริษัท ก',
      branchCode: '00001',
      contactPerson: 'คุณเอ',
      phone: '02',
      email: null,
      address: 'ที่อยู่',
      taxId: null,
      isActive: true,
    })

    const individual = toSupplierRequest({ supplierType: 'individual', title: 'นาย', firstName: 'สมชาย', lastName: 'ใจดี', contactPerson: '', phone: '08', address: 'x', isActive: false })
    expect(individual).toMatchObject({ companyName: null, branchCode: null, title: 'นาย', contactPerson: 'นายสมชาย ใจดี', isActive: false })
    expect(Object.keys(individual)).not.toContain('name')
  })

  it('round-trips a supplier through supplierToInput', () => {
    expect(toSupplierRequest(supplierToInput(toSupplier(individualDto)))).toMatchObject({ supplierType: 'individual', firstName: 'สมชาย', email: 'somchai@example.com' })
  })

  it('sends address parts only (never address); empty optionals and coordinates are null; supplierId kept', () => {
    const route = toSupplierRoute({ ...routeDto, latitude: null, longitude: null })
    const request = toRouteRequest({ ...routeToInput(route), mapUrl: ' ', directions: undefined })
    expect(request).not.toHaveProperty('address')
    expect(request).toMatchObject({ supplierId: GUID, latitude: null, longitude: null, mapUrl: null, directions: null, operatingHours: null, postalCode: '50180' })
    expect(toRouteRequest(routeToInput(toSupplierRoute(routeDto)))).toMatchObject({ latitude: 18.9055, longitude: 98.942 })
  })

  it('maps an offer to its request and the type filter to its param', () => {
    expect(toSupplierRawMaterialRequest({ rawMaterialId: GUID, supplierUnit: ' กำ ', unitsPerSupplierUnit: 10, pricePerSupplierUnit: 0 })).toEqual({
      rawMaterialId: GUID,
      supplierUnit: 'กำ',
      unitsPerSupplierUnit: 10,
      pricePerSupplierUnit: 0,
    })
    expect(toSupplierTypeParam('all')).toBeUndefined()
    expect(toSupplierTypeParam('company')).toBe('company')
  })

  it('formatRouteAddress (what the server must match): Bangkok uses แขวง/เขต without จังหวัด, other provinces ตำบล/อำเภอ/จังหวัด', () => {
    expect(formatRouteAddress({ addressLine: '99/1 ถนนนวมินทร์', subdistrict: 'คลองจั่น', district: 'บางกะปิ', province: 'กรุงเทพมหานคร', postalCode: '10240' })).toBe(
      '99/1 ถนนนวมินทร์ แขวงคลองจั่น เขตบางกะปิ กรุงเทพมหานคร 10240',
    )
    expect(formatRouteAddress({ addressLine: '45/2 หมู่ 3', subdistrict: 'แม่แรม', district: 'แม่ริม', province: 'เชียงใหม่', postalCode: '50180' })).toBe(routeDto.address)
  })
})
