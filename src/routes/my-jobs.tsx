import { createFileRoute } from '@tanstack/react-router'
import { MyJobsPage } from '@/features/logistics/MyJobsPage'

export const Route = createFileRoute('/my-jobs')({ component: MyJobsPage })
