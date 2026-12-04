import { describe, expect, it } from 'vitest'
import type { SupplierDetail } from '@/features/procurement/mappers'
import type { Supplier, SupplierRoute } from '@/features/procurement/types'
import {
  moveStopOrder,
  nextStopSequence,
  routeToInput,
  toPickupPointLookup,
  toReorderRequest,
  toRouteStop,
  toStopRequest,
  toVehicle,
  toVehicleRequest,
  toVehicleRoute,
  toVehicleRouteRequest,
  vehicleToInput,
} from './mappers'
import type { RouteStop } from './types'

const vehicleDto = {
  id: '0190a1b2-0000-7000-8000-000000000001',
  code: 'VH-010',
  licensePlate: '1กข-1234',
  vehicleType: 'รถกระบะ',
  capacityKg: '1500.5',
  isActive: false,
  createdAt: '2026-12-01T00:00:00Z',
}

const routeDto = {
  id: '0190a1b2-0000-7000-8000-000000000002',
  routeName: 'เส้นทาง C',
  routeDescription: null,
  runDays: ['5', 1, 3],
  isActive: true,
  createdAt: '2026-12-01T00:00:00Z',
  stops: [
    { id: 'st-b', sequence: '4', supplierRouteId: 'sr-2' },
    { id: 'st-a', sequence: 2, supplierRouteId: 'sr-1' },
  ],
}

describe('vehicle mappers (ใบงาน C5)', () => {
  it('reads a vehicle DTO: capacity coerced, isActive -> status, no createdAt / driver fields', () => {
    const v = toVehicle(vehicleDto)
    expect(v).toEqual({ id: vehicleDto.id, code: 'VH-010', licensePlate: '1กข-1234', vehicleType: 'รถกระบะ', capacityKg: 1500.5, status: 'inactive' })
    expect(toVehicle({ ...vehicleDto, isActive: true }).status).toBe('active')
  })

  it('builds the request: trimmed text, status -> isActive, numeric capacity, no driver fields (D-04)', () => {
    const request = toVehicleRequest({ code: ' VH-1 ', licensePlate: ' 1กข ', vehicleType: ' รถ 6 ล้อ ', capacityKg: 3000, status: 'active' })
    expect(request).toEqual({ code: 'VH-1', licensePlate: '1กข', vehicleType: 'รถ 6 ล้อ', capacityKg: 3000, isActive: true })
    expect(Object.keys(request)).not.toContain('driverName')
    expect(toVehicleRequest(vehicleToInput(toVehicle(vehicleDto))).isActive).toBe(false)
  })
})

describe('vehicle route mappers (ใบงาน C5)', () => {
  it('reads a route DTO: null description -> undefined, days 1-7 sorted, stops sorted, supplierRouteId -> pickupPointId', () => {
    const route = toVehicleRoute(routeDto)
    expect(route.description).toBeUndefined()
    expect(route.runDays).toEqual(['Mon', 'Wed', 'Fri'])
    expect(route.stops).toEqual([
      { id: 'st-a', sequence: 2, pickupPointId: 'sr-1' },
      { id: 'st-b', sequence: 4, pickupPointId: 'sr-2' },
    ])
    expect(toVehicleRoute({ ...routeDto, routeDescription: 'ออกเช้า' }).description).toBe('ออกเช้า')
  })

  it('fails loudly on a run day outside 1-7', () => {
    expect(() => toVehicleRoute({ ...routeDto, runDays: [0] })).toThrow()
    expect(() => toVehicleRoute({ ...routeDto, runDays: [8] })).toThrow()
  })

  it('builds the request: blank description -> null, days Monday-first as numbers, isActive always sent', () => {
    expect(toVehicleRouteRequest({ routeName: ' A ', description: '  ', runDays: ['Sun', 'Mon', 'Wed'], isActive: false })).toEqual({
      routeName: 'A',
      routeDescription: null,
      runDays: [1, 3, 7],
      isActive: false,
    })
    const route = toVehicleRoute({ ...routeDto, routeDescription: 'ออกเช้า' })
    expect(toVehicleRouteRequest(routeToInput(route))).toEqual({ routeName: 'เส้นทาง C', routeDescription: 'ออกเช้า', runDays: [1, 3, 5], isActive: true })
  })

  it('reads a stop and builds stop / reorder requests', () => {
    expect(toRouteStop({ id: 's', sequence: '3', supplierRouteId: 'sr-9' })).toEqual({ id: 's', sequence: 3, pickupPointId: 'sr-9' })
    expect(toStopRequest(5, 'sr-1')).toEqual({ sequence: 5, supplierRouteId: 'sr-1' })
    expect(toReorderRequest(['c', 'a', 'b'])).toEqual({
      stops: [
        { id: 'c', sequence: 1 },
        { id: 'a', sequence: 2 },
        { id: 'b', sequence: 3 },
      ],
    })
  })

  it('adds a stop after the highest sequence (gaps stay after a delete) and moves stops by position', () => {
    const stops: RouteStop[] = [
      { id: 'b', sequence: 5, pickupPointId: 'p2' },
      { id: 'a', sequence: 2, pickupPointId: 'p1' },
      { id: 'c', sequence: 9, pickupPointId: 'p3' },
    ]
    expect(nextStopSequence(stops)).toBe(10)
    expect(nextStopSequence([])).toBe(1)
    expect(moveStopOrder(stops, 'b', 'up')).toEqual(['b', 'a', 'c'])
    expect(moveStopOrder(stops, 'b', 'down')).toEqual(['a', 'c', 'b'])
    expect(moveStopOrder(stops, 'a', 'up')).toBeNull()
    expect(moveStopOrder(stops, 'c', 'down')).toBeNull()
    expect(moveStopOrder(stops, 'x', 'up')).toBeNull()
  })
})

describe('pickup point lookup (จ-1)', () => {
  const route = (id: string, patch: Partial<SupplierRoute> = {}) => ({ id, routeName: `จุด ${id}`, province: 'นครปฐม', district: 'เมือง', contactPerson: 'คุณเอ', phone: '080', isActive: true, ...patch }) as SupplierRoute
  const detail = (name: string, isActive: boolean, routes: SupplierRoute[]): SupplierDetail => ({ supplier: { name, isActive } as Supplier, routes, offers: [] })

  it('names every pickup point but only offers active points of active suppliers', () => {
    const lookup = toPickupPointLookup([
      detail('สวน A', true, [route('r1'), route('r2', { isActive: false }), route('r3', { province: 'กรุงเทพมหานคร', district: 'จตุจักร' })]),
      detail('สวน B', false, [route('r4')]),
    ])
    expect(lookup.byId.get('r1')).toMatchObject({ supplierName: 'สวน A', routeName: 'จุด r1', location: 'นครปฐม' })
    expect(lookup.byId.get('r3')?.location).toBe('จตุจักร')
    expect([...lookup.byId.keys()]).toEqual(['r1', 'r2', 'r3', 'r4'])
    expect(lookup.selectable.map((p) => p.id)).toEqual(['r1', 'r3'])
  })
})
