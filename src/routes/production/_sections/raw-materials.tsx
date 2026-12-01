import { createFileRoute } from '@tanstack/react-router'
import { RawMaterialStockPage } from '@/features/production/RawMaterialStockPage'

export const Route = createFileRoute('/production/_sections/raw-materials')({ component: RawMaterialStockPage })
