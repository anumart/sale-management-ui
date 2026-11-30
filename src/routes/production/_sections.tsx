import { createFileRoute } from '@tanstack/react-router'
import { SectionLayout } from '@/components/layout/SectionLayout'
import { productionSections } from '@/features/production/ProductionTabs'

/** Pathless layout for the tabbed production pages: keeps the top bar + title menu mounted across page switches. */
export const Route = createFileRoute('/production/_sections')({
  component: () => <SectionLayout title="ผลิต" sections={productionSections} />,
})
