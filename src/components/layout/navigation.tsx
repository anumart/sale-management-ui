import { useLocation } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { IconBox, IconCart, IconDashboard, IconEdit, IconFactory, IconMoneyBag, IconSettings, IconTruck } from '@/components/icons'
import { useMe } from '@/features/auth/api'
import { catalogSections } from '@/features/catalog/CatalogTabs'
import { logisticsSections } from '@/features/logistics/LogisticsTabs'
import { procurementSections } from '@/features/procurement/ProcurementTabs'
import { productionSections } from '@/features/production/ProductionTabs'
import { salesSections } from '@/features/sales/SalesTabs'
import type { Section } from './SectionLayout'

export interface NavModule {
  id: string
  label: string
  icon: ReactNode
  /** Landing page of the module */
  to: string
  /** Path prefix that marks the module as current */
  match: string
  /** Sub pages; a module without them is a plain link */
  sections?: Section<string>[]
  /** Moved behind "เพิ่มเติม" on the phone bottom bar */
  overflow?: boolean
}

const group = (id: string, label: string, icon: ReactNode, sections: Section<string>[], overflow?: boolean): NavModule => ({
  id,
  label,
  icon,
  to: sections[0].path,
  match: `/${id}`,
  sections,
  overflow,
})

/** The one menu definition: the sidebar and the bottom bar both read it. Sub pages come from each feature's sections. */
const modules: NavModule[] = [
  { id: 'dashboard', label: 'แดชบอร์ด', icon: <IconDashboard />, to: '/', match: '/' },
  group('procurement', 'จัดซื้อ', <IconCart />, procurementSections),
  group('logistics', 'ขนส่ง', <IconTruck />, logisticsSections),
  group('production', 'ผลิต', <IconFactory />, productionSections, true),
  group('sales', 'ขาย', <IconMoneyBag />, salesSections),
  group('catalog', 'ข้อมูลหลัก', <IconBox />, catalogSections, true),
]

const settingsModule: NavModule = { id: 'settings', label: 'ตั้งค่า', icon: <IconSettings />, to: '/settings', match: '/settings', overflow: true }
// Component showcase for developers — kept out of the production menu (the route still exists)
const devModules: NavModule[] = import.meta.env.DEV
  ? [{ id: 'ui-kit', label: 'UI Kit', icon: <IconEdit />, to: '/ui-kit', match: '/ui-kit', overflow: true }]
  : []

const isUnder = (pathname: string, prefix: string) => (prefix === '/' ? pathname === '/' : pathname === prefix || pathname.startsWith(`${prefix}/`))

/** Menu entries for the signed-in user, with the module and sub page of the current URL. */
export function useNavigation() {
  const { data: me } = useMe()
  const pathname = useLocation({ select: (l) => l.pathname })
  const visible = [...modules, ...(me?.isAdmin ? [settingsModule] : []), ...devModules]
  const current = visible.find((m) => isUnder(pathname, m.match))
  const currentPath = current?.sections?.find((s) => isUnder(pathname, s.path))?.path
  return { modules: visible, currentId: current?.id, currentPath }
}
