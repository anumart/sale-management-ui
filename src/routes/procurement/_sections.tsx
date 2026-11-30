import { createFileRoute } from '@tanstack/react-router'
import { SectionLayout } from '@/components/layout/SectionLayout'
import { procurementSections } from '@/features/procurement/ProcurementTabs'

/** Pathless layout for the tabbed procurement pages: keeps the top bar + title menu mounted across page switches. */
export const Route = createFileRoute('/procurement/_sections')({
  component: () => <SectionLayout title="จัดซื้อ" sections={procurementSections} />,
})
