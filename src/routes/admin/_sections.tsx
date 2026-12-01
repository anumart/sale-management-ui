import { createFileRoute } from '@tanstack/react-router'
import { SectionLayout } from '@/components/layout/SectionLayout'
import { adminSections } from '@/features/admin/AdminTabs'

/** Pathless layout for the admin pages (admin only, see lib/permissions.ts). */
export const Route = createFileRoute('/admin/_sections')({
  component: () => <SectionLayout title="ผู้ดูแลระบบ" sections={adminSections} />,
})
