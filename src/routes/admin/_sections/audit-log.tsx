import { createFileRoute } from '@tanstack/react-router'
import { AuditLogPage } from '@/features/audit/AuditLogPage'

export const Route = createFileRoute('/admin/_sections/audit-log')({ component: AuditLogPage })
