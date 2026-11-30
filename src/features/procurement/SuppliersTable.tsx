import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { IconPower } from '@/components/icons'
import { Button, DataTable, EmptyState, Pagination, SortBar, sortRows, StatusPill, type DataTableColumn, type DataTableSort } from '@/components/ui'
import { supplierRawMaterials } from './mockData'
import { useProcurementStore } from './store'
import type { Supplier } from './types'
import { supplierTypeLabel } from './utils'

const pageSize = 10
/** Columns dropped first when the table gets narrow */
const wideOnly = 'max-[68.75rem]:hidden'
/** Sort buttons offered on phones */
const phoneSortKeys = ['name', 'contactPerson', 'status']

const identity = (s: Supplier) => `${supplierTypeLabel[s.supplierType]}${s.taxId ? ` · ${s.taxId}` : ''}`

function Status({ supplier }: { supplier: Supplier }) {
  return <StatusPill tone={supplier.isActive ? 'success' : 'neutral'}>{supplier.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</StatusPill>
}

function Count({ value, unit }: { value: number; unit: string }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      <span className="text-display font-bold">{value}</span> <span className="text-sm text-muted">{unit}</span>
    </span>
  )
}

export interface SuppliersTableProps {
  /** Already filtered */
  suppliers: Supplier[]
  page: number
  onPageChange: (page: number) => void
  onToggle: (supplier: Supplier) => void
  emptyDescription: string
}

/** Supplier list: a table from tablet width up, a list on phones. Both follow one sort and page state. */
export function SuppliersTable({ suppliers, page, onPageChange, onToggle, emptyDescription }: SuppliersTableProps) {
  const routes = useProcurementStore((s) => s.supplierRoutes)
  const [sort, setSort] = useState<DataTableSort | null>(null)

  const routesOf = (id: string) => routes.filter((r) => r.supplierId === id)
  /** A supplier has no province of its own: it comes from its pickup points */
  const provincesOf = (id: string) => [...new Set(routesOf(id).map((r) => r.province))].join(', ')
  const materialCount = (id: string) => supplierRawMaterials.filter((o) => o.supplierId === id).length

  const nameLink = (s: Supplier) => (
    <Link to="/procurement/suppliers/$supplierId" params={{ supplierId: s.id }} className="font-semibold hover:underline">
      {s.name}
    </Link>
  )
  const toggleButton = (s: Supplier) => {
    const label = s.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'
    return (
      <Button
        size="sm"
        variant={s.isActive ? 'danger' : 'accent'}
        iconOnly
        round
        outlined
        aria-label={`${label} ${s.name}`}
        tooltip={label}
        className="max-sm:size-11"
        onClick={() => onToggle(s)}
      >
        <IconPower />
      </Button>
    )
  }

  const columns: DataTableColumn<Supplier>[] = [
    {
      key: 'name',
      label: 'ซัพพลายเออร์',
      sortValue: (s) => s.name.toLowerCase(),
      render: (s) => (
        <>
          <p>{nameLink(s)}</p>
          <p className="text-sm text-muted tabular-nums">{identity(s)}</p>
        </>
      ),
    },
    {
      key: 'contactPerson',
      label: 'ผู้ติดต่อ',
      sortValue: (s) => s.contactPerson.toLowerCase(),
      render: (s) => (
        <>
          <p>{s.contactPerson}</p>
          <p className="text-sm whitespace-nowrap text-muted tabular-nums">{s.phone}</p>
        </>
      ),
    },
    {
      key: 'province',
      label: 'จังหวัด',
      headerClassName: wideOnly,
      cellClassName: `${wideOnly} text-muted`,
      sortValue: (s) => provincesOf(s.id),
      render: (s) => provincesOf(s.id) || '–',
    },
    {
      key: 'materials',
      label: 'วัตถุดิบ',
      headerClassName: wideOnly,
      cellClassName: wideOnly,
      sortValue: (s) => materialCount(s.id),
      render: (s) => <Count value={materialCount(s.id)} unit="รายการ" />,
    },
    { key: 'routes', label: 'จุดรับ', sortValue: (s) => routesOf(s.id).length, render: (s) => <Count value={routesOf(s.id).length} unit="จุด" /> },
    { key: 'status', label: 'สถานะ', sortValue: (s) => (s.isActive ? 1 : 0), render: (s) => <Status supplier={s} /> },
  ]

  const rows = sortRows(suppliers, columns, sort)
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const start = (currentPage - 1) * pageSize
  const emptyTitle = 'ไม่พบซัพพลายเออร์'

  return (
    <>
      <div className="max-sm:hidden">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(s) => s.id}
          sort={sort}
          onSortChange={setSort}
          // No footer while everything fits on one page
          pageSize={rows.length > pageSize ? pageSize : undefined}
          page={page}
          onPageChange={onPageChange}
          paginationVariant="jump"
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          renderActions={toggleButton}
        />
      </div>

      <div className="sm:hidden">
        <div className="overflow-hidden rounded-panel border border-glass-edge bg-surface">
          {rows.length === 0 ? (
            <EmptyState title={emptyTitle} description={emptyDescription} className="px-4 py-8 text-center" />
          ) : (
            <>
              <SortBar
                columns={columns.filter((c) => phoneSortKeys.includes(c.key))}
                sort={sort}
                onSortChange={setSort}
                className="grid-cols-[1.4fr_1fr_1fr]"
              />
              <ul>
                {rows.slice(start, start + pageSize).map((s) => (
                  <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 border-b border-line px-4 py-3.5 last:border-b-0">
                    <div className="min-w-0">
                      <p>{nameLink(s)}</p>
                      <p className="text-sm text-muted tabular-nums">{identity(s)}</p>
                    </div>
                    <div className="self-start justify-self-end">
                      <Status supplier={s} />
                    </div>
                    <div className="min-w-0">
                      <p>{s.contactPerson}</p>
                      <p className="text-sm text-muted tabular-nums">{s.phone}</p>
                    </div>
                    <div className="self-end justify-self-end">{toggleButton(s)}</div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        {rows.length > pageSize && (
          <footer className="mt-5 flex flex-wrap items-center justify-between gap-4 text-control text-muted">
            <span>
              แสดง {start + 1}–{Math.min(start + pageSize, rows.length)} จาก {rows.length}
            </span>
            <Pagination page={currentPage} pageCount={pageCount} onChange={onPageChange} variant="jump" />
          </footer>
        )}
      </div>
    </>
  )
}
