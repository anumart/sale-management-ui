import { Link } from '@tanstack/react-router'
import { IconTruck } from '@/components/icons'
import { EmptyState, SectionHeading, StatusPill } from '@/components/ui'
import { useLogisticsStore } from '@/features/logistics/store'
import { orderedValue, stopLines } from '@/features/logistics/stopLines'
import { runSheetStatusLabel, runSheetStatusTone } from '@/features/logistics/utils'
import { useProcurementStore } from '@/features/procurement/store'
import { formatDate } from '@/features/sales/utils'
import { formatCurrency } from '@/lib/format'
import type { DashboardData } from '../useDashboard'
import { HeadingLink, ListPanel, panelClass, rowClass } from './Panel'

/** Latest run sheets, open ones first — the pickup side of the flow (FLOW 3a/3b). */
export function RunSheetsCard({ data }: { data: DashboardData }) {
  const vehicles = useLogisticsStore((s) => s.vehicles)
  const purchaseOrders = useProcurementStore((s) => s.purchaseOrders)
  const rows = [...data.runSheets]
    .sort((a, b) => Number(a.status === 'completed') - Number(b.status === 'completed') || b.runDate.localeCompare(a.runDate))
    .slice(0, 4)

  return (
    <section>
      <SectionHeading
        title="ใบวิ่งรถ"
        subtitle={data.openRunSheets.length ? `ยังไม่ปิด ${data.openRunSheets.length} ใบ` : 'ปิดครบทุกใบแล้ว'}
        action={<HeadingLink to="/logistics/run-sheets/generate">สร้างใบวิ่งรถ</HeadingLink>}
      />
      {rows.length === 0 ? (
        <div className={panelClass}>
          <EmptyState title="ยังไม่มีใบวิ่งรถ" className="px-4 py-8 text-center" />
        </div>
      ) : (
        <ListPanel>
          {rows.map((r) => {
            const vehicle = vehicles.find((v) => v.id === r.vehicleId)
            const value = r.stops.flatMap((s) => stopLines(s, purchaseOrders)).reduce((sum, l) => sum + orderedValue(l), 0)
            return (
              <li key={r.id}>
                <Link to="/logistics/run-sheets/$runSheetId" params={{ runSheetId: r.id }} className={rowClass}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-theme-soft text-theme-fg [&>svg]:size-5">
                    <IconTruck />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.runSheetNumber}</span>
                    <span className="block text-sm text-muted">
                      {formatDate(r.runDate)} · {vehicle ? `${vehicle.licensePlate} · ${vehicle.driverName}` : '-'} · {r.stops.length} จุด · {formatCurrency(value)}
                    </span>
                  </span>
                  <StatusPill tone={runSheetStatusTone[r.status]}>{runSheetStatusLabel[r.status]}</StatusPill>
                </Link>
              </li>
            )
          })}
        </ListPanel>
      )}
    </section>
  )
}
