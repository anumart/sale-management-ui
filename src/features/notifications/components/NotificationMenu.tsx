import { useNavigate } from '@tanstack/react-router'
import { useState, type ReactNode, type UIEvent } from 'react'
import { IconBell, IconCheck, IconFactory, IconTruck, IconWrench } from '@/components/icons'
import { Dropdown, IconButton, SegmentedControl, Spinner } from '@/components/ui'
import { cn } from '@/lib/cn'
import { formatRelative } from '@/lib/format'
import { useUiStore } from '@/stores/uiStore'
import { PAGE_SIZE, useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, type InboxTab } from '../api'
import type { EventType, InboxItem } from '../types'

const eventStyle: Record<EventType, { icon: ReactNode; className: string }> = {
  'runsheet.ready': { icon: <IconTruck />, className: 'bg-primary-soft text-primary-fg' },
  'deliverysheet.ready': { icon: <IconTruck />, className: 'bg-success-bg text-success-fg' },
  'production_order.confirmed': { icon: <IconFactory />, className: 'bg-accent-soft text-accent-dark' },
  'production_line.maintenance': { icon: <IconWrench />, className: 'bg-warning-bg text-warning-fg' },
}

/** Bell button with unread count + notifications panel. The bell is the only place notifications are listed. */
export function NotificationMenu() {
  const [tab, setTab] = useState<InboxTab>('all')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const { data, isLoading, isFetching } = useNotifications(tab, limit)
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()
  const navigate = useNavigate()
  const closeMenu = useUiStore((s) => s.closeMenu)

  const items = data?.items ?? []
  const unread = data?.unread ?? 0

  const open = (n: InboxItem) => {
    if (!n.read) markRead.mutate(n.id)
    closeMenu()
    // The link is a path of this app, saved with the notification
    void navigate({ href: n.linkPath })
  }

  const loadMore = (e: UIEvent<HTMLUListElement>) => {
    const list = e.currentTarget
    if (data?.hasMore && !isFetching && list.scrollTop + list.clientHeight >= list.scrollHeight - 40) setLimit((n) => n + PAGE_SIZE)
  }

  return (
    <Dropdown
      id="notifications"
      fullWidthOnMobile
      className="w-[23.75rem] max-w-[calc(100vw-48px)]"
      trigger={(props) => (
        <IconButton
          icon={<IconBell />}
          count={unread}
          aria-label={unread ? `การแจ้งเตือน ยังไม่อ่าน ${unread} รายการ` : 'การแจ้งเตือน'}
          {...props}
        />
      )}
    >
      <div role="dialog" aria-label="การแจ้งเตือน">
        <div className="border-b border-line px-5 pt-5 pb-3">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-title font-semibold">การแจ้งเตือน</h4>
            <button
              type="button"
              disabled={unread === 0}
              onClick={() => markAll.mutate()}
              className="inline-flex items-center gap-1 text-sm text-primary-fg hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline [&>svg]:size-4"
            >
              <IconCheck />
              อ่านทั้งหมด
            </button>
          </div>
          <SegmentedControl
            variant="light"
            aria-label="กรองการแจ้งเตือน"
            value={tab}
            onChange={(next) => {
              setTab(next)
              setLimit(PAGE_SIZE)
            }}
            options={[
              { value: 'all', label: 'ทั้งหมด' },
              { value: 'unread', label: unread ? `ยังไม่อ่าน (${unread})` : 'ยังไม่อ่าน' },
            ]}
            className="w-full [&>button]:flex-1"
          />
        </div>
        <ul className="max-h-[23.75rem] overflow-y-auto" onScroll={loadMore}>
          {isLoading && (
            <li className="grid place-items-center py-10 text-muted">
              <Spinner />
            </li>
          )}
          {!isLoading && items.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">ไม่มีการแจ้งเตือน</li>}
          {items.map((n) => (
            <li key={n.id} className="border-b border-line last:border-0">
              <button type="button" onClick={() => open(n)} className={cn('relative flex w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-hover', !n.read && 'bg-primary-soft/50')}>
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl [&>svg]:size-5', eventStyle[n.eventType].className)}>{eventStyle[n.eventType].icon}</span>
                <span className="min-w-0 flex-1 pr-4">
                  <span className="block text-control font-semibold">{n.title}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-ink-2">{n.body}</span>
                  <time dateTime={n.createdAt} className="mt-1 block text-xs text-muted">
                    {formatRelative(n.createdAt)}
                  </time>
                </span>
                {!n.read && <span aria-label="ยังไม่อ่าน" className="absolute top-5 right-5 size-2 rounded-full grad-primary" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Dropdown>
  )
}
