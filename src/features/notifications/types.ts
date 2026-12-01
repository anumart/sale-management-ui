export type EventType = 'runsheet.ready' | 'deliverysheet.ready' | 'production_order.confirmed' | 'production_line.maintenance'

/** One per event occurrence: the content, kept as a snapshot (SPEC §3.8, DESIGN §21) */
export interface Notification {
  id: string
  eventType: EventType
  title: string
  body: string
  linkPath: string
  /** Unique, so printing the same document twice notifies once */
  dedupeKey: string
  createdAt: string
}

/** One user's inbox entry */
export interface Recipient {
  id: string
  notificationId: string
  userId: string
  readAt: string | null
}

export type DeliveryStatus = 'pending' | 'sending' | 'sent' | 'failed' | 'skipped'
export type SkipReason = 'line_disabled' | 'not_linked' | 'blocked' | 'user_inactive'
export type LineErrorCode = 'bad_request' | 'auth_error' | 'quota_exceeded' | 'rate_limited' | 'server_error' | 'timeout' | 'network'

export interface DeliveryAttempt {
  attemptNo: number
  startedAt: string
  durationMs: number | null
  httpStatus: number | null
  lineRequestId: string | null
  errorCode: LineErrorCode | null
  errorMessage: string | null
}

/** One LINE push to one recipient */
export interface LineDelivery {
  id: string
  recipientId: string
  status: DeliveryStatus
  skipReason: SkipReason | null
  errorCode: LineErrorCode | null
  attempts: DeliveryAttempt[]
  /** Set on a manual resend: the failed delivery it replaces */
  resentFromDeliveryId: string | null
  resentByUserId: string | null
  createdAt: string
}

/** What the bell shows */
export interface InboxItem {
  id: string
  eventType: EventType
  title: string
  body: string
  linkPath: string
  createdAt: string
  read: boolean
}

export interface Inbox {
  items: InboxItem[]
  unread: number
  hasMore: boolean
}
