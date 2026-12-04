import { z } from 'zod'
import type { components } from './schema'

type UserDto = components['schemas']['UserDto']
type MeResponse = components['schemas']['MeResponse']
type LoginResponse = components['schemas']['LoginResponse']
type PagedResultOfUserDto = components['schemas']['PagedResultOfUserDto']
type CategoryDto = components['schemas']['CategoryDto']
type MaterialFamilyDto = components['schemas']['MaterialFamilyDto']
type PagedResultOfMaterialFamilyDto = components['schemas']['PagedResultOfMaterialFamilyDto']
type RawMaterialDto = components['schemas']['RawMaterialDto']
type PagedResultOfRawMaterialDto = components['schemas']['PagedResultOfRawMaterialDto']
type FinishedGoodDto = components['schemas']['FinishedGoodDto']
type PagedResultOfFinishedGoodDto = components['schemas']['PagedResultOfFinishedGoodDto']
type BomVersionDto = components['schemas']['BomVersionDto']
type BomRefDto = components['schemas']['BomRefDto']
type SupplierRawMaterialDto = components['schemas']['SupplierRawMaterialDto']
type SupplierDto = components['schemas']['SupplierDto']
type SupplierDetailDto = components['schemas']['SupplierDetailDto']
type PagedResultOfSupplierDto = components['schemas']['PagedResultOfSupplierDto']
type SupplierRouteDto = components['schemas']['SupplierRouteDto']
type SupplierRouteDetailDto = components['schemas']['SupplierRouteDetailDto']
type CustomerDto = components['schemas']['CustomerDto']
type PagedResultOfCustomerDto = components['schemas']['PagedResultOfCustomerDto']
type SkuMapDto = components['schemas']['SkuMapDto']
type ConsignmentRouteDto = components['schemas']['ConsignmentRouteDto']
type PagedResultOfConsignmentRouteDto = components['schemas']['PagedResultOfConsignmentRouteDto']
type VehicleDto = components['schemas']['VehicleDto']
type PagedResultOfVehicleDto = components['schemas']['PagedResultOfVehicleDto']
type VehicleRouteStopDto = components['schemas']['VehicleRouteStopDto']
type VehicleRouteDto = components['schemas']['VehicleRouteDto']
type PagedResultOfVehicleRouteDto = components['schemas']['PagedResultOfVehicleRouteDto']
type ProductionLineDto = components['schemas']['ProductionLineDto']
type PagedResultOfProductionLineDto = components['schemas']['PagedResultOfProductionLineDto']

/** User DTO schema aligned with src/api/openapi.json (id uses z.string() for mock seed compatibility). */
export const userDtoSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  role: z.string(),
  status: z.string(),
  lockedUntil: z.string().nullable(),
  mustChangePassword: z.boolean(),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
  lineUserId: z.string().nullable(),
  lineDisplayName: z.string().nullable(),
  linePictureUrl: z.string().nullable(),
})

export const meResponseSchema = userDtoSchema.extend({
  permissions: z.array(z.string()),
})

export const loginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: userDtoSchema,
  mustChangePassword: z.boolean(),
})

/** Paged user list schema; total/page/limit use z.coerce.number().int() per OpenAPI int|string contract. */
export const pagedUsersResponseSchema = z.object({
  items: z.array(userDtoSchema),
  total: z.coerce.number().int(),
  page: z.coerce.number().int(),
  limit: z.coerce.number().int(),
})

/* ---------- Catalog (API.md §2) ---------- */

// OpenAPI numbers are `number | string` (int/decimal may arrive as strings); coerce once here.
const decimal = z.coerce.number()
const int32 = z.coerce.number().int()
/** `YYYY-MM-DD` (OpenAPI `format: date`) */
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** Paged list envelope `{ items, total, page, limit }` (R23). */
const paged = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    total: int32,
    page: int32,
    limit: int32,
  })

/** id uses z.string() (not uuid) so the mock seed ids (`rm-rose`, `fg-rose`) still validate until the master-data cutover (D-01). */
export const categoryDtoSchema = z.object({
  id: z.string(),
  kind: z.enum(['raw_material', 'finished_good']),
  name: z.string(),
  sortOrder: int32,
  parentCategoryId: z.string().nullable(),
})
export const categoryListSchema = z.array(categoryDtoSchema)

export const materialFamilyDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  nameTh: z.string(),
  nameEn: z.string().nullable(),
  categoryId: z.string(),
  color: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
})
export const pagedMaterialFamiliesSchema = paged(materialFamilyDtoSchema)

export const rawMaterialDtoSchema = z.object({
  id: z.string(),
  sku: z.string(),
  familyId: z.string().nullable(),
  nameTh: z.string(),
  nameEn: z.string().nullable(),
  customerName: z.string().nullable(),
  categoryId: z.string(),
  unit: z.string(),
  grade: z.string().nullable(),
  size: z.string().nullable(),
  color: z.string().nullable(),
  description: z.string().nullable(),
  barcode: z.string().nullable(),
  reorderPoint: decimal.nullable(),
  standardCost: decimal.nullable(),
  isSellable: z.boolean(),
  sellPrice: decimal.nullable(),
  onHandQuantity: decimal,
  isActive: z.boolean(),
  createdAt: z.string(),
})
export const pagedRawMaterialsSchema = paged(rawMaterialDtoSchema)

export const finishedGoodDtoSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  categoryId: z.string(),
  unit: z.string(),
  standardPrice: decimal,
  description: z.string().nullable(),
  imageUrl: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
})
export const pagedFinishedGoodsSchema = paged(finishedGoodDtoSchema)

export const bomItemDtoSchema = z.object({
  rawMaterialId: z.string(),
  quantityPerUnit: decimal,
})

export const bomVersionDtoSchema = z.object({
  id: z.string(),
  finishedGoodId: z.string(),
  version: int32,
  status: z.enum(['draft', 'active', 'archived']),
  effectiveFrom: dateOnly,
  note: z.string().nullable(),
  createdAt: z.string(),
  items: z.array(bomItemDtoSchema),
})
export const bomVersionListSchema = z.array(bomVersionDtoSchema)

export const bomRefDtoSchema = z.object({
  bomVersionId: z.string(),
  version: int32,
  status: z.enum(['draft', 'active', 'archived']),
  finishedGoodId: z.string(),
  sku: z.string(),
  name: z.string(),
  quantityPerUnit: decimal,
})
export const bomRefListSchema = z.array(bomRefDtoSchema)

export const supplierRawMaterialDtoSchema = z.object({
  supplierId: z.string(),
  rawMaterialId: z.string(),
  supplierUnit: z.string(),
  unitsPerSupplierUnit: decimal,
  pricePerSupplierUnit: decimal,
})
export const supplierRawMaterialListSchema = z.array(supplierRawMaterialDtoSchema)

/* ---------- Suppliers (API.md §4, ใบงาน C2) ---------- */

const supplierFields = {
  id: z.string(),
  supplierType: z.enum(['individual', 'company']),
  name: z.string(),
  title: z.string().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  companyName: z.string().nullable(),
  branchCode: z.string().nullable(),
  taxId: z.string().nullable(),
  contactPerson: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  address: z.string(),
  isActive: z.boolean(),
  createdAt: z.string(),
}

type SupplierTypeFields = Pick<SupplierDto, 'firstName' | 'lastName' | 'companyName' | 'branchCode'> & { supplierType: 'individual' | 'company' }

/**
 * The schema lets every type-specific field be null; the UI model needs first/last name for an individual and
 * company name/branch code for a company (ใบงาน C2 Q7). Missing ones fail loudly instead of showing blanks.
 */
function requireTypeFields(dto: SupplierTypeFields, ctx: z.RefinementCtx) {
  const required = dto.supplierType === 'individual' ? (['firstName', 'lastName'] as const) : (['companyName', 'branchCode'] as const)
  for (const key of required) {
    if (dto[key] === null) ctx.addIssue({ code: 'custom', path: [key], message: `${key} is required for supplierType ${dto.supplierType}` })
  }
}

/** id uses z.string() (not uuid) so the mock seed ids (`sup-chatuchak`, `sr-1`) still validate until the master-data cutover (D-01). */
export const supplierDtoSchema = z.object(supplierFields).superRefine(requireTypeFields)
export const pagedSuppliersSchema = paged(supplierDtoSchema)

const supplierRouteFields = {
  id: z.string(),
  supplierId: z.string(),
  routeCode: z.string(),
  routeName: z.string(),
  addressLine: z.string(),
  subdistrict: z.string(),
  district: z.string(),
  province: z.string(),
  postalCode: z.string(),
  address: z.string(),
  latitude: decimal.nullable(),
  longitude: decimal.nullable(),
  mapUrl: z.string().nullable(),
  directions: z.string().nullable(),
  contactPerson: z.string(),
  phone: z.string(),
  operatingHours: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
}
export const supplierRouteDtoSchema = z.object(supplierRouteFields)
export const supplierRouteListSchema = z.array(supplierRouteDtoSchema)
export const supplierRouteDetailDtoSchema = z.object({ ...supplierRouteFields, rawMaterials: supplierRawMaterialListSchema })

export const supplierDetailDtoSchema = z
  .object({ ...supplierFields, routes: supplierRouteListSchema, rawMaterials: supplierRawMaterialListSchema })
  .superRefine(requireTypeFields)

/* ---------- Sales master data (API.md §8.1/§10, ใบงาน C3) ---------- */

export const skuMapDtoSchema = z.object({
  customerSku: z.string(),
  finishedGoodId: z.string(),
})
export const skuMapListSchema = z.array(skuMapDtoSchema)

/** `skuMap` is null in list / create / update responses; only GET /customers/{id} fills it. */
export const importProfileDtoSchema = z.object({
  senderEmail: z.string(),
  fileType: z.enum(['xlsx', 'csv', 'pdf']),
  headerRow: int32,
  productColumn: z.string(),
  quantityColumn: z.string(),
  deliveryDateCell: z.string(),
  skuMap: skuMapListSchema.nullable(),
})

/** id uses z.string() (not uuid) so the mock seed ids (`cus-tops-chidlom`, `cr-1`) still validate until the master-data cutover (D-01). */
export const customerDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  nameEn: z.string().nullable(),
  type: z.enum(['direct', 'consignment']),
  chain: z.string().nullable(),
  gpPercent: decimal.nullable(),
  contactPerson: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  address: z.string(),
  addressEn: z.string().nullable(),
  country: z.string().nullable(),
  isActive: z.boolean(),
  importProfile: importProfileDtoSchema.nullable(),
  createdAt: z.string(),
})
export const pagedCustomersSchema = paged(customerDtoSchema)

export const consignmentRouteStopDtoSchema = z.object({
  id: z.string(),
  sequence: int32,
  customerId: z.string(),
})

/** daysOfWeek are 1-7 (1 = Monday, D-03). */
export const consignmentRouteDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  daysOfWeek: z.array(int32.min(1).max(7)),
  isActive: z.boolean(),
  createdAt: z.string(),
  stops: z.array(consignmentRouteStopDtoSchema),
})
export const pagedConsignmentRoutesSchema = paged(consignmentRouteDtoSchema)

/* ---------- Logistics master data (API.md §5.1/§5.2, ใบงาน C5) ---------- */

/** id uses z.string() (not uuid): the mock seed keeps `v-1` / `vr-1` / `st-1` until the master-data cutover (D-01). */
export const vehicleDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  licensePlate: z.string(),
  vehicleType: z.string(),
  capacityKg: decimal,
  isActive: z.boolean(),
  createdAt: z.string(),
})
export const pagedVehiclesSchema = paged(vehicleDtoSchema)

export const vehicleRouteStopDtoSchema = z.object({
  id: z.string(),
  sequence: int32,
  supplierRouteId: z.string(),
})
export const vehicleRouteStopListSchema = z.array(vehicleRouteStopDtoSchema)

/** runDays are 1-7 (1 = Monday, D-03); the stops come embedded in the route. */
export const vehicleRouteDtoSchema = z.object({
  id: z.string(),
  routeName: z.string(),
  routeDescription: z.string().nullable(),
  runDays: z.array(int32.min(1).max(7)),
  isActive: z.boolean(),
  createdAt: z.string(),
  stops: vehicleRouteStopListSchema,
})
export const pagedVehicleRoutesSchema = paged(vehicleRouteDtoSchema)

/* ---------- Production lines (API.md §15.1, ใบงาน C6) ---------- */

/** The three statuses the API stores (ProductionLineStatus); anything else fails loudly. `in_use` is set by the API when an order starts. */
export const productionLineStatusSchema = z.enum(['available', 'in_use', 'maintenance'])

/** id uses z.string() (not uuid): the mock seed keeps `line-a` until the master-data cutover (D-01). */
export const productionLineDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  capacityPerHour: decimal,
  status: productionLineStatusSchema,
  compatibleFinishedGoodIds: z.array(z.string()),
  createdAt: z.string(),
})
export const pagedProductionLinesSchema = paged(productionLineDtoSchema)

// Compile-time checks ensuring schema outputs match generated OpenAPI types
type AssertAssignable<T, U extends T> = [T, U]
type _SchemaContractChecks = [
  AssertAssignable<UserDto, z.output<typeof userDtoSchema>>,
  AssertAssignable<MeResponse, z.output<typeof meResponseSchema>>,
  AssertAssignable<LoginResponse, z.output<typeof loginResponseSchema>>,
  AssertAssignable<PagedResultOfUserDto, z.output<typeof pagedUsersResponseSchema>>,
  AssertAssignable<CategoryDto, z.output<typeof categoryDtoSchema>>,
  AssertAssignable<MaterialFamilyDto, z.output<typeof materialFamilyDtoSchema>>,
  AssertAssignable<PagedResultOfMaterialFamilyDto, z.output<typeof pagedMaterialFamiliesSchema>>,
  AssertAssignable<RawMaterialDto, z.output<typeof rawMaterialDtoSchema>>,
  AssertAssignable<PagedResultOfRawMaterialDto, z.output<typeof pagedRawMaterialsSchema>>,
  AssertAssignable<FinishedGoodDto, z.output<typeof finishedGoodDtoSchema>>,
  AssertAssignable<PagedResultOfFinishedGoodDto, z.output<typeof pagedFinishedGoodsSchema>>,
  AssertAssignable<BomVersionDto, z.output<typeof bomVersionDtoSchema>>,
  AssertAssignable<BomRefDto, z.output<typeof bomRefDtoSchema>>,
  AssertAssignable<SupplierRawMaterialDto, z.output<typeof supplierRawMaterialDtoSchema>>,
  AssertAssignable<SupplierDto, z.output<typeof supplierDtoSchema>>,
  AssertAssignable<PagedResultOfSupplierDto, z.output<typeof pagedSuppliersSchema>>,
  AssertAssignable<SupplierDetailDto, z.output<typeof supplierDetailDtoSchema>>,
  AssertAssignable<SupplierRouteDto, z.output<typeof supplierRouteDtoSchema>>,
  AssertAssignable<SupplierRouteDetailDto, z.output<typeof supplierRouteDetailDtoSchema>>,
  AssertAssignable<SkuMapDto, z.output<typeof skuMapDtoSchema>>,
  AssertAssignable<CustomerDto, z.output<typeof customerDtoSchema>>,
  AssertAssignable<PagedResultOfCustomerDto, z.output<typeof pagedCustomersSchema>>,
  AssertAssignable<ConsignmentRouteDto, z.output<typeof consignmentRouteDtoSchema>>,
  AssertAssignable<PagedResultOfConsignmentRouteDto, z.output<typeof pagedConsignmentRoutesSchema>>,
  AssertAssignable<VehicleDto, z.output<typeof vehicleDtoSchema>>,
  AssertAssignable<PagedResultOfVehicleDto, z.output<typeof pagedVehiclesSchema>>,
  AssertAssignable<VehicleRouteStopDto, z.output<typeof vehicleRouteStopDtoSchema>>,
  AssertAssignable<VehicleRouteDto, z.output<typeof vehicleRouteDtoSchema>>,
  AssertAssignable<PagedResultOfVehicleRouteDto, z.output<typeof pagedVehicleRoutesSchema>>,
  AssertAssignable<ProductionLineDto, z.output<typeof productionLineDtoSchema>>,
  AssertAssignable<PagedResultOfProductionLineDto, z.output<typeof pagedProductionLinesSchema>>,
]
export type SchemaContractChecks = _SchemaContractChecks

export interface ResponseValidatorEntry {
  method: string
  pattern: string
  schema: z.ZodType
}

/**
 * Registry mapping (HTTP method + path pattern) to its Zod response schema (R23).
 * Registered endpoints: /auth/login, /me, /users (list), catalog (categories, material families, raw materials, finished goods, BOM versions),
 * suppliers (suppliers, supplier routes, supplier raw materials), sales master data (customers, sku-maps, consignment routes),
 * logistics master data (vehicles, vehicle routes and their stops), production lines (incl. maintenance / end-maintenance).
 * The first match wins, so a literal segment (`/stops/reorder`) must come before the `:param` it would also match (`/stops/:stopId`).
 */
export const responseValidators: readonly ResponseValidatorEntry[] = [
  { method: 'POST', pattern: '/auth/login', schema: loginResponseSchema },
  { method: 'GET', pattern: '/me', schema: meResponseSchema },
  { method: 'GET', pattern: '/users', schema: pagedUsersResponseSchema },

  { method: 'GET', pattern: '/categories', schema: categoryListSchema },
  { method: 'GET', pattern: '/material-families', schema: pagedMaterialFamiliesSchema },
  { method: 'POST', pattern: '/material-families', schema: materialFamilyDtoSchema },
  { method: 'PUT', pattern: '/material-families/:id', schema: materialFamilyDtoSchema },
  { method: 'GET', pattern: '/raw-materials', schema: pagedRawMaterialsSchema },
  { method: 'POST', pattern: '/raw-materials', schema: rawMaterialDtoSchema },
  { method: 'GET', pattern: '/raw-materials/:id', schema: rawMaterialDtoSchema },
  { method: 'PUT', pattern: '/raw-materials/:id', schema: rawMaterialDtoSchema },
  { method: 'GET', pattern: '/raw-materials/:id/bill-of-material', schema: bomRefListSchema },
  { method: 'GET', pattern: '/raw-materials/:id/suppliers', schema: supplierRawMaterialListSchema },
  { method: 'GET', pattern: '/finished-goods', schema: pagedFinishedGoodsSchema },
  { method: 'POST', pattern: '/finished-goods', schema: finishedGoodDtoSchema },
  { method: 'GET', pattern: '/finished-goods/:id', schema: finishedGoodDtoSchema },
  { method: 'PUT', pattern: '/finished-goods/:id', schema: finishedGoodDtoSchema },
  { method: 'GET', pattern: '/finished-goods/:id/bom-versions', schema: bomVersionListSchema },
  { method: 'POST', pattern: '/finished-goods/:id/bom-versions', schema: bomVersionDtoSchema },
  { method: 'PUT', pattern: '/bom-versions/:id', schema: bomVersionDtoSchema },
  { method: 'POST', pattern: '/bom-versions/:id/activate', schema: bomVersionDtoSchema },

  { method: 'GET', pattern: '/suppliers', schema: pagedSuppliersSchema },
  { method: 'POST', pattern: '/suppliers', schema: supplierDtoSchema },
  { method: 'GET', pattern: '/suppliers/:id', schema: supplierDetailDtoSchema },
  { method: 'PUT', pattern: '/suppliers/:id', schema: supplierDtoSchema },
  { method: 'GET', pattern: '/suppliers/:id/routes', schema: supplierRouteListSchema },
  { method: 'GET', pattern: '/suppliers/:id/raw-materials', schema: supplierRawMaterialListSchema },
  { method: 'POST', pattern: '/suppliers/:id/raw-materials', schema: supplierRawMaterialDtoSchema },
  { method: 'PUT', pattern: '/suppliers/:id/raw-materials/:rawMaterialId', schema: supplierRawMaterialDtoSchema },
  { method: 'POST', pattern: '/supplier-routes', schema: supplierRouteDtoSchema },
  { method: 'GET', pattern: '/supplier-routes/:id', schema: supplierRouteDetailDtoSchema },
  { method: 'PUT', pattern: '/supplier-routes/:id', schema: supplierRouteDtoSchema },

  { method: 'GET', pattern: '/customers', schema: pagedCustomersSchema },
  { method: 'POST', pattern: '/customers', schema: customerDtoSchema },
  { method: 'GET', pattern: '/customers/:id', schema: customerDtoSchema },
  { method: 'PUT', pattern: '/customers/:id', schema: customerDtoSchema },
  { method: 'GET', pattern: '/customers/:id/sku-maps', schema: skuMapListSchema },
  { method: 'POST', pattern: '/customers/:id/sku-maps', schema: skuMapDtoSchema },
  { method: 'PUT', pattern: '/customers/:id/sku-maps/:customerSku', schema: skuMapDtoSchema },
  { method: 'GET', pattern: '/consignment-routes', schema: pagedConsignmentRoutesSchema },
  { method: 'POST', pattern: '/consignment-routes', schema: consignmentRouteDtoSchema },
  { method: 'GET', pattern: '/consignment-routes/:id', schema: consignmentRouteDtoSchema },
  { method: 'PUT', pattern: '/consignment-routes/:id', schema: consignmentRouteDtoSchema },

  { method: 'GET', pattern: '/vehicles', schema: pagedVehiclesSchema },
  { method: 'POST', pattern: '/vehicles', schema: vehicleDtoSchema },
  { method: 'GET', pattern: '/vehicles/:id', schema: vehicleDtoSchema },
  { method: 'PUT', pattern: '/vehicles/:id', schema: vehicleDtoSchema },
  { method: 'GET', pattern: '/vehicle-routes', schema: pagedVehicleRoutesSchema },
  { method: 'POST', pattern: '/vehicle-routes', schema: vehicleRouteDtoSchema },
  { method: 'GET', pattern: '/vehicle-routes/:routeId', schema: vehicleRouteDtoSchema },
  { method: 'PUT', pattern: '/vehicle-routes/:routeId', schema: vehicleRouteDtoSchema },
  { method: 'GET', pattern: '/vehicle-routes/:routeId/stops', schema: vehicleRouteStopListSchema },
  { method: 'POST', pattern: '/vehicle-routes/:routeId/stops', schema: vehicleRouteStopDtoSchema },
  // reorder answers the whole list: keep it before `/stops/:stopId` (which answers one stop)
  { method: 'PUT', pattern: '/vehicle-routes/:routeId/stops/reorder', schema: vehicleRouteStopListSchema },
  { method: 'PUT', pattern: '/vehicle-routes/:routeId/stops/:stopId', schema: vehicleRouteStopDtoSchema },

  // There is no GET /production-lines/{id} and no DELETE (API.md §15.1)
  { method: 'GET', pattern: '/production-lines', schema: pagedProductionLinesSchema },
  { method: 'POST', pattern: '/production-lines', schema: productionLineDtoSchema },
  { method: 'PUT', pattern: '/production-lines/:id', schema: productionLineDtoSchema },
  { method: 'POST', pattern: '/production-lines/:id/maintenance', schema: productionLineDtoSchema },
  { method: 'POST', pattern: '/production-lines/:id/end-maintenance', schema: productionLineDtoSchema },
]

/** Normalizes a request URL to a path like "/users" without origin, query string, or "/api" prefix. */
export function normalizeApiPath(url?: string): string {
  const raw = (url ?? '').split('?')[0].replace(/^https?:\/\/[^/]+/, '').replace(/^\/api(?=\/|$)/, '')
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : withSlash
}

function matchesPattern(pattern: string, path: string): boolean {
  const regex = new RegExp(`^${pattern.replace(/:(\w+)/g, '[^/]+')}$`)
  return regex.test(path)
}

export function findResponseValidator(method?: string, url?: string): ResponseValidatorEntry | undefined {
  const normalizedMethod = (method ?? 'GET').toUpperCase()
  const path = normalizeApiPath(url)
  return responseValidators.find((entry) => entry.method === normalizedMethod && matchesPattern(entry.pattern, path))
}

/**
 * Validates an API response against its registered schema in dev mode.
 * Logs path and failing field names via console.error without logging response bodies (R18) and never throws.
 */
export function validateApiResponse(method: string | undefined, url: string | undefined, data: unknown): void {
  try {
    const entry = findResponseValidator(method, url)
    if (!entry) return
    const result = entry.schema.safeParse(data)
    if (!result.success) {
      const path = normalizeApiPath(url)
      const issues = result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      console.error(`[API schema mismatch] ${entry.method} ${path}`, issues)
    }
  } catch (err) {
    console.error('[API schema validator error]', err instanceof Error ? err.message : 'unknown')
  }
}
