import { useLogisticsStore } from '@/features/logistics/store'
import { getSupplierOffers, useProcurementStore } from './store'

/** Why a supplier cannot be deleted (SPEC §3.1.2), or null when it can */
export function supplierDeleteBlocker(supplierId: string) {
  const { supplierRoutes, purchaseOrders, plans } = useProcurementStore.getState()
  const reasons: string[] = []
  if (supplierRoutes.some((r) => r.supplierId === supplierId)) reasons.push('มีจุดรับสินค้า')
  if (getSupplierOffers().some((o) => o.supplierId === supplierId)) reasons.push('มีวัตถุดิบที่ขาย')
  if (purchaseOrders.some((p) => p.supplierId === supplierId) || plans.some((p) => p.orderLines.some((l) => l.supplierId === supplierId)))
    reasons.push('ถูกอ้างในเอกสารจัดซื้อ')
  return reasons.length ? reasons.join(', ') : null
}

/** Why a pickup point cannot be deleted, or null when it can */
export function pickupPointDeleteBlocker(routeId: string) {
  const { purchaseOrders, plans } = useProcurementStore.getState()
  const { vehicleRoutes, runSheets } = useLogisticsStore.getState()
  const reasons: string[] = []
  if (vehicleRoutes.some((r) => r.stops.some((s) => s.pickupPointId === routeId))) reasons.push('เป็นจุดจอดของเส้นทางรถ')
  if (
    purchaseOrders.some((p) => p.lines.some((l) => l.supplierRouteId === routeId)) ||
    plans.some((p) => p.orderLines.some((l) => l.supplierRouteId === routeId)) ||
    runSheets.some((r) => r.stops.some((s) => s.pickupPointId === routeId))
  )
    reasons.push('ถูกอ้างในเอกสาร')
  return reasons.length ? reasons.join(', ') : null
}
