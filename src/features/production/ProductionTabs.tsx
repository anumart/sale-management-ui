import { IconBox, IconCalendar, IconChart, IconFactory, IconList, IconWrench } from '@/components/icons'
import type { Section } from '@/components/layout/SectionLayout'

export type ProductionTab = 'planning' | 'orders' | 'finished-goods' | 'raw-materials' | 'capacity' | 'lines'

/** Title-menu pages of the production screens (rendered by the `/production/_sections` layout route). */
export const productionSections: Section<ProductionTab>[] = [
  { value: 'planning', label: 'วางแผนผลิต', description: 'เลือกงาน ตรวจวัตถุดิบ สั่งผลิต', icon: <IconCalendar />, path: '/production/planning' },
  { value: 'orders', label: 'ใบสั่งผลิต', description: 'เบิกของ ตรวจ QC ปิดงาน', icon: <IconFactory />, path: '/production/orders' },
  { value: 'finished-goods', label: 'สินค้าสำเร็จรูป', description: 'สต็อกและ LOT พร้อมขาย', icon: <IconBox />, path: '/production/finished-goods' },
  { value: 'raw-materials', label: 'สต็อกวัตถุดิบ', description: 'คงเหลือ จอง และความเคลื่อนไหว', icon: <IconList />, path: '/production/raw-materials' },
  { value: 'capacity', label: 'คำนวณกำลังผลิต', description: 'ผลิตอะไรได้กี่ชิ้น', icon: <IconChart />, path: '/production/capacity' },
  { value: 'lines', label: 'ไลน์ผลิต', description: 'สถานะและการซ่อมบำรุง', icon: <IconWrench />, path: '/production/lines' },
]
