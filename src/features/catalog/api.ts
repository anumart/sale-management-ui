import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import type { components } from '@/api/schema'
import type { BomVersion, Category, CategoryKind, FinishedGood, MaterialFamily, RawMaterial } from '@/features/procurement/types'
import { http } from '@/lib/http'
import {
  toBomVersion,
  toBomVersionRequest,
  toCategory,
  toFamilyRequest,
  toFinishedGood,
  toFinishedGoodRequest,
  toMaterialFamily,
  toPage,
  toRawMaterial,
  toRawMaterialRequest,
  toSupplierOffer,
  type BomVersionInput,
  type FamilyInput,
  type FinishedGoodInput,
  type Page,
  type RawMaterialInput,
} from './mappers'

type Schemas = components['schemas']

/** API maximum page size (PageRequest.MaxLimit); used when a picker or aggregate needs every row. */
const MAX_LIMIT = 200

export interface FamilyListParams {
  search?: string
  categoryId?: string
  isActive?: boolean
  page: number
  limit: number
}

export interface RawMaterialListParams {
  search?: string
  categoryId?: string
  familyId?: string
  isActive?: boolean
  isSellable?: boolean
  page: number
  limit: number
}

export interface FinishedGoodListParams {
  search?: string
  categoryId?: string
  isActive?: boolean
  page: number
  limit: number
}

/** Hierarchical keys (R6): every catalog key starts with ['catalog'] so mutations invalidate only this feature. */
export const catalogKeys = {
  all: ['catalog'] as const,
  categories: () => [...catalogKeys.all, 'categories'] as const,
  families: () => [...catalogKeys.all, 'families'] as const,
  familyList: (params: FamilyListParams) => [...catalogKeys.families(), 'list', params] as const,
  familyAll: () => [...catalogKeys.families(), 'all'] as const,
  rawMaterials: () => [...catalogKeys.all, 'rawMaterials'] as const,
  rawMaterialList: (params: RawMaterialListParams) => [...catalogKeys.rawMaterials(), 'list', params] as const,
  rawMaterialAll: () => [...catalogKeys.rawMaterials(), 'all'] as const,
  rawMaterialDetail: (id: string) => [...catalogKeys.rawMaterials(), 'detail', id] as const,
  rawMaterialSuppliers: (id: string) => [...catalogKeys.rawMaterials(), 'suppliers', id] as const,
  finishedGoods: () => [...catalogKeys.all, 'finishedGoods'] as const,
  finishedGoodList: (params: FinishedGoodListParams) => [...catalogKeys.finishedGoods(), 'list', params] as const,
  finishedGoodDetail: (id: string) => [...catalogKeys.finishedGoods(), 'detail', id] as const,
  bom: () => [...catalogKeys.all, 'bom'] as const,
  bomVersions: (finishedGoodId: string) => [...catalogKeys.bom(), finishedGoodId] as const,
}

/** Loads every page of a paged list at the API maximum page size. */
export async function fetchAllPages<T>(fetchPage: (page: number, limit: number) => Promise<Page<T>>): Promise<T[]> {
  const first = await fetchPage(1, MAX_LIMIT)
  const items = [...first.items]
  let page = 2
  while (items.length < first.total) {
    const next = await fetchPage(page, MAX_LIMIT)
    if (next.items.length === 0) break
    items.push(...next.items)
    page += 1
  }
  return items
}

export const catalogApi = {
  categories: (kind?: CategoryKind): Promise<Category[]> =>
    http.get<Schemas['CategoryDto'][]>('/categories', { params: { kind } }).then((r) => r.data.map(toCategory)),

  listFamilies: (params: FamilyListParams): Promise<Page<MaterialFamily>> =>
    http.get<Schemas['PagedResultOfMaterialFamilyDto']>('/material-families', { params }).then((r) => toPage(r.data, toMaterialFamily)),
  listAllFamilies: () => fetchAllPages((page, limit) => catalogApi.listFamilies({ page, limit })),
  createFamily: (input: FamilyInput) =>
    http.post<Schemas['MaterialFamilyDto']>('/material-families', toFamilyRequest(input)).then((r) => toMaterialFamily(r.data)),
  updateFamily: (id: string, input: FamilyInput) =>
    http.put<Schemas['MaterialFamilyDto']>(`/material-families/${id}`, toFamilyRequest(input)).then((r) => toMaterialFamily(r.data)),
  deleteFamily: (id: string) => http.delete(`/material-families/${id}`).then(() => undefined),

  listRawMaterials: (params: RawMaterialListParams): Promise<Page<RawMaterial>> =>
    http.get<Schemas['PagedResultOfRawMaterialDto']>('/raw-materials', { params }).then((r) => toPage(r.data, toRawMaterial)),
  listAllRawMaterials: () => fetchAllPages((page, limit) => catalogApi.listRawMaterials({ page, limit })),
  getRawMaterial: (id: string) => http.get<Schemas['RawMaterialDto']>(`/raw-materials/${id}`).then((r) => toRawMaterial(r.data)),
  createRawMaterial: (input: RawMaterialInput) =>
    http.post<Schemas['RawMaterialDto']>('/raw-materials', toRawMaterialRequest(input)).then((r) => toRawMaterial(r.data)),
  updateRawMaterial: (id: string, input: RawMaterialInput) =>
    http.put<Schemas['RawMaterialDto']>(`/raw-materials/${id}`, toRawMaterialRequest(input)).then((r) => toRawMaterial(r.data)),
  deleteRawMaterial: (id: string) => http.delete(`/raw-materials/${id}`).then(() => undefined),
  /** Stub on the API side: always [] until D-22's supplier work lands. An empty list does NOT mean "no supplier". */
  rawMaterialSuppliers: (id: string) =>
    http.get<Schemas['SupplierRawMaterialDto'][]>(`/raw-materials/${id}/suppliers`).then((r) => r.data.map(toSupplierOffer)),
  /** BOM versions that use this raw material (reference rows, not full recipes). */
  rawMaterialBomRefs: (id: string) => http.get<Schemas['BomRefDto'][]>(`/raw-materials/${id}/bill-of-material`).then((r) => r.data),

  listFinishedGoods: (params: FinishedGoodListParams): Promise<Page<FinishedGood>> =>
    http.get<Schemas['PagedResultOfFinishedGoodDto']>('/finished-goods', { params }).then((r) => toPage(r.data, toFinishedGood)),
  getFinishedGood: (id: string) => http.get<Schemas['FinishedGoodDto']>(`/finished-goods/${id}`).then((r) => toFinishedGood(r.data)),
  createFinishedGood: (input: FinishedGoodInput) =>
    http.post<Schemas['FinishedGoodDto']>('/finished-goods', toFinishedGoodRequest(input)).then((r) => toFinishedGood(r.data)),
  updateFinishedGood: (id: string, input: FinishedGoodInput) =>
    http.put<Schemas['FinishedGoodDto']>(`/finished-goods/${id}`, toFinishedGoodRequest(input)).then((r) => toFinishedGood(r.data)),
  deleteFinishedGood: (id: string) => http.delete(`/finished-goods/${id}`).then(() => undefined),

  listBomVersions: (finishedGoodId: string): Promise<BomVersion[]> =>
    http.get<Schemas['BomVersionDto'][]>(`/finished-goods/${finishedGoodId}/bom-versions`).then((r) => r.data.map(toBomVersion)),
  createBomVersion: (finishedGoodId: string, input: BomVersionInput) =>
    http.post<Schemas['BomVersionDto']>(`/finished-goods/${finishedGoodId}/bom-versions`, toBomVersionRequest(input)).then((r) => toBomVersion(r.data)),
  updateBomVersion: (id: string, input: BomVersionInput) =>
    http.put<Schemas['BomVersionDto']>(`/bom-versions/${id}`, toBomVersionRequest(input)).then((r) => toBomVersion(r.data)),
  deleteBomVersion: (id: string) => http.delete(`/bom-versions/${id}`).then(() => undefined),
  /** Draft -> active; the product's previous active version is archived. `effectiveFrom` is left unchanged. */
  activateBomVersion: (id: string) => http.post<Schemas['BomVersionDto']>(`/bom-versions/${id}/activate`).then((r) => toBomVersion(r.data)),
}

/* ---------- Queries ---------- */

const LOOKUP_STALE_MS = 60_000

/** Every category (both kinds, not paged on the API); callers pick a kind with `categoryOptions`. */
export const useCategories = () =>
  useQuery({ queryKey: catalogKeys.categories(), queryFn: () => catalogApi.categories(), staleTime: 5 * 60_000 })

export const useFamilyList = (params: FamilyListParams) =>
  useQuery({ queryKey: catalogKeys.familyList(params), queryFn: () => catalogApi.listFamilies(params), placeholderData: keepPreviousData })

/** Every family — for pickers and name lookups. */
export const useAllFamilies = () => useQuery({ queryKey: catalogKeys.familyAll(), queryFn: catalogApi.listAllFamilies, staleTime: LOOKUP_STALE_MS })

export const useRawMaterialList = (params: RawMaterialListParams) =>
  useQuery({ queryKey: catalogKeys.rawMaterialList(params), queryFn: () => catalogApi.listRawMaterials(params), placeholderData: keepPreviousData })

/** Every raw material — for the BOM editor picker, recipe names and family aggregates (fetched 200 per request). */
export const useAllRawMaterials = () =>
  useQuery({ queryKey: catalogKeys.rawMaterialAll(), queryFn: catalogApi.listAllRawMaterials, staleTime: LOOKUP_STALE_MS })

/** Always [] for now (API stub, D-22) — do not read an empty result as "no supplier sells this". */
export const useRawMaterialSuppliers = (id: string) =>
  useQuery({ queryKey: catalogKeys.rawMaterialSuppliers(id), queryFn: () => catalogApi.rawMaterialSuppliers(id) })

export const useFinishedGoodList = (params: FinishedGoodListParams) =>
  useQuery({ queryKey: catalogKeys.finishedGoodList(params), queryFn: () => catalogApi.listFinishedGoods(params), placeholderData: keepPreviousData })

export const useFinishedGood = (id: string) => useQuery({ queryKey: catalogKeys.finishedGoodDetail(id), queryFn: () => catalogApi.getFinishedGood(id) })

export const useBomVersions = (finishedGoodId: string) =>
  useQuery({ queryKey: catalogKeys.bomVersions(finishedGoodId), queryFn: () => catalogApi.listBomVersions(finishedGoodId) })

/** BOM versions for each product on the current list page (at most one page of requests). */
export const useBomVersionsFor = (finishedGoodIds: string[]) =>
  useQueries({
    queries: finishedGoodIds.map((id) => ({ queryKey: catalogKeys.bomVersions(id), queryFn: () => catalogApi.listBomVersions(id) })),
  })

/* ---------- Mutations (invalidate only catalog keys, R6; no optimistic updates, R7) ---------- */

function useCatalogMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => qc.invalidateQueries({ queryKey: catalogKeys.all }) })
}

export const useCreateFamily = () => useCatalogMutation(catalogApi.createFamily)
export const useUpdateFamily = () => useCatalogMutation(({ id, input }: { id: string; input: FamilyInput }) => catalogApi.updateFamily(id, input))
export const useDeleteFamily = () => useCatalogMutation(catalogApi.deleteFamily)

export const useCreateRawMaterial = () => useCatalogMutation(catalogApi.createRawMaterial)
export const useUpdateRawMaterial = () => useCatalogMutation(({ id, input }: { id: string; input: RawMaterialInput }) => catalogApi.updateRawMaterial(id, input))
export const useDeleteRawMaterial = () => useCatalogMutation(catalogApi.deleteRawMaterial)

export const useCreateFinishedGood = () => useCatalogMutation(catalogApi.createFinishedGood)
export const useUpdateFinishedGood = () => useCatalogMutation(({ id, input }: { id: string; input: FinishedGoodInput }) => catalogApi.updateFinishedGood(id, input))
export const useDeleteFinishedGood = () => useCatalogMutation(catalogApi.deleteFinishedGood)

export const useCreateBomVersion = () =>
  useCatalogMutation(({ finishedGoodId, input }: { finishedGoodId: string; input: BomVersionInput }) => catalogApi.createBomVersion(finishedGoodId, input))
export const useUpdateBomVersion = () => useCatalogMutation(({ id, input }: { id: string; input: BomVersionInput }) => catalogApi.updateBomVersion(id, input))
export const useDeleteBomVersion = () => useCatalogMutation(catalogApi.deleteBomVersion)
export const useActivateBomVersion = () => useCatalogMutation(catalogApi.activateBomVersion)
