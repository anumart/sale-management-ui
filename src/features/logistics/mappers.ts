/**
 * DTO <-> UI model conversion for vehicles, vehicle routes and their stops (R2, ใบงาน C5).
 * Incoming DTOs are parsed with the zod schemas in `@/api/validators`: numbers that arrive as strings are coerced once,
 * a run day outside 1-7 fails loudly. The UI keeps its own names (`status`, `description`, `pickupPointId`) because the
 * run sheet / delivery sheet pages that are not migrated yet read the same types (จ-3).
 */
import type { components } from '@/api/schema'
import { vehicleDtoSchema, vehicleRouteDtoSchema, vehicleRouteStopDtoSchema } from '@/api/validators'
import type { SupplierDetail } from '@/features/procurement/mappers'
import { fromDayNumber, toDayNumber } from '@/features/sales/mappers'
import { daysOfWeek, type DayOfWeek, type PickupPoint, type RouteStop, type Vehicle, type VehicleRoute } from './types'

type Schemas = components['schemas']
export type VehicleRequest = Schemas['VehicleRequest']
export type VehicleRouteRequest = Schemas['VehicleRouteRequest']
export type StopRequest = Schemas['StopRequest']
export type ReorderRequest = Schemas['ReorderRequest']

/** Monday-first order, no duplicates — the order the API stores and returns. */
const sortDays = (days: DayOfWeek[]): DayOfWeek[] => daysOfWeek.filter((d) => days.includes(d))

const bySequence = (a: { sequence: number }, b: { sequence: number }) => a.sequence - b.sequence

/* ---------- DTO -> UI ---------- */

export function toVehicle(dto: unknown): Vehicle {
  const d = vehicleDtoSchema.parse(dto)
  return {
    id: d.id,
    code: d.code,
    licensePlate: d.licensePlate,
    vehicleType: d.vehicleType,
    capacityKg: d.capacityKg,
    status: d.isActive ? 'active' : 'inactive',
  }
}

export function toRouteStop(dto: unknown): RouteStop {
  const d = vehicleRouteStopDtoSchema.parse(dto)
  return { id: d.id, sequence: d.sequence, pickupPointId: d.supplierRouteId }
}

export function toVehicleRoute(dto: unknown): VehicleRoute {
  const d = vehicleRouteDtoSchema.parse(dto)
  return {
    id: d.id,
    routeName: d.routeName,
    description: d.routeDescription ?? undefined,
    runDays: sortDays(d.runDays.map(fromDayNumber)),
    isActive: d.isActive,
    stops: d.stops.map(toRouteStop).sort(bySequence),
  }
}

/* ---------- UI -> request ---------- */

/** What the vehicle form / status toggle sends; `id` is server-side. */
export type VehicleInput = Omit<Vehicle, 'id'>

export function toVehicleRequest(v: VehicleInput): VehicleRequest {
  return {
    code: v.code.trim(),
    licensePlate: v.licensePlate.trim(),
    vehicleType: v.vehicleType.trim(),
    capacityKg: v.capacityKg,
    isActive: v.status === 'active',
  }
}

/** Vehicle as the status toggle sends it back (PUT replaces every field). */
export function vehicleToInput(v: Vehicle): VehicleInput {
  return { code: v.code, licensePlate: v.licensePlate, vehicleType: v.vehicleType, capacityKg: v.capacityKg, status: v.status }
}

/** What the route form / status toggle sends; stops have their own endpoints. */
export type VehicleRouteInput = Omit<VehicleRoute, 'id' | 'stops'>

export function toVehicleRouteRequest(r: VehicleRouteInput): VehicleRouteRequest {
  const description = r.description?.trim()
  return {
    routeName: r.routeName.trim(),
    routeDescription: description ? description : null,
    runDays: sortDays(r.runDays).map(toDayNumber),
    isActive: r.isActive,
  }
}

/** Route as the status toggle sends it back (PUT needs `isActive` and every other field). */
export function routeToInput(r: VehicleRoute): VehicleRouteInput {
  return { routeName: r.routeName, description: r.description, runDays: r.runDays, isActive: r.isActive }
}

export const toStopRequest = (sequence: number, pickupPointId: string): StopRequest => ({ sequence, supplierRouteId: pickupPointId })

/** A new stop goes after the last one (the API does not renumber after a delete, so use the highest, not the count). */
export const nextStopSequence = (stops: RouteStop[]): number => stops.reduce((max, s) => Math.max(max, s.sequence), 0) + 1

/**
 * Stop ids in their new order after moving one stop up or down; null when it cannot move.
 * The API needs every stop of the route in the reorder request.
 */
export function moveStopOrder(stops: RouteStop[], stopId: string, direction: 'up' | 'down'): string[] | null {
  const ids = [...stops].sort(bySequence).map((s) => s.id)
  const from = ids.indexOf(stopId)
  const to = direction === 'up' ? from - 1 : from + 1
  if (from < 0 || to < 0 || to >= ids.length) return null
  ;[ids[from], ids[to]] = [ids[to], ids[from]]
  return ids
}

/** Every stop with a fresh 1..n sequence in the given order. */
export const toReorderRequest = (stopIds: string[]): ReorderRequest => ({ stops: stopIds.map((id, i) => ({ id, sequence: i + 1 })) })

/* ---------- pickup points (supplier routes read through the supplier API, จ-1) ---------- */

export interface PickupPointLookup {
  /** Every pickup point (active or not) — names of stops already on a route */
  byId: Map<string, PickupPoint>
  /** Active pickup points of active suppliers — what a new stop may use */
  selectable: PickupPoint[]
}

/** Builds the stop names / picker from the suppliers' details (`GET /suppliers/{id}` returns their routes). */
export function toPickupPointLookup(details: SupplierDetail[]): PickupPointLookup {
  const byId = new Map<string, PickupPoint>()
  const selectable: PickupPoint[] = []
  for (const { supplier, routes } of details) {
    for (const route of routes) {
      const point: PickupPoint = {
        id: route.id,
        supplierName: supplier.name,
        routeName: route.routeName,
        location: route.province === 'กรุงเทพมหานคร' ? route.district : route.province,
        contactPerson: route.contactPerson,
        phone: route.phone,
      }
      byId.set(point.id, point)
      if (supplier.isActive && route.isActive) selectable.push(point)
    }
  }
  return { byId, selectable }
}
