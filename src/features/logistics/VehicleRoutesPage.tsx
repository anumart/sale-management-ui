import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconArrowDown, IconArrowUp, IconEdit, IconPlus, IconPower, IconTrash } from '@/components/icons'
import { Button, Card, CardHeader, EmptyState, Pagination, QueryErrorState, Select, Skeleton, StatusPill } from '@/components/ui'
import { CATALOG_PAGE_SIZE, useClampPage } from '@/features/catalog/utils'
import { toApiError } from '@/lib/http'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { AddRouteModal } from './AddRouteModal'
import {
  notifyLogisticsError,
  useAddRouteStop,
  useDeleteRouteStop,
  usePickupPoints,
  useReorderRouteStops,
  useUpdateVehicleRoute,
  useVehicleRouteList,
} from './api'
import { moveStopOrder, nextStopSequence, routeToInput, type PickupPointLookup } from './mappers'
import { dayLabel, type VehicleRoute } from './types'

function RouteStops({ route, pickupPoints }: { route: VehicleRoute; pickupPoints?: PickupPointLookup }) {
  const queryClient = useQueryClient()
  const addStop = useAddRouteStop()
  const deleteStop = useDeleteRouteStop()
  const reorderStops = useReorderRouteStops()
  const busy = addStop.isPending || deleteStop.isPending || reorderStops.isPending
  const [addPointId, setAddPointId] = useState('')

  const stops = [...route.stops].sort((a, b) => a.sequence - b.sequence)
  const availablePoints = (pickupPoints?.selectable ?? []).filter((p) => !stops.some((s) => s.pickupPointId === p.id))

  // The whole new order goes to the API (it needs every stop); no optimistic update, the list refetches (R7)
  const handleMove = async (stopId: string, direction: 'up' | 'down') => {
    const stopIds = moveStopOrder(stops, stopId, direction)
    if (!stopIds) return
    try {
      await reorderStops.mutateAsync({ routeId: route.id, stopIds })
    } catch (err) {
      notifyLogisticsError(err, queryClient)
    }
  }

  const handleRemove = async (stopId: string, label: string) => {
    const ok = await confirm({ title: `ลบจุดจอด?`, message: `"${label}" จะถูกลบออกจาก ${route.routeName}`, confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return
    try {
      await deleteStop.mutateAsync({ routeId: route.id, stopId })
    } catch (err) {
      notifyLogisticsError(err, queryClient)
    }
  }

  const handleAdd = async () => {
    if (!addPointId) return
    try {
      await addStop.mutateAsync({ routeId: route.id, sequence: nextStopSequence(stops), pickupPointId: addPointId })
      setAddPointId('')
    } catch (err) {
      notifyLogisticsError(err, queryClient)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {stops.length === 0 && <p className="py-4 text-muted">ยังไม่มีจุดจอด เพิ่มจุดรับของได้ด้านล่าง</p>}
      {stops.map((stop, i) => {
        const point = pickupPoints?.byId.get(stop.pickupPointId)
        const title = point ? `${point.supplierName} — ${point.routeName}` : pickupPoints ? 'ไม่พบจุดรับ (Pickup point not found)' : 'กำลังโหลดจุดรับ… (Loading pickup point)'
        return (
          <div key={stop.id} className="flex items-center gap-3 rounded-control border border-field-edge bg-field p-3.5">
            {/* Position in the list, not the stored sequence: the API leaves gaps after a delete (จ-6) */}
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary-fg">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{title}</p>
              {point && (
                <p className="truncate text-sm text-muted">
                  {point.location} · {point.contactPerson} · {point.phone}
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-1.5">
              <Button size="sm" variant="outline" iconOnly aria-label="เลื่อนขึ้น" disabled={i === 0 || busy} onClick={() => void handleMove(stop.id, 'up')}>
                <IconArrowUp />
              </Button>
              <Button
                size="sm"
                variant="outline"
                iconOnly
                aria-label="เลื่อนลง"
                disabled={i === stops.length - 1 || busy}
                onClick={() => void handleMove(stop.id, 'down')}
              >
                <IconArrowDown />
              </Button>
              <Button size="sm" variant="outline" iconOnly aria-label="ลบจุดจอด" disabled={busy} onClick={() => void handleRemove(stop.id, point?.routeName ?? '')}>
                <IconTrash />
              </Button>
            </div>
          </div>
        )
      })}

      {availablePoints.length > 0 && (
        <div className="mt-2 flex flex-wrap items-end gap-3">
          <Select
            label="เพิ่มจุดรับของ"
            containerClassName="mb-0 min-w-64 flex-1"
            value={addPointId}
            onChange={setAddPointId}
            placeholder="เลือกจุดรับสินค้าของซัพพลายเออร์..."
            options={availablePoints.map((p) => ({ value: p.id, label: `${p.supplierName} — ${p.routeName}` }))}
          />
          <Button variant="outline" disabled={!addPointId || busy} loading={addStop.isPending} onClick={() => void handleAdd()}>
            <IconPlus />
            เพิ่มจุดจอด
          </Button>
        </div>
      )}
    </div>
  )
}

export function VehicleRoutesPage() {
  const queryClient = useQueryClient()
  const updateRoute = useUpdateVehicleRoute()
  const [page, setPage] = useState(1)
  // Cards (each route edits its stops in place), paged on the API (จ-5)
  const list = useVehicleRouteList({ page, limit: CATALOG_PAGE_SIZE })
  const pickupPoints = usePickupPoints()
  const routes = list.data?.items
  const pageCount = Math.max(1, Math.ceil((list.data?.total ?? 0) / CATALOG_PAGE_SIZE))
  useClampPage(page, list.data?.total, setPage)
  // `{}` = add, `{ item }` = edit, null = closed
  const [form, setForm] = useState<{ item?: VehicleRoute } | null>(null)

  // No status endpoint: PUT the whole route with isActive flipped
  const handleToggle = async (route: VehicleRoute) => {
    const { routeName, isActive } = route
    const ok = await confirm({
      title: isActive ? `ปิดใช้งาน ${routeName}?` : `เปิดใช้งาน ${routeName}?`,
      message: isActive ? 'เส้นทางนี้จะเลือกในใบวิ่งรถใหม่ไม่ได้ ใบเดิมไม่เปลี่ยน' : 'เส้นทางนี้จะกลับมาเลือกในใบวิ่งรถได้',
      confirmLabel: isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    try {
      await updateRoute.mutateAsync({ id: route.id, input: { ...routeToInput(route), isActive: !isActive } })
      toast.success(`${routeName} เปลี่ยนเป็น${isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
    } catch (err) {
      notifyLogisticsError(err, queryClient)
    }
  }

  return (
    <>
      <PageHeading section="ขนส่ง" title="เส้นทางรถ" />

      <Card>
        <CardHeader
          title="เส้นทางทั้งหมด"
          subtitle="เส้นทางคือลำดับจุดรับสินค้าและวันที่วิ่ง ไม่ผูกกับรถ เลือกรถตอนสร้างใบวิ่งรถ"
          action={
            <Button variant="outline" onClick={() => setForm({})}>
              <IconPlus />
              เพิ่มเส้นทาง
            </Button>
          }
        />

        {list.isError ? (
          <QueryErrorState message={toApiError(list.error).message} onRetry={() => void list.refetch()} retrying={list.isFetching} />
        ) : !routes ? (
          <div className="flex flex-col gap-6" aria-busy="true" aria-label="กำลังโหลดเส้นทางรถ (Loading routes)">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        ) : routes.length === 0 ? (
          <EmptyState title="ยังไม่มีเส้นทาง" description="กด &quot;เพิ่มเส้นทาง&quot; เพื่อเริ่มต้น (Add a route to get started)" />
        ) : (
          <>
            {pickupPoints.error && (
              <QueryErrorState
                className="mb-5"
                message={`โหลดชื่อจุดรับไม่สำเร็จ (Pickup points failed to load): ${toApiError(pickupPoints.error).message}`}
                onRetry={pickupPoints.retry}
                retrying={pickupPoints.retrying}
              />
            )}
            <div className="flex flex-col gap-6" aria-busy={list.isFetching}>
              {routes.map((route) => (
                <div key={route.id} className="border-t border-line pt-5 first:border-t-0 first:pt-0">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-medium">{route.routeName}</h3>
                      <p className="text-sm text-muted">วิ่งวัน: {route.runDays.map((d) => dayLabel[d]).join(', ')}</p>
                      {route.description && <p className="text-sm text-muted">{route.description}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill tone={route.isActive ? 'success' : 'neutral'}>{route.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</StatusPill>
                      <Button
                        size="sm"
                        variant="soft"
                        iconOnly
                        round
                        outlined
                        aria-label={`แก้ไข ${route.routeName}`}
                        tooltip="แก้ไข"
                        onClick={() => setForm({ item: route })}
                      >
                        <IconEdit />
                      </Button>
                      <Button
                        size="sm"
                        variant={route.isActive ? 'danger' : 'accent'}
                        iconOnly
                        round
                        outlined
                        aria-label={`${route.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'} ${route.routeName}`}
                        tooltip={route.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                        disabled={updateRoute.isPending}
                        onClick={() => void handleToggle(route)}
                      >
                        <IconPower />
                      </Button>
                    </div>
                  </div>
                  <RouteStops route={route} pickupPoints={pickupPoints.lookup} />
                </div>
              ))}
            </div>
            {pageCount > 1 && <Pagination className="mt-6 justify-center" page={page} pageCount={pageCount} onChange={setPage} />}
          </>
        )}
      </Card>

      <AddRouteModal open={!!form} onClose={() => setForm(null)} route={form?.item} />
    </>
  )
}
