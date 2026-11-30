import { Link } from '@tanstack/react-router'
import { IconPower } from '@/components/icons'
import { Button, RecordTable, StatusPill, type DataTableColumn } from '@/components/ui'
import { supplierRawMaterials } from './mockData'
import { useProcurementStore } from './store'
import type { Supplier } from './types'
import { supplierTypeLabel } from './utils'

/** Columns dropped first when the table gets narrow */
const wideOnly = 'max-[68.75rem]:hidden'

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

  return (
    <RecordTable
      columns={columns}
      rows={suppliers}
      rowKey={(s) => s.id}
      page={page}
      onPageChange={onPageChange}
      emptyTitle="ไม่พบซัพพลายเออร์"
      emptyDescription={emptyDescription}
      renderActions={toggleButton}
      phoneSortKeys={['name', 'contactPerson', 'status']}
      renderPhoneRow={(s) => (
        <>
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
        </>
      )}
    />
  )
}
