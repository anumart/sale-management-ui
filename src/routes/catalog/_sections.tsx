import { createFileRoute } from '@tanstack/react-router'
import { SectionLayout } from '@/components/layout/SectionLayout'
import { catalogSections } from '@/features/catalog/CatalogTabs'

/** Pathless layout for the tabbed master-data pages: keeps the top bar + title menu mounted across page switches. */
export const Route = createFileRoute('/catalog/_sections')({
  component: () => <SectionLayout title="ข้อมูลหลัก" sections={catalogSections} />,
})
