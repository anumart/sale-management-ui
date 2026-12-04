import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { components } from '@/api/schema'
import type { Page } from '@/features/catalog/mappers'
import { toPage } from '@/features/catalog/mappers'
import { http, toApiError } from '@/lib/http'
import { toast } from '@/stores/toastStore'
import {
  toRouteRequest,
  toSupplier,
  toSupplierDetail,
  toSupplierOffer,
  toSupplierRawMaterialRequest,
  toSupplierRequest,
  toSupplierRoute,
  type OfferInput,
  type RouteInput,
  type SupplierInput,
} from './mappers'
import type { Supplier, SupplierType } from './types'

type Schemas = components['schemas']

export interface SupplierListParams {
  search?: string
  supplierType?: SupplierType
  isActive?: boolean
  page: number
  limit: number
}

/**
 * Hierarchical keys (R6): every supplier key starts with ['suppliers'] so mutations invalidate only this part of
 * procurement. Plans / POs are still mock and not cached here.
 */
export const supplierKeys = {
  all: ['suppliers'] as const,
  lists: () => [...supplierKeys.all, 'list'] as const,
  list: (params: SupplierListParams) => [...supplierKeys.lists(), params] as const,
  details: () => [...supplierKeys.all, 'detail'] as const,
  detail: (id: string) => [...supplierKeys.details(), id] as const,
  routes: (id: string) => [...supplierKeys.all, 'routes', id] as const,
  offers: (id: string) => [...supplierKeys.all, 'offers', id] as const,
}

export const suppliersApi = {
  list: (params: SupplierListParams): Promise<Page<Supplier>> =>
    http.get<Schemas['PagedResultOfSupplierDto']>('/suppliers', { params }).then((r) => toPage(r.data, toSupplier)),
  /** The supplier with its pickup points and offers in one response. */
  get: (id: string) => http.get<Schemas['SupplierDetailDto']>(`/suppliers/${id}`).then((r) => toSupplierDetail(r.data)),
  create: (input: SupplierInput) => http.post<Schemas['SupplierDto']>('/suppliers', toSupplierRequest(input)).then((r) => toSupplier(r.data)),
  update: (id: string, input: SupplierInput) =>
    http.put<Schemas['SupplierDto']>(`/suppliers/${id}`, toSupplierRequest(input)).then((r) => toSupplier(r.data)),
  delete: (id: string) => http.delete(`/suppliers/${id}`).then(() => undefined),

  listRoutes: (supplierId: string) =>
    http.get<Schemas['SupplierRouteDto'][]>(`/suppliers/${supplierId}/routes`).then((r) => r.data.map(toSupplierRoute)),
  createRoute: (input: RouteInput) => http.post<Schemas['SupplierRouteDto']>('/supplier-routes', toRouteRequest(input)).then((r) => toSupplierRoute(r.data)),
  updateRoute: (id: string, input: RouteInput) =>
    http.put<Schemas['SupplierRouteDto']>(`/supplier-routes/${id}`, toRouteRequest(input)).then((r) => toSupplierRoute(r.data)),
  deleteRoute: (id: string) => http.delete(`/supplier-routes/${id}`).then(() => undefined),

  listOffers: (supplierId: string) =>
    http.get<Schemas['SupplierRawMaterialDto'][]>(`/suppliers/${supplierId}/raw-materials`).then((r) => r.data.map(toSupplierOffer)),
  createOffer: (supplierId: string, input: OfferInput) =>
    http.post<Schemas['SupplierRawMaterialDto']>(`/suppliers/${supplierId}/raw-materials`, toSupplierRawMaterialRequest(input)).then((r) => toSupplierOffer(r.data)),
  /** `rawMaterialId` in the body must equal the one in the path (the raw material of an offer cannot change). */
  updateOffer: (supplierId: string, input: OfferInput) =>
    http
      .put<Schemas['SupplierRawMaterialDto']>(`/suppliers/${supplierId}/raw-materials/${input.rawMaterialId}`, toSupplierRawMaterialRequest(input))
      .then((r) => toSupplierOffer(r.data)),
  deleteOffer: (supplierId: string, rawMaterialId: string) => http.delete(`/suppliers/${supplierId}/raw-materials/${rawMaterialId}`).then(() => undefined),
}

/* ---------- Queries ---------- */

export const useSupplierList = (params: SupplierListParams) =>
  useQuery({ queryKey: supplierKeys.list(params), queryFn: () => suppliersApi.list(params), placeholderData: keepPreviousData })

export const useSupplier = (id: string) => useQuery({ queryKey: supplierKeys.detail(id), queryFn: () => suppliersApi.get(id) })

/**
 * Details of each supplier on the current list page (at most one page of requests) — SupplierDto has no route /
 * offer counts or provinces yet (ใบงาน C2 Q3).
 */
export const useSupplierDetailsFor = (supplierIds: string[]) =>
  useQueries({ queries: supplierIds.map((id) => ({ queryKey: supplierKeys.detail(id), queryFn: () => suppliersApi.get(id) })) })

/* ---------- Mutations (invalidate only supplier keys, R6; no optimistic updates, R7) ---------- */

function useSupplierMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => qc.invalidateQueries({ queryKey: supplierKeys.all }) })
}

export const useCreateSupplier = () => useSupplierMutation(suppliersApi.create)
export const useUpdateSupplier = () => useSupplierMutation(({ id, input }: { id: string; input: SupplierInput }) => suppliersApi.update(id, input))
export const useDeleteSupplier = () => useSupplierMutation(suppliersApi.delete)

export const useCreateSupplierRoute = () => useSupplierMutation(suppliersApi.createRoute)
export const useUpdateSupplierRoute = () => useSupplierMutation(({ id, input }: { id: string; input: RouteInput }) => suppliersApi.updateRoute(id, input))
export const useDeleteSupplierRoute = () => useSupplierMutation(suppliersApi.deleteRoute)

export const useCreateSupplierOffer = () =>
  useSupplierMutation(({ supplierId, input }: { supplierId: string; input: OfferInput }) => suppliersApi.createOffer(supplierId, input))
export const useUpdateSupplierOffer = () =>
  useSupplierMutation(({ supplierId, input }: { supplierId: string; input: OfferInput }) => suppliersApi.updateOffer(supplierId, input))
export const useDeleteSupplierOffer = () =>
  useSupplierMutation(({ supplierId, rawMaterialId }: { supplierId: string; rawMaterialId: string }) => suppliersApi.deleteOffer(supplierId, rawMaterialId))

/**
 * Toasts the Thai message from the error envelope (R12, R13); on 409 (still referenced, duplicate) or 404 also
 * refetches the supplier data so the page shows the latest state.
 */
export function notifySupplierError(err: unknown, queryClient: QueryClient) {
  const apiErr = toApiError(err)
  toast.error(apiErr.message)
  if (apiErr.status === 409 || apiErr.status === 404) void queryClient.invalidateQueries({ queryKey: supplierKeys.all })
}
