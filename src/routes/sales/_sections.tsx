import { createFileRoute } from '@tanstack/react-router'
import { SectionLayout } from '@/components/layout/SectionLayout'
import { salesSections } from '@/features/sales/SalesTabs'

/** Pathless layout for the tabbed sales pages: keeps the top bar + title menu mounted across page switches. */
export const Route = createFileRoute('/sales/_sections')({
  component: () => <SectionLayout title="ขายและจัดจำหน่าย" sections={salesSections} />,
})
