import { useState } from 'react'
import { IconEdit, IconTrash } from '@/components/icons'
import { Button, DataTable, EmptyState, SortBar, sortRows, type DataTableColumn, type DataTableSort } from '@/components/ui'
import { formatNumber } from '@/lib/format'
import type { RawMaterial, SupplierRawMaterial } from './types'

function Price({ value }: { value: number }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      <span className="text-display font-bold">{formatNumber(value)}</span> <span className="text-sm text-muted">฿</span>
    </span>
  )
}

const buildColumns = (
  materialName: (o: SupplierRawMaterial) => string,
  baseQty: (o: SupplierRawMaterial) => string,
): DataTableColumn<SupplierRawMaterial>[] => [
  { key: 'name', label: 'วัตถุดิบ', sortValue: (o) => materialName(o).toLowerCase(), render: (o) => <span className="font-semibold">{materialName(o)}</span> },
  { key: 'unit', label: 'หน่วยที่ขาย', sortValue: (o) => o.supplierUnit, render: (o) => <span className="whitespace-nowrap text-muted">{o.supplierUnit}</span> },
  {
    key: 'conversion',
    label: 'เทียบเป็นหน่วยฐาน',
    sortValue: (o) => o.unitsPerSupplierUnit,
    render: (o) => <span className="whitespace-nowrap tabular-nums">{baseQty(o)}</span>,
  },
  { key: 'price', label: 'ราคา / หน่วยที่ขาย', sortValue: (o) => o.pricePerSupplierUnit, render: (o) => <Price value={o.pricePerSupplierUnit} /> },
]

const empty = { title: 'ยังไม่มีวัตถุดิบ', description: 'ซัพพลายเออร์รายนี้ยังไม่มีวัตถุดิบที่ขาย' }

/** What the supplier sells: a table from tablet width up, a list on phones. Both follow one sort state. */
export interface SupplierMaterialsProps {
  offers: SupplierRawMaterial[]
  /** Catalog raw materials (from the catalog API) for names and base units */
  rawMaterials: RawMaterial[]
  onEdit: (offer: SupplierRawMaterial) => void
  onDelete: (offer: SupplierRawMaterial) => void
}

export function SupplierMaterials({ offers, rawMaterials, onEdit, onDelete }: SupplierMaterialsProps) {
  const [sort, setSort] = useState<DataTableSort | null>(null)
  const materialOf = (o: SupplierRawMaterial) => rawMaterials.find((r) => r.id === o.rawMaterialId)
  const materialName = (o: SupplierRawMaterial) => materialOf(o)?.nameTh ?? o.rawMaterialId
  const baseQty = (o: SupplierRawMaterial) => `${formatNumber(o.unitsPerSupplierUnit)} ${materialOf(o)?.unit ?? ''}`.trim()
  const columns = buildColumns(materialName, baseQty)
  const rows = sortRows(offers, columns, sort)
  const actions = (o: SupplierRawMaterial) => (
    <>
      <Button size="sm" variant="soft" iconOnly round outlined aria-label={`แก้ไข ${materialName(o)}`} tooltip="แก้ไข" onClick={() => onEdit(o)}>
        <IconEdit />
      </Button>
      <Button size="sm" variant="danger" iconOnly round outlined aria-label={`ลบ ${materialName(o)}`} tooltip="ลบ" onClick={() => onDelete(o)}>
        <IconTrash />
      </Button>
    </>
  )

  return (
    <>
      <div className="max-sm:hidden">
        <DataTable columns={columns} rows={rows} rowKey={(o) => o.rawMaterialId} sort={sort} onSortChange={setSort} renderActions={actions} emptyTitle={empty.title} emptyDescription={empty.description} />
      </div>

      <div className="overflow-hidden rounded-panel border border-glass-edge bg-surface sm:hidden">
        {offers.length === 0 ? (
          <EmptyState {...empty} className="px-4 py-8 text-center" />
        ) : (
          <>
            <SortBar columns={columns} sort={sort} onSortChange={setSort} className="grid-cols-2" />
            <ul>
              {rows.map((o) => (
                <li key={o.rawMaterialId} className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-b-0">
                  <div className="min-w-0">
                    <p className="font-semibold">{materialName(o)}</p>
                    <p className="text-sm text-muted">
                      {o.supplierUnit} · ฐาน {baseQty(o)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Price value={o.pricePerSupplierUnit} />
                    <div className="flex gap-1.5">{actions(o)}</div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  )
}
