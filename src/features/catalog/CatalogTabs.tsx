import { IconBox, IconList } from '@/components/icons'
import type { Section } from '@/components/layout/SectionLayout'

export type CatalogTab = 'finished-goods' | 'raw-materials' | 'families'

/** Title-menu pages of the master-data screens (rendered by the `/catalog/_sections` layout route). */
export const catalogSections: Section<CatalogTab>[] = [
  { value: 'finished-goods', label: 'สินค้าสำเร็จรูป', description: 'ราคาและสูตรการผลิต', icon: <IconBox />, path: '/catalog/finished-goods' },
  { value: 'raw-materials', label: 'วัตถุดิบ', description: 'รายการวัตถุดิบระดับ SKU', icon: <IconList />, path: '/catalog/raw-materials' },
  { value: 'families', label: 'ตระกูลวัตถุดิบ', description: 'จัดกลุ่มพันธุ์เดียวกัน', icon: <IconList />, path: '/catalog/families' },
]
