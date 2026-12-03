import { create } from 'zustand'
import { getCurrentMe } from '@/features/auth/api'
import type { AppUser } from '@/features/users/types'
import { loadSaved, saveLocal } from '@/lib/localState'
import { seedAudit } from './mockData'
import type { AuditAction, AuditChange, AuditLog } from './types'

const STORAGE_KEY = 'audit'
const LIMIT = 500

export const useAuditStore = create<{ logs: AuditLog[] }>(() => ({ logs: loadSaved(STORAGE_KEY, seedAudit, Array.isArray) }))

type AuditActor = Pick<AppUser, 'id' | 'firstName' | 'lastName' | 'role'>

export interface AuditInput {
  action: AuditAction
  entityType: string
  entityId?: string | null
  entityLabel?: string | null
  summary: string
  changes?: AuditChange[]
  /** Defaults to the signed-in user from GET /me cache; null for the system or an unknown visitor */
  actor?: AuditActor | null
}

export function logAudit({ actor, entityId = null, entityLabel = null, changes = [], ...rest }: AuditInput) {
  const who = actor === undefined ? getCurrentMe() : actor
  const entry: AuditLog = {
    ...rest,
    id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    occurredAt: new Date().toISOString(),
    actorUserId: who?.id ?? null,
    actorName: who ? `${who.firstName} ${who.lastName}` : 'system',
    actorRole: who?.role ?? null,
    entityId,
    entityLabel,
    changes,
    // The real values come from the API request
    ipAddress: '127.0.0.1',
    userAgent: navigator.userAgent,
    requestId: null,
  }
  const logs = [entry, ...useAuditStore.getState().logs].slice(0, LIMIT)
  useAuditStore.setState({ logs })
  saveLocal(STORAGE_KEY, logs)
}

const text = (value: unknown) => (value === null || value === undefined || value === '' ? '—' : Array.isArray(value) ? value.join(', ') : String(value))

/** The labelled fields that differ between two versions of a record */
export function diffChanges(before: object, after: object, labels: Record<string, string>): AuditChange[] {
  const a = before as Record<string, unknown>
  const b = after as Record<string, unknown>
  return Object.entries(labels)
    .filter(([field]) => text(a[field]) !== text(b[field]))
    .map(([field, label]) => ({ field, label, from: text(a[field]), to: text(b[field]) }))
}
