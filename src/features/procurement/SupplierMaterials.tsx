import { useState } from 'react'
import { IconSort } from '@/components/icons'
import { DataTable, EmptyState, type DataTableColumn, type DataTableSort } from '@/components/ui'
import { cn } from '@/lib/cn'
import { rawMaterialById } from './mockData'
import type { SupplierRawMaterial } from './types'

const materialName = (o: SupplierRawMaterial) => rawMaterialById(o.rawMaterialId)?.nameTh ?? o.rawMaterialId
const baseQty = (o: SupplierRawMaterial) => `${o.unitsPerSupplierUnit.toLocaleString()} ${rawMaterialById(o.rawMaterialId)?.unit ?? ''}`

function Price({ value }: { value: number }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      <span className="text-display font-bold">{value.toLocaleString()}</span> <span className="text-sm text-muted">฿</span>
    </span>
  )
}

const columns: DataTableColumn<SupplierRawMaterial>[] = [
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
export function SupplierMaterials({ offers }: { offers: SupplierRawMaterial[] }) {
  const [sort, setSort] = useState<DataTableSort | null>(null)
  const sortValue = columns.find((c) => c.key === sort?.key)?.sortValue
  const rows =
    sort && sortValue
      ? [...offers].sort((a, b) => {
          const av = sortValue(a)
          const bv = sortValue(b)
          return (av < bv ? -1 : av > bv ? 1 : 0) * (sort.dir === 'asc' ? 1 : -1)
        })
      : offers

  return (
    <>
      <div className="max-sm:hidden">
        <DataTable columns={columns} rows={rows} rowKey={(o) => o.rawMaterialId} sort={sort} onSortChange={setSort} emptyTitle={empty.title} emptyDescription={empty.description} />
      </div>

      <div className="overflow-hidden rounded-panel border border-glass-edge bg-surface sm:hidden">
        {offers.length === 0 ? (
          <EmptyState {...empty} className="px-4 py-8 text-center" />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5 border-b border-line p-2.5">
              {columns.map((c) => {
                const dir = sort?.key === c.key ? sort.dir : undefined
                return (
                  <button
                    key={c.key}
                    type="button"
                    aria-label={`เรียงตาม ${c.label}${dir ? (dir === 'asc' ? ' (น้อยไปมาก)' : ' (มากไปน้อย)') : ''}`}
                    aria-pressed={!!dir}
                    onClick={() => setSort({ key: c.key, dir: dir === 'asc' ? 'desc' : 'asc' })}
                    className={cn(
                      'flex h-11 min-w-0 items-center justify-between gap-1 rounded-control border px-2.5 text-sm font-semibold',
                      dir ? 'border-primary text-ink' : 'border-line text-muted',
                    )}
                  >
                    <span className="truncate">{c.label}</span>
                    <IconSort dir={dir} className="size-4 shrink-0" />
                  </button>
                )
              })}
            </div>
            <ul>
              {rows.map((o) => (
                <li key={o.rawMaterialId} className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-b-0">
                  <div className="min-w-0">
                    <p className="font-semibold">{materialName(o)}</p>
                    <p className="text-sm text-muted">
                      {o.supplierUnit} · ฐาน {baseQty(o)}
                    </p>
                  </div>
                  <Price value={o.pricePerSupplierUnit} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  )
}
