/**
 * Mock REST endpoints. Each handler receives parsed params/body and returns the JSON body.
 * Throw MockHttpError to return an error status with the standard ErrorEnvelope.
 */
import type { LoginRequest, User } from '@/features/auth/types'
import { useNotificationStore } from '@/features/notifications/store'
import type { Inbox } from '@/features/notifications/types'
import { settingDefinitions, validateSettings, type SettingKey, type Settings } from '@/features/settings/definitions'
import { useSettingsStore } from '@/features/settings/store'
import { useUsersStore, userById } from '@/features/users/store'
import { roles, type AppUser, type Role, type UserInput } from '@/features/users/types'
import { isLocked, normalizePhone } from '@/features/users/utils'
import { logAudit } from '@/features/audit/store'
import { useCatalogStore } from '@/features/catalog/store'
import { useDeliveryStore } from '@/features/logistics/deliveryStore'
import { useLogisticsStore } from '@/features/logistics/store'
import { daysOfWeek, type RouteStop, type Vehicle, type VehicleRoute } from '@/features/logistics/types'
import { getSupplierOffers, useProcurementStore } from '@/features/procurement/store'
import type {
  BomItem,
  BomVersion,
  Category,
  CategoryKind,
  FinishedGood,
  MaterialFamily,
  RawMaterial,
  CompanySupplier,
  IndividualSupplier,
  Supplier,
  SupplierRawMaterial,
  SupplierRoute,
} from '@/features/procurement/types'
import { formatRouteAddress, individualDisplayName } from '@/features/procurement/utils'
import { useProductionStore } from '@/features/production/store'
import type { ProductionLine, ProductionLineStatus } from '@/features/production/types'
import { useConsignmentStore } from '@/features/sales/consignmentStore'
import { useSalesStore } from '@/features/sales/store'
import type { ConsignmentRoute, Customer, ImportFormatProfile } from '@/features/sales/types'
import { env } from '@/config/env'
import { session } from '@/lib/session'
import type { NewProperty, Property, PropertyQuery } from '@/features/properties/types'
import type { Paged } from '@/types/api'
import * as db from './db'

export interface MockValidationError {
  field: string
  message: string
}

export interface MockErrorEnvelope {
  error: {
    code: string
    message: string
    details: MockValidationError[] | null
  }
}

function defaultErrorCode(status: number): string {
  switch (status) {
    case 400:
    case 422:
      return 'VALIDATION_ERROR'
    case 401:
      return 'UNAUTHORIZED'
    case 403:
      return 'FORBIDDEN'
    case 404:
      return 'NOT_FOUND'
    case 409:
      return 'CONFLICT'
    case 429:
      return 'RATE_LIMITED'
    default:
      return 'INTERNAL_ERROR'
  }
}

export class MockHttpError extends Error {
  public readonly code: string
  public readonly details: MockValidationError[] | null

  constructor(
    public status: number,
    message: string,
    code?: string,
    details: MockValidationError[] | null = null,
  ) {
    super(message)
    this.code = code ?? defaultErrorCode(status)
    this.details = details
  }
}

export interface MockRequest {
  params: Record<string, string>
  query: Record<string, unknown>
  body: unknown
}

type Handler = (req: MockRequest) => unknown

const tokensFor = (userId: string) => ({ accessToken: `mock-access-token:${userId}`, refreshToken: `mock-refresh-token:${userId}` })

const rolePermissions: Record<Role, string[]> = {
  admin: ['*'],
  staff: ['catalog:edit', 'procurement:edit', 'logistics:edit', 'production:edit', 'sales:edit'],
  driver: ['my_jobs:view', 'logistics:view', 'sales_visits:edit'],
  production: ['catalog:view', 'production:edit'],
}

function userStatus(u: AppUser): 'active' | 'inactive' | 'locked' {
  if (!u.isActive) return 'inactive'
  if (isLocked(u)) return 'locked'
  return 'active'
}

/** Projects a mock AppUser to the OpenAPI UserDto shape while keeping all existing fields intact. */
function toUserDto(u: AppUser) {
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    phone: u.phone,
    email: u.email,
    role: u.role,
    status: userStatus(u),
    lockedUntil: u.lockedUntil ?? null,
    mustChangePassword: u.mustChangePassword,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    lineUserId: u.lineStatus === 'linked' ? `U-mock-${u.id}` : null,
    lineDisplayName: u.lineDisplayName,
    linePictureUrl: null,
  }
}

const MOCK_TOKEN_PREFIX = 'mock-access-token:'

/** Extracts the mock user id only from mock tokens; returns null for real JWT tokens. */
function mockTokenUserId(): string | null {
  const token = session.accessToken()
  return token?.startsWith(MOCK_TOKEN_PREFIX) ? token.slice(MOCK_TOKEN_PREFIX.length) : null
}

/**
 * Resolves the signed-in mock user when using mock tokens (or VITE_SKIP_LOGIN with no token).
 * Returns null when signed in with a real API JWT so remaining mock handlers do not throw 401.
 */
function optionalMockUser(): AppUser | null {
  if (session.accessToken()) {
    const id = mockTokenUserId()
    return id ? (userById(id) ?? null) : null
  }
  return env.skipLogin ? (userById('u-1') ?? null) : null
}

/** The signed-in mock account; a deactivated one is signed out at once. With VITE_SKIP_LOGIN and no token it is the first admin. */
function currentUser(): AppUser {
  const user = optionalMockUser()
  if (!user?.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
  return user
}

const toMe = (u: AppUser): User & ReturnType<typeof toUserDto> & { permissions: string[] } => ({
  ...toUserDto(u),
  permissions: rolePermissions[u.role],
})

/* ---------- Catalog mock (API.md §2) ----------
 * Data lives in features/catalog/store (kept as the mock database and for the pages not yet migrated, ใบงาน C1 ข้อ 3).
 * Responses follow the real API: camelCase DTOs, `{ items, total, page, limit }`, 409 envelopes for references,
 * validation `details[].field` named after the C# property (PascalCase) like the real API.
 */

/** Seed rows have no creation time in the store; new rows get theirs recorded here. */
const SEED_CREATED_AT = '2025-01-01T00:00:00.000Z'
const catalogCreatedAt = new Map<string, string>()
const createdAtOf = (id: string) => catalogCreatedAt.get(id) ?? SEED_CREATED_AT

const CATALOG_DEFAULT_LIMIT = 50
const CATALOG_MAX_LIMIT = 200

/** Any signed-in account may read master data (real-API JWT sessions included). */
function requireCatalogReader() {
  const user = optionalMockUser()
  if (!user && !session.isSignedIn()) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
  // A mock token whose account no longer exists is not a session
  if (!user && mockTokenUserId() !== null) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
  if (user && !user.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
}

/** Only admin and staff edit master data; with a real-API JWT the mock cannot tell the role, so it allows it. */
function requireCatalogEditor() {
  requireCatalogReader()
  const user = optionalMockUser()
  if (user && user.role !== 'admin' && user.role !== 'staff') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
}

function pageOf<T, R>(rows: T[], query: Record<string, unknown>, map: (row: T) => R) {
  const page = Math.max(1, Math.trunc(Number(query.page ?? 1)) || 1)
  const limit = Math.min(CATALOG_MAX_LIMIT, Math.max(1, Math.trunc(Number(query.limit ?? CATALOG_DEFAULT_LIMIT)) || CATALOG_DEFAULT_LIMIT))
  return { items: rows.slice((page - 1) * limit, page * limit).map(map), total: rows.length, page, limit }
}

const textParam = (value: unknown) => (value === undefined || value === null ? '' : String(value).trim())
const boolParam = (value: unknown): boolean | undefined => (value === undefined || value === null || value === '' ? undefined : String(value) === 'true')
const containsText = (needle: string, ...fields: (string | undefined)[]) => fields.some((f) => f !== undefined && f.toLowerCase().includes(needle))
const bySku = (a: { sku: string }, b: { sku: string }) => a.sku.localeCompare(b.sku)
/** null/blank -> undefined (store model), other text trimmed */
const optText = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const optNumber = (value: unknown) => (value === null || value === undefined || value === '' ? undefined : Number(value))

const toCategoryDto = (c: Category) => ({ id: c.id, kind: c.kind, name: c.name, sortOrder: c.sortOrder, parentCategoryId: c.parentCategoryId ?? null })

const toFamilyDto = (f: MaterialFamily) => ({
  id: f.id,
  code: f.code,
  nameTh: f.nameTh,
  nameEn: f.nameEn ?? null,
  categoryId: f.categoryId,
  color: f.color ?? null,
  isActive: f.isActive,
  createdAt: createdAtOf(f.id),
})

const toRawMaterialDto = (r: RawMaterial) => ({
  id: r.id,
  sku: r.sku,
  familyId: r.familyId ?? null,
  nameTh: r.nameTh,
  nameEn: r.nameEn ?? null,
  customerName: r.customerName ?? null,
  categoryId: r.categoryId,
  unit: r.unit,
  grade: r.grade ?? null,
  size: r.size ?? null,
  color: r.color ?? null,
  description: r.description ?? null,
  barcode: r.barcode ?? null,
  reorderPoint: r.reorderPoint ?? null,
  standardCost: r.standardCost ?? null,
  isSellable: r.isSellable,
  sellPrice: r.sellPrice ?? null,
  onHandQuantity: r.onHandQuantity,
  isActive: r.isActive,
  createdAt: createdAtOf(r.id),
})

const toFinishedGoodDto = (g: FinishedGood) => ({
  id: g.id,
  sku: g.sku,
  name: g.name,
  categoryId: g.categoryId,
  unit: g.unit,
  standardPrice: g.standardPrice,
  description: g.description ?? null,
  imageUrl: g.imageUrl ?? null,
  isActive: g.isActive,
  createdAt: createdAtOf(g.id),
})

/** `effectiveFrom` is a date (`YYYY-MM-DD`); seed rows store an ISO datetime, so keep the date part. */
const toBomVersionDto = (v: BomVersion) => ({
  id: v.id,
  finishedGoodId: v.finishedGoodId,
  version: v.version,
  status: v.status,
  effectiveFrom: v.effectiveFrom.slice(0, 10),
  note: v.note ?? null,
  createdAt: v.createdAt,
  items: v.items.map((i) => ({ rawMaterialId: i.rawMaterialId, quantityPerUnit: i.quantityPerUnit })),
})

function catalogValidation(details: MockValidationError[]): never {
  throw new MockHttpError(400, details[0].message, 'VALIDATION_ERROR', details)
}

/** Category must exist and be of the expected kind (same checks/messages as the API). */
function checkCategory(categoryId: unknown, kind: CategoryKind, kindMessage: string) {
  const category = useCatalogStore.getState().categories.find((c) => c.id === categoryId)
  if (!category) catalogValidation([{ field: 'CategoryId', message: 'ไม่พบหมวดสินค้าที่เลือก' }])
  if (category.kind !== kind) catalogValidation([{ field: 'CategoryId', message: kindMessage }])
}

function requireText(details: MockValidationError[], value: unknown, field: string, message: string) {
  if (typeof value !== 'string' || !value.trim()) details.push({ field, message })
}

function readFamilyRequest(body: unknown): Omit<MaterialFamily, 'id'> {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  requireText(details, b.code, 'Code', 'กรอกรหัสตระกูล')
  requireText(details, b.nameTh, 'NameTh', 'กรอกชื่อตระกูล')
  requireText(details, b.categoryId, 'CategoryId', 'เลือกหมวดสินค้า')
  if (details.length) catalogValidation(details)
  checkCategory(b.categoryId, 'raw_material', 'ตระกูลวัตถุดิบต้องอยู่ในหมวด raw_material')
  return {
    code: String(b.code).trim(),
    nameTh: String(b.nameTh).trim(),
    nameEn: optText(b.nameEn),
    categoryId: String(b.categoryId),
    color: optText(b.color),
    isActive: b.isActive !== false,
  }
}

/** `onHandQuantity` is not part of the request (it comes from Inventory). */
function readRawMaterialRequest(body: unknown): Omit<RawMaterial, 'id' | 'onHandQuantity'> {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  requireText(details, b.sku, 'Sku', 'กรอก SKU')
  requireText(details, b.nameTh, 'NameTh', 'กรอกชื่อวัตถุดิบ')
  requireText(details, b.categoryId, 'CategoryId', 'เลือกหมวดสินค้า')
  requireText(details, b.unit, 'Unit', 'กรอกหน่วย')
  for (const [key, field, message] of [
    ['reorderPoint', 'ReorderPoint', 'จุดสั่งซื้อต้องไม่ติดลบ'],
    ['standardCost', 'StandardCost', 'ต้นทุนต้องไม่ติดลบ'],
    ['sellPrice', 'SellPrice', 'ราคาขายต้องไม่ติดลบ'],
  ] as const) {
    const value = optNumber(b[key])
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) details.push({ field, message })
  }
  if (details.length) catalogValidation(details)
  checkCategory(b.categoryId, 'raw_material', 'วัตถุดิบต้องอยู่ในหมวด raw_material')
  const familyId = optText(b.familyId)
  if (familyId && !useCatalogStore.getState().materialFamilies.some((f) => f.id === familyId)) {
    catalogValidation([{ field: 'FamilyId', message: 'ไม่พบตระกูลวัตถุดิบที่เลือก' }])
  }
  return {
    sku: String(b.sku).trim(),
    familyId,
    nameTh: String(b.nameTh).trim(),
    nameEn: optText(b.nameEn),
    customerName: optText(b.customerName),
    categoryId: String(b.categoryId),
    unit: String(b.unit).trim(),
    grade: optText(b.grade),
    size: optText(b.size),
    color: optText(b.color),
    description: optText(b.description),
    barcode: optText(b.barcode),
    reorderPoint: optNumber(b.reorderPoint),
    standardCost: optNumber(b.standardCost),
    isSellable: b.isSellable === true,
    sellPrice: optNumber(b.sellPrice),
    isActive: b.isActive !== false,
  }
}

function readFinishedGoodRequest(body: unknown): Omit<FinishedGood, 'id'> {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  requireText(details, b.sku, 'Sku', 'กรอก SKU')
  requireText(details, b.name, 'Name', 'กรอกชื่อสินค้า')
  requireText(details, b.categoryId, 'CategoryId', 'เลือกหมวดสินค้า')
  requireText(details, b.unit, 'Unit', 'กรอกหน่วย')
  const price = Number(b.standardPrice)
  if (!Number.isFinite(price) || price < 0) details.push({ field: 'StandardPrice', message: 'ราคาต้องไม่ติดลบ' })
  if (details.length) catalogValidation(details)
  checkCategory(b.categoryId, 'finished_good', 'สินค้าสำเร็จรูปต้องอยู่ในหมวด finished_good')
  return {
    sku: String(b.sku).trim(),
    name: String(b.name).trim(),
    categoryId: String(b.categoryId),
    unit: String(b.unit).trim(),
    standardPrice: price,
    description: optText(b.description),
    imageUrl: optText(b.imageUrl),
    isActive: b.isActive !== false,
  }
}

function readBomVersionRequest(body: unknown): { effectiveFrom: string; note?: string; items: BomItem[] } {
  const b = (body ?? {}) as Record<string, unknown>
  const effectiveFrom = typeof b.effectiveFrom === 'string' ? b.effectiveFrom : ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) catalogValidation([{ field: 'EffectiveFrom', message: 'กรุณาระบุวันที่เริ่มใช้' }])
  const rawItems = Array.isArray(b.items) ? (b.items as Record<string, unknown>[]) : []
  if (rawItems.length === 0) catalogValidation([{ field: 'Items', message: 'สูตรต้องมีวัตถุดิบอย่างน้อย 1 รายการ' }])
  const items = rawItems.map((i) => ({ rawMaterialId: String(i.rawMaterialId ?? ''), quantityPerUnit: Number(i.quantityPerUnit) }))
  const details: MockValidationError[] = []
  items.forEach((item, index) => {
    if (!item.rawMaterialId) details.push({ field: `Items[${index}].RawMaterialId`, message: 'เลือกวัตถุดิบ' })
    if (!Number.isFinite(item.quantityPerUnit) || item.quantityPerUnit <= 0) details.push({ field: `Items[${index}].QuantityPerUnit`, message: 'จำนวนต่อหน่วยต้องมากกว่า 0' })
  })
  if (details.length) catalogValidation(details)
  if (new Set(items.map((i) => i.rawMaterialId)).size !== items.length) catalogValidation([{ field: 'items', message: 'วัตถุดิบซ้ำกันในสูตรเดียว' }])
  const known = new Set(useCatalogStore.getState().rawMaterials.map((r) => r.id))
  const missing = items.filter((i) => !known.has(i.rawMaterialId))
  if (missing.length) catalogValidation(missing.map((i) => ({ field: 'items', message: `ไม่พบวัตถุดิบ ${i.rawMaterialId}` })))
  return { effectiveFrom, note: optText(b.note), items }
}

const findFamily = (id: string) => useCatalogStore.getState().materialFamilies.find((f) => f.id === id)
const findRawMaterial = (id: string) => useCatalogStore.getState().rawMaterials.find((r) => r.id === id)
const findFinishedGood = (id: string) => useCatalogStore.getState().finishedGoods.find((g) => g.id === id)
const findBomVersion = (id: string) => useCatalogStore.getState().bomVersions.find((v) => v.id === id)

/** Reasons a raw material cannot be deleted — the API's BOM check plus what the mock stores know (suppliers, production). */
function rawMaterialReferences(id: string): string[] {
  const references: string[] = []
  const bomCount = useCatalogStore.getState().bomVersions.reduce((n, v) => n + v.items.filter((i) => i.rawMaterialId === id).length, 0)
  if (bomCount > 0) references.push(`ถูกใช้ใน BOM ${bomCount} รายการ`)
  if (getSupplierOffers().some((o) => o.rawMaterialId === id)) references.push('มีซัพพลายเออร์ขายอยู่')
  if (useProductionStore.getState().orders.some((o) => o.rmAllocations.some((a) => a.rawMaterialId === id))) references.push('ถูกใช้ในใบสั่งผลิต')
  return references
}

/** Reasons a finished good cannot be deleted — the API refuses one with any BOM version, plus orders/batches/sales. */
function finishedGoodReferences(id: string): string[] {
  const references: string[] = []
  const bomCount = useCatalogStore.getState().bomVersions.filter((v) => v.finishedGoodId === id).length
  if (bomCount > 0) references.push(`มี BOM ${bomCount} เวอร์ชัน`)
  const production = useProductionStore.getState()
  if (production.orders.some((o) => o.finishedGoodId === id)) references.push('มีใบสั่งผลิต')
  if (production.batches.some((b) => b.finishedGoodId === id)) references.push('มี LOT สินค้า')
  if (useSalesStore.getState().orders.some((o) => o.lines.some((l) => l.finishedGoodId === id))) references.push('อยู่ในคำสั่งซื้อลูกค้า')
  return references
}

function requireDraft(id: string, conflictMessage: string): BomVersion {
  const version = findBomVersion(id)
  if (!version) throw new MockHttpError(404, 'ไม่พบ BOM version', 'NOT_FOUND')
  if (version.status !== 'draft') throw new MockHttpError(409, conflictMessage, 'CONFLICT')
  return version
}

/** GUID ids for rows created in mock mode (R23); `randomUUID` needs a secure context, so fall back on plain http LAN hosts. */
const newCatalogId = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16)
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
      })

/* ---------- Supplier mock (API.md §4, ใบงาน C2) ----------
 * Data lives in features/procurement/store (kept as the mock database and for plans/POs/logistics that are not
 * migrated yet). Same shapes, messages and 409 rules as the real API; the display name and the pickup address are
 * composed here like the server does (Supplier.DisplayName, master-reconciliation ข้อ 6).
 */

const findSupplier = (id: string) => useProcurementStore.getState().suppliers.find((s) => s.id === id)
const findSupplierRoute = (id: string) => useProcurementStore.getState().supplierRoutes.find((r) => r.id === id)
const offersOf = (supplierId: string) => useProcurementStore.getState().supplierMaterials.filter((o) => o.supplierId === supplierId)

function toSupplierDto(s: Supplier) {
  const individual = s.supplierType === 'individual'
  return {
    id: s.id,
    supplierType: s.supplierType,
    name: s.name,
    title: individual ? (s.title ?? null) : null,
    firstName: individual ? s.firstName : null,
    lastName: individual ? s.lastName : null,
    companyName: individual ? null : s.companyName,
    branchCode: individual ? null : s.branchCode,
    taxId: s.taxId ?? null,
    contactPerson: s.contactPerson,
    phone: s.phone,
    email: s.email ?? null,
    address: s.address,
    isActive: s.isActive,
    createdAt: s.createdAt,
  }
}

const toSupplierRouteDto = (r: SupplierRoute) => ({
  id: r.id,
  supplierId: r.supplierId,
  routeCode: r.routeCode,
  routeName: r.routeName,
  addressLine: r.addressLine,
  subdistrict: r.subdistrict,
  district: r.district,
  province: r.province,
  postalCode: r.postalCode,
  address: r.address,
  latitude: r.latitude ?? null,
  longitude: r.longitude ?? null,
  mapUrl: r.mapUrl ?? null,
  directions: r.directions ?? null,
  contactPerson: r.contactPerson,
  phone: r.phone,
  operatingHours: r.operatingHours ?? null,
  isActive: r.isActive,
  createdAt: r.createdAt,
})

const toSupplierOfferDto = (o: SupplierRawMaterial) => ({
  supplierId: o.supplierId,
  rawMaterialId: o.rawMaterialId,
  supplierUnit: o.supplierUnit,
  unitsPerSupplierUnit: o.unitsPerSupplierUnit,
  pricePerSupplierUnit: o.pricePerSupplierUnit,
})

const routesOfSupplier = (supplierId: string) =>
  useProcurementStore
    .getState()
    .supplierRoutes.filter((r) => r.supplierId === supplierId)
    .sort((a, b) => a.routeCode.localeCompare(b.routeCode))

const toSupplierDetailDto = (s: Supplier) => ({
  ...toSupplierDto(s),
  routes: routesOfSupplier(s.id).map(toSupplierRouteDto),
  rawMaterials: offersOf(s.id).map(toSupplierOfferDto),
})

const digits = (value: string | undefined, length: number) => value !== undefined && value.length === length && /^\d+$/.test(value)

type SupplierFields = Omit<IndividualSupplier, 'id' | 'createdAt'> | Omit<CompanySupplier, 'id' | 'createdAt'>

/** Same rules and messages as the API's SupplierRequestValidator (type-specific fields included). */
function readSupplierRequest(body: unknown): SupplierFields {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  const supplierType = textParam(b.supplierType)
  if (!supplierType) details.push({ field: 'SupplierType', message: 'เลือกประเภทธุรกิจ' })
  else if (supplierType !== 'individual' && supplierType !== 'company') details.push({ field: 'SupplierType', message: 'ประเภทธุรกิจต้องเป็น individual หรือ company' })
  requireText(details, b.contactPerson, 'ContactPerson', 'กรอกผู้ติดต่อ')
  requireText(details, b.phone, 'Phone', 'กรอกเบอร์โทร')
  requireText(details, b.address, 'Address', 'กรอกที่อยู่')
  const email = optText(b.email)
  if (email && !email.includes('@')) details.push({ field: 'Email', message: 'อีเมลไม่ถูกต้อง' })
  const taxId = optText(b.taxId)
  if (taxId !== undefined && !digits(taxId, 13)) details.push({ field: 'TaxId', message: 'เลขประจำตัวต้องเป็นตัวเลข 13 หลัก' })
  if (supplierType === 'individual') {
    requireText(details, b.firstName, 'FirstName', 'กรอกชื่อ-นามสกุล')
    requireText(details, b.lastName, 'LastName', 'กรอกชื่อ-นามสกุล')
  }
  if (supplierType === 'company') {
    requireText(details, b.companyName, 'CompanyName', 'กรอกชื่อบริษัท')
    const branchCode = optText(b.branchCode)
    if (!branchCode) details.push({ field: 'BranchCode', message: 'กรอกรหัสสาขา' })
    else if (!digits(branchCode, 5)) details.push({ field: 'BranchCode', message: 'รหัสสาขาต้องเป็นตัวเลข 5 หลัก' })
  }
  if (details.length) catalogValidation(details)

  const common = {
    phone: textParam(b.phone),
    email,
    contactPerson: textParam(b.contactPerson),
    address: textParam(b.address),
    taxId,
    isActive: b.isActive !== false,
  }
  if (supplierType === 'individual') {
    const title = optText(b.title)
    const firstName = textParam(b.firstName)
    const lastName = textParam(b.lastName)
    return { ...common, supplierType: 'individual', name: individualDisplayName(title, firstName, lastName), title, firstName, lastName }
  }
  const companyName = textParam(b.companyName)
  return { ...common, supplierType: 'company', name: companyName, companyName, branchCode: textParam(b.branchCode) }
}

/** Same rules and messages as the API's RouteRequestValidator; `address` is composed from the parts. */
function readRouteRequest(body: unknown): Omit<SupplierRoute, 'id' | 'createdAt'> {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  requireText(details, b.supplierId, 'SupplierId', 'เลือกซัพพลายเออร์')
  requireText(details, b.routeCode, 'RouteCode', 'กรอกรหัสจุดรับ')
  requireText(details, b.routeName, 'RouteName', 'กรอกชื่อจุดรับ')
  requireText(details, b.addressLine, 'AddressLine', 'กรอกที่อยู่')
  requireText(details, b.province, 'Province', 'กรอกจังหวัด')
  const postalCode = textParam(b.postalCode)
  if (!postalCode) details.push({ field: 'PostalCode', message: 'กรอกรหัสไปรษณีย์' })
  else if (!digits(postalCode, 5)) details.push({ field: 'PostalCode', message: 'รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก' })
  requireText(details, b.contactPerson, 'ContactPerson', 'กรอกผู้ติดต่อ')
  requireText(details, b.phone, 'Phone', 'กรอกเบอร์โทร')
  const latitude = optNumber(b.latitude)
  const longitude = optNumber(b.longitude)
  if ((latitude === undefined) !== (longitude === undefined)) details.push({ field: '', message: 'พิกัดต้องกรอกพร้อมกันทั้ง latitude และ longitude' })
  if (details.length) catalogValidation(details)
  const supplierId = textParam(b.supplierId)
  if (!findSupplier(supplierId)) catalogValidation([{ field: 'SupplierId', message: 'ไม่พบซัพพลายเออร์ที่เลือก' }])

  const parts = {
    addressLine: textParam(b.addressLine),
    subdistrict: textParam(b.subdistrict),
    district: textParam(b.district),
    province: textParam(b.province),
    postalCode,
  }
  return {
    supplierId,
    routeCode: textParam(b.routeCode),
    routeName: textParam(b.routeName),
    ...parts,
    address: formatRouteAddress(parts),
    latitude,
    longitude,
    mapUrl: optText(b.mapUrl),
    directions: optText(b.directions),
    contactPerson: textParam(b.contactPerson),
    phone: textParam(b.phone),
    operatingHours: optText(b.operatingHours),
    isActive: b.isActive !== false,
  }
}

/** Same rules and messages as the API's SupplierRawMaterialRequestValidator; the raw material must exist in the catalog. */
function readOfferRequest(supplierId: string, body: unknown): SupplierRawMaterial {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  requireText(details, b.rawMaterialId, 'RawMaterialId', 'เลือกวัตถุดิบ')
  requireText(details, b.supplierUnit, 'SupplierUnit', 'กรอกหน่วยของซัพพลายเออร์')
  const unitsPerSupplierUnit = Number(b.unitsPerSupplierUnit)
  const pricePerSupplierUnit = Number(b.pricePerSupplierUnit)
  if (!(unitsPerSupplierUnit > 0)) details.push({ field: 'UnitsPerSupplierUnit', message: 'จำนวนหน่วยต่อหน่วยซัพพลายเออร์ต้องมากกว่า 0' })
  if (!(pricePerSupplierUnit >= 0)) details.push({ field: 'PricePerSupplierUnit', message: 'ราคาต่อหน่วยต้องไม่ติดลบ' })
  if (details.length) catalogValidation(details)
  const rawMaterialId = textParam(b.rawMaterialId)
  if (!findRawMaterial(rawMaterialId)) catalogValidation([{ field: 'RawMaterialId', message: 'ไม่พบวัตถุดิบที่เลือก' }])
  return { supplierId, rawMaterialId, supplierUnit: textParam(b.supplierUnit), unitsPerSupplierUnit, pricePerSupplierUnit }
}

/** Reasons a supplier cannot be deleted — the API's checks (pickup points, offers) plus documents the mock stores hold. */
function supplierReferences(id: string): string[] {
  const references: string[] = []
  const { supplierRoutes, purchaseOrders, plans } = useProcurementStore.getState()
  const routeCount = supplierRoutes.filter((r) => r.supplierId === id).length
  if (routeCount > 0) references.push(`มีจุดรับ ${routeCount} แห่ง`)
  const offerCount = offersOf(id).length
  if (offerCount > 0) references.push(`มีรายการวัตถุดิบที่ขาย ${offerCount} รายการ`)
  if (purchaseOrders.some((p) => p.supplierId === id) || plans.some((p) => p.orderLines.some((l) => l.supplierId === id))) references.push('ถูกอ้างในเอกสารจัดซื้อ')
  return references
}

/** Reasons a pickup point cannot be deleted — vehicle routes, run sheets and purchasing documents in the mock stores. */
function supplierRouteReferences(id: string): string[] {
  const references: string[] = []
  const { purchaseOrders, plans } = useProcurementStore.getState()
  const { vehicleRoutes, runSheets } = useLogisticsStore.getState()
  if (vehicleRoutes.some((r) => r.stops.some((s) => s.pickupPointId === id))) references.push('เป็นจุดจอดของเส้นทางรถ')
  if (runSheets.some((r) => r.stops.some((s) => s.pickupPointId === id))) references.push('อยู่ในใบรับของ')
  if (purchaseOrders.some((p) => p.lines.some((l) => l.supplierRouteId === id)) || plans.some((p) => p.orderLines.some((l) => l.supplierRouteId === id)))
    references.push('ถูกอ้างในเอกสารจัดซื้อ')
  return references
}

const requireSupplier = (id: string) => {
  const supplier = findSupplier(id)
  if (!supplier) throw new MockHttpError(404, 'ไม่พบซัพพลายเออร์', 'NOT_FOUND')
  return supplier
}

const requireSupplierRoute = (id: string) => {
  const route = findSupplierRoute(id)
  if (!route) throw new MockHttpError(404, 'ไม่พบจุดรับ', 'NOT_FOUND')
  return route
}

const routeCodeTaken = (code: string, exceptId?: string) => useProcurementStore.getState().supplierRoutes.some((r) => r.routeCode === code && r.id !== exceptId)

/* ---------- Sales master data mock (API.md §8.1/§10, ใบงาน C3) ----------
 * Customers live in features/sales/store and routes in features/sales/consignmentStore (kept as the mock database and
 * for orders / estimates / visits / logistics that are not migrated yet). Same shapes, messages and 409 rules as the
 * real API (CustomerHandlers, SkuMapHandlers, ConsignmentRouteHandlers).
 */
type SkuMapRow = ImportFormatProfile['skuMap'][number]

const findCustomer = (id: string) => useSalesStore.getState().customers.find((c) => c.id === id)
const findConsignmentRoute = (id: string) => useConsignmentStore.getState().routes.find((r) => r.id === id)
/** Ordinal order, like the API's ORDER BY on code / customer_sku */
const ordinal = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/**
 * The store keeps a customer's SKU maps inside its import profile (the mock email import reads them there); the API
 * keeps them in their own table. Maps of a customer without a profile wait here so the mock behaves like the API.
 */
const looseSkuMaps = new Map<string, SkuMapRow[]>()
const skuMapsOf = (c: Customer): SkuMapRow[] => (c.importProfile ? c.importProfile.skuMap : (looseSkuMaps.get(c.id) ?? []))
function saveSkuMaps(c: Customer, maps: SkuMapRow[]) {
  if (c.importProfile) useSalesStore.getState().saveCustomer({ ...c, importProfile: { ...c.importProfile, skuMap: maps } })
  else looseSkuMaps.set(c.id, maps)
}

const toSkuMapDto = (m: SkuMapRow) => ({ customerSku: m.customerSku, finishedGoodId: m.finishedGoodId })

/** `skuMap` is filled only for GET /customers/{id} (null in list / create / update responses, like the API). */
function toCustomerDto(c: Customer, withSkuMap = false) {
  const p = c.importProfile
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    nameEn: c.nameEn ?? null,
    type: c.type,
    chain: c.chain,
    gpPercent: c.gpPercent,
    contactPerson: c.contactPerson,
    phone: c.phone,
    email: c.email || null,
    address: c.address,
    addressEn: c.addressEn ?? null,
    country: c.country ?? null,
    isActive: c.isActive,
    importProfile: p
      ? {
          senderEmail: p.senderEmail,
          fileType: p.fileType,
          headerRow: p.headerRow,
          productColumn: p.productColumn,
          quantityColumn: p.quantityColumn,
          deliveryDateCell: p.deliveryDateCell,
          skuMap: withSkuMap ? [...p.skuMap].sort((a, b) => ordinal(a.customerSku, b.customerSku)).map(toSkuMapDto) : null,
        }
      : null,
    createdAt: c.createdAt ?? SEED_CREATED_AT,
  }
}

const toConsignmentRouteDto = (r: ConsignmentRoute) => ({
  id: r.id,
  code: r.code,
  name: r.name,
  daysOfWeek: r.daysOfWeek.map((d) => daysOfWeek.indexOf(d) + 1).sort((a, b) => a - b),
  isActive: r.isActive,
  createdAt: r.createdAt ?? SEED_CREATED_AT,
  stops: [...r.stops].sort((a, b) => a.sequence - b.sequence).map((s) => ({ id: s.id, sequence: s.sequence, customerId: s.customerId })),
})

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+$/
const nullIfEmpty = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)

type CustomerFields = Omit<Customer, 'id' | 'createdAt' | 'importProfile'> & { importProfile: Omit<ImportFormatProfile, 'skuMap'> | null }

/** Same rules and messages as the API's CustomerRequestValidator, then CreateCustomerHandler.Apply. */
function readCustomerRequest(body: unknown): CustomerFields {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  requireText(details, b.code, 'Code', 'กรอกรหัสลูกค้า')
  requireText(details, b.name, 'Name', 'กรอกชื่อลูกค้า')
  const type = textParam(b.type)
  if (!type) details.push({ field: 'Type', message: 'เลือกประเภทลูกค้า' })
  else if (type !== 'direct' && type !== 'consignment') details.push({ field: 'Type', message: 'ประเภทต้องเป็น direct หรือ consignment' })
  const gp = optNumber(b.gpPercent)
  if (gp !== undefined && !(gp >= 0 && gp <= 100)) details.push({ field: 'GpPercent', message: 'GP% ต้องอยู่ระหว่าง 0 ถึง 100' })
  requireText(details, b.contactPerson, 'ContactPerson', 'กรอกผู้ติดต่อ')
  requireText(details, b.phone, 'Phone', 'กรอกเบอร์โทร')
  const email = textParam(b.email)
  if (email && !EMAIL_PATTERN.test(email)) details.push({ field: 'Email', message: 'อีเมลไม่ถูกต้อง' })
  requireText(details, b.address, 'Address', 'กรอกที่อยู่')
  const profile = b.importProfile as Record<string, unknown> | null | undefined
  if (profile && type !== 'direct') details.push({ field: 'ImportProfile', message: 'importProfile มีเฉพาะลูกค้า type=direct' })
  if (profile) {
    const senderEmail = textParam(profile.senderEmail)
    if (!senderEmail) details.push({ field: 'ImportProfile.SenderEmail', message: 'กรอกอีเมลผู้ส่ง' })
    else if (!EMAIL_PATTERN.test(senderEmail)) details.push({ field: 'ImportProfile.SenderEmail', message: 'อีเมลผู้ส่งไม่ถูกต้อง' })
    const fileType = textParam(profile.fileType)
    if (!fileType) details.push({ field: 'ImportProfile.FileType', message: 'เลือกชนิดไฟล์' })
    else if (fileType !== 'xlsx' && fileType !== 'csv' && fileType !== 'pdf') details.push({ field: 'ImportProfile.FileType', message: 'ชนิดไฟล์ต้องเป็น xlsx, csv หรือ pdf' })
    if (!(Number(profile.headerRow) >= 1)) details.push({ field: 'ImportProfile.HeaderRow', message: 'แถวหัวตารางเริ่มที่ 1' })
    requireText(details, profile.productColumn, 'ImportProfile.ProductColumn', 'กรอกคอลัมน์สินค้า')
    requireText(details, profile.quantityColumn, 'ImportProfile.QuantityColumn', 'กรอกคอลัมน์จำนวน')
    requireText(details, profile.deliveryDateCell, 'ImportProfile.DeliveryDateCell', 'กรอกเซลล์วันส่ง')
  }
  if (details.length) catalogValidation(details)
  const consignment = type === 'consignment'
  return {
    code: textParam(b.code),
    name: textParam(b.name),
    nameEn: nullIfEmpty(b.nameEn),
    type: type as Customer['type'],
    chain: consignment ? nullIfEmpty(b.chain) : null,
    gpPercent: consignment && gp !== undefined ? gp : null,
    contactPerson: textParam(b.contactPerson),
    phone: textParam(b.phone),
    email: nullIfEmpty(b.email) ?? '',
    address: textParam(b.address),
    addressEn: nullIfEmpty(b.addressEn),
    country: nullIfEmpty(b.country),
    isActive: b.isActive === true,
    importProfile:
      profile && type === 'direct'
        ? {
            senderEmail: textParam(profile.senderEmail),
            fileType: textParam(profile.fileType) as ImportFormatProfile['fileType'],
            headerRow: Number(profile.headerRow),
            productColumn: textParam(profile.productColumn).toUpperCase(),
            quantityColumn: textParam(profile.quantityColumn).toUpperCase(),
            deliveryDateCell: textParam(profile.deliveryDateCell).toUpperCase(),
          }
        : null,
  }
}

/** Saves the customer; its SKU maps stay with it whether or not it (still) has an import profile. */
function storeCustomer(id: string, createdAt: string | undefined, fields: CustomerFields, maps: SkuMapRow[]): Customer {
  const customer: Customer = { ...fields, id, createdAt, importProfile: fields.importProfile ? { ...fields.importProfile, skuMap: maps } : null }
  if (customer.importProfile) looseSkuMaps.delete(id)
  else if (maps.length) looseSkuMaps.set(id, maps)
  useSalesStore.getState().saveCustomer(customer)
  return customer
}

const customerCodeTaken = (code: string, exceptId?: string) => useSalesStore.getState().customers.some((c) => c.code === code && c.id !== exceptId)

/** Reasons a customer cannot be deleted — the API's route-stop check plus the documents the mock stores hold. */
function customerReferences(id: string): string[] {
  const references: string[] = []
  const stopCount = useConsignmentStore.getState().routes.reduce((n, r) => n + r.stops.filter((s) => s.customerId === id).length, 0)
  if (stopCount > 0) references.push(`อยู่ในสายฝากขาย ${stopCount} สาย`)
  const sales = useSalesStore.getState()
  const mine = (r: { customerId: string | null }) => r.customerId === id
  if (
    [sales.orders, sales.visits, sales.reports, sales.invoices, sales.shopStock].some((list) => list.some(mine)) ||
    useConsignmentStore.getState().estimates.some((e) => e.lines.some(mine)) ||
    useDeliveryStore.getState().sheets.some((s) => s.stops.some(mine)) ||
    useProductionStore.getState().orders.some(mine)
  )
    references.push('ถูกอ้างในเอกสาร')
  return references
}

const requireCustomer = (id: string) => {
  const customer = findCustomer(id)
  if (!customer) throw new MockHttpError(404, 'ไม่พบลูกค้า', 'NOT_FOUND')
  return customer
}

const requireSkuMap = (customerId: string, customerSku: string) => {
  const customer = findCustomer(customerId)
  const map = customer && skuMapsOf(customer).find((m) => m.customerSku === customerSku)
  if (!customer || !map) throw new MockHttpError(404, 'ไม่พบการผูกรหัสสินค้านี้', 'NOT_FOUND')
  return customer
}

/** Same check and message as the API (finished good looked up in the catalog). */
function readSkuMapRequest(body: unknown): SkuMapRow {
  const b = (body ?? {}) as Record<string, unknown>
  const finishedGoodId = textParam(b.finishedGoodId)
  if (!findFinishedGood(finishedGoodId)) catalogValidation([{ field: 'FinishedGoodId', message: 'ไม่พบสินค้าสำเร็จรูปที่เลือก' }])
  return { customerSku: textParam(b.customerSku), finishedGoodId }
}

const ROUTE_DUPLICATE_CODE = 'รหัสสายนี้มีอยู่แล้ว'

/** ConsignmentRouteRules: empty days / duplicate shop are 409 (spec wording), days outside 1-7 or repeated are 400. */
function readConsignmentRouteRequest(body: unknown): Omit<ConsignmentRoute, 'id' | 'createdAt' | 'stops'> & { customerIds: string[] } {
  const b = (body ?? {}) as Record<string, unknown>
  const days = Array.isArray(b.daysOfWeek) ? (b.daysOfWeek as unknown[]).map(Number) : []
  if (days.length === 0) throw new MockHttpError(409, 'ต้องเลือกวันในสัปดาห์อย่างน้อย 1 วัน', 'CONFLICT')
  if (days.some((d) => !Number.isInteger(d) || d < 1 || d > 7) || new Set(days).size !== days.length) {
    catalogValidation([{ field: 'DaysOfWeek', message: 'วันในสัปดาห์ต้องเป็น 1-7 และห้ามซ้ำ' }])
  }
  const customerIds = Array.isArray(b.stops) ? (b.stops as unknown[]).map((id) => String(id)) : []
  if (new Set(customerIds).size !== customerIds.length) throw new MockHttpError(409, 'ร้านซ้ำในสายนี้', 'CONFLICT')
  const missing = [...new Set(customerIds)].filter((id) => !findCustomer(id))
  if (missing.length) catalogValidation(missing.map((id) => ({ field: 'stops', message: `ไม่พบลูกค้า ${id}` })))
  return {
    code: textParam(b.code),
    name: textParam(b.name),
    daysOfWeek: [...days].sort((x, y) => x - y).map((d) => daysOfWeek[d - 1]),
    isActive: b.isActive === true,
    customerIds,
  }
}

/** Stops are rebuilt with new ids on every save, like the API (never reuse a stop id). */
const buildStops = (customerIds: string[]) => customerIds.map((customerId, i) => ({ id: newCatalogId(), sequence: i + 1, customerId }))

const routeCodeInUse = (code: string, exceptId?: string) => useConsignmentStore.getState().routes.some((r) => r.code === code && r.id !== exceptId)


/* ---------- Logistics master data mock (API.md §5.1/§5.2, ใบงาน C5) ----------
 * Vehicles and vehicle routes live in features/logistics/store (kept as the mock database and for run sheets /
 * delivery sheets / day load that are not migrated yet). Same shapes, messages and 409 rules as the real API
 * (VehicleHandlers, VehicleRouteHandlers, LogisticsUsageChecker). No driver fields anywhere (D-04).
 */
const findVehicle = (id: string) => useLogisticsStore.getState().vehicles.find((v) => v.id === id)
const findVehicleRoute = (id: string) => useLogisticsStore.getState().vehicleRoutes.find((r) => r.id === id)
const bySequence = (a: RouteStop, b: RouteStop) => a.sequence - b.sequence

const toVehicleDto = (v: Vehicle) => ({
  id: v.id,
  code: v.code,
  licensePlate: v.licensePlate,
  vehicleType: v.vehicleType,
  capacityKg: v.capacityKg,
  isActive: v.status === 'active',
  createdAt: createdAtOf(v.id),
})

const toVehicleRouteStopDto = (s: RouteStop) => ({ id: s.id, sequence: s.sequence, supplierRouteId: s.pickupPointId })

const toVehicleRouteDto = (r: VehicleRoute) => ({
  id: r.id,
  routeName: r.routeName,
  routeDescription: r.description ?? null,
  runDays: daysOfWeek.filter((d) => r.runDays.includes(d)).map((d) => daysOfWeek.indexOf(d) + 1),
  isActive: r.isActive,
  createdAt: createdAtOf(r.id),
  stops: [...r.stops].sort(bySequence).map(toVehicleRouteStopDto),
})

/** Same rules and messages as the API's VehicleRequestValidator. */
function readVehicleRequest(body: unknown): Omit<Vehicle, 'id'> {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  requireText(details, b.code, 'Code', 'กรอกรหัสรถ')
  requireText(details, b.licensePlate, 'LicensePlate', 'กรอกป้ายทะเบียน')
  requireText(details, b.vehicleType, 'VehicleType', 'กรอกประเภทรถ')
  const capacityKg = Number(b.capacityKg)
  if (!Number.isFinite(capacityKg) || capacityKg <= 0) details.push({ field: 'CapacityKg', message: 'น้ำหนักบรรทุกต้องมากกว่า 0' })
  if (details.length) catalogValidation(details)
  return {
    code: textParam(b.code),
    licensePlate: textParam(b.licensePlate),
    vehicleType: textParam(b.vehicleType),
    capacityKg,
    status: b.isActive === true ? 'active' : 'inactive',
  }
}

/** Code first, then licence plate — the same order and messages as Create/UpdateVehicleHandler. */
function checkVehicleUnique(fields: Omit<Vehicle, 'id'>, exceptId?: string) {
  const others = useLogisticsStore.getState().vehicles.filter((v) => v.id !== exceptId)
  if (others.some((v) => v.code === fields.code)) throw new MockHttpError(409, 'รหัสรถนี้มีอยู่แล้ว', 'CONFLICT')
  if (others.some((v) => v.licensePlate === fields.licensePlate)) throw new MockHttpError(409, 'ป้ายทะเบียนนี้มีอยู่แล้ว', 'CONFLICT')
}

/** Reasons a vehicle cannot be deleted — the API's usage checker (run sheets, delivery sheets) on the mock stores. */
function vehicleReferences(id: string): string[] {
  const references: string[] = []
  const runSheetCount = useLogisticsStore.getState().runSheets.filter((r) => r.vehicleId === id).length
  if (runSheetCount > 0) references.push(`ถูกอ้างในใบวิ่งรถ ${runSheetCount} ใบ`)
  const deliverySheetCount = useDeliveryStore.getState().sheets.filter((s) => s.vehicleId === id).length
  if (deliverySheetCount > 0) references.push(`ถูกอ้างในใบส่งของ ${deliverySheetCount} ใบ`)
  return references
}

const requireVehicle = (id: string) => {
  const vehicle = findVehicle(id)
  if (!vehicle) throw new MockHttpError(404, 'ไม่พบรถ', 'NOT_FOUND')
  return vehicle
}

const requireVehicleRoute = (id: string) => {
  const route = findVehicleRoute(id)
  if (!route) throw new MockHttpError(404, 'ไม่พบเส้นทางรถ', 'NOT_FOUND')
  return route
}

/** Same rules and messages as the API's VehicleRouteRequestValidator; days are stored Monday-first without repeats. */
function readVehicleRouteRequest(body: unknown): Omit<VehicleRoute, 'id' | 'stops'> {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  requireText(details, b.routeName, 'RouteName', 'กรอกชื่อเส้นทาง')
  const days = Array.isArray(b.runDays) ? (b.runDays as unknown[]).map(Number) : []
  if (days.length === 0) details.push({ field: 'RunDays', message: 'เลือกวันวิ่งอย่างน้อย 1 วัน' })
  if (days.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) details.push({ field: 'RunDays', message: 'วันวิ่งต้องเป็น 1-7 (1=จันทร์)' })
  if (new Set(days).size !== days.length) details.push({ field: 'RunDays', message: 'วันวิ่งห้ามซ้ำ' })
  if (details.length) catalogValidation(details)
  return {
    routeName: textParam(b.routeName),
    description: optText(b.routeDescription),
    runDays: daysOfWeek.filter((_, i) => days.includes(i + 1)),
    isActive: b.isActive === true,
  }
}

/** POST/PUT stop: sequence taken (409) -> pickup point missing (400) -> pickup point inactive (409), like the API. */
function readStopRequest(route: VehicleRoute, body: unknown, exceptStopId?: string): Omit<RouteStop, 'id'> {
  const b = (body ?? {}) as Record<string, unknown>
  const sequence = Number(b.sequence)
  if (!Number.isInteger(sequence)) catalogValidation([{ field: 'Sequence', message: 'ลำดับจุดแวะต้องเป็นจำนวนเต็ม' }])
  if (route.stops.some((s) => s.sequence === sequence && s.id !== exceptStopId)) throw new MockHttpError(409, 'ลำดับจุดแวะนี้มีอยู่แล้ว', 'CONFLICT')
  const pickupPoint = findSupplierRoute(textParam(b.supplierRouteId))
  if (!pickupPoint) catalogValidation([{ field: 'SupplierRouteId', message: 'ไม่พบจุดรับที่เลือก' }])
  if (!pickupPoint.isActive) throw new MockHttpError(409, 'จุดรับนี้ปิดการใช้งานอยู่', 'CONFLICT')
  return { sequence, pickupPointId: pickupPoint.id }
}

const requireRouteStop = (route: VehicleRoute, stopId: string) => {
  const stop = route.stops.find((s) => s.id === stopId)
  if (!stop) throw new MockHttpError(404, 'ไม่พบจุดแวะ', 'NOT_FOUND')
  return stop
}

/** Writes a route's stops back into the mock store. */
function saveRouteStops(routeId: string, stops: RouteStop[]) {
  useLogisticsStore.setState((state) => ({ vehicleRoutes: state.vehicleRoutes.map((r) => (r.id === routeId ? { ...r, stops } : r)) }))
}

/* ---------- Production lines mock (API.md §15.1, ใบงาน C6) ----------
 * Lines live in features/production/store (kept as the mock database: production orders, planning, the dashboard and
 * sales actions still read `lines`). Same shapes, messages and 409 rules as the real API (ProductionLineHandlers,
 * ProductionLineRequestValidator). No GET /{id} and no DELETE. Status changes only through maintenance /
 * end-maintenance here; `in_use` is set by production orders on the API side, never by these handlers.
 */
const PRODUCTION_LINE_STATUSES: readonly ProductionLineStatus[] = ['available', 'in_use', 'maintenance']

/** ProductionViewer on the API: admin, staff and production read lines (real-API JWT sessions allowed, like the catalog). */
function requireProductionViewer() {
  requireCatalogReader()
  const user = optionalMockUser()
  if (user && user.role !== 'admin' && user.role !== 'staff' && user.role !== 'production') {
    throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
  }
}

/** ProductionWriter on the API: only admin and staff add, edit and switch maintenance (production gets 403, จ-1). */
const requireProductionWriter = requireCatalogEditor

const toProductionLineDto = (l: ProductionLine) => ({
  id: l.id,
  code: l.code,
  name: l.name,
  capacityPerHour: l.capacityPerHour,
  status: l.status,
  compatibleFinishedGoodIds: [...l.compatibleFinishedGoodIds].sort(ordinal),
  createdAt: createdAtOf(l.id),
})

const requireProductionLine = (id: string) => {
  const line = useProductionStore.getState().lines.find((l) => l.id === id)
  if (!line) throw new MockHttpError(404, 'ไม่พบไลน์ผลิต', 'NOT_FOUND')
  return line
}

/**
 * Same order and messages as the API: validator (400) -> duplicate code (409) -> unknown finished good (400 on
 * `compatibleFinishedGoodIds`). Repeated product ids are kept once.
 */
function readProductionLineRequest(body: unknown, exceptId?: string): Omit<ProductionLine, 'id' | 'status'> {
  const b = (body ?? {}) as Record<string, unknown>
  const details: MockValidationError[] = []
  requireText(details, b.code, 'Code', 'กรอกรหัสไลน์ผลิต')
  requireText(details, b.name, 'Name', 'กรอกชื่อไลน์ผลิต')
  const capacityPerHour = Number(b.capacityPerHour)
  if (!Number.isFinite(capacityPerHour) || capacityPerHour <= 0) details.push({ field: 'CapacityPerHour', message: 'ความจุต่อชั่วโมงต้องมากกว่า 0' })
  if (details.length) catalogValidation(details)

  const code = textParam(b.code)
  if (useProductionStore.getState().lines.some((l) => l.code === code && l.id !== exceptId)) throw new MockHttpError(409, 'รหัสไลน์ผลิตนี้มีอยู่แล้ว', 'CONFLICT')

  const productIds = [...new Set((Array.isArray(b.compatibleFinishedGoodIds) ? (b.compatibleFinishedGoodIds as unknown[]) : []).map(textParam))]
  for (const id of productIds) {
    if (!findFinishedGood(id)) catalogValidation([{ field: 'compatibleFinishedGoodIds', message: `ไม่พบสินค้าสำเร็จรูป ${id}` }])
  }
  return { code, name: textParam(b.name), capacityPerHour, compatibleFinishedGoodIds: productIds }
}

/** Writes one line back into the mock store. */
function saveProductionLine(line: ProductionLine) {
  useProductionStore.setState((state) => ({ lines: state.lines.map((l) => (l.id === line.id ? line : l)) }))
}

/** "METHOD /path/:param" -> handler */
export const handlers: Record<string, Handler> = {
  'GET /me': () => toMe(currentUser()),

  // Demo accounts and their password are in features/users/mockData.ts
  'POST /auth/login': ({ body }) => {
    const { phone, password } = body as LoginRequest
    const res = useUsersStore.getState().authenticate(phone, password)
    if (!res.ok) throw new MockHttpError(401, res.message, 'UNAUTHORIZED')
    return {
      ...tokensFor(res.user.id),
      user: toUserDto(res.user),
      mustChangePassword: res.user.mustChangePassword,
    }
  },
  'POST /auth/refresh': ({ body }) => {
    const id = (body as { refreshToken?: string } | undefined)?.refreshToken?.split(':')[1]
    if (!userById(id)?.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    return tokensFor(id!)
  },
  'POST /auth/logout': () => {
    const user = optionalMockUser()
    if (user) logAudit({ action: 'logout', entityType: 'User', entityId: user.id, entityLabel: `${user.firstName} ${user.lastName}`, summary: 'ออกจากระบบ' })
    return {}
  },
  'POST /auth/change-password': ({ body }) => {
    const { newPassword, currentPassword } = body as { newPassword: string; currentPassword?: string }
    const user = currentUser()
    // D-06: both regular and forced password changes send currentPassword (the temporary password on first login).
    const res = useUsersStore.getState().changePassword(user.id, newPassword, currentPassword ?? '')
    // 422, not 401: a wrong current password must not sign the user out
    if (!res.ok) throw new MockHttpError(422, res.message, 'VALIDATION_ERROR')
    return {}
  },

  'GET /users': ({ query }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const q = String(query.q ?? '').trim().toLowerCase()
    const role = String(query.role ?? '').trim()
    const status = String(query.status ?? '').trim()
    const page = Math.max(1, Number(query.page ?? 1) || 1)
    const limit = Math.max(1, Number(query.limit ?? 20) || 20)

    const filtered = useUsersStore.getState().users.filter((u) => {
      if (role && u.role !== role) return false
      if (status && userStatus(u) !== status) return false
      if (q) {
        const haystack = `${u.firstName} ${u.lastName} ${u.phone} ${u.email ?? ''}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })

    return {
      items: filtered.slice((page - 1) * limit, page * limit).map(toUserDto),
      total: filtered.length,
      page,
      limit,
    }
  },
  'GET /users/lookup': ({ query }) => {
    const actor = currentUser()
    if (actor.role !== 'admin' && actor.role !== 'staff') {
      throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    }
    const role = String(query.role ?? '').trim() as Role
    if (!roles.includes(role)) {
      throw new MockHttpError(400, 'กรุณาระบุ role ที่ถูกต้อง', 'VALIDATION_ERROR', [{ field: 'role', message: 'กรุณาระบุ role ที่ถูกต้อง' }])
    }
    return useUsersStore
      .getState()
      .users.filter((u) => u.isActive && u.role === role)
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'th'))
      .map(({ id, firstName, lastName, phone }) => ({ id, firstName, lastName, phone }))
  },
  'POST /users': ({ body }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const input = body as UserInput
    const res = useUsersStore.getState().createUser(input)
    if (!res.ok) {
      const isConflict = res.message.includes('ถูกใช้แล้ว') || res.message.includes('มีผู้ใช้แล้ว')
      throw new MockHttpError(isConflict ? 409 : 400, res.message, isConflict ? 'CONFLICT' : 'VALIDATION_ERROR')
    }
    const phone = normalizePhone(input.phone)
    const created = useUsersStore.getState().users.find((u) => u.phone === phone)
    if (!created) throw new MockHttpError(500, 'เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง', 'INTERNAL_ERROR')
    return { user: toUserDto(created), temporaryPassword: res.password }
  },
  'PUT /users/:id': ({ params, body }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const res = useUsersStore.getState().updateUser(params.id, body as UserInput)
    if (!res.ok) {
      if (res.message === 'ไม่พบผู้ใช้') throw new MockHttpError(404, res.message, 'NOT_FOUND')
      const isConflict = res.message.includes('ถูกใช้แล้ว') || res.message.includes('มีผู้ใช้แล้ว') || res.message.includes('ตัวเอง') || res.message.includes('ผู้ดูแลระบบ')
      throw new MockHttpError(isConflict ? 409 : 400, res.message, isConflict ? 'CONFLICT' : 'VALIDATION_ERROR')
    }
    const updated = userById(params.id)
    if (!updated) throw new MockHttpError(404, 'ไม่พบผู้ใช้', 'NOT_FOUND')
    return toUserDto(updated)
  },
  'POST /users/:id/reset-password': ({ params }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const res = useUsersStore.getState().resetPassword(params.id)
    if (!res.ok) throw new MockHttpError(404, res.message, 'NOT_FOUND')
    return { temporaryPassword: res.password }
  },
  'POST /users/:id/unlock': ({ params }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    if (!userById(params.id)) throw new MockHttpError(404, 'ไม่พบผู้ใช้', 'NOT_FOUND')
    useUsersStore.getState().unlockUser(params.id)
    return {}
  },
  'POST /users/:id/deactivate': ({ params }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const res = useUsersStore.getState().setActive(params.id, false)
    if (!res.ok) {
      if (res.message === 'ไม่พบผู้ใช้') throw new MockHttpError(404, res.message, 'NOT_FOUND')
      throw new MockHttpError(409, res.message, 'CONFLICT')
    }
    return {}
  },
  'POST /users/:id/activate': ({ params }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const res = useUsersStore.getState().setActive(params.id, true)
    if (!res.ok) {
      if (res.message === 'ไม่พบผู้ใช้') throw new MockHttpError(404, res.message, 'NOT_FOUND')
      throw new MockHttpError(409, res.message, 'CONFLICT')
    }
    return {}
  },

  'GET /settings': () => {
    const user = optionalMockUser()
    if (!user && !session.isSignedIn()) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    if (user && !user.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    const values = useSettingsStore.getState().values
    return settingDefinitions.map((d) => ({
      key: d.key,
      group: d.group,
      value: values[d.key],
      defaultValue: d.defaultValue,
      unit: d.unit,
      min: d.min,
      max: d.max,
    }))
  },
  'PUT /settings': ({ body }) => {
    const actor = currentUser()
    if (actor.role !== 'admin') throw new MockHttpError(403, 'ไม่มีสิทธิ์ทำรายการนี้', 'FORBIDDEN')
    const incoming = (body as { values?: Partial<Record<SettingKey, number>> } | undefined)?.values
    if (!incoming || typeof incoming !== 'object') {
      throw new MockHttpError(400, 'ข้อมูลการตั้งค่าไม่ถูกต้อง', 'VALIDATION_ERROR')
    }
    const merged: Settings = { ...useSettingsStore.getState().values }
    for (const d of settingDefinitions) {
      if (d.key in incoming) {
        const raw = incoming[d.key]
        merged[d.key] = typeof raw === 'number' ? raw : Number(raw)
      }
    }
    const errors = validateSettings(merged)
    const details = Object.entries(errors)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .map(([field, message]) => ({ field, message }))
    if (details.length > 0) {
      throw new MockHttpError(400, details[0].message, 'VALIDATION_ERROR', details)
    }
    useSettingsStore.getState().save(merged)
    const saved = useSettingsStore.getState().values
    return settingDefinitions.map((d) => ({
      key: d.key,
      group: d.group,
      value: saved[d.key],
      defaultValue: d.defaultValue,
      unit: d.unit,
      min: d.min,
      max: d.max,
    }))
  },

  'GET /categories': ({ query }) => {
    requireCatalogReader()
    const kind = textParam(query.kind)
    return useCatalogStore
      .getState()
      .categories.filter((c) => !kind || c.kind === kind)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'th'))
      .map(toCategoryDto)
  },

  'GET /material-families': ({ query }) => {
    requireCatalogReader()
    const search = textParam(query.search).toLowerCase()
    const categoryId = textParam(query.categoryId)
    const isActive = boolParam(query.isActive)
    const rows = useCatalogStore
      .getState()
      .materialFamilies.filter(
        (f) => (!search || containsText(search, f.code, f.nameTh, f.nameEn)) && (!categoryId || f.categoryId === categoryId) && (isActive === undefined || f.isActive === isActive),
      )
      .sort((a, b) => a.code.localeCompare(b.code))
    return pageOf(rows, query, toFamilyDto)
  },
  'POST /material-families': ({ body }) => {
    requireCatalogEditor()
    const fields = readFamilyRequest(body)
    if (useCatalogStore.getState().materialFamilies.some((f) => f.code === fields.code)) throw new MockHttpError(409, 'รหัสตระกูลนี้มีอยู่แล้ว', 'CONFLICT')
    const family: MaterialFamily = { id: newCatalogId(), ...fields }
    catalogCreatedAt.set(family.id, new Date().toISOString())
    useCatalogStore.getState().addFamily(family)
    return toFamilyDto(family)
  },
  'PUT /material-families/:id': ({ params, body }) => {
    requireCatalogEditor()
    if (!findFamily(params.id)) throw new MockHttpError(404, 'ไม่พบตระกูลวัตถุดิบ', 'NOT_FOUND')
    const fields = readFamilyRequest(body)
    if (useCatalogStore.getState().materialFamilies.some((f) => f.code === fields.code && f.id !== params.id)) throw new MockHttpError(409, 'รหัสตระกูลนี้มีอยู่แล้ว', 'CONFLICT')
    useCatalogStore.getState().updateFamily(params.id, fields)
    return toFamilyDto(findFamily(params.id)!)
  },
  'DELETE /material-families/:id': ({ params }) => {
    requireCatalogEditor()
    if (!findFamily(params.id)) throw new MockHttpError(404, 'ไม่พบตระกูลวัตถุดิบ', 'NOT_FOUND')
    if (useCatalogStore.getState().rawMaterials.some((r) => r.familyId === params.id)) {
      throw new MockHttpError(409, 'ครอบครัวนี้มี SKU แล้ว ปิดการใช้งานหรือย้าย SKU ออกก่อน', 'CONFLICT')
    }
    useCatalogStore.getState().deleteFamily(params.id)
    return {}
  },

  'GET /raw-materials': ({ query }) => {
    requireCatalogReader()
    // Same fields as the API search: sku, nameTh, nameEn, customerName, barcode
    const search = textParam(query.search).toLowerCase()
    const categoryId = textParam(query.categoryId)
    const familyId = textParam(query.familyId)
    const isActive = boolParam(query.isActive)
    const isSellable = boolParam(query.isSellable)
    const rows = useCatalogStore
      .getState()
      .rawMaterials.filter(
        (r) =>
          (!search || containsText(search, r.sku, r.nameTh, r.nameEn, r.customerName, r.barcode)) &&
          (!categoryId || r.categoryId === categoryId) &&
          (!familyId || r.familyId === familyId) &&
          (isActive === undefined || r.isActive === isActive) &&
          (isSellable === undefined || r.isSellable === isSellable),
      )
      .sort(bySku)
    return pageOf(rows, query, toRawMaterialDto)
  },
  'GET /raw-materials/:id': ({ params }) => {
    requireCatalogReader()
    const material = findRawMaterial(params.id)
    if (!material) throw new MockHttpError(404, 'ไม่พบวัตถุดิบ', 'NOT_FOUND')
    return toRawMaterialDto(material)
  },
  'GET /raw-materials/:id/bill-of-material': ({ params }) => {
    requireCatalogReader()
    const { bomVersions, finishedGoods } = useCatalogStore.getState()
    return bomVersions
      .flatMap((v) => {
        const item = v.items.find((i) => i.rawMaterialId === params.id)
        const good = finishedGoods.find((g) => g.id === v.finishedGoodId)
        return item && good
          ? [{ bomVersionId: v.id, version: v.version, status: v.status, finishedGoodId: good.id, sku: good.sku, name: good.name, quantityPerUnit: item.quantityPerUnit }]
          : []
      })
      .sort((a, b) => a.sku.localeCompare(b.sku) || b.version - a.version)
  },
  // Same as the real API today: a stub that always answers [] (D-22 pending) — not "no supplier".
  'GET /raw-materials/:id/suppliers': () => {
    requireCatalogReader()
    return []
  },
  'POST /raw-materials': ({ body }) => {
    requireCatalogEditor()
    const fields = readRawMaterialRequest(body)
    if (useCatalogStore.getState().rawMaterials.some((r) => r.sku === fields.sku)) throw new MockHttpError(409, 'SKU นี้มีอยู่แล้วในระบบ', 'CONFLICT')
    const material: RawMaterial = { id: newCatalogId(), ...fields, onHandQuantity: 0 }
    catalogCreatedAt.set(material.id, new Date().toISOString())
    useCatalogStore.getState().addRawMaterial(material)
    return toRawMaterialDto(material)
  },
  'PUT /raw-materials/:id': ({ params, body }) => {
    requireCatalogEditor()
    if (!findRawMaterial(params.id)) throw new MockHttpError(404, 'ไม่พบวัตถุดิบ', 'NOT_FOUND')
    const fields = readRawMaterialRequest(body)
    if (useCatalogStore.getState().rawMaterials.some((r) => r.sku === fields.sku && r.id !== params.id)) throw new MockHttpError(409, 'SKU นี้มีอยู่แล้วในระบบ', 'CONFLICT')
    useCatalogStore.getState().updateRawMaterial(params.id, fields)
    return toRawMaterialDto(findRawMaterial(params.id)!)
  },
  'DELETE /raw-materials/:id': ({ params }) => {
    requireCatalogEditor()
    if (!findRawMaterial(params.id)) throw new MockHttpError(404, 'ไม่พบวัตถุดิบ', 'NOT_FOUND')
    const references = rawMaterialReferences(params.id)
    if (references.length > 0) throw new MockHttpError(409, `ลบไม่ได้ (${references.join(' · ')}) ปิดการใช้งานแทน`, 'CONFLICT')
    useCatalogStore.getState().deleteRawMaterial(params.id)
    return {}
  },

  'GET /finished-goods': ({ query }) => {
    requireCatalogReader()
    const search = textParam(query.search).toLowerCase()
    const categoryId = textParam(query.categoryId)
    const isActive = boolParam(query.isActive)
    const rows = useCatalogStore
      .getState()
      .finishedGoods.filter((g) => (!search || containsText(search, g.sku, g.name)) && (!categoryId || g.categoryId === categoryId) && (isActive === undefined || g.isActive === isActive))
      .sort(bySku)
    return pageOf(rows, query, toFinishedGoodDto)
  },
  'GET /finished-goods/:id': ({ params }) => {
    requireCatalogReader()
    const good = findFinishedGood(params.id)
    if (!good) throw new MockHttpError(404, 'ไม่พบสินค้าสำเร็จรูป', 'NOT_FOUND')
    return toFinishedGoodDto(good)
  },
  'POST /finished-goods': ({ body }) => {
    requireCatalogEditor()
    const fields = readFinishedGoodRequest(body)
    if (useCatalogStore.getState().finishedGoods.some((g) => g.sku === fields.sku)) throw new MockHttpError(409, 'SKU นี้มีอยู่แล้วในระบบ', 'CONFLICT')
    const good: FinishedGood = { id: newCatalogId(), ...fields }
    catalogCreatedAt.set(good.id, new Date().toISOString())
    useCatalogStore.getState().addFinishedGood(good)
    return toFinishedGoodDto(good)
  },
  'PUT /finished-goods/:id': ({ params, body }) => {
    requireCatalogEditor()
    if (!findFinishedGood(params.id)) throw new MockHttpError(404, 'ไม่พบสินค้าสำเร็จรูป', 'NOT_FOUND')
    const fields = readFinishedGoodRequest(body)
    if (useCatalogStore.getState().finishedGoods.some((g) => g.sku === fields.sku && g.id !== params.id)) throw new MockHttpError(409, 'SKU นี้มีอยู่แล้วในระบบ', 'CONFLICT')
    useCatalogStore.getState().updateFinishedGood(params.id, fields)
    return toFinishedGoodDto(findFinishedGood(params.id)!)
  },
  'DELETE /finished-goods/:id': ({ params }) => {
    requireCatalogEditor()
    if (!findFinishedGood(params.id)) throw new MockHttpError(404, 'ไม่พบสินค้าสำเร็จรูป', 'NOT_FOUND')
    const references = finishedGoodReferences(params.id)
    if (references.length > 0) throw new MockHttpError(409, `ลบไม่ได้ (${references.join(' · ')}) ปิดการใช้งานแทน`, 'CONFLICT')
    useCatalogStore.getState().deleteFinishedGood(params.id)
    return {}
  },

  'GET /finished-goods/:id/bom-versions': ({ params }) => {
    requireCatalogReader()
    return useCatalogStore
      .getState()
      .bomVersions.filter((v) => v.finishedGoodId === params.id)
      .sort((a, b) => b.version - a.version)
      .map(toBomVersionDto)
  },
  'POST /finished-goods/:id/bom-versions': ({ params, body }) => {
    requireCatalogEditor()
    if (!findFinishedGood(params.id)) throw new MockHttpError(404, 'ไม่พบสินค้าสำเร็จรูป', 'NOT_FOUND')
    const request = readBomVersionRequest(body)
    const mine = useCatalogStore.getState().bomVersions.filter((v) => v.finishedGoodId === params.id)
    // Written directly (not createBomVersion) so effectiveFrom comes from the request, like the API
    const version: BomVersion = {
      id: newCatalogId(),
      finishedGoodId: params.id,
      version: Math.max(0, ...mine.map((v) => v.version)) + 1,
      status: 'draft',
      effectiveFrom: request.effectiveFrom,
      note: request.note,
      createdAt: new Date().toISOString(),
      items: request.items,
    }
    useCatalogStore.setState((s) => ({ bomVersions: [...s.bomVersions, version] }))
    return toBomVersionDto(version)
  },
  'PUT /bom-versions/:id': ({ params, body }) => {
    requireCatalogEditor()
    requireDraft(params.id, 'แก้ไขได้เฉพาะ BOM สถานะ draft')
    const request = readBomVersionRequest(body)
    useCatalogStore.setState((s) => ({
      bomVersions: s.bomVersions.map((v) => (v.id === params.id ? { ...v, effectiveFrom: request.effectiveFrom, note: request.note, items: request.items } : v)),
    }))
    return toBomVersionDto(findBomVersion(params.id)!)
  },
  'DELETE /bom-versions/:id': ({ params }) => {
    requireCatalogEditor()
    requireDraft(params.id, 'ลบได้เฉพาะ BOM สถานะ draft')
    useCatalogStore.getState().deleteBomDraft(params.id)
    return {}
  },
  // Draft -> active and the product's previous active -> archived; effectiveFrom is NOT changed (same as the API)
  'POST /bom-versions/:id/activate': ({ params }) => {
    requireCatalogEditor()
    const target = requireDraft(params.id, 'เปิดใช้ได้เฉพาะ BOM สถานะ draft')
    useCatalogStore.setState((s) => ({
      bomVersions: s.bomVersions.map((v) => {
        if (v.id === target.id) return { ...v, status: 'active' as const }
        if (v.finishedGoodId === target.finishedGoodId && v.status === 'active') return { ...v, status: 'archived' as const }
        return v
      }),
    }))
    return toBomVersionDto(findBomVersion(params.id)!)
  },

  'GET /suppliers': ({ query }) => {
    requireCatalogReader()
    // Same fields as the API search: name, contact person, phone, tax id; ordered by name
    const search = textParam(query.search).toLowerCase()
    const supplierType = textParam(query.supplierType)
    const isActive = boolParam(query.isActive)
    const rows = useProcurementStore
      .getState()
      .suppliers.filter(
        (s) =>
          (!search || containsText(search, s.name, s.contactPerson, s.phone, s.taxId)) &&
          (!supplierType || s.supplierType === supplierType) &&
          (isActive === undefined || s.isActive === isActive),
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'th'))
    return pageOf(rows, query, toSupplierDto)
  },
  'GET /suppliers/:id': ({ params }) => {
    requireCatalogReader()
    return toSupplierDetailDto(requireSupplier(params.id))
  },
  'POST /suppliers': ({ body }) => {
    requireCatalogEditor()
    const supplier: Supplier = { id: newCatalogId(), createdAt: new Date().toISOString(), ...readSupplierRequest(body) }
    useProcurementStore.getState().addSupplier(supplier)
    return toSupplierDto(supplier)
  },
  'PUT /suppliers/:id': ({ params, body }) => {
    requireCatalogEditor()
    const current = requireSupplier(params.id)
    const supplier: Supplier = { id: current.id, createdAt: current.createdAt, ...readSupplierRequest(body) }
    useProcurementStore.getState().updateSupplier(supplier)
    return toSupplierDto(supplier)
  },
  'DELETE /suppliers/:id': ({ params }) => {
    requireCatalogEditor()
    requireSupplier(params.id)
    const references = supplierReferences(params.id)
    if (references.length > 0) throw new MockHttpError(409, `ลบไม่ได้ (${references.join(' · ')}) ปิดการใช้งานแทน`, 'CONFLICT')
    useProcurementStore.getState().deleteSupplier(params.id)
    return {}
  },
  'GET /suppliers/:id/routes': ({ params }) => {
    requireCatalogReader()
    requireSupplier(params.id)
    return routesOfSupplier(params.id).map(toSupplierRouteDto)
  },

  'GET /suppliers/:id/raw-materials': ({ params }) => {
    requireCatalogReader()
    requireSupplier(params.id)
    return offersOf(params.id).map(toSupplierOfferDto)
  },
  'POST /suppliers/:id/raw-materials': ({ params, body }) => {
    requireCatalogEditor()
    requireSupplier(params.id)
    const offer = readOfferRequest(params.id, body)
    if (offersOf(params.id).some((o) => o.rawMaterialId === offer.rawMaterialId)) throw new MockHttpError(409, 'วัตถุดิบนี้มีในรายการของซัพพลายเออร์แล้ว', 'CONFLICT')
    useProcurementStore.getState().saveSupplierMaterial(offer)
    return toSupplierOfferDto(offer)
  },
  'PUT /suppliers/:id/raw-materials/:rawMaterialId': ({ params, body }) => {
    requireCatalogEditor()
    if (!offersOf(params.id).some((o) => o.rawMaterialId === params.rawMaterialId)) throw new MockHttpError(404, 'ไม่พบรายการวัตถุดิบนี้', 'NOT_FOUND')
    if (textParam((body as Record<string, unknown> | undefined)?.rawMaterialId) !== params.rawMaterialId) {
      catalogValidation([{ field: 'RawMaterialId', message: 'วัตถุดิบใน body ไม่ตรงกับใน path' }])
    }
    const offer = readOfferRequest(params.id, body)
    useProcurementStore.getState().saveSupplierMaterial(offer)
    return toSupplierOfferDto(offer)
  },
  'DELETE /suppliers/:id/raw-materials/:rawMaterialId': ({ params }) => {
    requireCatalogEditor()
    if (!offersOf(params.id).some((o) => o.rawMaterialId === params.rawMaterialId)) throw new MockHttpError(404, 'ไม่พบรายการวัตถุดิบนี้', 'NOT_FOUND')
    useProcurementStore.getState().deleteSupplierMaterial(params.id, params.rawMaterialId)
    return {}
  },

  'GET /supplier-routes/:id': ({ params }) => {
    requireCatalogReader()
    const route = requireSupplierRoute(params.id)
    // Offers belong to the supplier, not to one pickup point: the supplier's offers, as the API returns them
    return { ...toSupplierRouteDto(route), rawMaterials: offersOf(route.supplierId).map(toSupplierOfferDto) }
  },
  'POST /supplier-routes': ({ body }) => {
    requireCatalogEditor()
    const fields = readRouteRequest(body)
    if (routeCodeTaken(fields.routeCode)) throw new MockHttpError(409, 'รหัสจุดรับนี้มีอยู่แล้ว', 'CONFLICT')
    const route: SupplierRoute = { id: newCatalogId(), createdAt: new Date().toISOString(), ...fields }
    useProcurementStore.getState().addSupplierRoute(route)
    return toSupplierRouteDto(route)
  },
  'PUT /supplier-routes/:id': ({ params, body }) => {
    requireCatalogEditor()
    const current = requireSupplierRoute(params.id)
    const fields = readRouteRequest(body)
    if (routeCodeTaken(fields.routeCode, current.id)) throw new MockHttpError(409, 'รหัสจุดรับนี้มีอยู่แล้ว', 'CONFLICT')
    const route: SupplierRoute = { id: current.id, createdAt: current.createdAt, ...fields }
    useProcurementStore.getState().updateSupplierRoute(route)
    return toSupplierRouteDto(route)
  },
  'DELETE /supplier-routes/:id': ({ params }) => {
    requireCatalogEditor()
    requireSupplierRoute(params.id)
    const references = supplierRouteReferences(params.id)
    if (references.length > 0) throw new MockHttpError(409, `ลบไม่ได้ (${references.join(' · ')}) ปิดการใช้งานแทน`, 'CONFLICT')
    useProcurementStore.getState().deleteSupplierRoute(params.id)
    return {}
  },

  'GET /customers': ({ query }) => {
    requireCatalogReader()
    // Same fields as the API search: code, name, contact person, phone (not email); ordered by code
    const search = textParam(query.search).toLowerCase()
    const type = textParam(query.type)
    const country = textParam(query.country)
    const isActive = boolParam(query.isActive)
    const rows = useSalesStore
      .getState()
      .customers.filter(
        (c) =>
          (!search || containsText(search, c.code, c.name, c.contactPerson, c.phone)) &&
          (!type || c.type === type) &&
          (!country || c.country === country) &&
          (isActive === undefined || c.isActive === isActive),
      )
      .sort((a, b) => ordinal(a.code, b.code))
    return pageOf(rows, query, (c) => toCustomerDto(c))
  },
  'GET /customers/:id': ({ params }) => {
    requireCatalogReader()
    const customer = requireCustomer(params.id)
    return toCustomerDto(customer, true)
  },
  'POST /customers': ({ body }) => {
    requireCatalogEditor()
    const fields = readCustomerRequest(body)
    if (customerCodeTaken(fields.code)) throw new MockHttpError(409, 'รหัสลูกค้านี้มีอยู่แล้ว', 'CONFLICT')
    return toCustomerDto(storeCustomer(newCatalogId(), new Date().toISOString(), fields, []))
  },
  'PUT /customers/:id': ({ params, body }) => {
    requireCatalogEditor()
    const current = requireCustomer(params.id)
    const fields = readCustomerRequest(body)
    if (customerCodeTaken(fields.code, current.id)) throw new MockHttpError(409, 'รหัสลูกค้านี้มีอยู่แล้ว', 'CONFLICT')
    return toCustomerDto(storeCustomer(current.id, current.createdAt, fields, skuMapsOf(current)))
  },
  // SKU maps are deleted with the customer (cascade)
  'DELETE /customers/:id': ({ params }) => {
    requireCatalogEditor()
    requireCustomer(params.id)
    const references = customerReferences(params.id)
    if (references.length > 0) throw new MockHttpError(409, `ลบไม่ได้ (${references.join(' · ')}) ปิดการใช้งานแทน`, 'CONFLICT')
    looseSkuMaps.delete(params.id)
    useSalesStore.getState().deleteCustomer(params.id)
    return {}
  },

  // Like the API: an unknown customer answers [] (no 404)
  'GET /customers/:id/sku-maps': ({ params }) => {
    requireCatalogReader()
    const customer = findCustomer(params.id)
    return customer ? [...skuMapsOf(customer)].sort((a, b) => ordinal(a.customerSku, b.customerSku)).map(toSkuMapDto) : []
  },
  'POST /customers/:id/sku-maps': ({ params, body }) => {
    requireCatalogEditor()
    const customer = requireCustomer(params.id)
    const map = readSkuMapRequest(body)
    if (skuMapsOf(customer).some((m) => m.customerSku === map.customerSku)) throw new MockHttpError(409, 'รหัสสินค้าของลูกค้านี้มีอยู่แล้ว', 'CONFLICT')
    saveSkuMaps(customer, [...skuMapsOf(customer), map])
    return toSkuMapDto(map)
  },
  // The adapter decodes the path param, so `customerSku` is the raw code (master-reconciliation ข้อ 9)
  'PUT /customers/:id/sku-maps/:customerSku': ({ params, body }) => {
    requireCatalogEditor()
    const customer = requireSkuMap(params.id, params.customerSku)
    if (textParam((body as Record<string, unknown> | undefined)?.customerSku) !== params.customerSku) {
      catalogValidation([{ field: 'CustomerSku', message: 'รหัสสินค้าใน body ไม่ตรงกับใน path' }])
    }
    const map = readSkuMapRequest(body)
    saveSkuMaps(customer, skuMapsOf(customer).map((m) => (m.customerSku === params.customerSku ? map : m)))
    return toSkuMapDto(map)
  },
  'DELETE /customers/:id/sku-maps/:customerSku': ({ params }) => {
    requireCatalogEditor()
    const customer = requireSkuMap(params.id, params.customerSku)
    saveSkuMaps(customer, skuMapsOf(customer).filter((m) => m.customerSku !== params.customerSku))
    return {}
  },

  'GET /consignment-routes': ({ query }) => {
    requireCatalogReader()
    const isActive = boolParam(query.isActive)
    const runsOnText = textParam(query.runsOn)
    const runsOn = runsOnText ? Number(runsOnText) : undefined
    if (runsOn !== undefined && !(Number.isInteger(runsOn) && runsOn >= 1 && runsOn <= 7)) {
      catalogValidation([{ field: 'runsOn', message: 'runsOn ต้องเป็น 1-7 (1=จันทร์)' }])
    }
    const rows = useConsignmentStore
      .getState()
      .routes.filter(
        (r) => (isActive === undefined || r.isActive === isActive) && (runsOn === undefined || r.daysOfWeek.includes(daysOfWeek[runsOn - 1])),
      )
      .sort((a, b) => ordinal(a.code, b.code))
    return pageOf(rows, query, toConsignmentRouteDto)
  },
  'GET /consignment-routes/:id': ({ params }) => {
    requireCatalogReader()
    const route = findConsignmentRoute(params.id)
    if (!route) throw new MockHttpError(404, 'ไม่พบสายฝากขาย', 'NOT_FOUND')
    return toConsignmentRouteDto(route)
  },
  'POST /consignment-routes': ({ body }) => {
    requireCatalogEditor()
    const { customerIds, ...fields } = readConsignmentRouteRequest(body)
    if (routeCodeInUse(fields.code)) throw new MockHttpError(409, ROUTE_DUPLICATE_CODE, 'CONFLICT')
    const route: ConsignmentRoute = { id: newCatalogId(), createdAt: new Date().toISOString(), ...fields, stops: buildStops(customerIds) }
    useConsignmentStore.getState().saveRoute(route)
    return toConsignmentRouteDto(route)
  },
  // Replaces days and stops as a whole; there is no DELETE (deactivate with isActive=false)
  'PUT /consignment-routes/:id': ({ params, body }) => {
    requireCatalogEditor()
    const current = findConsignmentRoute(params.id)
    if (!current) throw new MockHttpError(404, 'ไม่พบสายฝากขาย', 'NOT_FOUND')
    const { customerIds, ...fields } = readConsignmentRouteRequest(body)
    if (routeCodeInUse(fields.code, current.id)) throw new MockHttpError(409, ROUTE_DUPLICATE_CODE, 'CONFLICT')
    const route: ConsignmentRoute = { id: current.id, createdAt: current.createdAt, ...fields, stops: buildStops(customerIds) }
    useConsignmentStore.getState().saveRoute(route)
    return toConsignmentRouteDto(route)
  },

  'GET /vehicles': ({ query }) => {
    requireCatalogEditor()
    // Same fields as the API search: code, licence plate, vehicle type; ordered by code
    const search = textParam(query.search).toLowerCase()
    const isActive = boolParam(query.isActive)
    const rows = useLogisticsStore
      .getState()
      .vehicles.filter(
        (v) => (!search || containsText(search, v.code, v.licensePlate, v.vehicleType)) && (isActive === undefined || (v.status === 'active') === isActive),
      )
      .sort((a, b) => ordinal(a.code, b.code))
    return pageOf(rows, query, toVehicleDto)
  },
  'GET /vehicles/:id': ({ params }) => {
    requireCatalogEditor()
    return toVehicleDto(requireVehicle(params.id))
  },
  'POST /vehicles': ({ body }) => {
    requireCatalogEditor()
    const fields = readVehicleRequest(body)
    checkVehicleUnique(fields)
    const vehicle: Vehicle = { id: newCatalogId(), ...fields }
    catalogCreatedAt.set(vehicle.id, new Date().toISOString())
    useLogisticsStore.setState((state) => ({ vehicles: [...state.vehicles, vehicle] }))
    return toVehicleDto(vehicle)
  },
  'PUT /vehicles/:id': ({ params, body }) => {
    requireCatalogEditor()
    const current = requireVehicle(params.id)
    const fields = readVehicleRequest(body)
    checkVehicleUnique(fields, current.id)
    const vehicle: Vehicle = { id: current.id, ...fields }
    useLogisticsStore.setState((state) => ({ vehicles: state.vehicles.map((v) => (v.id === vehicle.id ? vehicle : v)) }))
    return toVehicleDto(vehicle)
  },
  'DELETE /vehicles/:id': ({ params }) => {
    requireCatalogEditor()
    requireVehicle(params.id)
    const references = vehicleReferences(params.id)
    if (references.length > 0) throw new MockHttpError(409, `ลบไม่ได้ (${references.join(' · ')}) ปิดการใช้งานแทน`, 'CONFLICT')
    useLogisticsStore.setState((state) => ({ vehicles: state.vehicles.filter((v) => v.id !== params.id) }))
    return {}
  },

  'GET /vehicle-routes': ({ query }) => {
    requireCatalogEditor()
    const isActive = boolParam(query.isActive)
    const runsOnText = textParam(query.runsOn)
    const runsOn = runsOnText ? Number(runsOnText) : undefined
    if (runsOn !== undefined && !(Number.isInteger(runsOn) && runsOn >= 1 && runsOn <= 7)) {
      catalogValidation([{ field: 'runsOn', message: 'runsOn ต้องเป็น 1-7 (1=จันทร์)' }])
    }
    const rows = useLogisticsStore
      .getState()
      .vehicleRoutes.filter(
        (r) => (isActive === undefined || r.isActive === isActive) && (runsOn === undefined || r.runDays.includes(daysOfWeek[runsOn - 1])),
      )
      .sort((a, b) => ordinal(a.routeName, b.routeName))
    return pageOf(rows, query, toVehicleRouteDto)
  },
  'GET /vehicle-routes/:routeId': ({ params }) => {
    requireCatalogEditor()
    return toVehicleRouteDto(requireVehicleRoute(params.routeId))
  },
  'POST /vehicle-routes': ({ body }) => {
    requireCatalogEditor()
    const route: VehicleRoute = { id: newCatalogId(), ...readVehicleRouteRequest(body), stops: [] }
    catalogCreatedAt.set(route.id, new Date().toISOString())
    useLogisticsStore.setState((state) => ({ vehicleRoutes: [...state.vehicleRoutes, route] }))
    return toVehicleRouteDto(route)
  },
  // Replaces the route fields only (stops have their own endpoints); there is no DELETE (deactivate with isActive=false)
  'PUT /vehicle-routes/:routeId': ({ params, body }) => {
    requireCatalogEditor()
    const current = requireVehicleRoute(params.routeId)
    const route: VehicleRoute = { id: current.id, ...readVehicleRouteRequest(body), stops: current.stops }
    useLogisticsStore.setState((state) => ({ vehicleRoutes: state.vehicleRoutes.map((r) => (r.id === route.id ? route : r)) }))
    return toVehicleRouteDto(route)
  },
  'GET /vehicle-routes/:routeId/stops': ({ params }) => {
    requireCatalogEditor()
    return [...requireVehicleRoute(params.routeId).stops].sort(bySequence).map(toVehicleRouteStopDto)
  },
  'POST /vehicle-routes/:routeId/stops': ({ params, body }) => {
    requireCatalogEditor()
    const route = requireVehicleRoute(params.routeId)
    const stop: RouteStop = { id: newCatalogId(), ...readStopRequest(route, body) }
    saveRouteStops(route.id, [...route.stops, stop])
    return toVehicleRouteStopDto(stop)
  },
  // Must stay before 'PUT …/stops/:stopId': the adapter takes the first pattern that matches and `:stopId` also matches "reorder"
  'PUT /vehicle-routes/:routeId/stops/reorder': ({ params, body }) => {
    requireCatalogEditor()
    const route = findVehicleRoute(params.routeId)
    if (!route || route.stops.length === 0) throw new MockHttpError(404, 'ไม่พบเส้นทางรถหรือยังไม่มีจุดแวะ', 'NOT_FOUND')
    const b = (body ?? {}) as Record<string, unknown>
    const items = (Array.isArray(b.stops) ? (b.stops as Record<string, unknown>[]) : []).map((i) => ({ id: textParam(i?.id), sequence: Number(i?.sequence) }))
    const stopIds = new Set(route.stops.map((s) => s.id))
    if (new Set(items.map((i) => i.id)).size !== items.length || !items.every((i) => stopIds.has(i.id))) {
      catalogValidation([{ field: 'stops', message: 'รายการ reorder ต้องเป็นจุดแวะของเส้นทางนี้ทั้งหมด ไม่ซ้ำ' }])
    }
    if (new Set(items.map((i) => i.sequence)).size !== items.length || items.some((i) => !Number.isInteger(i.sequence) || i.sequence < 1)) {
      catalogValidation([{ field: 'stops', message: 'ลำดับใหม่ต้องมากกว่า 0 และห้ามซ้ำ' }])
    }
    if (items.length !== route.stops.length) catalogValidation([{ field: 'stops', message: 'ต้องส่งจุดแวะครบทุกจุดของเส้นทาง' }])
    const target = new Map(items.map((i) => [i.id, i.sequence]))
    const stops = route.stops.map((s) => ({ ...s, sequence: target.get(s.id)! })).sort(bySequence)
    saveRouteStops(route.id, stops)
    return stops.map(toVehicleRouteStopDto)
  },
  'PUT /vehicle-routes/:routeId/stops/:stopId': ({ params, body }) => {
    requireCatalogEditor()
    // Like the API (stop looked up by stop id and route id together), an unknown route is "stop not found"
    const route = findVehicleRoute(params.routeId)
    if (!route) throw new MockHttpError(404, 'ไม่พบจุดแวะ', 'NOT_FOUND')
    const current = requireRouteStop(route, params.stopId)
    const stop: RouteStop = { id: current.id, ...readStopRequest(route, body, current.id) }
    saveRouteStops(route.id, route.stops.map((s) => (s.id === stop.id ? stop : s)))
    return toVehicleRouteStopDto(stop)
  },
  // The API does not renumber the remaining stops
  'DELETE /vehicle-routes/:routeId/stops/:stopId': ({ params }) => {
    requireCatalogEditor()
    const route = findVehicleRoute(params.routeId)
    if (!route) throw new MockHttpError(404, 'ไม่พบจุดแวะ', 'NOT_FOUND')
    requireRouteStop(route, params.stopId)
    saveRouteStops(route.id, route.stops.filter((s) => s.id !== params.stopId))
    return {}
  },

  'GET /production-lines': ({ query }) => {
    requireProductionViewer()
    const status = textParam(query.status)
    if (status && !PRODUCTION_LINE_STATUSES.includes(status as ProductionLineStatus)) {
      catalogValidation([{ field: 'status', message: 'status ต้องเป็น available, in_use หรือ maintenance' }])
    }
    const rows = useProductionStore
      .getState()
      .lines.filter((l) => !status || l.status === status)
      .sort((a, b) => ordinal(a.code, b.code))
    return pageOf(rows, query, toProductionLineDto)
  },
  'POST /production-lines': ({ body }) => {
    requireProductionWriter()
    const line: ProductionLine = { id: newCatalogId(), ...readProductionLineRequest(body), status: 'available' }
    catalogCreatedAt.set(line.id, new Date().toISOString())
    useProductionStore.setState((state) => ({ lines: [...state.lines, line] }))
    return toProductionLineDto(line)
  },
  // Replaces code, name, capacity and the compatible products as a whole; the status is kept
  'PUT /production-lines/:id': ({ params, body }) => {
    requireProductionWriter()
    const current = requireProductionLine(params.id)
    const line: ProductionLine = { id: current.id, ...readProductionLineRequest(body, current.id), status: current.status }
    saveProductionLine(line)
    return toProductionLineDto(line)
  },
  // Like the API, a line in use may be sent to maintenance (the UI hides that button, จ-2)
  'POST /production-lines/:id/maintenance': ({ params }) => {
    requireProductionWriter()
    const current = requireProductionLine(params.id)
    if (current.status === 'maintenance') throw new MockHttpError(409, 'ไลน์ผลิตอยู่ในโหมดซ่อมบำรุงอยู่แล้ว', 'CONFLICT')
    const line: ProductionLine = { ...current, status: 'maintenance' }
    saveProductionLine(line)
    return toProductionLineDto(line)
  },
  'POST /production-lines/:id/end-maintenance': ({ params }) => {
    requireProductionWriter()
    const current = requireProductionLine(params.id)
    if (current.status !== 'maintenance') throw new MockHttpError(409, 'ไลน์ผลิตไม่ได้อยู่ในโหมดซ่อมบำรุง', 'CONFLICT')
    const line: ProductionLine = { ...current, status: 'available' }
    saveProductionLine(line)
    return toProductionLineDto(line)
  },

  'GET /properties': ({ query }): Paged<Property> => {
    const q = query as unknown as Partial<PropertyQuery>
    const page = Number(q.page ?? 1)
    const size = Number(q.size ?? 10)
    const text = (q.q ?? '').toString().trim().toLowerCase()
    let list = db.properties.filter(
      (p) =>
        (!q.status || p.status === q.status) &&
        (!text || `${p.code} ${p.name} ${p.type} ${p.city} ${p.status}`.toLowerCase().includes(text)),
    )
    if (q.sortKey) {
      const key = q.sortKey
      const dir = q.sortDir === 'desc' ? -1 : 1
      list = [...list].sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * dir)
    }
    return { items: list.slice((page - 1) * size, page * size), total: list.length }
  },

  'POST /properties': ({ body }) => {
    const input = body as NewProperty
    if (!input?.name?.trim()) {
      throw new MockHttpError(422, 'กรุณากรอกชื่อ', 'VALIDATION_ERROR', [{ field: 'name', message: 'กรุณากรอกชื่อ' }])
    }
    const id = Math.max(0, ...db.properties.map((p) => p.id)) + 1
    const property: Property = {
      id,
      code: db.makeCode(id),
      name: input.name.trim(),
      type: input.type,
      city: input.city,
      price: input.price,
      bedrooms: input.bedrooms,
      description: input.description,
      status: 'available',
    }
    db.properties.unshift(property)
    return property
  },

  'POST /properties/bulk-delete': ({ body }) => {
    const ids = new Set((body as { ids: number[] }).ids)
    for (let i = db.properties.length - 1; i >= 0; i--) {
      if (ids.has(db.properties[i].id)) db.properties.splice(i, 1)
    }
    return { deleted: ids.size }
  },

  'GET /locations': ({ query }) => {
    const text = String(query.q ?? '').trim().toLowerCase()
    return db.cities.filter((c) => c.toLowerCase().includes(text)).slice(0, 8)
  },

  'GET /notifications': ({ query }): Inbox => {
    const user = optionalMockUser()
    // When auth uses real API (JWT token), return an empty inbox instead of 401 so the session stays intact.
    if (!user) {
      if (session.isSignedIn()) return { items: [], unread: 0, hasMore: false }
      throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    }
    if (!user.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    const { notifications, recipients } = useNotificationStore.getState()
    const mine = new Map(recipients.filter((r) => r.userId === user.id).map((r) => [r.notificationId, r]))
    const all = notifications.filter((n) => mine.has(n.id)).map((n) => ({ ...n, read: !!mine.get(n.id)!.readAt }))
    const list = (query.tab === 'unread' ? all.filter((n) => !n.read) : all).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const limit = Number(query.limit ?? 20)
    return { items: list.slice(0, limit), unread: all.filter((n) => !n.read).length, hasMore: list.length > limit }
  },
  'POST /notifications/:id/read': ({ params }) => {
    const user = optionalMockUser()
    if (!user) {
      if (session.isSignedIn()) return {}
      throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    }
    if (!user.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    useNotificationStore.getState().markRead(user.id, params.id)
    return {}
  },
  'POST /notifications/read-all': () => {
    const user = optionalMockUser()
    if (!user) {
      if (session.isSignedIn()) return {}
      throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    }
    if (!user.isActive) throw new MockHttpError(401, 'กรุณาเข้าสู่ระบบ', 'UNAUTHORIZED')
    useNotificationStore.getState().markAllRead(user.id)
    return {}
  },
}
