import { Link } from '@tanstack/react-router'
import { IconPower } from '@/components/icons'
import { Button, DataTable, StatusPill, type DataTableColumn, type DataTableServerPagination } from '@/components/ui'
import { formatNumber } from '@/lib/format'
import { useSupplierDetailsFor } from './api'
import type { Supplier } from './types'
import { supplierTypeLabel } from './utils'

/** Columns dropped first when the table gets narrow */
const wideOnly = 'max-[68.75rem]:hidden'

const identity = (s: Supplier) => `${supplierTypeLabel[s.supplierType]}${s.taxId ? ` · ${s.taxId}` : ''}`

function Status({ supplier }: { supplier: Supplier }) {
  return <StatusPill tone={supplier.isActive ? 'success' : 'neutral'}>{supplier.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</StatusPill>
}

function Count({ value, unit }: { value?: number; unit: string }) {
  if (value === undefined) return <span className="text-muted">–</span>
  return (
    <span className="whitespace-nowrap tabular-nums">
      <span className="text-display font-bold">{formatNumber(value)}</span> <span className="text-sm text-muted">{unit}</span>
    </span>
  )
}

export interface SuppliersTableProps {
  /** One API page (filtered and paged on the server) */
  suppliers: Supplier[]
  loading: boolean
  fetching: boolean
  pagination: DataTableServerPagination
  onToggle: (supplier: Supplier) => void
  /** Status toggle disabled while a save runs */
  toggleDisabled: boolean
  emptyDescription: string
}

/** Supplier list on one API page (DataTable with server paging, ใบงาน C2 ข้อ 7). */
export function SuppliersTable({ suppliers, loading, fetching, pagination, onToggle, toggleDisabled, emptyDescription }: SuppliersTableProps) {
  // SupplierDto has no counts or provinces: read each row's detail (one page = at most 10 requests, ใบงาน C2 Q3)
  const details = useSupplierDetailsFor(suppliers.map((s) => s.id))
  const detailOf = (id: string) => details[suppliers.findIndex((s) => s.id === id)]?.data
  /** A supplier has no province of its own: it comes from its pickup points */
  const provincesOf = (id: string) => {
    const detail = detailOf(id)
    return detail ? [...new Set(detail.routes.map((r) => r.province))].join(', ') : undefined
  }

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
        disabled={toggleDisabled}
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
      render: (s) => (
        <>
          <p>
            <Link to="/procurement/suppliers/$supplierId" params={{ supplierId: s.id }} className="font-semibold hover:underline">
              {s.name}
            </Link>
          </p>
          <p className="text-sm text-muted tabular-nums">{identity(s)}</p>
        </>
      ),
    },
    {
      key: 'contactPerson',
      label: 'ผู้ติดต่อ',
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
      render: (s) => provincesOf(s.id) || '–',
    },
    {
      key: 'materials',
      label: 'วัตถุดิบ',
      headerClassName: wideOnly,
      cellClassName: wideOnly,
      render: (s) => <Count value={detailOf(s.id)?.offers.length} unit="รายการ" />,
    },
    { key: 'routes', label: 'จุดรับ', render: (s) => <Count value={detailOf(s.id)?.routes.length} unit="จุด" /> },
    { key: 'status', label: 'สถานะ', render: (s) => <Status supplier={s} /> },
  ]

  return (
    <DataTable
      columns={columns}
      rows={suppliers}
      rowKey={(s) => s.id}
      sortable={false}
      loading={loading}
      fetching={fetching}
      pagination={pagination}
      emptyTitle="ไม่พบซัพพลายเออร์"
      emptyDescription={emptyDescription}
      renderActions={toggleButton}
    />
  )
}
