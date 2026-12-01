import { useDeliveryStore } from './deliveryStore'
import { useLogisticsStore } from './store'

/** Why a vehicle cannot be deleted (SPEC §3.1.2), or null when it can */
export function vehicleDeleteBlocker(vehicleId: string) {
  const used =
    useLogisticsStore.getState().runSheets.some((r) => r.vehicleId === vehicleId) || useDeliveryStore.getState().sheets.some((s) => s.vehicleId === vehicleId)
  return used ? 'มีใบวิ่งรถหรือใบส่งของอ้างถึง' : null
}
