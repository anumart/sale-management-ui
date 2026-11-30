import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconClose, IconEdit, IconPlus } from '@/components/icons'
import { Button, DateRangePicker, FilterSheet, ListToolbar, MultiSelectList, RecordTable, SectionHeading, SegmentedControl, StatusPill, useFilterSheet, type CriteriaChip, type DataTableColumn, listFilterClass } from '@/components/ui'
import { useCatalogStore } from '@/features/catalog/store'
import { useLogisticsStore } from '@/features/logistics/store'
import { useListCriteria } from '@/hooks/useListCriteria'
import { countBy, dateRangeText, inDateRange, matchesText } from '@/lib/criteria'
import { formatCurrency, formatDateTime } from '@/lib/format'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { AddPurchaseOrderModal } from './AddPurchaseOrderModal'
import { EditPurchaseOrderModal } from './EditPurchaseOrderModal'
import { planById, supplierById, useProcurementStore } from './store'
import { isPoEditable, poRunSheetIds } from './utils'
import type { PoStatus, PurchaseOrder } from './types'
import { poStatusLabel, poStatusTone } from './utils'

const statusOrder: PoStatus[] = ['ordered', 'received', 'cancelled']
/** Short forms: the full labels don't fit four segments */
const statusFilterLabel: Record<PoStatus, string> = { ordered: 'รอรับ', received: 'รับแล้ว', cancelled: 'ยกเลิก' }
/** Columns dropped first when the table gets narrow */
const wideOnly = 'max-[68.75rem]:hidden'

interface Criteria {
  query: string
  status: PoStatus | 'all'
  supplierIds: string[]
  planIds: string[]
  dueFrom: string
  dueTo: string
}

const emptyCriteria: Criteria = { query: '', status: 'all', supplierIds: [], planIds: [], dueFrom: '', dueTo: '' }

export function PurchaseOrdersPage() {
  const purchaseOrders = useProcurementStore((s) => s.purchaseOrders)
  const updatePurchaseOrderStatus = useProcurementStore((s) => s.updatePurchaseOrderStatus)
  const runSheets = useLogisticsStore((s) => s.runSheets)
  /** Receipt already started on one of the PO's run sheets — values live on the receipt page, so editing the PO here would wipe them */
  const receiving = (po: PurchaseOrder) => poRunSheetIds(po).some((id) => runSheets.find((rs) => rs.id === id)?.status === 'in_progress')
  const runSheetNumbers = (po: PurchaseOrder) => poRunSheetIds(po).map((id) => runSheets.find((rs) => rs.id === id)?.runSheetNumber ?? id)
  const suppliers = useProcurementStore((s) => s.suppliers)
  const plans = useProcurementStore((s) => s.plans)
  const rawMaterials = useCatalogStore((s) => s.rawMaterials)
  const { criteria, update, clear: clearCriteria, page, setPage } = useListCriteria(emptyCriteria)
  const sheet = useFilterSheet()
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = purchaseOrders.find((p) => p.id === editingId)

  const handleCancel = async (po: PurchaseOrder, supplierName: string) => {
    const ok = await confirm({
      title: 'ยกเลิกใบสั่งซื้อ?',
      message: `${po.poNumber} ของ ${supplierName} (${formatCurrency(po.totalAmount)}) จะถูกยกเลิก ไม่สามารถย้อนกลับได้`,
      confirmLabel: 'ยกเลิกใบสั่งซื้อ',
      tone: 'danger',
    })
    if (!ok) return
    if (updatePurchaseOrderStatus(po.id, 'cancelled')) toast.success(`ยกเลิก ${po.poNumber} แล้ว`)
  }

  const needle = criteria.query.trim().toLowerCase()
  /** `skip` leaves one criterion out, so the filter sheet can show how many results each of its values would give. */
  const matches = (po: PurchaseOrder, skip?: 'status' | 'supplier' | 'plan') => {
    if (skip !== 'status' && criteria.status !== 'all' && po.status !== criteria.status) return false
    if (skip !== 'supplier' && criteria.supplierIds.length && !criteria.supplierIds.includes(po.supplierId)) return false
    if (skip !== 'plan' && criteria.planIds.length && !criteria.planIds.includes(po.planId ?? '')) return false
    if (!inDateRange(po.expectedDeliveryDate, criteria.dueFrom, criteria.dueTo)) return false
    return matchesText(
      needle,
      po.poNumber,
      supplierById(po.supplierId)?.name,
      planById(po.planId)?.name,
      ...po.lines.map((l) => rawMaterials.find((rm) => rm.id === l.rawMaterialId)?.nameTh),
    )
  }
  const rows = purchaseOrders.filter((po) => matches(po))

  const countFor = (skip: 'status' | 'supplier' | 'plan', key: 'status' | 'supplierId' | 'planId') =>
    countBy(purchaseOrders.filter((po) => matches(po, skip)), (po) => po[key] ?? '')
  const statusCounts = countFor('status', 'status')
  const supplierCounts = countFor('supplier', 'supplierId')
  const planCounts = countFor('plan', 'planId')
  const statusOptions = [
    { value: 'all' as const, label: 'ทั้งหมด', count: [...statusCounts.values()].reduce((a, b) => a + b, 0) },
    ...statusOrder.map((s) => ({ value: s, label: statusFilterLabel[s], count: statusCounts.get(s) ?? 0 })),
  ]

  const sheetCount = criteria.supplierIds.length + criteria.planIds.length + (criteria.dueFrom || criteria.dueTo ? 1 : 0)

  const chips: CriteriaChip[] = [
    ...criteria.supplierIds.map((id) => ({
      key: `s-${id}`,
      label: 'ซัพพลายเออร์',
      value: supplierById(id)?.name ?? id,
      onRemove: () => update({ supplierIds: criteria.supplierIds.filter((x) => x !== id) }),
    })),
    ...criteria.planIds.map((id) => ({
      key: `p-${id}`,
      label: 'แผน',
      value: planById(id)?.name ?? id,
      onRemove: () => update({ planIds: criteria.planIds.filter((x) => x !== id) }),
    })),
    ...(criteria.dueFrom || criteria.dueTo
      ? [
          {
            key: 'due',
            label: 'วันรับของ',
            value: dateRangeText(criteria.dueFrom, criteria.dueTo),
            onRemove: () => update({ dueFrom: '', dueTo: '' }),
          },
        ]
      : []),
  ]
  const hasAnyCriteria = chips.length > 0 || !!criteria.query || criteria.status !== 'all'

  const numberLink = (po: PurchaseOrder) => (
    <Link to="/procurement/purchase-orders/$poId" params={{ poId: po.id }} className="font-semibold whitespace-nowrap tabular-nums hover:underline">
      {po.poNumber}
    </Link>
  )
  const planText = (po: PurchaseOrder) => planById(po.planId)?.name ?? 'สั่งเอง'
  const supplierName = (po: PurchaseOrder) => supplierById(po.supplierId)?.name ?? '—'
  const status = (po: PurchaseOrder) => <StatusPill tone={poStatusTone[po.status]}>{poStatusLabel[po.status]}</StatusPill>
  const runSheetInfo = (po: PurchaseOrder) => {
    const numbers = runSheetNumbers(po)
    const unassigned = po.status === 'ordered' && po.lines.some((l) => !l.runSheetId && !l.receivedAt)
    if (numbers.length === 0) return <span className="text-muted">ยังไม่จัดรถ</span>
    return (
      <div className="tabular-nums">
        {numbers.map((n) => (
          <p key={n}>{n}</p>
        ))}
        {unassigned && <p className="text-sm text-muted">ยังมีรายการที่ไม่ได้จัดรถ</p>}
      </div>
    )
  }
  const rowActions = (po: PurchaseOrder) => (
    <>
      <Button
        size="sm"
        variant="primary"
        iconOnly
        round
        outlined
        aria-label={`แก้ไข ${po.poNumber}`}
        tooltip={receiving(po) ? 'กำลังตรวจรับ แก้ไขที่หน้ารับของ' : 'แก้ไข'}
        className="max-sm:size-11"
        disabled={!isPoEditable(po) || receiving(po)}
        onClick={() => setEditingId(po.id)}
      >
        <IconEdit />
      </Button>
      <Button
        size="sm"
        variant="danger"
        iconOnly
        round
        outlined
        aria-label={`ยกเลิก ${po.poNumber}`}
        tooltip="ยกเลิกใบสั่งซื้อ"
        className="max-sm:size-11"
        disabled={!isPoEditable(po)}
        onClick={() => handleCancel(po, supplierById(po.supplierId)?.name ?? 'ซัพพลายเออร์')}
      >
        <IconClose />
      </Button>
    </>
  )

  const columns: DataTableColumn<PurchaseOrder>[] = [
    {
      key: 'poNumber',
      label: 'ใบสั่งซื้อ',
      sortValue: (po) => po.poNumber,
      render: (po) => (
        <>
          <p>{numberLink(po)}</p>
          <p className="text-sm text-muted">{planText(po)}</p>
        </>
      ),
    },
    { key: 'supplier', label: 'ซัพพลายเออร์', sortValue: (po) => supplierName(po).toLowerCase(), render: supplierName },
    {
      key: 'delivery',
      label: 'วันรับของ',
      sortValue: (po) => po.expectedDeliveryDate,
      render: (po) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(po.expectedDeliveryDate)}</span>,
    },
    {
      key: 'runSheet',
      label: 'ใบวิ่งรถ',
      headerClassName: wideOnly,
      cellClassName: wideOnly,
      sortValue: (po) => runSheetNumbers(po).join(','),
      render: runSheetInfo,
    },
    {
      key: 'amount',
      label: 'จำนวนเงิน',
      sortValue: (po) => po.totalAmount,
      render: (po) => <span className="font-bold whitespace-nowrap tabular-nums">{formatCurrency(po.totalAmount)}</span>,
    },
    { key: 'status', label: 'สถานะ', sortValue: (po) => po.status, render: status },
  ]

  return (
    <>
      <PageHeading section="จัดซื้อ" title="ใบสั่งซื้อ" />
      <SectionHeading
        title="ใบสั่งซื้อทั้งหมด"
        subtitle="ใบสั่งซื้อไม่ถูกส่งให้ซัพพลายเออร์ ตกลงกันทางโทรศัพท์แล้ว ระบบจัดเข้าใบวิ่งรถตามวันรับของ"
        action={
          <Button onClick={() => setModalOpen(true)}>
            <IconPlus />
            สร้างใบสั่งซื้อ
          </Button>
        }
      />

      <ListToolbar
        searchLabel="ค้นหาใบสั่งซื้อ"
        searchPlaceholder="ค้นหาเลขที่ใบสั่งซื้อ, ซัพพลายเออร์, วัตถุดิบ"
        query={criteria.query}
        onQueryChange={(query) => update({ query })}
        filters={
          <SegmentedControl
            variant="ink"
            aria-label="สถานะ"
            value={criteria.status}
            options={statusOptions}
            onChange={(status) => update({ status })}
            className={listFilterClass}
          />
        }
        sheetCount={sheetCount}
        onOpenSheet={sheet.openSheet}
        chips={chips}
        resultText={`พบ ${rows.length} จาก ${purchaseOrders.length} ใบสั่งซื้อ`}
        hasCriteria={hasAnyCriteria}
        onClear={clearCriteria}
      />

      <RecordTable
        columns={columns}
        rows={rows}
        rowKey={(po) => po.id}
        page={page}
        onPageChange={setPage}
        emptyTitle="ไม่พบใบสั่งซื้อ"
        emptyDescription={hasAnyCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : 'ใบสั่งซื้อที่สร้างจากแผนจัดซื้อหรือสร้างเองจะแสดงที่นี่'}
        renderActions={rowActions}
        phoneSortKeys={['poNumber', 'delivery', 'status']}
        renderPhoneRow={(po) => (
          <>
            <div className="min-w-0">
              <p>{numberLink(po)}</p>
              <p className="text-sm text-muted">{planText(po)}</p>
            </div>
            <div className="self-start justify-self-end">{status(po)}</div>
            <div className="col-span-2 min-w-0">
              <p>{supplierName(po)}</p>
              <p className="text-sm text-muted tabular-nums">รับของ {formatDateTime(po.expectedDeliveryDate)}</p>
            </div>
            <div className="min-w-0">
              <p className="font-bold tabular-nums">{formatCurrency(po.totalAmount)}</p>
              <div className="text-sm">{runSheetInfo(po)}</div>
            </div>
            <div className="flex gap-1.5 self-end justify-self-end">{rowActions(po)}</div>
          </>
        )}
      />

      <AddPurchaseOrderModal open={modalOpen} onClose={() => setModalOpen(false)} />
      {editing && <EditPurchaseOrderModal key={editing.id} open po={editing} onClose={() => setEditingId(null)} />}

      <FilterSheet
        open={sheet.open}
        onClose={sheet.closeSheet}
        title="ตัวกรองใบสั่งซื้อ"
        resultCount={rows.length}
        onClear={() => update({ supplierIds: [], planIds: [], dueFrom: '', dueTo: '' })}
      >
        <MultiSelectList
          label="ซัพพลายเออร์"
          options={suppliers.map((s) => ({ value: s.id, label: s.name, count: supplierCounts.get(s.id) ?? 0 }))}
          value={criteria.supplierIds}
          onChange={(supplierIds) => update({ supplierIds })}
        />
        <MultiSelectList
          label="แผนจัดซื้อ"
          options={plans.map((p) => ({ value: p.id, label: p.name, count: planCounts.get(p.id) ?? 0 }))}
          value={criteria.planIds}
          onChange={(planIds) => update({ planIds })}
        />
        <DateRangePicker label="วันรับของ" from={criteria.dueFrom} to={criteria.dueTo} onChange={(dueFrom, dueTo) => update({ dueFrom, dueTo })} />
      </FilterSheet>
    </>
  )
}
