export const auditActions = [
  'create',
  'update',
  'delete',
  'status_change',
  'activate',
  'deactivate',
  'login_success',
  'login_failed',
  'logout',
  'account_locked',
  'password_change',
  'password_reset',
  'unlock',
  'line_link',
  'line_unlink',
  'resend',
  'export',
] as const
export type AuditAction = (typeof auditActions)[number]

/** Secrets are recorded as "••••" */
export interface AuditChange {
  field: string
  label: string
  from: string
  to: string
}

/** Append-only record of who did what (SPEC §3.9, DESIGN §22) */
export interface AuditLog {
  id: string
  occurredAt: string
  /** null = system, or a failed login for an unknown phone */
  actorUserId: string | null
  actorName: string
  actorRole: string | null
  action: AuditAction
  entityType: string
  entityId: string | null
  entityLabel: string | null
  summary: string
  changes: AuditChange[]
  ipAddress: string | null
  userAgent: string | null
  requestId: string | null
}
