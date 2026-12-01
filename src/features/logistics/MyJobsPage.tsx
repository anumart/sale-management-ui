import { Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { IconMapPin, IconPhone } from '@/components/icons'
import { Topbar } from '@/components/layout/Topbar'
import { Card, DatePicker, EmptyState, SectionHeading, StatusPill } from '@/components/ui'
import { finishedGoodById } from '@/features/procurement/mockData'
import { useProcurementStore } from '@/features/procurement/store'
import { ymd } from '@/features/procurement/utils'
import { useSalesStore } from '@/features/sales/store'
import { EXPORT_DROP_POINT, isExportCustomer } from '@/features/sales/utils'
import { cn } from '@/lib/cn'
import { useDriverId } from '@/lib/permissions'
import { useDeliveryStore } from './deliveryStore'
import { sheetStatus, sheetStatusLabel, sheetStatusTone, stopStatus, stopStatusLabel, stopStatusTone } from './deliveryUtils'
import { pickupPointById } from './mockData'
import { activeStops, stopLines } from './stopLines'
import { useLogisticsStore, vehicleById } from './store'
import { runSheetStatusLabel, runSheetStatusTone } from './utils'

function Stop({ number, name, address, contact, phone, status, children }: { number: number; name: string; address?: string; contact?: string; phone?: string; status?: ReactNode; children: ReactNode }) {
  return (
    <li className="border-t border-line py-4">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary-fg">{number}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{name}</p>
            {status}
          </div>
          {address && (
            <p className="flex items-start gap-1.5 text-sm text-muted [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0">
              <IconMapPin />
              {address}
            </p>
          )}
          {phone && (
            <a href={`tel:${phone}`} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary-soft px-4 text-sm font-semibold text-primary-fg [&>svg]:size-4">
              <IconPhone />
              {contact ? `${contact} · ` : ''}
              {phone}
            </a>
          )}
          <div className="mt-2 text-control">{children}</div>
        </div>
      </div>
    </li>
  )
}

interface Job {
  id: string
  printedAt: string
  done: boolean
  title: string
  kind: string
  vehicle?: string
  status: ReactNode
  open: ReactNode
  stops: ReactNode
}

const openClass = 'inline-flex min-h-11 items-center font-semibold text-theme-fg hover:underline'

/** The driver's day on a phone: today's run sheets and delivery sheets in trip order (SPEC §3.4.2). No prices. */
export function MyJobsPage() {
  const driverId = useDriverId()
  const [date, setDate] = useState(() => ymd(new Date().toISOString()))
  const runSheets = useLogisticsStore((s) => s.runSheets)
  const sheets = useDeliveryStore((s) => s.sheets)
  const purchaseOrders = useProcurementStore((s) => s.purchaseOrders)
  const orders = useSalesStore((s) => s.orders)
  const visits = useSalesStore((s) => s.visits)
  const customers = useSalesStore((s) => s.customers)

  // Drafts and cancelled sheets are not shown; `in_progress` means the driver is already back
  const pickups: Job[] = runSheets
    .filter((r) => r.driverUserId === driverId && r.status !== 'draft' && ymd(r.runDate) === date)
    .map((r) => ({
      id: r.id,
      printedAt: r.printedAt ?? r.createdAt,
      done: r.status === 'completed',
      title: r.runSheetNumber,
      kind: 'ใบวิ่งรถ (ขารับ)',
      vehicle: vehicleById(r.vehicleId)?.code,
      status: <StatusPill tone={runSheetStatusTone[r.status]}>{runSheetStatusLabel[r.status]}</StatusPill>,
      open: (
        <Link to="/logistics/run-sheets/$runSheetId" params={{ runSheetId: r.id }} className={openClass}>
          เปิดใบ
        </Link>
      ),
      stops: activeStops(r.stops, purchaseOrders).map((stop) => {
        const point = pickupPointById(stop.pickupPointId)
        return (
          <Stop key={stop.id} number={stop.sequence} name={`${point?.supplierName} — ${point?.routeName}`} address={point?.location} contact={point?.contactPerson} phone={point?.phone}>
            <ul>
              {stopLines(stop, purchaseOrders).map((l) => (
                <li key={l.key} className="flex justify-between gap-3">
                  <span>{l.rawMaterialName}</span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {l.orderedQuantity.toLocaleString()} {l.unit}
                  </span>
                </li>
              ))}
            </ul>
          </Stop>
        )
      }),
    }))

  const deliveries: Job[] = sheets
    .filter((s) => s.driverUserId === driverId && s.deliveryDate === date)
    .flatMap((s) => {
      const status = sheetStatus(s, orders, visits)
      if (status === 'draft' || status === 'cancelled') return []
      const stops = [...s.stops].sort((a, b) => a.sequence - b.sequence)
      return [
        {
          id: s.id,
          printedAt: s.printedAt ?? s.createdAt,
          done: status === 'completed',
          title: s.sheetNumber,
          kind: 'ใบส่งของ (ขาส่ง)',
          vehicle: vehicleById(s.vehicleId)?.code,
          status: <StatusPill tone={sheetStatusTone[status]}>{sheetStatusLabel[status]}</StatusPill>,
          open: (
            <Link to="/logistics/delivery-sheets/$sheetId" params={{ sheetId: s.id }} className={openClass}>
              เปิดใบ
            </Link>
          ),
          stops: (
            <>
              {/* A route sheet carries one load for all its shops */}
              {s.loadLines.length > 0 && (
                <li className="border-t border-line py-3 text-control">
                  <p className="font-semibold">ของขึ้นรถ</p>
                  {s.loadLines.map((l) => (
                    <p key={l.finishedGoodId} className="flex justify-between gap-3">
                      <span>{finishedGoodById(l.finishedGoodId)?.name}</span>
                      <span className="shrink-0 font-semibold tabular-nums">{l.loadedQuantity}</span>
                    </p>
                  ))}
                </li>
              )}
              {stops.map((stop) => {
                const customer = customers.find((c) => c.id === stop.customerId)
                const order = orders.find((o) => o.id === stop.customerOrderId)
                const st = stopStatus(stop, orders, visits)
                return (
                  <Stop
                    key={stop.id}
                    number={stop.sequence}
                    name={customer?.name ?? '—'}
                    address={isExportCustomer(customer) ? EXPORT_DROP_POINT : customer?.address}
                    contact={customer?.contactPerson}
                    phone={customer?.phone}
                    status={<StatusPill tone={stopStatusTone[st]}>{stopStatusLabel[st]}</StatusPill>}
                  >
                    {order?.lines.map((l) => (
                      <p key={l.id} className="flex justify-between gap-3">
                        <span>{finishedGoodById(l.finishedGoodId ?? '')?.name}</span>
                        <span className="shrink-0 font-semibold tabular-nums">{l.quantity}</span>
                      </p>
                    ))}
                    {stop.visitId && (
                      <Link to="/sales/visits/$visitId" params={{ visitId: stop.visitId }} className={openClass}>
                        เปิดใบเข้าร้าน (สแกนและให้ร้านเซ็น)
                      </Link>
                    )}
                  </Stop>
                )
              })}
            </>
          ),
        },
      ]
    })

  // Open trips in the order they were printed (trip 1, 2, …), finished ones last
  const jobs = [...pickups, ...deliveries].sort((a, b) => Number(a.done) - Number(b.done) || a.printedAt.localeCompare(b.printedAt))

  return (
    <>
      <Topbar title="งานวันนี้" subtitle="เที่ยวรับและส่งของคุณ เรียงตามเวลาพิมพ์ใบ" />
      <div className="mx-auto max-w-180">
        <DatePicker label="วันที่" value={date} onChange={setDate} />
        {jobs.length === 0 ? (
          <Card>
            <EmptyState className="py-10 text-center" title="ไม่มีงานในวันนี้" description="ใบวิ่งรถและใบส่งของจะขึ้นเมื่อเจ้าหน้าที่พิมพ์ใบแล้ว" />
          </Card>
        ) : (
          jobs.map((job, i) => (
            <section key={job.id} className={cn('mt-5', job.done && 'opacity-55')}>
              <SectionHeading title={`เที่ยวที่ ${i + 1} · ${job.title}`} subtitle={`${job.kind} · รถ ${job.vehicle ?? '—'}`} />
              <div className="rounded-card glass px-4 pb-2 shadow-card">
                <ul className="[&>li:first-child]:border-t-0">{job.stops}</ul>
                <div className="flex items-center justify-between gap-3 border-t border-line pt-1">
                  {job.open}
                  {job.status}
                </div>
              </div>
            </section>
          ))
        )}
      </div>
    </>
  )
}
