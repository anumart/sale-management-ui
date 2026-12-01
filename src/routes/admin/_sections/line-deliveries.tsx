import { createFileRoute } from '@tanstack/react-router'
import { LineDeliveriesPage } from '@/features/line/LineDeliveriesPage'

export const Route = createFileRoute('/admin/_sections/line-deliveries')({ component: LineDeliveriesPage })
