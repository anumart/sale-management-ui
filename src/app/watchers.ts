/**
 * Mock stand-in for what the API does inside its transactions: every document or master-data change writes an audit entry,
 * and some of them raise a notification. Watching the stores keeps those two rules out of the feature code.
 */
import { logAudit } from '@/features/audit/store'
import type { AuditAction, AuditChange } from '@/features/audit/types'
import { useCatalogStore } from '@/features/catalog/store'
import { useDeliveryStore } from '@/features/logistics/deliveryStore'
import { useLogisticsStore, vehicleById, vehicleRouteById } from '@/features/logistics/store'
import { notificationKeys } from '@/features/notifications/api'
import { useNotificationStore } from '@/features/notifications/store'
import { useProcurementStore } from '@/features/procurement/store'
import { useProductionStore } from '@/features/production/store'
import { useSalesStore } from '@/features/sales/store'
import { useUsersStore } from '@/features/users/store'
import { queryClient } from '@/lib/queryClient'

type Item = object

/** Calls `onChange` for every item added (no `before`), removed (no `after`) or replaced in one list of a store */
function watch<S, T extends Item>(
  store: { subscribe: (listener: (state: S, previous: S) => void) => unknown },
  pick: (state: S) => T[],
  onChange: (before: T | undefined, after: T | undefined) => void,
  keyOf: (item: T) => string = (item) => (item as unknown as { id: string }).id,
) {
  store.subscribe((state, previous) => {
    const next = pick(state)
    const old = pick(previous)
    if (next === old) return
    const oldByKey = new Map(old.map((i) => [keyOf(i), i]))
    for (const item of next) {
      const before = oldByKey.get(keyOf(item))
      oldByKey.delete(keyOf(item))
      if (before !== item) onChange(before, item)
    }
    oldByKey.forEach((before) => onChange(before, undefined))
  })
}

// ---------- audit ----------
const fieldLabels: Record<string, string> = {
  status: 'สถานะ',
  isActive: 'ใช้งาน',
  name: 'ชื่อ',
  nameTh: 'ชื่อ',
  code: 'รหัส',
  phone: 'โทรศัพท์',
  address: 'ที่อยู่',
  routeName: 'ชื่อเส้นทาง',
  description: 'คำอธิบาย',
  licensePlate: 'ทะเบียนรถ',
  capacityKg: 'น้ำหนักบรรทุก',
  capacityPerHour: 'กำลังผลิตต่อชั่วโมง',
  contactPerson: 'ผู้ติดต่อ',
  email: 'อีเมล',
  driverName: 'คนขับ',
  supplierUnit: 'หน่วยที่ขาย',
  unitsPerSupplierUnit: 'จำนวนต่อหน่วยขาย',
  pricePerSupplierUnit: 'ราคาต่อหน่วยขาย',
}

const isPlain = (v: unknown) => v === undefined || v === null || ['string', 'number', 'boolean'].includes(typeof v)
const show = (v: unknown) => (v === undefined || v === null || v === '' ? '—' : String(v))

/** Only plain fields that changed are recorded, never the whole record */
function changedFields(before: Item, after: Item): AuditChange[] {
  const a = before as Record<string, unknown>
  const b = after as Record<string, unknown>
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((k) => isPlain(a[k]) && isPlain(b[k]) && a[k] !== b[k])
    .map((k) => ({ field: k, label: fieldLabels[k] ?? k, from: show(a[k]), to: show(b[k]) }))
}

function actionFor(changes: AuditChange[]): AuditAction {
  const toggle = changes.find((c) => c.field === 'isActive' || (c.field === 'status' && ['active', 'inactive'].includes(c.to)))
  if (toggle) return toggle.to === 'true' || toggle.to === 'active' ? 'activate' : 'deactivate'
  return changes.some((c) => c.field === 'status') ? 'status_change' : 'update'
}

const verb: Partial<Record<AuditAction, string>> = { create: 'สร้าง', update: 'แก้ไข', delete: 'ลบ', activate: 'เปิดใช้งาน', deactivate: 'ปิดใช้งาน', status_change: 'เปลี่ยนสถานะ' }

function audit<S, T extends Item>(
  store: Parameters<typeof watch<S, T>>[0],
  pick: (state: S) => T[],
  entityType: string,
  label: (item: T) => string,
  keyOf?: (item: T) => string,
) {
  watch(
    store,
    pick,
    (before, after) => {
      const item = (after ?? before)!
      const changes = before && after ? changedFields(before, after) : []
      // Replaced with nothing different (including nested lists): not a change
      if (before && after && !changes.length && JSON.stringify(before) === JSON.stringify(after)) return
      const action = !before ? 'create' : !after ? 'delete' : actionFor(changes)
      const detail = action === 'status_change' ? changes.find((c) => c.field === 'status') : undefined
      logAudit({
        action,
        entityType,
        entityId: keyOf ? keyOf(item) : (item as unknown as { id: string }).id,
        entityLabel: label(item),
        summary: detail ? `เปลี่ยนสถานะ ${detail.from} → ${detail.to}` : `${verb[action]}ข้อมูล`,
        changes,
      })
    },
    keyOf,
  )
}

audit(useProcurementStore, (s) => s.plans, 'PurchasePlan', (p) => p.name)
audit(useProcurementStore, (s) => s.purchaseOrders, 'PurchaseOrder', (p) => p.poNumber)
audit(useProcurementStore, (s) => s.suppliers, 'Supplier', (p) => p.name)
audit(useProcurementStore, (s) => s.supplierRoutes, 'SupplierRoute', (p) => p.routeName)
audit(useProcurementStore, (s) => s.supplierMaterials, 'SupplierRawMaterial', (o) => `${o.supplierId} · ${o.rawMaterialId}`, (o) => `${o.supplierId}:${o.rawMaterialId}`)
audit(useLogisticsStore, (s) => s.vehicles, 'Vehicle', (v) => v.code)
audit(useLogisticsStore, (s) => s.vehicleRoutes, 'VehicleRoute', (v) => v.routeName)
audit(useLogisticsStore, (s) => s.runSheets, 'VehicleRunSheet', (r) => r.runSheetNumber)
audit(useDeliveryStore, (s) => s.sheets, 'DeliverySheet', (d) => d.sheetNumber)
audit(useSalesStore, (s) => s.customers, 'Customer', (c) => c.name)
audit(useSalesStore, (s) => s.orders, 'CustomerOrder', (o) => o.orderNumber)
audit(useSalesStore, (s) => s.visits, 'ConsignmentVisit', (v) => v.visitNumber)
audit(useSalesStore, (s) => s.reports, 'SalesReport', (r) => r.reportNumber)
audit(useSalesStore, (s) => s.invoices, 'Invoice', (i) => i.invoiceNumber)
audit(useProductionStore, (s) => s.lines, 'ProductionLine', (l) => l.code)
audit(useProductionStore, (s) => s.orders, 'ProductionOrder', (o) => o.orderNumber)
audit(useCatalogStore, (s) => s.finishedGoods, 'FinishedGood', (f) => f.name)
audit(useCatalogStore, (s) => s.rawMaterials, 'RawMaterial', (r) => r.nameTh)
audit(useCatalogStore, (s) => s.materialFamilies, 'MaterialFamily', (f) => f.nameTh)
audit(useCatalogStore, (s) => s.bomVersions, 'BomVersion', (v) => `${v.finishedGoodId} v${v.version}`)

// ---------- notifications (SPEC §3.8) ----------
const notify: ReturnType<typeof useNotificationStore.getState>['notify'] = (input, userIds) => {
  useNotificationStore.getState().notify(input, userIds)
  void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
}
const productionUsers = () => useUsersStore.getState().users.filter((u) => u.isActive && u.role === 'production').map((u) => u.id)

/** A sheet turned printed, or got another driver while printed */
const readyForDriver = <T extends { status: string; driverUserId: string }>(before: T | undefined, after: T | undefined): after is T =>
  !!after && after.status === 'printed' && (before?.status !== 'printed' || before.driverUserId !== after.driverUserId)

watch(useLogisticsStore, (s) => s.runSheets, (before, after) => {
  if (!readyForDriver(before, after)) return
  notify(
    {
      eventType: 'runsheet.ready',
      title: 'ใบวิ่งรถพร้อมแล้ว',
      body: `${after.runSheetNumber} · รถ ${vehicleById(after.vehicleId)?.code} · ${vehicleRouteById(after.vehicleRouteId)?.routeName} · ${after.stops.length} จุดรับ`,
      linkPath: `/logistics/run-sheets/${after.id}`,
      dedupeKey: `runsheet.ready:${after.id}:${after.driverUserId}`,
    },
    [after.driverUserId],
  )
})

watch(useDeliveryStore, (s) => s.sheets, (before, after) => {
  if (!readyForDriver(before, after)) return
  notify(
    {
      eventType: 'deliverysheet.ready',
      title: 'ใบส่งของพร้อมแล้ว',
      body: `${after.sheetNumber} · รถ ${vehicleById(after.vehicleId)?.code} · ${after.stops.length} จุดส่ง`,
      linkPath: `/logistics/delivery-sheets/${after.id}`,
      dedupeKey: `deliverysheet.ready:${after.id}:${after.driverUserId}`,
    },
    [after.driverUserId],
  )
})

watch(useProductionStore, (s) => s.orders, (before, after) => {
  if (!after || after.status !== 'confirmed' || before?.status === 'confirmed') return
  notify(
    {
      eventType: 'production_order.confirmed',
      title: 'ใบสั่งผลิตยืนยันแล้ว',
      body: `${after.orderNumber} · ${useCatalogStore.getState().finishedGoods.find((f) => f.id === after.finishedGoodId)?.name} ${after.plannedQuantity}`,
      linkPath: `/production/orders/${after.id}`,
      dedupeKey: `production_order.confirmed:${after.id}`,
    },
    productionUsers(),
  )
})

watch(useProductionStore, (s) => s.lines, (before, after) => {
  if (!after || after.status !== 'maintenance' || before?.status === 'maintenance') return
  notify(
    {
      eventType: 'production_line.maintenance',
      title: 'ไลน์ผลิตปิดซ่อม',
      body: `ไลน์ ${after.code} ปิดซ่อม`,
      linkPath: '/production/lines',
      dedupeKey: `production_line.maintenance:${after.id}:${Date.now()}`,
    },
    productionUsers(),
  )
})
