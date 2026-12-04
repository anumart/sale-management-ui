/**
 * DTO <-> UI model conversion for the catalog feature (R2): the only place that knows the API's field shapes.
 * Incoming DTOs are parsed with the zod schemas in `@/api/validators` so `number | string` is coerced once and an
 * unknown `kind` / `status` fails loudly instead of leaking into the UI.
 */
import type { components } from '@/api/schema'
import {
  bomVersionDtoSchema,
  categoryDtoSchema,
  finishedGoodDtoSchema,
  materialFamilyDtoSchema,
  rawMaterialDtoSchema,
  supplierRawMaterialDtoSchema,
} from '@/api/validators'
import type { BomItem, BomVersion, Category, FinishedGood, MaterialFamily, RawMaterial } from '@/features/procurement/types'

type Schemas = components['schemas']
export type FamilyRequest = Schemas['FamilyRequest']
export type RawMaterialRequest = Schemas['RawMaterialRequest']
export type FinishedGoodRequest = Schemas['FinishedGoodRequest']
export type BomVersionRequest = Schemas['BomVersionRequest']
export type SupplierRawMaterialDto = Schemas['SupplierRawMaterialDto']

/** A page of UI models plus the API's paging numbers. */
export interface Page<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

/** null (API) -> undefined (UI optional field) */
const opt = <T>(value: T | null): T | undefined => (value === null ? undefined : value)

/** ''/whitespace/undefined (UI) -> null (API nullable field); other text is trimmed */
const nullText = (value?: string): string | null => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

const nullNumber = (value?: number): number | null => (value === undefined ? null : value)

/* ---------- DTO -> UI ---------- */

export function toCategory(dto: unknown): Category {
  const d = categoryDtoSchema.parse(dto)
  return { id: d.id, kind: d.kind, name: d.name, sortOrder: d.sortOrder, parentCategoryId: opt(d.parentCategoryId) }
}

export function toMaterialFamily(dto: unknown): MaterialFamily {
  const d = materialFamilyDtoSchema.parse(dto)
  return { id: d.id, code: d.code, nameTh: d.nameTh, nameEn: opt(d.nameEn), categoryId: d.categoryId, color: opt(d.color), isActive: d.isActive }
}

export function toRawMaterial(dto: unknown): RawMaterial {
  const d = rawMaterialDtoSchema.parse(dto)
  return {
    id: d.id,
    sku: d.sku,
    familyId: opt(d.familyId),
    nameTh: d.nameTh,
    nameEn: opt(d.nameEn),
    customerName: opt(d.customerName),
    categoryId: d.categoryId,
    unit: d.unit,
    grade: opt(d.grade),
    size: opt(d.size),
    color: opt(d.color),
    description: opt(d.description),
    barcode: opt(d.barcode),
    reorderPoint: opt(d.reorderPoint),
    standardCost: opt(d.standardCost),
    isSellable: d.isSellable,
    sellPrice: opt(d.sellPrice),
    isActive: d.isActive,
    // Read-only: computed by the Inventory module (D-03 ข้อ 5), never sent back
    onHandQuantity: d.onHandQuantity,
  }
}

export function toFinishedGood(dto: unknown): FinishedGood {
  const d = finishedGoodDtoSchema.parse(dto)
  return {
    id: d.id,
    sku: d.sku,
    name: d.name,
    categoryId: d.categoryId,
    unit: d.unit,
    standardPrice: d.standardPrice,
    description: opt(d.description),
    imageUrl: opt(d.imageUrl),
    isActive: d.isActive,
  }
}

/** `effectiveFrom` stays a `YYYY-MM-DD` date string (OpenAPI `format: date`); display it with `formatDate`. */
export function toBomVersion(dto: unknown): BomVersion {
  const d = bomVersionDtoSchema.parse(dto)
  return {
    id: d.id,
    finishedGoodId: d.finishedGoodId,
    version: d.version,
    status: d.status,
    effectiveFrom: d.effectiveFrom,
    note: opt(d.note),
    createdAt: d.createdAt,
    items: d.items.map((i) => ({ rawMaterialId: i.rawMaterialId, quantityPerUnit: i.quantityPerUnit })),
  }
}

/** Supplier offers of a raw material. GET /raw-materials/{id}/suppliers is still a stub returning [] (D-22 pending). */
export function toSupplierOffer(dto: unknown) {
  return supplierRawMaterialDtoSchema.parse(dto)
}

export function toPage<T>(dto: { items: unknown[]; total: number | string; page: number | string; limit: number | string }, map: (item: unknown) => T): Page<T> {
  return { items: dto.items.map(map), total: Number(dto.total), page: Number(dto.page), limit: Number(dto.limit) }
}

/* ---------- UI -> request ---------- */

export type FamilyInput = Omit<MaterialFamily, 'id'>
export type RawMaterialInput = Omit<RawMaterial, 'id' | 'onHandQuantity'>
export type FinishedGoodInput = Omit<FinishedGood, 'id'>
export interface BomVersionInput {
  /** `YYYY-MM-DD` */
  effectiveFrom: string
  note?: string
  items: BomItem[]
}

export function toFamilyRequest(f: FamilyInput): FamilyRequest {
  return {
    code: f.code.trim(),
    nameTh: f.nameTh.trim(),
    nameEn: nullText(f.nameEn),
    categoryId: f.categoryId,
    color: nullText(f.color),
    isActive: f.isActive,
  }
}

/** `onHandQuantity` is not part of the request (stock comes from Inventory). */
export function toRawMaterialRequest(r: RawMaterialInput): RawMaterialRequest {
  return {
    sku: r.sku.trim(),
    familyId: r.familyId || null,
    nameTh: r.nameTh.trim(),
    nameEn: nullText(r.nameEn),
    customerName: nullText(r.customerName),
    categoryId: r.categoryId,
    unit: r.unit.trim(),
    grade: nullText(r.grade),
    size: nullText(r.size),
    color: nullText(r.color),
    description: nullText(r.description),
    barcode: nullText(r.barcode),
    reorderPoint: nullNumber(r.reorderPoint),
    standardCost: nullNumber(r.standardCost),
    isSellable: r.isSellable,
    sellPrice: r.isSellable ? nullNumber(r.sellPrice) : null,
    isActive: r.isActive,
  }
}

export function toFinishedGoodRequest(f: FinishedGoodInput): FinishedGoodRequest {
  return {
    sku: f.sku.trim(),
    name: f.name.trim(),
    categoryId: f.categoryId,
    unit: f.unit.trim(),
    standardPrice: f.standardPrice,
    description: nullText(f.description),
    imageUrl: nullText(f.imageUrl),
    isActive: f.isActive,
  }
}

export function toBomVersionRequest(v: BomVersionInput): BomVersionRequest {
  return {
    effectiveFrom: v.effectiveFrom,
    note: nullText(v.note),
    items: v.items.map((i) => ({ rawMaterialId: i.rawMaterialId, quantityPerUnit: i.quantityPerUnit })),
  }
}

/* ---------- list criteria -> query params ---------- */

export type ActiveFilter = 'all' | 'active' | 'inactive'
export type YesNoFilter = 'all' | 'yes' | 'no'

/** all -> no filter · active -> isActive=true · inactive -> isActive=false */
export const toIsActiveParam = (value: ActiveFilter): boolean | undefined => (value === 'all' ? undefined : value === 'active')

export const toYesNoParam = (value: YesNoFilter): boolean | undefined => (value === 'all' ? undefined : value === 'yes')

/** Blank text / '' selection -> omit the parameter */
export const toOptionalParam = (value: string): string | undefined => value.trim() || undefined

/* ---------- validation errors ---------- */

/**
 * The API names validation fields after its C# properties (`CategoryId`, `Items[0].QuantityPerUnit`);
 * the forms use camelCase keys. Lower-cases the first letter of the top-level name and drops any index/sub-path.
 */
export function toFormFieldErrors(fieldErrors: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [field, message] of Object.entries(fieldErrors)) {
    const top = field.split(/[.[]/)[0]
    if (!top) continue
    const key = top.charAt(0).toLowerCase() + top.slice(1)
    if (!(key in result)) result[key] = message
  }
  return result
}
