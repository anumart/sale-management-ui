/**
 * DTO <-> UI model conversion for suppliers, pickup points (supplier routes) and supplier offers (R2, ใบงาน C2).
 * Incoming DTOs are parsed with the zod schemas in `@/api/validators`: decimals that arrive as strings are coerced once,
 * an unknown `supplierType` or a supplier missing its type-specific fields fails loudly (Q7).
 */
import type { components } from '@/api/schema'
import { supplierDetailDtoSchema, supplierDtoSchema, supplierRawMaterialDtoSchema, supplierRouteDtoSchema } from '@/api/validators'
import type { Supplier, SupplierRawMaterial, SupplierRoute, SupplierType } from './types'
import { individualDisplayName } from './utils'

type Schemas = components['schemas']
export type SupplierRequest = Schemas['SupplierRequest']
export type RouteRequest = Schemas['RouteRequest']
export type SupplierRawMaterialRequest = Schemas['SupplierRawMaterialRequest']

/** null (API) -> undefined (UI optional field) */
const opt = <T>(value: T | null): T | undefined => (value === null ? undefined : value)

/** ''/whitespace/undefined (UI) -> null (API nullable field); other text is trimmed */
const nullText = (value?: string): string | null => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

const nullNumber = (value?: number): number | null => (value === undefined ? null : value)

/* ---------- DTO -> UI ---------- */

type ParsedSupplier = ReturnType<typeof supplierDtoSchema.parse>

function fromSupplierFields(d: ParsedSupplier): Supplier {
  const base = {
    id: d.id,
    // Composed by the server (Supplier.DisplayName) in the same format as individualDisplayName; shown as is
    name: d.name,
    phone: d.phone,
    email: opt(d.email),
    contactPerson: d.contactPerson,
    address: d.address,
    taxId: opt(d.taxId),
    isActive: d.isActive,
    createdAt: d.createdAt,
  }
  // The schema refinement guarantees the type-specific fields are present
  return d.supplierType === 'individual'
    ? { ...base, supplierType: 'individual', title: opt(d.title), firstName: d.firstName ?? '', lastName: d.lastName ?? '' }
    : { ...base, supplierType: 'company', companyName: d.companyName ?? '', branchCode: d.branchCode ?? '' }
}

export function toSupplier(dto: unknown): Supplier {
  return fromSupplierFields(supplierDtoSchema.parse(dto))
}

export function toSupplierRoute(dto: unknown): SupplierRoute {
  const d = supplierRouteDtoSchema.parse(dto)
  return {
    id: d.id,
    supplierId: d.supplierId,
    routeCode: d.routeCode,
    routeName: d.routeName,
    addressLine: d.addressLine,
    subdistrict: d.subdistrict,
    district: d.district,
    province: d.province,
    postalCode: d.postalCode,
    // Composed by the server from the parts (master-reconciliation ข้อ 6); never rebuilt in the UI
    address: d.address,
    latitude: opt(d.latitude),
    longitude: opt(d.longitude),
    mapUrl: opt(d.mapUrl),
    directions: opt(d.directions),
    contactPerson: d.contactPerson,
    phone: d.phone,
    operatingHours: opt(d.operatingHours),
    isActive: d.isActive,
    createdAt: d.createdAt,
  }
}

export function toSupplierOffer(dto: unknown): SupplierRawMaterial {
  const d = supplierRawMaterialDtoSchema.parse(dto)
  return {
    supplierId: d.supplierId,
    rawMaterialId: d.rawMaterialId,
    supplierUnit: d.supplierUnit,
    unitsPerSupplierUnit: d.unitsPerSupplierUnit,
    pricePerSupplierUnit: d.pricePerSupplierUnit,
  }
}

/** GET /suppliers/{id}: the supplier with its pickup points and offers. */
export interface SupplierDetail {
  supplier: Supplier
  routes: SupplierRoute[]
  offers: SupplierRawMaterial[]
}

export function toSupplierDetail(dto: unknown): SupplierDetail {
  const d = supplierDetailDtoSchema.parse(dto)
  return { supplier: fromSupplierFields(d), routes: d.routes.map(toSupplierRoute), offers: d.rawMaterials.map(toSupplierOffer) }
}

/* ---------- UI -> request ---------- */

interface SupplierInputBase {
  phone: string
  email?: string
  /** Company contact person; ignored for an individual (the person themself, see toSupplierRequest) */
  contactPerson: string
  /** Free text (not composed from parts) */
  address: string
  taxId?: string
  isActive: boolean
}

export type SupplierInput =
  | (SupplierInputBase & { supplierType: 'individual'; title?: string; firstName: string; lastName: string })
  | (SupplierInputBase & { supplierType: 'company'; companyName: string; branchCode: string })

/**
 * Every SupplierRequest key is sent (the schema makes them required-but-nullable, ใบงาน C2 Q10 ก); the fields of the
 * other type are null. `name`, `id` and `createdAt` are server-side.
 */
export function toSupplierRequest(s: SupplierInput): SupplierRequest {
  const common = { phone: s.phone.trim(), email: nullText(s.email), address: s.address.trim(), taxId: nullText(s.taxId), isActive: s.isActive }
  if (s.supplierType === 'individual') {
    const firstName = s.firstName.trim()
    const lastName = s.lastName.trim()
    const title = nullText(s.title)
    return {
      supplierType: 'individual',
      title,
      firstName,
      lastName,
      companyName: null,
      branchCode: null,
      // An individual is their own contact person (same as before the API)
      contactPerson: individualDisplayName(title ?? undefined, firstName, lastName),
      ...common,
    }
  }
  return {
    supplierType: 'company',
    title: null,
    firstName: null,
    lastName: null,
    companyName: s.companyName.trim(),
    branchCode: s.branchCode.trim(),
    contactPerson: s.contactPerson.trim(),
    ...common,
  }
}

/** Supplier as the edit form / status toggle sends it back. */
export function supplierToInput(s: Supplier): SupplierInput {
  const base = { phone: s.phone, email: s.email, contactPerson: s.contactPerson, address: s.address, taxId: s.taxId, isActive: s.isActive }
  return s.supplierType === 'individual'
    ? { ...base, supplierType: 'individual', title: s.title, firstName: s.firstName, lastName: s.lastName }
    : { ...base, supplierType: 'company', companyName: s.companyName, branchCode: s.branchCode }
}

/** The address parts only: the server composes `address` (ใบงาน C2 ข้อ 4). */
export type RouteInput = Omit<SupplierRoute, 'id' | 'address' | 'createdAt'>

export function toRouteRequest(r: RouteInput): RouteRequest {
  return {
    supplierId: r.supplierId,
    routeCode: r.routeCode.trim(),
    routeName: r.routeName.trim(),
    addressLine: r.addressLine.trim(),
    subdistrict: r.subdistrict.trim(),
    district: r.district.trim(),
    province: r.province.trim(),
    postalCode: r.postalCode.trim(),
    latitude: nullNumber(r.latitude),
    longitude: nullNumber(r.longitude),
    mapUrl: nullText(r.mapUrl),
    directions: nullText(r.directions),
    contactPerson: r.contactPerson.trim(),
    phone: r.phone.trim(),
    operatingHours: nullText(r.operatingHours),
    isActive: r.isActive,
  }
}

/** Pickup point as the status toggle sends it back (same supplier, ใบงาน C2 Q10 ค). */
export function routeToInput(r: SupplierRoute): RouteInput {
  return {
    supplierId: r.supplierId,
    routeCode: r.routeCode,
    routeName: r.routeName,
    addressLine: r.addressLine,
    subdistrict: r.subdistrict,
    district: r.district,
    province: r.province,
    postalCode: r.postalCode,
    latitude: r.latitude,
    longitude: r.longitude,
    mapUrl: r.mapUrl,
    directions: r.directions,
    contactPerson: r.contactPerson,
    phone: r.phone,
    operatingHours: r.operatingHours,
    isActive: r.isActive,
  }
}

export type OfferInput = Omit<SupplierRawMaterial, 'supplierId'>

export function toSupplierRawMaterialRequest(o: OfferInput): SupplierRawMaterialRequest {
  return {
    rawMaterialId: o.rawMaterialId,
    supplierUnit: o.supplierUnit.trim(),
    unitsPerSupplierUnit: o.unitsPerSupplierUnit,
    pricePerSupplierUnit: o.pricePerSupplierUnit,
  }
}

/* ---------- list criteria -> query params ---------- */

/** all -> no filter */
export const toSupplierTypeParam = (value: SupplierType | 'all'): SupplierType | undefined => (value === 'all' ? undefined : value)
