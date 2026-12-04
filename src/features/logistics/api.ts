import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { components } from '@/api/schema'
import { fetchAllPages } from '@/features/catalog/api'
import type { Page } from '@/features/catalog/mappers'
import { toPage } from '@/features/catalog/mappers'
import { supplierKeys, suppliersApi, useSupplierDetailsFor } from '@/features/procurement/api'
import type { SupplierDetail } from '@/features/procurement/mappers'
import { http, toApiError } from '@/lib/http'
import { toast } from '@/stores/toastStore'
import {
  toPickupPointLookup,
  toReorderRequest,
  toRouteStop,
  toStopRequest,
  toVehicle,
  toVehicleRequest,
  toVehicleRoute,
  toVehicleRouteRequest,
  type VehicleInput,
  type VehicleRouteInput,
} from './mappers'
import type { Vehicle, VehicleRoute } from './types'

type Schemas = components['schemas']

export interface VehicleListParams {
  search?: string
  isActive?: boolean
  page: number
  limit: number
}

export interface VehicleRouteListParams {
  isActive?: boolean
  page: number
  limit: number
}

/**
 * Hierarchical keys (R6). Vehicles and vehicle routes are separate roots so a vehicle save does not refetch every
 * route card; stop mutations refresh the routes (stops come embedded in VehicleRouteDto).
 * Run sheets / delivery sheets are still mock and not cached here.
 */
export const vehicleKeys = {
  all: ['vehicles'] as const,
  lists: () => [...vehicleKeys.all, 'list'] as const,
  list: (params: VehicleListParams) => [...vehicleKeys.lists(), params] as const,
}

export const vehicleRouteKeys = {
  all: ['vehicle-routes'] as const,
  lists: () => [...vehicleRouteKeys.all, 'list'] as const,
  list: (params: VehicleRouteListParams) => [...vehicleRouteKeys.lists(), params] as const,
}

export const vehiclesApi = {
  list: (params: VehicleListParams): Promise<Page<Vehicle>> =>
    http.get<Schemas['PagedResultOfVehicleDto']>('/vehicles', { params }).then((r) => toPage(r.data, toVehicle)),
  get: (id: string) => http.get<Schemas['VehicleDto']>(`/vehicles/${id}`).then((r) => toVehicle(r.data)),
  /** 409 when the code or the licence plate is already used. */
  create: (input: VehicleInput) => http.post<Schemas['VehicleDto']>('/vehicles', toVehicleRequest(input)).then((r) => toVehicle(r.data)),
  update: (id: string, input: VehicleInput) => http.put<Schemas['VehicleDto']>(`/vehicles/${id}`, toVehicleRequest(input)).then((r) => toVehicle(r.data)),
  /** 409 while a run sheet or delivery sheet references the vehicle (deactivate it instead). */
  delete: (id: string) => http.delete(`/vehicles/${id}`).then(() => undefined),
}

export const vehicleRoutesApi = {
  list: (params: VehicleRouteListParams): Promise<Page<VehicleRoute>> =>
    http.get<Schemas['PagedResultOfVehicleRouteDto']>('/vehicle-routes', { params }).then((r) => toPage(r.data, toVehicleRoute)),
  get: (id: string) => http.get<Schemas['VehicleRouteDto']>(`/vehicle-routes/${id}`).then((r) => toVehicleRoute(r.data)),
  create: (input: VehicleRouteInput) =>
    http.post<Schemas['VehicleRouteDto']>('/vehicle-routes', toVehicleRouteRequest(input)).then((r) => toVehicleRoute(r.data)),
  /** Replaces the route fields only (stops have their own endpoints). There is no DELETE — deactivate with isActive=false. */
  update: (id: string, input: VehicleRouteInput) =>
    http.put<Schemas['VehicleRouteDto']>(`/vehicle-routes/${id}`, toVehicleRouteRequest(input)).then((r) => toVehicleRoute(r.data)),

  listStops: (routeId: string) =>
    http.get<Schemas['VehicleRouteStopDto'][]>(`/vehicle-routes/${routeId}/stops`).then((r) => r.data.map(toRouteStop)),
  /** 409 when the sequence is taken or the pickup point is inactive; 400 when the pickup point does not exist. */
  addStop: (routeId: string, sequence: number, pickupPointId: string) =>
    http.post<Schemas['VehicleRouteStopDto']>(`/vehicle-routes/${routeId}/stops`, toStopRequest(sequence, pickupPointId)).then((r) => toRouteStop(r.data)),
  updateStop: (routeId: string, stopId: string, sequence: number, pickupPointId: string) =>
    http
      .put<Schemas['VehicleRouteStopDto']>(`/vehicle-routes/${routeId}/stops/${stopId}`, toStopRequest(sequence, pickupPointId))
      .then((r) => toRouteStop(r.data)),
  /** The API does not renumber the remaining stops. */
  deleteStop: (routeId: string, stopId: string) => http.delete(`/vehicle-routes/${routeId}/stops/${stopId}`).then(() => undefined),
  /** `stopIds` must list every stop of the route in the new order. */
  reorderStops: (routeId: string, stopIds: string[]) =>
    http.put<Schemas['VehicleRouteStopDto'][]>(`/vehicle-routes/${routeId}/stops/reorder`, toReorderRequest(stopIds)).then((r) => r.data.map(toRouteStop)),
}

/* ---------- Queries ---------- */

export const useVehicleList = (params: VehicleListParams) =>
  useQuery({ queryKey: vehicleKeys.list(params), queryFn: () => vehiclesApi.list(params), placeholderData: keepPreviousData })

export const useVehicleRouteList = (params: VehicleRouteListParams) =>
  useQuery({ queryKey: vehicleRouteKeys.list(params), queryFn: () => vehicleRoutesApi.list(params), placeholderData: keepPreviousData })

const LOOKUP_STALE_MS = 60_000

/**
 * Names of the pickup points (supplier routes) the stops point at, and the ones a new stop may use (จ-1 ทาง ก).
 * The API has no list of every supplier route, so this reads every supplier and then each one's detail.
 * Real mode therefore needs the `procurement` group switched on together with `logistics` (see config/env.ts).
 * The keys live under ['suppliers'] so a supplier save refreshes them.
 */
export function usePickupPoints() {
  const suppliers = useQuery({
    queryKey: [...supplierKeys.all, 'all'] as const,
    queryFn: () => fetchAllPages((page, limit) => suppliersApi.list({ page, limit })),
    staleTime: LOOKUP_STALE_MS,
  })
  const details = useSupplierDetailsFor((suppliers.data ?? []).map((s) => s.id))
  const detailData = details.map((d) => d.data).filter((d): d is SupplierDetail => d !== undefined)
  const failed = suppliers.isError ? suppliers : details.find((d) => d.isError)
  // Cheap to rebuild (one pass over the pickup points), so no memo
  const lookup = suppliers.data && detailData.length === details.length ? toPickupPointLookup(detailData) : undefined
  return {
    lookup,
    error: failed?.error ?? null,
    retry: () => {
      void suppliers.refetch()
      for (const d of details) if (d.isError) void d.refetch()
    },
    retrying: suppliers.isFetching || details.some((d) => d.isFetching),
  }
}

/* ---------- Mutations (invalidate only their own keys, R6; no optimistic updates, R7) ---------- */

function useLogisticsMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>, keys: readonly string[]) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => qc.invalidateQueries({ queryKey: keys }) })
}

export const useCreateVehicle = () => useLogisticsMutation(vehiclesApi.create, vehicleKeys.all)
export const useUpdateVehicle = () => useLogisticsMutation(({ id, input }: { id: string; input: VehicleInput }) => vehiclesApi.update(id, input), vehicleKeys.all)
export const useDeleteVehicle = () => useLogisticsMutation(vehiclesApi.delete, vehicleKeys.all)

export const useCreateVehicleRoute = () => useLogisticsMutation(vehicleRoutesApi.create, vehicleRouteKeys.all)
export const useUpdateVehicleRoute = () =>
  useLogisticsMutation(({ id, input }: { id: string; input: VehicleRouteInput }) => vehicleRoutesApi.update(id, input), vehicleRouteKeys.all)
export const useAddRouteStop = () =>
  useLogisticsMutation(
    ({ routeId, sequence, pickupPointId }: { routeId: string; sequence: number; pickupPointId: string }) =>
      vehicleRoutesApi.addStop(routeId, sequence, pickupPointId),
    vehicleRouteKeys.all,
  )
export const useDeleteRouteStop = () =>
  useLogisticsMutation(({ routeId, stopId }: { routeId: string; stopId: string }) => vehicleRoutesApi.deleteStop(routeId, stopId), vehicleRouteKeys.all)
export const useReorderRouteStops = () =>
  useLogisticsMutation(({ routeId, stopIds }: { routeId: string; stopIds: string[] }) => vehicleRoutesApi.reorderStops(routeId, stopIds), vehicleRouteKeys.all)

/**
 * Toasts the Thai message from the error envelope (R12, R13); on 409 (duplicate, still referenced, inactive pickup
 * point) or 404 also refetches vehicles and routes so the page shows the latest state.
 */
export function notifyLogisticsError(err: unknown, queryClient: QueryClient) {
  const apiErr = toApiError(err)
  toast.error(apiErr.message)
  if (apiErr.status === 409 || apiErr.status === 404) {
    void queryClient.invalidateQueries({ queryKey: vehicleKeys.all })
    void queryClient.invalidateQueries({ queryKey: vehicleRouteKeys.all })
  }
}
