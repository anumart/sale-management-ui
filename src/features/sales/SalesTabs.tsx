import { IconCalendar, IconChart, IconInbox, IconTrendUp, IconMapPin, IconReceipt, IconTruck, IconUsers } from '@/components/icons'
import type { Section } from '@/components/layout/SectionLayout'

export type SalesTab = 'orders' | 'routes' | 'estimates' | 'customers' | 'visits' | 'reports' | 'invoices' | 'performance'

/** Title-menu pages of the sales & distribution screens (rendered by the `/sales/_sections` layout route). */
export const salesSections: Section<SalesTab>[] = [
  { value: 'orders', label: 'คำสั่งซื้อ', description: 'รับและติดตามออเดอร์', icon: <IconInbox />, path: '/sales/orders' },
  { value: 'routes', label: 'สายฝากขาย', description: 'เส้นทางและร้านในสาย', icon: <IconTruck />, path: '/sales/consignment-routes' },
  { value: 'estimates', label: 'ยอดประเมินลงร้าน', description: 'จำนวนที่จะลงแต่ละร้าน', icon: <IconCalendar />, path: '/sales/estimates' },
  { value: 'visits', label: 'เข้าร้าน', description: 'บันทึกการเข้าร้าน', icon: <IconMapPin />, path: '/sales/visits' },
  { value: 'reports', label: 'ยอดขายจากร้าน', description: 'ยอดที่ร้านแจ้งว่าขายได้', icon: <IconChart />, path: '/sales/reports' },
  { value: 'invoices', label: 'ใบแจ้งหนี้', description: 'ออกบิลและรับชำระ', icon: <IconReceipt />, path: '/sales/invoices' },
  { value: 'performance', label: 'สรุปผลฝากขาย', description: 'ผลรายสัปดาห์ของร้านฝากขาย', icon: <IconTrendUp />, path: '/sales/performance' },
  { value: 'customers', label: 'ลูกค้า', description: 'ลูกค้าและร้านฝากขาย', icon: <IconUsers />, path: '/sales/customers' },
]
