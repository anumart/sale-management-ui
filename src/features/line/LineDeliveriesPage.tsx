import { useState } from 'react'
import { IconArrowUpRight, IconEye } from '@/components/icons'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button, DateRangePicker, FilterSelect, FilterSheet, ListToolbar, Modal, MultiSelectList, RecordTable, SectionHeading, StatusPill, useFilterSheet, type CriteriaChip, type DataTableColumn, type PillTone } from '@/components/ui'
import { useNotificationStore } from '@/features/notifications/store'
import type { DeliveryStatus, EventType, LineDelivery, LineErrorCode, SkipReason } from '@/features/notifications/types'
import { useUsersStore } from '@/features/users/store'
import { fullName } from '@/features/users/utils'
import { useListCriteria } from '@/hooks/useListCriteria'
import { countBy, dateRangeText, inDateRange, matchesText, sumCounts } from '@/lib/criteria'
import { formatDateTime } from '@/lib/format'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'

const statuses: DeliveryStatus[] = ['sent', 'failed', 'skipped', 'pending', 'sending']
const statusLabel: Record<DeliveryStatus, string> = { sent: 'ส่งผ่าน', failed: 'ไม่ผ่าน', skipped: 'ข้าม', pending: 'รอส่ง', sending: 'กำลังส่ง' }
const statusTone: Record<DeliveryStatus, PillTone> = { sent: 'success', failed: 'danger', skipped: 'neutral', pending: 'warning', sending: 'info' }
const eventLabel: Record<EventType, string> = {
  'runsheet.ready': 'ใบวิ่งรถพร้อม',
  'deliverysheet.ready': 'ใบส่งของพร้อม',
  'production_order.confirmed': 'ยืนยันใบสั่งผลิต',
  'production_line.maintenance': 'ไลน์ปิดซ่อม',
}
const skipLabel: Record<SkipReason, string> = { line_disabled: 'ปิดการส่ง LINE', not_linked: 'ยังไม่เชื่อม LINE', blocked: 'ผู้ใช้บล็อก OA', user_inactive: 'บัญชีปิดอยู่' }
const errorLabel: Record<LineErrorCode, string> = {
  bad_request: 'ข้อความหรือผู้รับไม่ถูกต้อง',
  auth_error: 'access token ผิดหรือหมดอายุ',
  quota_exceeded: 'โควตาข้อความเดือนนี้หมด',
  rate_limited: 'ส่งเร็วเกินกำหนด',
  server_error: 'LINE ขัดข้อง',
  timeout: 'ไม่ได้รับคำตอบภายในเวลา',
  network: 'เชื่อมต่อ LINE ไม่ได้',
}
const reasonOf = (d: LineDelivery) => (d.skipReason ? skipLabel[d.skipReason] : d.errorCode ? errorLabel[d.errorCode] : '—')

interface Criteria {
  query: string
  status: DeliveryStatus | 'all'
  events: string[]
  userIds: string[]
  from: string
  to: string
}
const emptyCriteria: Criteria = { query: '', status: 'all', events: [], userIds: [], from: '', to: '' }

export function LineDeliveriesPage() {
  const deliveries = useNotificationStore((s) => s.deliveries)
  const recipients = useNotificationStore((s) => s.recipients)
  const notifications = useNotificationStore((s) => s.notifications)
  const resend = useNotificationStore((s) => s.resend)
  const users = useUsersStore((s) => s.users)
  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  const sheet = useFilterSheet()
  const [openId, setOpenId] = useState<string | null>(null)

  const all = deliveries.flatMap((d) => {
    const recipient = recipients.find((r) => r.id === d.recipientId)
    const notification = notifications.find((n) => n.id === recipient?.notificationId)
    if (!recipient || !notification) return []
    const user = users.find((u) => u.id === recipient.userId)
    return [{ d, notification, userId: recipient.userId, name: user ? fullName(user) : '—', resent: deliveries.some((x) => x.resentFromDeliveryId === d.id) }]
  })
  type Row = (typeof all)[number]

  const needle = criteria.query.trim().toLowerCase()
  const matches = (r: Row, skip?: 'status') => {
    if (skip !== 'status' && criteria.status !== 'all' && r.d.status !== criteria.status) return false
    if (criteria.events.length && !criteria.events.includes(r.notification.eventType)) return false
    if (criteria.userIds.length && !criteria.userIds.includes(r.userId)) return false
    if (!inDateRange(r.d.createdAt, criteria.from, criteria.to)) return false
    return matchesText(needle, r.name, r.notification.title, r.notification.body)
  }
  const rows = all.filter((r) => matches(r))
  // The summary follows every filter but the status itself
  const counts = countBy(all.filter((r) => matches(r, 'status')), (r) => r.d.status)
  const opened = all.find((r) => r.d.id === openId)

  const chips: CriteriaChip[] = [
    ...criteria.events.map((e) => ({ key: e, label: 'เหตุการณ์', value: eventLabel[e as EventType], onRemove: () => update({ events: criteria.events.filter((x) => x !== e) }) })),
    ...criteria.userIds.map((id) => ({ key: id, label: 'ผู้รับ', value: all.find((r) => r.userId === id)?.name ?? id, onRemove: () => update({ userIds: criteria.userIds.filter((x) => x !== id) }) })),
    ...(criteria.from || criteria.to ? [{ key: 'date', label: 'วันที่', value: dateRangeText(criteria.from, criteria.to), onRemove: () => update({ from: '', to: '' }) }] : []),
  ]
  const hasCriteria = chips.length > 0 || !!criteria.query || criteria.status !== 'all'

  const handleResend = async (r: Row) => {
    const ok = await confirm({ title: `ส่งใหม่ให้ ${r.name}?`, message: 'สร้างการส่งรายการใหม่ รายการเดิมเก็บไว้เป็นประวัติ', confirmLabel: 'ส่งใหม่', tone: 'primary' })
    if (!ok) return
    if (resend(r.d.id)) toast.success('สร้างการส่งใหม่แล้ว ดูผลที่รายการบนสุด')
    else toast.error('รายการนี้ส่งใหม่แล้ว')
  }

  const columns: DataTableColumn<Row>[] = [
    { key: 'at', label: 'เวลา', sortValue: (r) => r.d.createdAt, render: (r) => formatDateTime(r.d.createdAt) },
    { key: 'event', label: 'เหตุการณ์', sortValue: (r) => eventLabel[r.notification.eventType], render: (r) => eventLabel[r.notification.eventType] },
    { key: 'to', label: 'ผู้รับ', sortValue: (r) => r.name, render: (r) => <span className="font-semibold">{r.name}</span> },
    { key: 'status', label: 'สถานะ', sortValue: (r) => r.d.status, render: (r) => <StatusPill tone={statusTone[r.d.status]}>{statusLabel[r.d.status]}</StatusPill> },
    { key: 'attempts', label: 'ครั้งที่ลอง', sortValue: (r) => r.d.attempts.length, render: (r) => <span className="tabular-nums">{r.d.attempts.length}</span> },
    { key: 'reason', label: 'เหตุผล', sortValue: (r) => reasonOf(r.d), render: (r) => <span className="text-muted">{reasonOf(r.d)}</span> },
  ]

  return (
    <>
      <PageHeading section="ผู้ดูแลระบบ" title="ประวัติการส่ง LINE" />
      <section>
        <SectionHeading title="การส่งทั้งหมด" subtitle="ส่งผ่าน = LINE รับข้อความแล้ว (ไม่ได้หมายถึงผู้ใช้เปิดอ่าน)" />
        <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
          {(['sent', 'failed', 'skipped', 'pending'] as DeliveryStatus[]).map((s) => (
            <div key={s} className="min-w-0 rounded-card glass p-4 shadow-card">
              <StatusPill tone={statusTone[s]}>{statusLabel[s]}</StatusPill>
              <p className="mt-2 text-display font-bold tabular-nums">{counts.get(s) ?? 0}</p>
            </div>
          ))}
        </div>
        <ListToolbar
          searchLabel="ค้นหาการส่ง LINE"
          searchPlaceholder="ค้นหาผู้รับ, ข้อความ"
          query={criteria.query}
          onQueryChange={(query) => update({ query })}
          filters={
            <FilterSelect
              label="สถานะ"
              value={criteria.status}
              neutralValue="all"
              onChange={(status) => update({ status })}
              options={[{ value: 'all' as const, label: 'ทั้งหมด', count: sumCounts(counts) }, ...statuses.map((s) => ({ value: s, label: statusLabel[s], tone: statusTone[s], count: counts.get(s) ?? 0 }))]}
              className="w-full sm:w-64"
            />
          }
          sheetCount={criteria.events.length + criteria.userIds.length + (criteria.from || criteria.to ? 1 : 0)}
          onOpenSheet={sheet.openSheet}
          chips={chips}
          resultText={`พบ ${rows.length} จาก ${all.length} รายการ`}
          hasCriteria={hasCriteria}
          onClear={clear}
        />
        <RecordTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.d.id}
          defaultSort={{ key: 'at', dir: 'desc' }}
          page={page}
          onPageChange={setPage}
          emptyTitle="ไม่พบรายการ"
          renderActions={(r) => (
            <>
              <Button size="sm" variant="soft" iconOnly round outlined aria-label={`รายละเอียด ${r.name}`} tooltip="รายละเอียด" onClick={() => setOpenId(r.d.id)}>
                <IconEye />
              </Button>
              {r.d.status === 'failed' && !r.resent && (
                <Button size="sm" variant="accent" iconOnly round outlined aria-label={`ส่งใหม่ ${r.name}`} tooltip="ส่งใหม่" onClick={() => handleResend(r)}>
                  <IconArrowUpRight />
                </Button>
              )}
            </>
          )}
        />
      </section>

      <FilterSheet open={sheet.open} onClose={sheet.closeSheet} title="ตัวกรองการส่ง LINE" resultCount={rows.length} onClear={() => update({ events: [], userIds: [], from: '', to: '' })}>
        <MultiSelectList label="เหตุการณ์" options={Object.entries(eventLabel).map(([value, label]) => ({ value, label }))} value={criteria.events} onChange={(events) => update({ events })} />
        <MultiSelectList
          label="ผู้รับ"
          options={[...new Map(all.map((r) => [r.userId, r.name]))].map(([value, label]) => ({ value, label }))}
          value={criteria.userIds}
          onChange={(userIds) => update({ userIds })}
        />
        <DateRangePicker label="วันที่ส่ง" from={criteria.from} to={criteria.to} onChange={(from, to) => update({ from, to })} />
      </FilterSheet>

      <Modal open={!!opened} onClose={() => setOpenId(null)} title="รายละเอียดการส่ง" description={opened ? `${opened.name} · ${eventLabel[opened.notification.eventType]}` : ''} footer={<Button variant="soft" onClick={() => setOpenId(null)}>ปิด</Button>}>
        {opened && (
          <div className="space-y-4">
            <div className="rounded-control bg-fill p-4">
              <p className="font-semibold">{opened.notification.title}</p>
              <p className="text-ink-2">{opened.notification.body}</p>
            </div>
            <p>
              <StatusPill tone={statusTone[opened.d.status]}>{statusLabel[opened.d.status]}</StatusPill> <span className="text-muted">{reasonOf(opened.d)}</span>
              {opened.d.resentFromDeliveryId && <span className="text-muted"> · ส่งใหม่ด้วยมือ</span>}
            </p>
            {opened.d.attempts.length === 0 ? (
              <p className="text-muted">ไม่ได้เรียก LINE</p>
            ) : (
              <ol className="space-y-2">
                {opened.d.attempts.map((a) => (
                  <li key={a.attemptNo} className="rounded-control border border-line px-4 py-3 text-sm">
                    <p className="font-semibold">
                      ครั้งที่ {a.attemptNo} · {formatDateTime(a.startedAt)}
                    </p>
                    <p className="text-muted wrap-anywhere">
                      HTTP {a.httpStatus ?? '—'} · {a.durationMs ?? '—'} ms · request id {a.lineRequestId ?? '—'}
                    </p>
                    {a.errorMessage && <p className="text-danger-fg">{a.errorMessage}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </Modal>
    </>
  )
}
