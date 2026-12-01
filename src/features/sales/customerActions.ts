import { useDeliveryStore } from '@/features/logistics/deliveryStore'
import { useProductionStore } from '@/features/production/store'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { useConsignmentStore } from './consignmentStore'
import { useSalesStore } from './store'
import type { Customer } from './types'

/** Why a customer cannot be deleted (SPEC §3.1.2), or null when it can */
export function customerDeleteBlocker(customerId: string) {
  const sales = useSalesStore.getState()
  const consignment = useConsignmentStore.getState()
  const mine = (r: { customerId: string | null }) => r.customerId === customerId
  const reasons: string[] = []
  if (consignment.routes.some((r) => r.stops.some(mine))) reasons.push('อยู่ในสายฝากขาย')
  if (
    [sales.orders, sales.visits, sales.reports, sales.invoices, sales.shopStock].some((list) => list.some(mine)) ||
    consignment.estimates.some((e) => e.lines.some(mine)) ||
    useDeliveryStore.getState().sheets.some((s) => s.stops.some(mine)) ||
    useProductionStore.getState().orders.some(mine)
  )
    reasons.push('ถูกอ้างในเอกสาร')
  return reasons.length ? reasons.join(', ') : null
}

/** Activate / deactivate and delete, shared by the customer list and detail page */
export function useCustomerActions() {
  const saveCustomer = useSalesStore((s) => s.saveCustomer)
  const deleteCustomer = useSalesStore((s) => s.deleteCustomer)

  const toggleCustomer = async (c: Customer) => {
    const label = c.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'
    const ok = await confirm({
      title: `${label} ${c.name}?`,
      message: c.isActive ? 'ลูกค้ารายนี้จะเลือกในเอกสารใหม่ไม่ได้ เอกสารเดิมไม่เปลี่ยน' : 'ลูกค้ารายนี้จะกลับมาเลือกในเอกสารใหม่ได้',
      confirmLabel: label,
      tone: c.isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    saveCustomer({ ...c, isActive: !c.isActive })
    toast.success(`${c.name} เปลี่ยนเป็น${c.isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
  }

  /** Resolves true when the customer was deleted */
  const removeCustomer = async (c: Customer) => {
    const blocker = customerDeleteBlocker(c.id)
    if (blocker) {
      toast.error(`ลบ "${c.name}" ไม่ได้ (${blocker}) — ปิดใช้งานแทน`)
      return false
    }
    const ok = await confirm({ title: `ลบ ${c.name}?`, message: 'รหัสสินค้าของลูกค้าจะถูกลบด้วย ลบแล้วกู้คืนไม่ได้', confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return false
    deleteCustomer(c.id)
    toast.success(`ลบ "${c.name}" แล้ว`)
    return true
  }

  return { toggleCustomer, removeCustomer }
}
