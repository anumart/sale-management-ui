/**
 * DTO <-> UI model conversion for customers, their SKU maps and consignment routes (R2, ใบงาน C3).
 * Incoming DTOs are parsed with the zod schemas in `@/api/validators`: numbers that arrive as strings are coerced once,
 * an unknown customer `type` / file type or a day outside 1-7 fails loudly.
 */
import type { components } from '@/api/schema'
import { consignmentRouteDtoSchema, customerDtoSchema, skuMapDtoSchema } from '@/api/validators'
import { daysOfWeek, type DayOfWeek } from '@/features/logistics/types'
import type { ConsignmentRoute, Customer, CustomerType, ImportFormatProfile } from './types'

type Schemas = components['schemas']
export type CustomerRequest = Schemas['CustomerRequest']
export type ImportProfileRequest = Schemas['ImportProfileRequest']
export type SkuMapRequest = Schemas['SkuMapRequest']
export type ConsignmentRouteRequest = Schemas['ConsignmentRouteRequest']

export type SkuMap = ImportFormatProfile['skuMap'][number]

/** ''/whitespace/null/undefined (UI) -> null (API nullable field); other text is trimmed */
const nullText = (value?: string | null): string | null => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

/* ---------- days of week (D-03: 1 = Monday ... 7 = Sunday) ---------- */

export const toDayNumber = (day: DayOfWeek): number => daysOfWeek.indexOf(day) + 1

export function fromDayNumber(day: number): DayOfWeek {
  const value = daysOfWeek[day - 1]
  if (!value) throw new Error(`day of week out of range: ${day}`)
  return value
}

/** Monday-first order, no duplicates — the order the API stores and returns. */
const sortDays = (days: DayOfWeek[]): DayOfWeek[] => daysOfWeek.filter((d) => days.includes(d))

/* ---------- DTO -> UI ---------- */

export function toCustomer(dto: unknown): Customer {
  const d = customerDtoSchema.parse(dto)
  const p = d.importProfile
  return {
    id: d.id,
    code: d.code,
    name: d.name,
    type: d.type,
    contactPerson: d.contactPerson,
    phone: d.phone,
    email: d.email ?? '',
    address: d.address,
    isActive: d.isActive,
    // skuMap is only filled by GET /customers/{id}; the SKU card reads GET /customers/{id}/sku-maps instead
    importProfile: p
      ? {
          senderEmail: p.senderEmail,
          fileType: p.fileType,
          headerRow: p.headerRow,
          productColumn: p.productColumn,
          quantityColumn: p.quantityColumn,
          deliveryDateCell: p.deliveryDateCell,
          skuMap: p.skuMap ?? [],
        }
      : null,
    chain: d.chain,
    gpPercent: d.gpPercent,
    country: d.country,
    nameEn: d.nameEn,
    addressEn: d.addressEn,
    createdAt: d.createdAt,
  }
}

export function toSkuMap(dto: unknown): SkuMap {
  const d = skuMapDtoSchema.parse(dto)
  return { customerSku: d.customerSku, finishedGoodId: d.finishedGoodId }
}

export function toConsignmentRoute(dto: unknown): ConsignmentRoute {
  const d = consignmentRouteDtoSchema.parse(dto)
  return {
    id: d.id,
    code: d.code,
    name: d.name,
    daysOfWeek: sortDays(d.daysOfWeek.map(fromDayNumber)),
    isActive: d.isActive,
    stops: [...d.stops].sort((a, b) => a.sequence - b.sequence).map((s) => ({ id: s.id, sequence: s.sequence, customerId: s.customerId })),
    createdAt: d.createdAt,
  }
}

/* ---------- UI -> request ---------- */

/** What the customer form / status toggle sends; `id` and `createdAt` are server-side. */
export type CustomerInput = Omit<Customer, 'id' | 'createdAt'>

/** SKU maps are not part of the profile request — they have their own endpoints. */
export function toImportProfileRequest(p: ImportFormatProfile): ImportProfileRequest {
  return {
    senderEmail: p.senderEmail.trim(),
    fileType: p.fileType,
    headerRow: p.headerRow,
    productColumn: p.productColumn.trim(),
    quantityColumn: p.quantityColumn.trim(),
    deliveryDateCell: p.deliveryDateCell.trim(),
  }
}

/**
 * Every CustomerRequest key is sent (required-but-nullable in the schema, ใบงาน C3 Q1). The code is trimmed only (no
 * case change, ใบงาน C3 Q2). Chain / GP belong to consignment shops and the import profile to direct customers only —
 * the API answers 400 for a profile on any other type.
 */
export function toCustomerRequest(c: CustomerInput): CustomerRequest {
  const consignment = c.type === 'consignment'
  return {
    code: c.code.trim(),
    name: c.name.trim(),
    nameEn: nullText(c.nameEn),
    type: c.type,
    chain: consignment ? nullText(c.chain) : null,
    gpPercent: consignment ? c.gpPercent : null,
    contactPerson: c.contactPerson.trim(),
    phone: c.phone.trim(),
    email: nullText(c.email),
    address: c.address.trim(),
    addressEn: nullText(c.addressEn),
    country: nullText(c.country),
    isActive: c.isActive,
    importProfile: c.type === 'direct' && c.importProfile ? toImportProfileRequest(c.importProfile) : null,
  }
}

/** Customer as the edit form / status toggle sends it back (keeps its import profile). */
export function customerToInput(c: Customer): CustomerInput {
  return {
    code: c.code,
    name: c.name,
    type: c.type,
    contactPerson: c.contactPerson,
    phone: c.phone,
    email: c.email,
    address: c.address,
    isActive: c.isActive,
    importProfile: c.importProfile,
    chain: c.chain,
    gpPercent: c.gpPercent,
    country: c.country ?? null,
    nameEn: c.nameEn ?? null,
    addressEn: c.addressEn ?? null,
  }
}

/** Customer SKU codes are kept upper case, as the UI always did (ใบงาน C3 Q2; the API only trims). */
export const normalizeCustomerSku = (sku: string): string => sku.trim().toUpperCase()

/** New mapping: the code is normalized. */
export function toCreateSkuMapRequest(m: SkuMap): SkuMapRequest {
  return { customerSku: normalizeCustomerSku(m.customerSku), finishedGoodId: m.finishedGoodId }
}

/**
 * Changing the product of an existing mapping: the code must equal the one in the path exactly (the API answers 400
 * otherwise), so it is sent as stored — a code cannot be renamed, only deleted and added again (ใบงาน C3 Q9).
 */
export function toUpdateSkuMapRequest(m: SkuMap): SkuMapRequest {
  return { customerSku: m.customerSku, finishedGoodId: m.finishedGoodId }
}

/** Route as the UI edits it: the shops in visiting order. */
export interface ConsignmentRouteInput {
  code: string
  name: string
  daysOfWeek: DayOfWeek[]
  /** Visiting order (index 0 = first stop) */
  customerIds: string[]
  isActive: boolean
}

/**
 * `stops` is the customer ids in visiting order (D-27: `Guid[]`, never `[{ customerId }]`); days go out as 1-7 in
 * Monday-first order. The code is trimmed and upper-cased as the UI always did (ใบงาน C3 Q2).
 */
export function toConsignmentRouteRequest(r: ConsignmentRouteInput): ConsignmentRouteRequest {
  return {
    code: r.code.trim().toUpperCase(),
    name: r.name.trim(),
    daysOfWeek: sortDays(r.daysOfWeek).map(toDayNumber),
    stops: [...r.customerIds],
    isActive: r.isActive,
  }
}

/** Route as every stop action / status toggle sends it back (the whole route is replaced by PUT). */
export function routeToInput(r: ConsignmentRoute): ConsignmentRouteInput {
  return {
    code: r.code,
    name: r.name,
    daysOfWeek: r.daysOfWeek,
    customerIds: [...r.stops].sort((a, b) => a.sequence - b.sequence).map((s) => s.customerId),
    isActive: r.isActive,
  }
}

/* ---------- list criteria -> query params ---------- */

/** all -> no filter */
export const toCustomerTypeParam = (value: CustomerType | 'all'): CustomerType | undefined => (value === 'all' ? undefined : value)
