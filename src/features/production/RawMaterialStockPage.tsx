import { useState } from 'react'
import { IconEye } from '@/components/icons'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button, DataTable, ListToolbar, Modal, RecordTable, SectionHeading, SegmentedControl, StatusPill, listFilterClass, type DataTableColumn } from '@/components/ui'
import { useCatalogStore } from '@/features/catalog/store'
import { useListCriteria } from '@/hooks/useListCriteria'
import { matchesText } from '@/lib/criteria'
import { formatDateTime } from '@/lib/format'
import { useProductionStore } from './store'
import type { ProductionOrder, RawMaterialStock } from './types'
import { roundQty } from './utils'

interface Movement {
  key: string
  at: string
  orderNumber: string
  label: string
  onHand: number
  allocated: number
}

/** What each production order did to one raw material: reserved when confirmed, issued at start, corrected on close */
function movementsOf(orders: ProductionOrder[], rawMaterialId: string): Movement[] {
  return orders.flatMap((o) => {
    const reserved = o.rmAllocations.find((a) => a.rawMaterialId === rawMaterialId)?.quantity
    if (reserved === undefined) return []
    const row = (step: string, at: string, label: string, onHand: number, allocated: number): Movement => ({
      key: `${o.id}-${step}`,
      at,
      orderNumber: o.orderNumber,
      label,
      onHand,
      allocated,
    })
    const used = o.actualRmUsed?.find((a) => a.rawMaterialId === rawMaterialId)?.quantity
    return [
      row('reserve', o.createdAt, 'จอง', 0, reserved),
      ...(o.startDate ? [row('issue', o.startDate, 'เบิกเข้าไลน์', -reserved, -reserved)] : []),
      ...(o.endDate && used !== undefined && used !== reserved ? [row('adjust', o.endDate, 'ปรับตามใช้จริง', reserved - used, 0)] : []),
    ]
  })
}

interface Criteria {
  query: string
  stock: 'all' | 'low' | 'ok'
}
const emptyCriteria: Criteria = { query: '', stock: 'all' }
const signed = (n: number) => (n === 0 ? '—' : `${n > 0 ? '+' : ''}${roundQty(n).toLocaleString()}`)

export function RawMaterialStockPage() {
  const rmStock = useProductionStore((s) => s.rmStock)
  const orders = useProductionStore((s) => s.orders)
  const rawMaterials = useCatalogStore((s) => s.rawMaterials)
  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  const [openId, setOpenId] = useState<string | null>(null)

  const all = Object.values(rmStock).map((stock: RawMaterialStock) => {
    const material = rawMaterials.find((r) => r.id === stock.rawMaterialId)
    const available = stock.onHand - stock.allocated
    return { ...stock, name: material?.nameTh ?? stock.rawMaterialId, sku: material?.sku ?? '', unit: material?.unit ?? '', available, low: available <= (material?.reorderPoint ?? 0) }
  })
  type Row = (typeof all)[number]
  const needle = criteria.query.trim().toLowerCase()
  const found = all.filter((r) => matchesText(needle, r.name, r.sku))
  const rows = found.filter((r) => criteria.stock === 'all' || r.low === (criteria.stock === 'low'))
  const lowCount = found.filter((r) => r.low).length
  const opened = all.find((r) => r.rawMaterialId === openId)

  const qty = (value: number, unit: string) => (
    <span className="whitespace-nowrap tabular-nums">
      {roundQty(value).toLocaleString()} <span className="text-sm text-muted">{unit}</span>
    </span>
  )
  const columns: DataTableColumn<Row>[] = [
    {
      key: 'name',
      label: 'วัตถุดิบ',
      sortValue: (r) => r.name,
      render: (r) => (
        <>
          <p className="font-semibold">{r.name}</p>
          <p className="text-sm text-muted">{r.sku}</p>
        </>
      ),
    },
    { key: 'onHand', label: 'คงเหลือ', sortValue: (r) => r.onHand, render: (r) => qty(r.onHand, r.unit) },
    { key: 'allocated', label: 'จอง', sortValue: (r) => r.allocated, render: (r) => qty(r.allocated, r.unit) },
    { key: 'available', label: 'ใช้ได้', sortValue: (r) => r.available, render: (r) => qty(r.available, r.unit) },
    { key: 'status', label: 'สถานะ', sortValue: (r) => (r.low ? 0 : 1), render: (r) => <StatusPill tone={r.low ? 'danger' : 'success'}>{r.low ? 'ต้องเติม' : 'พอใช้'}</StatusPill> },
  ]

  const movementColumns: DataTableColumn<Movement>[] = [
    { key: 'at', label: 'เมื่อ', sortValue: (m) => m.at, render: (m) => formatDateTime(m.at) },
    { key: 'order', label: 'ใบสั่งผลิต', sortValue: (m) => m.orderNumber, render: (m) => m.orderNumber },
    { key: 'label', label: 'รายการ', sortValue: (m) => m.label, render: (m) => m.label },
    { key: 'onHand', label: 'คงเหลือ', sortValue: (m) => m.onHand, render: (m) => <span className="tabular-nums">{signed(m.onHand)}</span> },
    { key: 'allocated', label: 'จอง', sortValue: (m) => m.allocated, render: (m) => <span className="tabular-nums">{signed(m.allocated)}</span> },
  ]

  return (
    <>
      <PageHeading section="ผลิต" title="สต็อกวัตถุดิบ" />
      <section>
        <SectionHeading title="วัตถุดิบในคลัง" subtitle="ใช้ได้ = คงเหลือ − จองโดยใบสั่งผลิตที่ยังไม่เริ่ม · ต้องเติมเมื่อใช้ได้ไม่เกินจุดสั่งซื้อ" />
        <ListToolbar
          searchLabel="ค้นหาวัตถุดิบ"
          searchPlaceholder="ค้นหาชื่อ, SKU"
          query={criteria.query}
          onQueryChange={(query) => update({ query })}
          filters={
            <SegmentedControl
              variant="ink"
              aria-label="สถานะสต็อก"
              value={criteria.stock}
              onChange={(stock) => update({ stock })}
              options={[
                { value: 'all', label: 'ทั้งหมด', count: found.length },
                { value: 'low', label: 'ต้องเติม', count: lowCount },
                { value: 'ok', label: 'พอใช้', count: found.length - lowCount },
              ]}
              className={listFilterClass}
            />
          }
          resultText={`พบ ${rows.length} จาก ${all.length} รายการ`}
          hasCriteria={!!criteria.query || criteria.stock !== 'all'}
          onClear={clear}
        />
        <RecordTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.rawMaterialId}
          page={page}
          onPageChange={setPage}
          emptyTitle="ไม่พบวัตถุดิบ"
          renderActions={(r) => (
            <Button size="sm" variant="soft" iconOnly round outlined aria-label={`ความเคลื่อนไหว ${r.name}`} tooltip="ความเคลื่อนไหว" onClick={() => setOpenId(r.rawMaterialId)}>
              <IconEye />
            </Button>
          )}
        />
      </section>

      <Modal
        open={!!opened}
        onClose={() => setOpenId(null)}
        size="lg"
        title={opened?.name ?? ''}
        description="ความเคลื่อนไหวจากใบสั่งผลิต"
        footer={
          <Button variant="soft" onClick={() => setOpenId(null)}>
            ปิด
          </Button>
        }
      >
        {opened && <DataTable columns={movementColumns} rows={movementsOf(orders, opened.rawMaterialId)} rowKey={(m) => m.key} defaultSort={{ key: 'at', dir: 'desc' }} pageSize={10} emptyTitle="ยังไม่มีความเคลื่อนไหว" />}
      </Modal>
    </>
  )
}
