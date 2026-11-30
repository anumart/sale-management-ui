import { Link } from '@tanstack/react-router'
import { Alert, EmptyState, SectionHeading, StatusPill } from '@/components/ui'
import { finishedGoodById } from '@/features/procurement/mockData'
import { lineStatusLabel, lineStatusTone, orderStatusLabel, orderStatusTone, qcStatusLabel } from '@/features/production/utils'
import { formatDateTime, formatNumber } from '@/lib/format'
import type { DashboardData } from '../useDashboard'
import { HeadingLink, ListPanel, panelClass, rowClass } from './Panel'

/** The single production line and what's on it: running orders first, then the queue. */
export function ProductionCard({ data }: { data: DashboardData }) {
  const line = data.lines[0]
  const orders = [...data.inProduction, ...data.queued].slice(0, 4)

  return (
    <section>
      <SectionHeading
        title="ไลน์ผลิต"
        subtitle={
          line && (
            <span className="flex flex-wrap items-center gap-2">
              {line.code} · {formatNumber(line.capacityPerHour)} ชิ้น/ชม.
              <StatusPill tone={lineStatusTone[line.status]}>{lineStatusLabel[line.status]}</StatusPill>
            </span>
          )
        }
        action={<HeadingLink to="/production/orders">ใบสั่งผลิตทั้งหมด</HeadingLink>}
      />

      {data.lineDown.length > 0 && (
        <Alert tone="danger" title="ไลน์ผลิตปิดซ่อม" className="mb-3">
          ผลิตไม่ได้จนกว่าจะเปิดไลน์ ใบสั่งผลิตที่รอคิวจะเลื่อนออกไป
        </Alert>
      )}

      {orders.length === 0 ? (
        <div className={panelClass}>
          <EmptyState title="ไม่มีใบสั่งผลิตที่กำลังผลิตหรือรอคิว" className="px-4 py-8 text-center" />
        </div>
      ) : (
        <ListPanel>
          {orders.map((o) => {
            const fg = finishedGoodById(o.finishedGoodId)
            return (
              <li key={o.id}>
                <Link to="/production/orders/$orderId" params={{ orderId: o.id }} className={rowClass}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{fg?.name}</span>
                    <span className="block text-sm text-muted">
                      {o.orderNumber} · {formatNumber(o.plannedQuantity)} {fg?.unit}
                      {o.startDate && ` · เริ่ม ${formatDateTime(o.startDate)}`}
                      {o.status === 'in_production' && ` · QC ${qcStatusLabel[o.qcStatus]}`}
                    </span>
                  </span>
                  <StatusPill tone={orderStatusTone[o.status]}>{orderStatusLabel[o.status]}</StatusPill>
                </Link>
              </li>
            )
          })}
        </ListPanel>
      )}
    </section>
  )
}
