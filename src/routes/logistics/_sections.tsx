import { createFileRoute } from '@tanstack/react-router'
import { SectionLayout } from '@/components/layout/SectionLayout'
import { logisticsSections } from '@/features/logistics/LogisticsTabs'

/** Pathless layout for the tabbed logistics pages: keeps the top bar + title menu mounted across page switches. */
export const Route = createFileRoute('/logistics/_sections')({
  component: () => <SectionLayout title="ขนส่ง" sections={logisticsSections} />,
})
