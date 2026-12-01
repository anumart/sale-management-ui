import { useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button, Card, CardHeader, DatePicker, Select } from '@/components/ui'
import { formatCurrency } from '@/lib/format'
import { useProcurementStore } from '@/features/procurement/store'
import { activeDrivers, useUsersStore } from '@/features/users/store'
import { fullName } from '@/features/users/utils'
import { toast } from '@/stores/toastStore'
import { pickupPointById } from './mockData'
import { pendingAtPoint, pendingPurchaseOrders, useLogisticsStore } from './store'
import { stopLines } from './stopLines'

const today = new Date().toISOString().slice(0, 10)
const runSheetsParent = { label: 'ใบวิ่งรถ', to: '/logistics/run-sheets' }

export function GenerateRunSheetPage() {
  const navigate = useNavigate()
  const vehicles = useLogisticsStore((s) => s.vehicles)
  const vehicleRoutes = useLogisticsStore((s) => s.vehicleRoutes)
  const purchaseOrders = useProcurementStore((s) => s.purchaseOrders)
  const generateRunSheet = useLogisticsStore((s) => s.generateRunSheet)

  const [vehicleId, setVehicleId] = useState('')
  const [routeId, setRouteId] = useState('')
  const [driverUserId, setDriverUserId] = useState('')
  const users = useUsersStore((s) => s.users)
  const [runDate, setRunDate] = useState(today)

  const activeVehicles = vehicles.filter((v) => v.status === 'active')
  const activeRoutes = useMemo(() => vehicleRoutes.filter((r) => r.isActive), [vehicleRoutes])
  const route = useMemo(() => activeRoutes.find((r) => r.id === routeId), [activeRoutes, routeId])

  const preview = useMemo(() => {
    if (!route) return []
    const pending = pendingPurchaseOrders(purchaseOrders, route, runDate)
    return [...route.stops]
      .sort((a, b) => a.sequence - b.sequence)
      .map((stop) => {
        const stopOrders = pendingAtPoint(pending, stop.pickupPointId)
        const orders = stopLines({ id: stop.id, sequence: stop.sequence, pickupPointId: stop.pickupPointId, purchaseOrderIds: stopOrders.map((po) => po.id), receivedNotes: '', checkedAt: null }, purchaseOrders)
        return { stop, point: pickupPointById(stop.pickupPointId), orders }
      })
  }, [route, purchaseOrders, runDate])

  const matchedStops = preview.filter((p) => p.orders.length > 0)
  const grandTotal = matchedStops.reduce((sum, s) => sum + s.orders.reduce((s2, o) => s2 + o.orderedQuantity * o.pricePerUnit, 0), 0)

  const handleGenerate = () => {
    const runSheet = generateRunSheet(vehicleId, routeId, new Date(runDate).toISOString(), driverUserId)
    if (!runSheet) {
      toast.error('ยังไม่มีใบสั่งซื้อที่ถึงกำหนดรับและตรงกับเส้นทางนี้')
      return
    }
    toast.success(`สร้าง ${runSheet.runSheetNumber} แล้ว มี ${runSheet.stops.length} จุดจอด`)
    navigate({ to: '/logistics/run-sheets/$runSheetId', params: { runSheetId: runSheet.id } })
  }

  return (
    <>
      <PageHeading
        section="Logistics"
        parent={runSheetsParent}
        title="สร้างใบวิ่งรถ"
        subtitle="เลือกเส้นทาง รถ และวันที่ ระบบจะรวมใบสั่งซื้อที่ถึงกำหนดรับภายในวันนั้นตามจุดจอดให้อัตโนมัติ"
      />

      <Card className="mb-6">
        <CardHeader title="รายละเอียดการวิ่งรถ" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Select
            label="เส้นทาง"
            required
            placeholder="เลือกเส้นทาง..."
            value={routeId}
            onChange={setRouteId}
            options={activeRoutes.map((r) => ({ value: r.id, label: r.routeName }))}
          />
          <Select
            label="รถ"
            required
            placeholder="เลือกรถ..."
            value={vehicleId}
            onChange={setVehicleId}
            options={activeVehicles.map((v) => ({ value: v.id, label: `${v.code} — ${v.licensePlate}` }))}
          />
          <Select
            label="คนขับ"
            required
            placeholder="เลือกคนขับ..."
            value={driverUserId}
            onChange={setDriverUserId}
            options={activeDrivers(users).map((u) => ({ value: u.id, label: fullName(u) }))}
          />
          <DatePicker label="วันที่วิ่ง" required value={runDate} onChange={setRunDate} />
        </div>
      </Card>

      {route && (
        <Card className="mb-6">
          <CardHeader title={route.routeName} subtitle={`มีใบสั่งซื้อค้าง ${matchedStops.length} จาก ${preview.length} จุดจอด`} />
          <div className="flex flex-col gap-4">
            {preview.map(({ stop, point, orders }) => (
              <div key={stop.id} className="rounded-control border border-line p-4">
                <div className="mb-2 flex items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary-fg">
                    {stop.sequence}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium">
                      {point?.supplierName} — {point?.routeName}
                    </p>
                    <p className="text-sm text-muted">
                      {point?.location} · {point?.contactPerson}
                    </p>
                  </div>
                </div>
                {orders.length === 0 ? (
                  <p className="pl-10 text-sm text-muted">ไม่มีใบสั่งซื้อค้างสำหรับจุดจอดนี้</p>
                ) : (
                  <div className="overflow-x-auto pl-10">
                    <table className="data-table w-full text-sm">
                      <thead>
                        <tr className="text-left text-muted">
                          <th>เลขที่ใบสั่งซื้อ</th>
                          <th>วัตถุดิบ</th>
                          <th>จำนวน</th>
                          <th>รวม</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders.map((o) => (
                          <tr key={o.key}>
                            <td>{o.poNumber}</td>
                            <td>{o.rawMaterialName}</td>
                            <td className="tabular-nums">
                              {o.orderedQuantity.toLocaleString()} {o.unit}
                            </td>
                            <td className="tabular-nums">{formatCurrency(o.orderedQuantity * o.pricePerUnit)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
          <footer className="mt-5 flex items-center justify-between border-t border-line pt-5">
            <p className="text-base font-semibold">
              Total: <span className="tabular-nums">{formatCurrency(grandTotal)}</span>
            </p>
            <Button disabled={!vehicleId || !driverUserId || matchedStops.length === 0} onClick={handleGenerate}>
              สร้างและพิมพ์ใบวิ่งรถ
            </Button>
          </footer>
        </Card>
      )}
    </>
  )
}
