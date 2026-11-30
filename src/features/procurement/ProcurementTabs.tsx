import { IconBuilding, IconList, IconReceipt } from '@/components/icons'
import type { Section } from '@/components/layout/SectionLayout'

export type ProcurementTab = 'plans' | 'purchase-orders' | 'suppliers'

/** Title-menu pages of the procurement screens (rendered by the `/procurement/_sections` layout route). */
export const procurementSections: Section<ProcurementTab>[] = [
  { value: 'plans', label: 'แผนจัดซื้อ', description: 'วางแผนซื้อตามยอดที่ต้องผลิต', icon: <IconList />, path: '/procurement/plans' },
  { value: 'purchase-orders', label: 'ใบสั่งซื้อ', description: 'ติดตามการสั่งและรับของ', icon: <IconReceipt />, path: '/procurement/purchase-orders' },
  { value: 'suppliers', label: 'ซัพพลายเออร์', description: 'ผู้ขายและจุดรับสินค้า', icon: <IconBuilding />, path: '/procurement/suppliers' },
]
