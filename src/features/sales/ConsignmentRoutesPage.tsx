import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconArrowDown, IconArrowUp, IconEdit, IconPlus, IconTrash } from '@/components/icons'
import { Button, Card, CardHeader, Checkbox, EmptyState, Modal, QueryErrorState, Select, Skeleton, StatusPill, Switch, TextField } from '@/components/ui'
import { dayLabel, daysOfWeek, type DayOfWeek } from '@/features/logistics/types'
import { toApiError } from '@/lib/http'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { consignmentRouteKeys, notifySalesError, useConsignmentCustomers, useConsignmentRoutes, useCreateConsignmentRoute, useUpdateConsignmentRoute } from './api'
import { routeToInput, type ConsignmentRouteInput } from './mappers'
import type { ConsignmentRoute, Customer } from './types'

const allDays: DayOfWeek[] = [...daysOfWeek]

function RouteFormModal({ route, open, onClose }: { route: ConsignmentRoute | null; open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient()
  const createRoute = useCreateConsignmentRoute()
  const updateRoute = useUpdateConsignmentRoute()
  const saving = createRoute.isPending || updateRoute.isPending
  const [code, setCode] = useState(route?.code ?? '')
  const [name, setName] = useState(route?.name ?? '')
  const [days, setDays] = useState<DayOfWeek[]>(route?.daysOfWeek ?? allDays)
  const [error, setError] = useState('')

  const toggleDay = (day: DayOfWeek) => setDays((d) => (d.includes(day) ? d.filter((x) => x !== day) : [...d, day]))

  const save = async () => {
    if (!code.trim()) return setError('กรอกรหัสสาย')
    if (!name.trim()) return setError('กรอกชื่อสาย')
    // Duplicate code and "no day picked" are the API's 409 rules — its Thai message is shown below (ใบงาน C3 ข้อ 8)
    const input: ConsignmentRouteInput = route
      ? { ...routeToInput(route), code, name, daysOfWeek: days }
      : { code, name, daysOfWeek: days, customerIds: [], isActive: true }
    try {
      const saved = route ? await updateRoute.mutateAsync({ id: route.id, input }) : await createRoute.mutateAsync(input)
      toast.success(route ? 'บันทึกสายแล้ว' : `สร้างสาย ${saved.code} แล้ว เพิ่มร้านต่อได้เลย`)
      onClose()
    } catch (err) {
      const apiErr = toApiError(err)
      setError(apiErr.message)
      if (apiErr.status === 409 || apiErr.status === 404) void queryClient.invalidateQueries({ queryKey: consignmentRouteKeys.all })
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={route ? `แก้ไขสาย ${route.code}` : 'เพิ่มสายฝากขาย'}
      description="สายคือร้านฝากขายที่รถเข้าส่งตามลำดับในวันที่วิ่ง ไม่ผูกกับรถหรือคนขับ เลือกตอนออกใบส่งของ"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            ยกเลิก
          </Button>
          <Button onClick={() => void save()} loading={saving}>
            {route ? 'บันทึก' : 'สร้างสาย'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="รหัสสาย" required placeholder="CR-04" value={code} onChange={(e) => setCode(e.target.value)} containerClassName="sm:col-span-1" />
        <TextField label="ชื่อสาย" required placeholder="สายสุขุมวิท" value={name} onChange={(e) => setName(e.target.value)} containerClassName="sm:col-span-2" />
      </div>
      <div className="mt-1">
        <p className="mb-2 text-control font-medium text-ink-2">
          วันที่วิ่ง <span className="text-danger-fg">*</span>
        </p>
        <div className="flex flex-wrap gap-3">
          {allDays.map((day) => (
            <Checkbox key={day} label={dayLabel[day]} checked={days.includes(day)} onChange={() => toggleDay(day)} />
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">วิ่งทุกวันให้เลือกครบ 7 วัน</p>
      </div>
      {error && <p className="mt-4 text-sm text-danger-fg">{error}</p>}
    </Modal>
  )
}

interface RouteCardProps {
  route: ConsignmentRoute
  routes: ConsignmentRoute[]
  /** Every consignment shop, active or not */
  customers: Customer[]
  onEdit: () => void
}

function RouteCard({ route, routes, customers, onEdit }: RouteCardProps) {
  const queryClient = useQueryClient()
  const updateRoute = useUpdateConsignmentRoute()
  const busy = updateRoute.isPending
  const [addId, setAddId] = useState('')

  const stops = [...route.stops].sort((a, b) => a.sequence - b.sequence)
  const customerIds = stops.map((s) => s.customerId)
  const shops = customers.filter((c) => c.isActive && !customerIds.includes(c.id))
  const otherRoutes = (customerId: string) => routes.filter((r) => r.id !== route.id && r.stops.some((s) => s.customerId === customerId))

  // Every stop action replaces the whole route by PUT (no stop endpoints; master data has no version, R16 — no optimistic update)
  const save = async (patch: Partial<ConsignmentRouteInput>) => {
    try {
      await updateRoute.mutateAsync({ id: route.id, input: { ...routeToInput(route), ...patch } })
      return true
    } catch (err) {
      notifySalesError(err, queryClient, consignmentRouteKeys.all)
      return false
    }
  }

  const toggleActive = async () => {
    if (route.isActive) {
      const ok = await confirm({
        title: `ปิดใช้งานสาย ${route.code}? (Deactivate route)`,
        message: 'สายนี้จะเลือกทำยอดประเมินและใบส่งของใหม่ไม่ได้ เอกสารเดิมไม่เปลี่ยน (New estimates and delivery sheets cannot use it)',
        confirmLabel: 'ปิดใช้งาน',
        tone: 'danger',
      })
      if (!ok) return
    }
    if (await save({ isActive: !route.isActive })) toast.success(`สาย ${route.code} เปลี่ยนเป็น${route.isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
  }

  const remove = async (customerId: string, shopName: string) => {
    const ok = await confirm({ title: 'เอาร้านออกจากสาย?', message: `"${shopName}" จะถูกเอาออกจาก ${route.code}`, confirmLabel: 'เอาออก', tone: 'danger' })
    if (ok) await save({ customerIds: customerIds.filter((id) => id !== customerId) })
  }

  const move = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1
    if (target < 0 || target >= customerIds.length) return
    const next = [...customerIds]
    ;[next[index], next[target]] = [next[target], next[index]]
    void save({ customerIds: next })
  }

  const add = async () => {
    if (await save({ customerIds: [...customerIds, addId] })) setAddId('')
  }

  return (
    <Card inset className={route.isActive ? undefined : 'opacity-70'}>
      <CardHeader
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            <span>{route.code}</span>
            <span className="font-normal">{route.name}</span>
            {!route.isActive && <StatusPill tone="neutral">ปิดใช้งาน</StatusPill>}
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-1.5">
            <span>วิ่ง</span>
            {route.daysOfWeek.length === 7 ? <StatusPill tone="primary">ทุกวัน</StatusPill> : route.daysOfWeek.map((d) => <StatusPill key={d} tone="primary">{dayLabel[d]}</StatusPill>)}
            <span>· {stops.length} ร้าน</span>
          </span>
        }
        action={
          <div className="flex items-center gap-3">
            <Switch label="ใช้งาน" checked={route.isActive} disabled={busy} onChange={() => void toggleActive()} />
            <Button size="sm" variant="outline" iconOnly aria-label="แก้ไขสาย" tooltip="แก้ไขสาย" disabled={busy} onClick={onEdit}>
              <IconEdit />
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-2">
        {stops.length === 0 && <p className="py-3 text-muted">ยังไม่มีร้านในสายนี้ เพิ่มร้านได้ด้านล่าง</p>}
        {stops.map((stop, i) => {
          const shop = customers.find((c) => c.id === stop.customerId)
          const others = otherRoutes(stop.customerId)
          return (
            // Stop ids are recreated on every PUT, so the shop is the key (ใบงาน C3)
            <div key={stop.customerId} className="flex items-center gap-3 rounded-control border border-field-edge bg-field p-3.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary-fg">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{shop?.name ?? 'ไม่พบร้าน (Shop not found)'}</p>
                <p className="truncate text-sm text-muted">
                  {shop?.chain} · {shop?.address}
                </p>
              </div>
              {others.length > 0 && (
                <span className="hidden shrink-0 items-center gap-1.5 text-sm text-muted sm:flex">
                  อยู่สายอื่นด้วย
                  {others.map((r) => (
                    <StatusPill key={r.id} tone="accent">
                      {r.code}
                    </StatusPill>
                  ))}
                </span>
              )}
              <div className="flex shrink-0 gap-1.5">
                <Button size="sm" variant="outline" iconOnly aria-label="เลื่อนขึ้น" disabled={busy || i === 0} onClick={() => move(i, 'up')}>
                  <IconArrowUp />
                </Button>
                <Button size="sm" variant="outline" iconOnly aria-label="เลื่อนลง" disabled={busy || i === stops.length - 1} onClick={() => move(i, 'down')}>
                  <IconArrowDown />
                </Button>
                <Button size="sm" variant="outline" iconOnly aria-label="เอาร้านออก" disabled={busy} onClick={() => void remove(stop.customerId, shop?.name ?? '')}>
                  <IconTrash />
                </Button>
              </div>
            </div>
          )
        })}

        {shops.length > 0 && (
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <Select
              label="เพิ่มร้าน"
              containerClassName="mb-0 min-w-64 flex-1"
              value={addId}
              onChange={setAddId}
              placeholder="เลือกร้านฝากขาย..."
              options={shops.map((c) => ({ value: c.id, label: `${c.name}${c.chain ? ` (${c.chain})` : ''}` }))}
            />
            <Button variant="outline" disabled={!addId} loading={busy} onClick={() => void add()}>
              <IconPlus />
              เพิ่มร้านในสาย
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}

export function ConsignmentRoutesPage() {
  // Cards, not a paged table: every route is loaded (all pages) because each card shows its stops and the
  // "also on another route" badge needs every route (ใบงาน C3 Q4)
  const routes = useConsignmentRoutes()
  const customers = useConsignmentCustomers()
  const [form, setForm] = useState<{ route: ConsignmentRoute | null } | null>(null)
  const failed = routes.isError ? routes : customers.isError ? customers : null
  const routeList = routes.data
  const shopList = customers.data

  return (
    <>
      <PageHeading section="ขาย" title="สายฝากขาย" subtitle="สายคือลำดับร้านฝากขายที่รถเข้าส่งในวันที่วิ่ง ร้านหนึ่งอยู่ได้หลายสาย แยกจากเส้นทางรับวัตถุดิบ" />

      <div className="mb-5 flex justify-end max-sm:[&>button]:w-full">
        <Button variant="outline" onClick={() => setForm({ route: null })}>
          <IconPlus />
          เพิ่มสาย
        </Button>
      </div>

      {failed ? (
        <QueryErrorState message={toApiError(failed.error).message} onRetry={() => void failed.refetch()} retrying={failed.isFetching} />
      ) : !routeList || !shopList ? (
        <div className="flex flex-col gap-6" aria-busy="true" aria-label="กำลังโหลดสายฝากขาย (Loading routes)">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : routeList.length === 0 ? (
        <Card>
          <EmptyState title="ยังไม่มีสายฝากขาย" description="กด &quot;เพิ่มสาย&quot; เพื่อเริ่มต้น (Add a route to get started)" />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {routeList.map((route) => (
            <RouteCard key={route.id} route={route} routes={routeList} customers={shopList} onEdit={() => setForm({ route })} />
          ))}
        </div>
      )}

      {form && <RouteFormModal key={form.route?.id ?? 'new'} route={form.route} open onClose={() => setForm(null)} />}
    </>
  )
}
