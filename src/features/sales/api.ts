import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { components } from '@/api/schema'
import { fetchAllPages } from '@/features/catalog/api'
import type { Page } from '@/features/catalog/mappers'
import { toPage } from '@/features/catalog/mappers'
import { http, toApiError } from '@/lib/http'
import { toast } from '@/stores/toastStore'
import {
  toConsignmentRoute,
  toConsignmentRouteRequest,
  toCreateSkuMapRequest,
  toCustomer,
  toCustomerRequest,
  toSkuMap,
  toUpdateSkuMapRequest,
  type ConsignmentRouteInput,
  type CustomerInput,
  type SkuMap,
} from './mappers'
import type { ConsignmentRoute, Customer, CustomerType } from './types'

type Schemas = components['schemas']

export interface CustomerListParams {
  search?: string
  type?: CustomerType
  country?: string
  isActive?: boolean
  page: number
  limit: number
}

export interface ConsignmentRouteListParams {
  isActive?: boolean
  /** Day the route runs, 1-7 (1 = Monday) */
  runsOn?: number
  page: number
  limit: number
}

/**
 * Hierarchical keys (R6): customer keys (sku-maps included) start with ['customers'] and route keys with
 * ['consignmentRoutes'], so mutations invalidate only their own part of sales. Orders / estimates / visits are still
 * mock and not cached here.
 */
export const customerKeys = {
  all: ['customers'] as const,
  lists: () => [...customerKeys.all, 'list'] as const,
  list: (params: CustomerListParams) => [...customerKeys.lists(), params] as const,
  consignmentAll: () => [...customerKeys.all, 'consignmentAll'] as const,
  details: () => [...customerKeys.all, 'detail'] as const,
  detail: (id: string) => [...customerKeys.details(), id] as const,
  skuMaps: (id: string) => [...customerKeys.all, 'skuMaps', id] as const,
}

export const consignmentRouteKeys = {
  all: ['consignmentRoutes'] as const,
  allRoutes: () => [...consignmentRouteKeys.all, 'all'] as const,
  detail: (id: string) => [...consignmentRouteKeys.all, 'detail', id] as const,
}

/** customerSku may hold `/`, `#`, spaces… — always URL-encoded in the path (master-reconciliation ข้อ 9). */
const skuMapPath = (customerId: string, customerSku: string) => `/customers/${customerId}/sku-maps/${encodeURIComponent(customerSku)}`

export const customersApi = {
  list: (params: CustomerListParams): Promise<Page<Customer>> =>
    http.get<Schemas['PagedResultOfCustomerDto']>('/customers', { params }).then((r) => toPage(r.data, toCustomer)),
  /** Every consignment shop (active or not) — route stop names and the "add shop" picker. */
  listAllConsignment: () => fetchAllPages((page, limit) => customersApi.list({ type: 'consignment', page, limit })),
  get: (id: string) => http.get<Schemas['CustomerDto']>(`/customers/${id}`).then((r) => toCustomer(r.data)),
  create: (input: CustomerInput) => http.post<Schemas['CustomerDto']>('/customers', toCustomerRequest(input)).then((r) => toCustomer(r.data)),
  update: (id: string, input: CustomerInput) => http.put<Schemas['CustomerDto']>(`/customers/${id}`, toCustomerRequest(input)).then((r) => toCustomer(r.data)),
  /** 409 while the customer is on a consignment route or referenced by documents (the SKU maps go with it). */
  delete: (id: string) => http.delete(`/customers/${id}`).then(() => undefined),
}

export const skuMapsApi = {
  list: (customerId: string): Promise<SkuMap[]> => http.get<Schemas['SkuMapDto'][]>(`/customers/${customerId}/sku-maps`).then((r) => r.data.map(toSkuMap)),
  create: (customerId: string, input: SkuMap) =>
    http.post<Schemas['SkuMapDto']>(`/customers/${customerId}/sku-maps`, toCreateSkuMapRequest(input)).then((r) => toSkuMap(r.data)),
  /** Changes the product only; the code in the body must equal the one in the path. */
  update: (customerId: string, input: SkuMap) =>
    http.put<Schemas['SkuMapDto']>(skuMapPath(customerId, input.customerSku), toUpdateSkuMapRequest(input)).then((r) => toSkuMap(r.data)),
  delete: (customerId: string, customerSku: string) => http.delete(skuMapPath(customerId, customerSku)).then(() => undefined),
}

export const consignmentRoutesApi = {
  list: (params: ConsignmentRouteListParams): Promise<Page<ConsignmentRoute>> =>
    http.get<Schemas['PagedResultOfConsignmentRouteDto']>('/consignment-routes', { params }).then((r) => toPage(r.data, toConsignmentRoute)),
  listAll: () => fetchAllPages((page, limit) => consignmentRoutesApi.list({ page, limit })),
  get: (id: string) => http.get<Schemas['ConsignmentRouteDto']>(`/consignment-routes/${id}`).then((r) => toConsignmentRoute(r.data)),
  create: (input: ConsignmentRouteInput) =>
    http.post<Schemas['ConsignmentRouteDto']>('/consignment-routes', toConsignmentRouteRequest(input)).then((r) => toConsignmentRoute(r.data)),
  /** Replaces the whole route (days and stops). There is no DELETE — a route is deactivated with isActive=false. */
  update: (id: string, input: ConsignmentRouteInput) =>
    http.put<Schemas['ConsignmentRouteDto']>(`/consignment-routes/${id}`, toConsignmentRouteRequest(input)).then((r) => toConsignmentRoute(r.data)),
}

/* ---------- Queries ---------- */

const LOOKUP_STALE_MS = 60_000

export const useCustomerList = (params: CustomerListParams) =>
  useQuery({ queryKey: customerKeys.list(params), queryFn: () => customersApi.list(params), placeholderData: keepPreviousData })

export const useCustomerDetail = (id: string) => useQuery({ queryKey: customerKeys.detail(id), queryFn: () => customersApi.get(id) })

/** Every consignment shop — for the routes page (fetched 200 per request). */
export const useConsignmentCustomers = () =>
  useQuery({ queryKey: customerKeys.consignmentAll(), queryFn: customersApi.listAllConsignment, staleTime: LOOKUP_STALE_MS })

export const useSkuMaps = (customerId: string) => useQuery({ queryKey: customerKeys.skuMaps(customerId), queryFn: () => skuMapsApi.list(customerId) })

/** Every route: the page shows them all as cards and the "also on another route" badge needs every route. */
export const useConsignmentRoutes = () => useQuery({ queryKey: consignmentRouteKeys.allRoutes(), queryFn: consignmentRoutesApi.listAll })

/* ---------- Mutations (invalidate only their own keys, R6; no optimistic updates, R7) ---------- */

function useInvalidatingMutation<TVars, TResult>(queryKey: readonly string[], mutationFn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => qc.invalidateQueries({ queryKey }) })
}

export const useCreateCustomer = () => useInvalidatingMutation(customerKeys.all, customersApi.create)
export const useUpdateCustomer = () =>
  useInvalidatingMutation(customerKeys.all, ({ id, input }: { id: string; input: CustomerInput }) => customersApi.update(id, input))
export const useDeleteCustomer = () => useInvalidatingMutation(customerKeys.all, customersApi.delete)

export const useCreateSkuMap = () =>
  useInvalidatingMutation(customerKeys.all, ({ customerId, input }: { customerId: string; input: SkuMap }) => skuMapsApi.create(customerId, input))
export const useUpdateSkuMap = () =>
  useInvalidatingMutation(customerKeys.all, ({ customerId, input }: { customerId: string; input: SkuMap }) => skuMapsApi.update(customerId, input))
export const useDeleteSkuMap = () =>
  useInvalidatingMutation(customerKeys.all, ({ customerId, customerSku }: { customerId: string; customerSku: string }) =>
    skuMapsApi.delete(customerId, customerSku),
  )

export const useCreateConsignmentRoute = () => useInvalidatingMutation(consignmentRouteKeys.all, consignmentRoutesApi.create)
export const useUpdateConsignmentRoute = () =>
  useInvalidatingMutation(consignmentRouteKeys.all, ({ id, input }: { id: string; input: ConsignmentRouteInput }) => consignmentRoutesApi.update(id, input))

/**
 * Toasts the Thai message from the error envelope (R12, R13); on 409 (duplicate, still referenced) or 404 also
 * refetches that part of sales so the page shows the latest state.
 */
export function notifySalesError(err: unknown, queryClient: QueryClient, queryKey: readonly string[]) {
  const apiErr = toApiError(err)
  toast.error(apiErr.message)
  if (apiErr.status === 409 || apiErr.status === 404) void queryClient.invalidateQueries({ queryKey })
}
