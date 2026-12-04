import { describe, expect, it } from 'vitest'
import {
  toBomVersion,
  toBomVersionRequest,
  toCategory,
  toFamilyRequest,
  toFinishedGood,
  toFinishedGoodRequest,
  toFormFieldErrors,
  toIsActiveParam,
  toMaterialFamily,
  toOptionalParam,
  toPage,
  toRawMaterial,
  toRawMaterialRequest,
  toYesNoParam,
} from './mappers'

const rawMaterialDto = {
  id: '0193a5b2-0000-7000-8000-000000000001',
  sku: 'RM-FL-001',
  familyId: null,
  nameTh: 'กุหลาบแดง (ก้าน)',
  nameEn: null,
  customerName: 'กุหลาบก้านยาว',
  categoryId: '0193a5b2-0000-7000-8000-0000000000c1',
  unit: 'ก้าน',
  grade: 'A',
  size: null,
  color: null,
  description: null,
  barcode: null,
  reorderPoint: '100',
  standardCost: null,
  isSellable: true,
  sellPrice: '25.5',
  onHandQuantity: '480',
  isActive: true,
  createdAt: '2026-12-01T03:00:00Z',
}

describe('catalog mappers: DTO -> UI', () => {
  it('maps a category, turning null parent into undefined', () => {
    expect(toCategory({ id: 'c1', kind: 'raw_material', name: 'ดอกไม้สด', sortOrder: '2', parentCategoryId: null })).toEqual({
      id: 'c1',
      kind: 'raw_material',
      name: 'ดอกไม้สด',
      sortOrder: 2,
      parentCategoryId: undefined,
    })
  })

  it('rejects an unknown category kind instead of passing it to the UI', () => {
    expect(() => toCategory({ id: 'c1', kind: 'service', name: 'x', sortOrder: 1, parentCategoryId: null })).toThrow()
  })

  it('maps a raw material: null -> undefined, number|string -> number, onHandQuantity kept read-only', () => {
    const rm = toRawMaterial(rawMaterialDto)
    expect(rm).toMatchObject({ familyId: undefined, nameEn: undefined, customerName: 'กุหลาบก้านยาว', reorderPoint: 100, standardCost: undefined, sellPrice: 25.5, onHandQuantity: 480 })
    expect(rm).not.toHaveProperty('createdAt')
  })

  it('maps a material family and a finished good', () => {
    expect(toMaterialFamily({ id: 'f1', code: 'ROSE', nameTh: 'กุหลาบ', nameEn: null, categoryId: 'c1', color: 'Red', isActive: false, createdAt: '2026-01-01T00:00:00Z' })).toEqual({
      id: 'f1',
      code: 'ROSE',
      nameTh: 'กุหลาบ',
      nameEn: undefined,
      categoryId: 'c1',
      color: 'Red',
      isActive: false,
    })
    expect(
      toFinishedGood({ id: 'g1', sku: 'FG-1', name: 'ช่อ', categoryId: 'c2', unit: 'ช่อ', standardPrice: '450.00', description: null, imageUrl: null, isActive: true, createdAt: '2026-01-01T00:00:00Z' }),
    ).toMatchObject({ standardPrice: 450, description: undefined, imageUrl: undefined })
  })

  it('maps a BOM version, keeping effectiveFrom as a date and decimal quantities', () => {
    const v = toBomVersion({
      id: 'b1',
      finishedGoodId: 'g1',
      version: '3',
      status: 'draft',
      effectiveFrom: '2026-12-04',
      note: null,
      createdAt: '2026-12-04T02:00:00Z',
      items: [{ rawMaterialId: 'r1', quantityPerUnit: '0.2' }],
    })
    expect(v).toEqual({
      id: 'b1',
      finishedGoodId: 'g1',
      version: 3,
      status: 'draft',
      effectiveFrom: '2026-12-04',
      note: undefined,
      createdAt: '2026-12-04T02:00:00Z',
      items: [{ rawMaterialId: 'r1', quantityPerUnit: 0.2 }],
    })
    expect(() => toBomVersion({ ...v, status: 'retired', note: null })).toThrow()
  })

  it('maps a page envelope with string numbers', () => {
    const page = toPage({ items: [rawMaterialDto], total: '41', page: '3', limit: '20' }, toRawMaterial)
    expect(page.total).toBe(41)
    expect(page.page).toBe(3)
    expect(page.limit).toBe(20)
    expect(page.items[0].sku).toBe('RM-FL-001')
  })
})

describe('catalog mappers: UI -> request', () => {
  it('builds a raw material request: blanks -> null, no onHandQuantity, sellPrice dropped when not sellable', () => {
    const req = toRawMaterialRequest({
      sku: ' RM-1 ',
      familyId: '',
      nameTh: ' กุหลาบ ',
      nameEn: '  ',
      categoryId: 'c1',
      unit: 'ก้าน',
      reorderPoint: 10,
      isSellable: false,
      sellPrice: 20,
      isActive: true,
    })
    expect(req).toEqual({
      sku: 'RM-1',
      familyId: null,
      nameTh: 'กุหลาบ',
      nameEn: null,
      customerName: null,
      categoryId: 'c1',
      unit: 'ก้าน',
      grade: null,
      size: null,
      color: null,
      description: null,
      barcode: null,
      reorderPoint: 10,
      standardCost: null,
      isSellable: false,
      sellPrice: null,
      isActive: true,
    })
    expect(req).not.toHaveProperty('onHandQuantity')
  })

  it('ignores extra UI fields (id, onHandQuantity) when a whole model is passed for a toggle', () => {
    const rm = toRawMaterial(rawMaterialDto)
    const req = toRawMaterialRequest({ ...rm, isActive: false })
    expect(req).not.toHaveProperty('id')
    expect(req).not.toHaveProperty('onHandQuantity')
    expect(req.isActive).toBe(false)
    expect(req.sellPrice).toBe(25.5)
  })

  it('builds family, finished good and BOM requests', () => {
    expect(toFamilyRequest({ code: 'ROSE ', nameTh: 'กุหลาบ', categoryId: 'c1', isActive: true })).toEqual({
      code: 'ROSE',
      nameTh: 'กุหลาบ',
      nameEn: null,
      categoryId: 'c1',
      color: null,
      isActive: true,
    })
    expect(toFinishedGoodRequest({ sku: 'FG-1', name: 'ช่อ', categoryId: 'c2', unit: 'ช่อ', standardPrice: 450, isActive: true, imageUrl: '' })).toMatchObject({
      imageUrl: null,
      description: null,
    })
    expect(toBomVersionRequest({ effectiveFrom: '2026-12-04', note: ' ', items: [{ rawMaterialId: 'r1', quantityPerUnit: 0.5 }] })).toEqual({
      effectiveFrom: '2026-12-04',
      note: null,
      items: [{ rawMaterialId: 'r1', quantityPerUnit: 0.5 }],
    })
  })
})

describe('catalog mappers: criteria and errors', () => {
  it('maps list criteria to query params', () => {
    expect(toIsActiveParam('all')).toBeUndefined()
    expect(toIsActiveParam('active')).toBe(true)
    expect(toIsActiveParam('inactive')).toBe(false)
    expect(toYesNoParam('all')).toBeUndefined()
    expect(toYesNoParam('no')).toBe(false)
    expect(toOptionalParam('  ')).toBeUndefined()
    expect(toOptionalParam(' rose ')).toBe('rose')
  })

  it('normalizes API validation field names to form keys', () => {
    expect(toFormFieldErrors({ Sku: 'กรอก SKU', CategoryId: 'เลือกหมวด', 'Items[0].QuantityPerUnit': 'มากกว่า 0', items: 'ซ้ำ' })).toEqual({
      sku: 'กรอก SKU',
      categoryId: 'เลือกหมวด',
      items: 'มากกว่า 0',
    })
  })
})
