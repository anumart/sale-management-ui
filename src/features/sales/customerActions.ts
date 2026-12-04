import { useQueryClient } from '@tanstack/react-query'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { customerKeys, notifySalesError, useDeleteCustomer, useUpdateCustomer } from './api'
import { customerToInput } from './mappers'
import type { Customer } from './types'

/**
 * Activate / deactivate and delete, shared by the customer list and detail page (ใบงาน C3). Whether a customer can be
 * deleted is decided by the API (409 + Thai reason when it is on a consignment route or referenced by documents).
 */
export function useCustomerActions() {
  const queryClient = useQueryClient()
  const updateCustomer = useUpdateCustomer()
  const deleteCustomer = useDeleteCustomer()

  // No status endpoint: PUT the whole customer (import profile included) with isActive flipped (master data has no version, R16)
  const toggleCustomer = async (c: Customer) => {
    const label = c.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'
    const ok = await confirm({
      title: `${label} ${c.name}?`,
      message: c.isActive ? 'ลูกค้ารายนี้จะเลือกในเอกสารใหม่ไม่ได้ เอกสารเดิมไม่เปลี่ยน' : 'ลูกค้ารายนี้จะกลับมาเลือกในเอกสารใหม่ได้',
      confirmLabel: label,
      tone: c.isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    try {
      await updateCustomer.mutateAsync({ id: c.id, input: { ...customerToInput(c), isActive: !c.isActive } })
      toast.success(`${c.name} เปลี่ยนเป็น${c.isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
    } catch (err) {
      notifySalesError(err, queryClient, customerKeys.all)
    }
  }

  /** Resolves true when the customer was deleted */
  const removeCustomer = async (c: Customer) => {
    const ok = await confirm({
      title: `ลบ ${c.name}?`,
      message: 'รหัสสินค้าของลูกค้าจะถูกลบด้วย ลบแล้วกู้คืนไม่ได้ ถ้าอยู่ในสายฝากขายหรือถูกอ้างในเอกสารจะลบไม่ได้ ให้ปิดใช้งานแทน (Customers in use cannot be deleted)',
      confirmLabel: 'ลบ',
      tone: 'danger',
    })
    if (!ok) return false
    try {
      await deleteCustomer.mutateAsync(c.id)
      toast.success(`ลบ "${c.name}" แล้ว`)
      return true
    } catch (err) {
      notifySalesError(err, queryClient, customerKeys.all)
      return false
    }
  }

  return { toggleCustomer, removeCustomer, pending: updateCustomer.isPending || deleteCustomer.isPending }
}
