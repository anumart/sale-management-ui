import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { IconBox, IconCart, IconClock, IconFactory, IconList, IconReceipt, IconTruck } from '@/components/icons'
import { SectionHeading } from '@/components/ui'
import { cn } from '@/lib/cn'
import { formatCurrency, formatNumber } from '@/lib/format'
import type { DashboardData } from '../useDashboard'
import { panelClass } from './Panel'

interface Stage {
  key: string
  icon: ReactNode
  label: string
  count: number
  unit: string
  note: string
  to: string
}

/**
 * The end-to-end flow from the spec (plan → PO → pickup → production → finished goods → invoice) with what's sitting in
 * each step right now. The busiest step is coral so the bottleneck stands out.
 */
export function PipelineCard({ data }: { data: DashboardData }) {
  const stages: Stage[] = [
    { key: 'plan', icon: <IconList />, label: 'แผนจัดซื้อ', count: data.draftPlans.length, unit: 'แผน', note: 'ร่าง ยังไม่สั่งซื้อ', to: '/procurement/plans' },
    { key: 'po', icon: <IconCart />, label: 'ใบสั่งซื้อ', count: data.openPos.length, unit: 'ใบ', note: formatCurrency(data.openPoValue), to: '/procurement/purchase-orders' },
    {
      key: 'pickup',
      icon: <IconTruck />,
      label: 'รับของ',
      count: data.openRunSheets.length,
      unit: 'ใบวิ่งรถ',
      note: `${formatNumber(data.pendingPickups.length)} ใบรอจัดรถ`,
      to: '/logistics/run-sheets',
    },
    { key: 'plan-prod', icon: <IconClock />, label: 'รอวางแผนผลิต', count: data.awaitingProduction.length, unit: 'คำสั่งซื้อ', note: 'ยืนยันแล้ว ยังไม่ผลิต', to: '/production/planning' },
    {
      key: 'production',
      icon: <IconFactory />,
      label: 'ผลิต',
      count: data.inProduction.length + data.queued.length,
      unit: 'ใบสั่งผลิต',
      note: `กำลังผลิต ${data.inProduction.length} · รอคิว ${data.queued.length}`,
      to: '/production/orders',
    },
    { key: 'fg', icon: <IconBox />, label: 'สินค้าพร้อมส่ง', count: data.readyToShip.length, unit: 'คำสั่งซื้อ', note: `สต็อกว่าง ${formatNumber(data.availableUnits)} ชิ้น`, to: '/sales/orders' },
    { key: 'invoice', icon: <IconReceipt />, label: 'รอชำระเงิน', count: data.unpaid.length, unit: 'ใบแจ้งหนี้', note: formatCurrency(data.unpaidValue), to: '/sales/invoices' },
  ]
  const busiest = Math.max(...stages.map((s) => s.count))

  return (
    <section>
      <SectionHeading title="สายงาน" subtitle="งานที่ค้างอยู่ในแต่ละขั้น ตั้งแต่จัดซื้อจนเก็บเงิน" />
      <div className={cn(panelClass, 'p-4')}>
        {/* A scrolling row from tablet width up, two columns on phones */}
        <ol className="flex gap-2 overflow-x-auto max-sm:grid max-sm:grid-cols-2">
          {stages.map((s) => {
            const hot = s.count > 0 && s.count === busiest
            return (
              <li key={s.key} className="flex min-w-32 flex-1 max-sm:min-w-0 max-sm:last:col-span-2">
                <Link
                  to={s.to}
                  className={cn(
                    'flex w-full min-w-0 flex-col gap-1 rounded-panel border px-3.5 py-3 transition-colors hover:border-field-edge-active',
                    hot ? 'border-theme bg-theme bg-[image:var(--hero-bg)] text-on-theme' : 'border-line bg-surface',
                  )}
                >
                  <span className={cn('flex items-center gap-2 text-sm [&>svg]:size-4 [&>svg]:shrink-0', !hot && 'text-muted')}>
                    {s.icon}
                    <span>{s.label}</span>
                  </span>
                  <span className="flex items-baseline gap-1.5">
                    <span className="text-[1.875rem] leading-tight font-bold tabular-nums">{s.count}</span>
                    <span className={cn('text-sm', !hot && 'text-muted')}>{s.unit}</span>
                  </span>
                  <span className={cn('text-xs', !hot && 'text-muted')}>{s.note}</span>
                </Link>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
