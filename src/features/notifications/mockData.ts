import type { DeliveryAttempt, EventType, LineDelivery, LineErrorCode, Notification, Recipient } from './types'

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()

const seed = (i: number, hours: number, eventType: EventType, title: string, body: string, linkPath: string): Notification => ({
  id: `nt-seed-${i}`,
  eventType,
  title,
  body,
  linkPath,
  dedupeKey: `seed:${i}`,
  createdAt: hoursAgo(hours),
})

export const seedNotifications: Notification[] = [
  seed(1, 3, 'runsheet.ready', 'ใบวิ่งรถพร้อมแล้ว', 'RS-2026-0925-VH001 · รถ VH-001 · เส้นทาง A (วนเหนือ)', '/logistics/run-sheets/rs-1'),
  seed(2, 28, 'production_order.confirmed', 'ใบสั่งผลิตยืนยันแล้ว', 'มีใบสั่งผลิตใหม่รอเริ่มผลิต', '/production/orders'),
  seed(3, 52, 'production_line.maintenance', 'ไลน์ผลิตปิดซ่อม', 'ไลน์ LINE-1 ปิดซ่อม', '/production/lines'),
]

const recipient = (i: number, notificationId: number, userId: string, read: boolean): Recipient => ({
  id: `rc-seed-${i}`,
  notificationId: `nt-seed-${notificationId}`,
  userId,
  readAt: read ? hoursAgo(1) : null,
})

export const seedRecipients: Recipient[] = [
  recipient(1, 1, 'u-3', false),
  recipient(2, 2, 'u-6', false),
  recipient(3, 2, 'u-7', false),
  recipient(4, 3, 'u-6', true),
  recipient(5, 3, 'u-7', true),
]

const attempt = (attemptNo: number, hours: number, httpStatus: number | null, errorCode: LineErrorCode | null, errorMessage: string | null): DeliveryAttempt => ({
  attemptNo,
  startedAt: hoursAgo(hours),
  durationMs: errorCode === 'timeout' ? 10_000 : 210,
  httpStatus,
  lineRequestId: httpStatus ? `seed-${httpStatus}-${attemptNo}` : null,
  errorCode,
  errorMessage,
})

const delivery = (i: number, recipientId: number, hours: number, patch: Partial<LineDelivery>): LineDelivery => ({
  id: `dl-seed-${i}`,
  recipientId: `rc-seed-${recipientId}`,
  status: 'sent',
  skipReason: null,
  errorCode: null,
  attempts: [attempt(1, hours, 200, null, null)],
  resentFromDeliveryId: null,
  resentByUserId: null,
  createdAt: hoursAgo(hours),
  ...patch,
})

export const seedDeliveries: LineDelivery[] = [
  delivery(1, 1, 3, {}),
  delivery(2, 2, 28, {
    status: 'failed',
    errorCode: 'server_error',
    attempts: [
      attempt(1, 28, 500, 'server_error', 'Internal server error'),
      attempt(2, 27.9, null, 'timeout', 'ไม่ได้รับคำตอบภายในเวลา'),
      attempt(3, 27.8, 503, 'server_error', 'Service unavailable'),
    ],
  }),
  delivery(3, 3, 28, { status: 'skipped', skipReason: 'not_linked', attempts: [] }),
  delivery(4, 4, 52, { status: 'failed', errorCode: 'quota_exceeded', attempts: [attempt(1, 52, 429, 'quota_exceeded', 'You have reached your monthly limit.')] }),
  delivery(5, 5, 52, { status: 'skipped', skipReason: 'not_linked', attempts: [] }),
]
