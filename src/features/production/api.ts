import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { components } from '@/api/schema'
import { catalogApi, catalogKeys, fetchAllPages } from '@/features/catalog/api'
import type { Page } from '@/features/catalog/mappers'
import { toPage } from '@/features/catalog/mappers'
import { http, toApiError } from '@/lib/http'
import { toast } from '@/stores/toastStore'
import { toProductionLine, toProductionLineRequest, type ProductionLineInput } from './mappers'
import type { ProductionLine, ProductionLineStatus } from './types'

type Schemas = components['schemas']

export interface ProductionLineListParams {
  status?: ProductionLineStatus
  page: number
  limit: number
}

/**
 * Hierarchical keys (R6). Only production lines are cached here: production orders, plans and LOTs are still mock
 * and read from the production store.
 */
export const productionLineKeys = {
  all: ['production-lines'] as const,
  lists: () => [...productionLineKeys.all, 'list'] as const,
  list: (params: ProductionLineListParams) => [...productionLineKeys.lists(), params] as const,
}

/** The API has no GET /production-lines/{id} and no DELETE (API.md §15.1): lines are never deleted. */
export const productionLinesApi = {
  /** Ordered by code on the server. */
  list: (params: ProductionLineListParams): Promise<Page<ProductionLine>> =>
    http.get<Schemas['PagedResultOfProductionLineDto']>('/production-lines', { params }).then((r) => toPage(r.data, toProductionLine)),
  /** 409 when the code is already used; 400 (compatibleFinishedGoodIds) when a product does not exist. */
  create: (input: ProductionLineInput) =>
    http.post<Schemas['ProductionLineDto']>('/production-lines', toProductionLineRequest(input)).then((r) => toProductionLine(r.data)),
  /** Replaces code, name, capacity and the compatible products; never the status. */
  update: (id: string, input: ProductionLineInput) =>
    http.put<Schemas['ProductionLineDto']>(`/production-lines/${id}`, toProductionLineRequest(input)).then((r) => toProductionLine(r.data)),
  /** No body; 409 when the line is already in maintenance. */
  startMaintenance: (id: string) => http.post<Schemas['ProductionLineDto']>(`/production-lines/${id}/maintenance`).then((r) => toProductionLine(r.data)),
  /** No body; 409 when the line is not in maintenance. */
  endMaintenance: (id: string) => http.post<Schemas['ProductionLineDto']>(`/production-lines/${id}/end-maintenance`).then((r) => toProductionLine(r.data)),
}

/* ---------- Queries ---------- */

export const useProductionLineList = (params: ProductionLineListParams) =>
  useQuery({ queryKey: productionLineKeys.list(params), queryFn: () => productionLinesApi.list(params), placeholderData: keepPreviousData })

const LOOKUP_STALE_MS = 60_000

/**
 * Every finished good from the catalog API: names of a line's products and the form's product picker.
 * compatibleFinishedGoodIds are catalog GUIDs, so real mode needs the `catalog` group switched on together with
 * `production` (see config/env.ts). The key lives under ['catalog'] so a finished-good save refreshes it.
 */
export const useFinishedGoodLookup = () =>
  useQuery({
    queryKey: [...catalogKeys.finishedGoods(), 'all'] as const,
    queryFn: () => fetchAllPages((page, limit) => catalogApi.listFinishedGoods({ page, limit })),
    staleTime: LOOKUP_STALE_MS,
  })

/* ---------- Mutations (invalidate only their own keys, R6; no optimistic updates, R7) ---------- */

function useProductionLineMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => qc.invalidateQueries({ queryKey: productionLineKeys.all }) })
}

export const useCreateProductionLine = () => useProductionLineMutation(productionLinesApi.create)
export const useUpdateProductionLine = () =>
  useProductionLineMutation(({ id, input }: { id: string; input: ProductionLineInput }) => productionLinesApi.update(id, input))
export const useStartMaintenance = () => useProductionLineMutation(productionLinesApi.startMaintenance)
export const useEndMaintenance = () => useProductionLineMutation(productionLinesApi.endMaintenance)

/**
 * Toasts the Thai message from the error envelope (R12, R13); on 409 (already / not in maintenance) or 404 also
 * refetches the lines so the page shows the latest status.
 */
export function notifyProductionLineError(err: unknown, queryClient: QueryClient) {
  const apiErr = toApiError(err)
  toast.error(apiErr.message)
  if (apiErr.status === 409 || apiErr.status === 404) void queryClient.invalidateQueries({ queryKey: productionLineKeys.all })
}
