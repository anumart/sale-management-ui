import { IconList, IconMessage, IconSettings, IconUsers } from '@/components/icons'
import type { Section } from '@/components/layout/SectionLayout'

export type AdminTab = 'users' | 'settings' | 'line-deliveries' | 'audit-log'

/** Title-menu pages of the admin menu (rendered by the `/admin/_sections` layout route). */
export const adminSections: Section<AdminTab>[] = [
  { value: 'users', label: 'จัดการผู้ใช้', description: 'บัญชี role และการเข้าใช้งาน', icon: <IconUsers />, path: '/admin/users' },
  { value: 'settings', label: 'ตั้งค่าระบบ', description: 'เกณฑ์เตือนและ LINE OA', icon: <IconSettings />, path: '/admin/settings' },
  { value: 'line-deliveries', label: 'ประวัติการส่ง LINE', description: 'ส่งผ่านหรือไม่ และส่งใหม่', icon: <IconMessage />, path: '/admin/line-deliveries' },
  { value: 'audit-log', label: 'Audit Log', description: 'ใครทำอะไร เมื่อไร', icon: <IconList />, path: '/admin/audit-log' },
]
