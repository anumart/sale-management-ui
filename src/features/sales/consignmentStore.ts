import { create } from 'zustand'
import type { DayOfWeek } from '@/features/logistics/types'
import { initialEstimates, initialRoutes } from './consignmentMock'
import { dayOfWeekOf, routeRunsOn, suggestQuantity } from './estimates'
import { useSalesStore } from './store'
import type { ConsignmentEstimate, ConsignmentRoute } from './types'

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string }

interface ConsignmentState {
  routes: ConsignmentRoute[]
  estimates: ConsignmentEstimate[]

  /**
   * Mock database write for POST/PUT /consignment-routes (src/mocks/handlers.ts, ใบงาน C3): inserts or replaces the
   * route. The routes page reads routes through React Query only.
   */
  saveRoute: (route: ConsignmentRoute) => void

  createEstimate: (routeId: string, deliveryDate: string) => Result<{ id: string }>
  setEstimateQty: (estimateId: string, customerId: string, finishedGoodId: string, quantity: number) => void
  /** Adds a product to one shop (starts at the system suggestion) */
  addEstimateLine: (estimateId: string, customerId: string, finishedGoodId: string) => void
  removeEstimateLine: (estimateId: string, customerId: string, finishedGoodId: string) => void
  /** Puts every line back to the system's suggestion */
  resetEstimate: (estimateId: string) => void
  confirmEstimate: (estimateId: string) => Result
  cancelEstimate: (estimateId: string) => void
}

const dayNames: Record<DayOfWeek, string> = { Mon: 'จันทร์', Tue: 'อังคาร', Wed: 'พุธ', Thu: 'พฤหัสบดี', Fri: 'ศุกร์', Sat: 'เสาร์', Sun: 'อาทิตย์' }

/** In-memory mock "backend" for consignment sales routes and the daily estimates made on them. */
export const useConsignmentStore = create<ConsignmentState>((set, get) => {
  const patchEstimate = (estimateId: string, fn: (e: ConsignmentEstimate) => ConsignmentEstimate) =>
    set({ estimates: get().estimates.map((e) => (e.id === estimateId && e.status !== 'cancelled' ? fn(e) : e)) })

  return {
    routes: initialRoutes,
    estimates: initialEstimates,

    saveRoute: (route) => {
      const { routes } = get()
      set({ routes: routes.some((r) => r.id === route.id) ? routes.map((r) => (r.id === route.id ? route : r)) : [...routes, route] })
    },

    createEstimate: (routeId, deliveryDate) => {
      const route = get().routes.find((r) => r.id === routeId)
      if (!route || !route.isActive) return { ok: false, message: 'สายนี้ปิดใช้งานอยู่' }
      if (route.stops.length === 0) return { ok: false, message: `สาย ${route.code} ยังไม่มีร้าน` }
      if (!routeRunsOn(route, deliveryDate)) return { ok: false, message: `สาย ${route.code} ไม่วิ่งวัน${dayNames[dayOfWeekOf(deliveryDate)]}` }
      const existing = get().estimates.find((e) => e.consignmentRouteId === routeId && e.deliveryDate === deliveryDate && e.status !== 'cancelled')
      if (existing) return { ok: false, message: `สาย ${route.code} มียอดประเมินวันที่นี้แล้ว (${existing.estimateNumber})` }
      const sameDay = get().estimates.filter((e) => e.deliveryDate === deliveryDate).length
      const estimate: ConsignmentEstimate = {
        id: `ce-${Date.now()}`,
        estimateNumber: `CE-${deliveryDate.replaceAll('-', '')}-${String(sameDay + 1).padStart(3, '0')}`,
        deliveryDate,
        consignmentRouteId: routeId,
        status: 'draft',
        confirmedAt: null,
        // Starts empty: staff add the products for each shop themselves
        lines: [],
      }
      set({ estimates: [estimate, ...get().estimates] })
      return { ok: true, id: estimate.id }
    },

    setEstimateQty: (estimateId, customerId, finishedGoodId, quantity) =>
      patchEstimate(estimateId, (e) => ({
        ...e,
        lines: e.lines.map((l) => (l.customerId === customerId && l.finishedGoodId === finishedGoodId ? { ...l, estimatedQuantity: Math.max(0, Math.round(quantity) || 0) } : l)),
      })),

    addEstimateLine: (estimateId, customerId, finishedGoodId) => {
      const estimate = get().estimates.find((e) => e.id === estimateId)
      const route = get().routes.find((r) => r.id === estimate?.consignmentRouteId)
      if (!estimate || !route || estimate.lines.some((l) => l.customerId === customerId && l.finishedGoodId === finishedGoodId)) return
      const { consignmentWeeks, shopStock } = useSalesStore.getState()
      const suggestedQuantity = suggestQuantity({ customerId, finishedGoodId, runsPerWeek: route.daysOfWeek.length, weeks: consignmentWeeks, shopStock })
      patchEstimate(estimateId, (e) => ({ ...e, lines: [...e.lines, { customerId, finishedGoodId, suggestedQuantity, estimatedQuantity: suggestedQuantity }] }))
    },

    removeEstimateLine: (estimateId, customerId, finishedGoodId) =>
      patchEstimate(estimateId, (e) => ({ ...e, lines: e.lines.filter((l) => !(l.customerId === customerId && l.finishedGoodId === finishedGoodId)) })),

    resetEstimate: (estimateId) => patchEstimate(estimateId, (e) => ({ ...e, lines: e.lines.map((l) => ({ ...l, estimatedQuantity: l.suggestedQuantity })) })),

    confirmEstimate: (estimateId) => {
      const estimate = get().estimates.find((e) => e.id === estimateId)
      if (!estimate || estimate.status !== 'draft') return { ok: false, message: 'ยืนยันได้เฉพาะยอดประเมินที่เป็นร่าง' }
      if (!estimate.lines.some((l) => l.estimatedQuantity > 0)) return { ok: false, message: 'กรอกจำนวนอย่างน้อย 1 รายการ' }
      patchEstimate(estimateId, (e) => ({ ...e, status: 'confirmed', confirmedAt: new Date().toISOString() }))
      return { ok: true }
    },

    cancelEstimate: (estimateId) => patchEstimate(estimateId, (e) => ({ ...e, status: 'cancelled' })),
  }
})

export const routeById = (routeId: string | null | undefined) => useConsignmentStore.getState().routes.find((r) => r.id === routeId)
