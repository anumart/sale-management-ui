import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconEdit, IconPlus, IconPower, IconTrash } from '@/components/icons'
import { Button, DataTable, ListToolbar, QueryErrorState, StatusPill, type DataTableColumn, SectionHeading, SegmentedControl, listFilterClass } from '@/components/ui'
import { toOptionalParam } from '@/features/catalog/mappers'
import { CATALOG_PAGE_SIZE, serverPagination, useClampPage } from '@/features/catalog/utils'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useListCriteria } from '@/hooks/useListCriteria'
import { formatNumber } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { useCustomerList } from './api'
import { CustomerFormModal } from './CustomerFormModal'
import { useCustomerActions } from './customerActions'
import { toCustomerTypeParam } from './mappers'
import { useSalesStore } from './store'
import type { Customer, CustomerType } from './types'
import { customerTypeLabel, customerTypeTone, formatBaht, invoiceTotal } from './utils'

interface Criteria {
  query: string
  type: CustomerType | 'all'
}

const emptyCriteria: Criteria = { query: '', type: 'all' }

export function CustomersPage() {
  const shopStock = useSalesStore((s) => s.shopStock)
  const orders = useSalesStore((s) => s.orders)
  const invoices = useSalesStore((s) => s.invoices)
  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  const { toggleCustomer, removeCustomer, pending } = useCustomerActions()
  const search = useDebouncedValue(criteria.query)
  // `{}` = add, `{ item }` = edit, null = closed
  const [form, setForm] = useState<{ item?: Customer } | null>(null)

  // Search, type filter and paging happen on the API (R8); criteria are part of the query key.
  const list = useCustomerList({ search: toOptionalParam(search), type: toCustomerTypeParam(criteria.type), page, limit: CATALOG_PAGE_SIZE })
  const rows = list.data?.items ?? []
  const total = list.data?.total ?? 0
  useClampPage(page, list.data?.total, setPage)
  const hasCriteria = !!criteria.query || criteria.type !== 'all'
  // Activity / unpaid still come from the mock sales store (orders, shop stock and invoices are not migrated yet); the
  // API has no counts for them, so these columns cannot be sorted (ใบงาน C3 Q5)
  const atShop = (c: Customer) => shopStock.filter((s) => s.customerId === c.id).reduce((sum, s) => sum + s.quantity, 0)
  const openOrders = (c: Customer) => orders.filter((o) => o.customerId === c.id && (o.status === 'draft' || o.status === 'confirmed')).length
  const unpaid = (c: Customer) => invoices.filter((i) => i.customerId === c.id && i.status === 'issued').reduce((sum, i) => sum + invoiceTotal(i), 0)

  const columns: DataTableColumn<Customer>[] = [
    {
      key: 'name',
      label: 'ลูกค้า',
      render: (c) => (
        <>
          <p className="flex flex-wrap items-center gap-2">
            <Link to="/sales/customers/$customerId" params={{ customerId: c.id }} className="font-semibold hover:underline">{c.name}</Link>
            {c.country && <StatusPill tone="accent">ส่งออก · {c.country}</StatusPill>}
          </p>
          <p className="text-sm text-muted">
            {c.code} · {c.contactPerson}
          </p>
        </>
      ),
    },
    { key: 'type', label: 'ประเภท', render: (c) => <StatusPill tone={customerTypeTone[c.type]}>{customerTypeLabel[c.type]}</StatusPill> },
    { key: 'phone', label: 'โทรศัพท์', render: (c) => c.phone },
    {
      key: 'activity',
      label: 'คำสั่งซื้อค้าง / สินค้าที่ร้าน',
      render: (c) => <span className="tabular-nums">{c.type === 'direct' ? `${openOrders(c)} คำสั่งซื้อ` : `${atShop(c)} ชิ้นที่ร้าน`}</span>,
    },
    { key: 'unpaid', label: 'ค้างชำระ', render: (c) => <span className="tabular-nums">{unpaid(c) ? formatBaht(unpaid(c)) : '—'}</span> },
    { key: 'status', label: 'สถานะ', render: (c) => <StatusPill tone={c.isActive ? 'success' : 'neutral'}>{c.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</StatusPill> },
  ]

  return (
    <>
      <PageHeading section="ขาย" title="ลูกค้า" subtitle="ลูกค้าขายขาดสั่งซื้อทางอีเมล ส่วนร้านฝากขายวางสินค้าของเราและจ่ายตามยอดที่ขายได้" />
      <section>
        <SectionHeading
          title="ลูกค้าทั้งหมด"
          action={
            <Button onClick={() => setForm({})}>
              <IconPlus />
              เพิ่มลูกค้า
            </Button>
          }
        />

        <ListToolbar
          searchLabel="ค้นหาลูกค้า"
          searchPlaceholder="ค้นหารหัส, ชื่อ, ผู้ติดต่อ, โทรศัพท์"
          query={criteria.query}
          onQueryChange={(query) => update({ query })}
          filters={
            <SegmentedControl
              variant="ink"
              aria-label="ประเภท"
              value={criteria.type}
              onChange={(type) => update({ type })}
              options={[
                { value: 'all', label: 'ทั้งหมด' },
                { value: 'direct', label: customerTypeLabel.direct },
                { value: 'consignment', label: customerTypeLabel.consignment },
              ]}
              className={listFilterClass}
            />
          }
          resultText={list.data ? `พบ ${formatNumber(total)} ราย` : ''}
          hasCriteria={hasCriteria}
          onClear={clear}
        />

        {list.isError ? (
          <QueryErrorState message={toApiError(list.error).message} onRetry={() => void list.refetch()} retrying={list.isFetching} />
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(c) => c.id}
            sortable={false}
            loading={list.isPending}
            fetching={list.isFetching && !list.isPending}
            pagination={serverPagination(page, total, rows.length, setPage)}
            emptyTitle="ไม่พบลูกค้า"
            emptyDescription={hasCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : 'เพิ่มลูกค้าเพื่อเริ่มต้น (Add a customer to get started)'}
            renderActions={(c) => (
              <>
                <Button size="sm" variant="soft" iconOnly round outlined aria-label={`แก้ไข ${c.name}`} tooltip="แก้ไข" onClick={() => setForm({ item: c })}>
                  <IconEdit />
                </Button>
                <Button
                  size="sm"
                  variant={c.isActive ? 'danger' : 'accent'}
                  iconOnly
                  round
                  outlined
                  aria-label={`${c.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'} ${c.name}`}
                  tooltip={c.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                  disabled={pending}
                  onClick={() => void toggleCustomer(c)}
                >
                  <IconPower />
                </Button>
                <Button size="sm" variant="danger" iconOnly round outlined aria-label={`ลบ ${c.name}`} tooltip="ลบ" disabled={pending} onClick={() => void removeCustomer(c)}>
                  <IconTrash />
                </Button>
              </>
            )}
          />
        )}
      </section>
      <CustomerFormModal open={!!form} onClose={() => setForm(null)} customer={form?.item} />
    </>
  )
}
