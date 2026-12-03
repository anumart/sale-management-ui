import { create } from 'zustand'
import { logAudit } from '@/features/audit/store'
import { getCurrentMe } from '@/features/auth/api'
import { useLineConfigStore } from '@/features/line/configStore'
import { userById } from '@/features/users/store'
import { fullName } from '@/features/users/utils'
import { seedDeliveries, seedNotifications, seedRecipients } from './mockData'
import type { DeliveryAttempt, LineDelivery, Notification, Recipient, SkipReason } from './types'

const newId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

const accepted = (attemptNo: number): DeliveryAttempt => ({
  attemptNo,
  startedAt: new Date().toISOString(),
  durationMs: 180,
  httpStatus: 200,
  lineRequestId: newId('line'),
  errorCode: null,
  errorMessage: null,
})

/** Simulates the background worker: skipped when LINE cannot reach the user, otherwise accepted at once */
function pushToLine(recipientId: string, userId: string): LineDelivery {
  const user = userById(userId)
  const skipReason: SkipReason | null = !useLineConfigStore.getState().config.enabled
    ? 'line_disabled'
    : !user?.isActive
      ? 'user_inactive'
      : user.lineStatus === 'unlinked'
        ? 'not_linked'
        : user.lineStatus === 'blocked'
          ? 'blocked'
          : null
  return {
    id: newId('dl'),
    recipientId,
    status: skipReason ? 'skipped' : 'sent',
    skipReason,
    errorCode: null,
    attempts: skipReason ? [] : [accepted(1)],
    resentFromDeliveryId: null,
    resentByUserId: null,
    createdAt: new Date().toISOString(),
  }
}

interface NotificationState {
  notifications: Notification[]
  recipients: Recipient[]
  deliveries: LineDelivery[]
  /** Recipients are fixed when the event happens. A repeated dedupeKey is ignored. */
  notify: (input: Omit<Notification, 'id' | 'createdAt'>, userIds: string[]) => void
  markRead: (userId: string, notificationId: string) => void
  markAllRead: (userId: string) => void
  /** Manual resend of a failed delivery: a new delivery, the old one stays as history */
  resend: (deliveryId: string) => boolean
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: seedNotifications,
  recipients: seedRecipients,
  deliveries: seedDeliveries,

  notify: (input, userIds) => {
    const { notifications, recipients, deliveries } = get()
    if (userIds.length === 0 || notifications.some((n) => n.dedupeKey === input.dedupeKey)) return
    const notification: Notification = { ...input, id: newId('nt'), createdAt: new Date().toISOString() }
    const added = userIds.map((userId): Recipient => ({ id: newId('rc'), notificationId: notification.id, userId, readAt: null }))
    set({
      notifications: [notification, ...notifications],
      recipients: [...added, ...recipients],
      deliveries: [...added.map((r) => pushToLine(r.id, r.userId)), ...deliveries],
    })
  },

  markRead: (userId, notificationId) =>
    set({
      recipients: get().recipients.map((r) => (r.userId === userId && r.notificationId === notificationId && !r.readAt ? { ...r, readAt: new Date().toISOString() } : r)),
    }),

  markAllRead: (userId) => set({ recipients: get().recipients.map((r) => (r.userId === userId && !r.readAt ? { ...r, readAt: new Date().toISOString() } : r)) }),

  resend: (deliveryId) => {
    const { deliveries, recipients } = get()
    const old = deliveries.find((d) => d.id === deliveryId)
    const recipient = recipients.find((r) => r.id === old?.recipientId)
    if (!old || !recipient || old.status !== 'failed' || deliveries.some((d) => d.resentFromDeliveryId === old.id)) return false
    const next = { ...pushToLine(recipient.id, recipient.userId), resentFromDeliveryId: old.id, resentByUserId: getCurrentMe()?.id ?? null }
    set({ deliveries: [next, ...deliveries] })
    const user = userById(recipient.userId)
    logAudit({ action: 'resend', entityType: 'NotificationDelivery', entityId: next.id, entityLabel: user ? fullName(user) : null, summary: 'ส่ง LINE ใหม่ด้วยมือ' })
    return true
  },
}))
