import { IconBox, IconList, IconMapPin, IconTruck } from '@/components/icons'
import type { Section } from '@/components/layout/SectionLayout'

export type LogisticsTab = 'vehicles' | 'routes' | 'run-sheets' | 'delivery-sheets'

/** Title-menu pages of the logistics screens (rendered by the `/logistics/_sections` layout route). */
export const logisticsSections: Section<LogisticsTab>[] = [
  { value: 'run-sheets', label: 'ใบวิ่งรถ', description: 'รอบรับของจากซัพพลายเออร์', icon: <IconList />, path: '/logistics/run-sheets' },
  { value: 'delivery-sheets', label: 'ใบส่งของ', description: 'เที่ยวส่งของถึงร้านและลูกค้า', icon: <IconBox />, path: '/logistics/delivery-sheets' },
  { value: 'vehicles', label: 'รถ', description: 'ข้อมูลรถที่ใช้งาน', icon: <IconTruck />, path: '/logistics/vehicles' },
  { value: 'routes', label: 'เส้นทางรถ', description: 'ลำดับจุดรับและวันที่วิ่ง', icon: <IconMapPin />, path: '/logistics/routes' },
]
