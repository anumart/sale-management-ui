import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconEdit, IconPlus, IconPower, IconTrash } from '@/components/icons'
import { Button, ListToolbar, StatusPill, type DataTableColumn, RecordTable, SectionHeading, SegmentedControl, listFilterClass } from '@/components/ui'
import { useListCriteria } from '@/hooks/useListCriteria'
import { countBy, matchesText, sumCounts } from '@/lib/criteria'
import { CustomerFormModal } from './CustomerFormModal'
import { useCustomerActions } from './customerActions'
import { useSalesStore } from './store'
import type { Customer, CustomerType } from './types'
import { customerTypeLabel, customerTypeTone, formatBaht, invoiceTotal } from './utils'

interface Criteria {
  query: string
  type: CustomerType | 'all'
}

const emptyCriteria: Criteria = { query: '', type: 'all' }

export function CustomersPage() {
  const customers = useSalesStore((s) => s.customers)
  const shopStock = useSalesStore((s) => s.shopStock)
  const orders = useSalesStore((s) => s.orders)
  const invoices = useSalesStore((s) => s.invoices)
  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  const { toggleCustomer, removeCustomer } = useCustomerActions()
  // `{}` = add, `{ item }` = edit, null = closed
  const [form, setForm] = useState<{ item?: Customer } | null>(null)

  const needle = criteria.query.trim().toLowerCase()
  const rows = customers.filter(
    (c) => (criteria.type === 'all' || c.type === criteria.type) && matchesText(needle, c.code, c.name, c.contactPerson, c.phone, c.email),
  )
  // Type counts ignore the type filter itself so each option shows what picking it would give.
  const typeCounts = countBy(customers.filter((c) => matchesText(needle, c.code, c.name, c.contactPerson, c.phone, c.email)), (c) => c.type)
  const hasCriteria = !!criteria.query || criteria.type !== 'all'
  const atShop = (c: Customer) => shopStock.filter((s) => s.customerId === c.id).reduce((sum, s) => sum + s.quantity, 0)
  const openOrders = (c: Customer) => orders.filter((o) => o.customerId === c.id && (o.status === 'draft' || o.status === 'confirmed')).length
  const unpaid = (c: Customer) => invoices.filter((i) => i.customerId === c.id && i.status === 'issued').reduce((sum, i) => sum + invoiceTotal(i), 0)

  const columns: DataTableColumn<Customer>[] = [
    {
      key: 'name',
      label: 'ลูกค้า',
      sortValue: (c) => c.name.toLowerCase(),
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
    { key: 'type', label: 'ประเภท', sortValue: (c) => c.type, render: (c) => <StatusPill tone={customerTypeTone[c.type]}>{customerTypeLabel[c.type]}</StatusPill> },
    { key: 'phone', label: 'โทรศัพท์', sortValue: (c) => c.phone, render: (c) => c.phone },
    {
      key: 'activity',
      label: 'คำสั่งซื้อค้าง / สินค้าที่ร้าน',
      sortValue: (c) => (c.type === 'direct' ? openOrders(c) : atShop(c)),
      render: (c) => <span className="tabular-nums">{c.type === 'direct' ? `${openOrders(c)} คำสั่งซื้อ` : `${atShop(c)} ชิ้นที่ร้าน`}</span>,
    },
    { key: 'unpaid', label: 'ค้างชำระ', sortValue: (c) => unpaid(c), render: (c) => <span className="tabular-nums">{unpaid(c) ? formatBaht(unpaid(c)) : '—'}</span> },
    { key: 'status', label: 'สถานะ', sortValue: (c) => (c.isActive ? 1 : 0), render: (c) => <StatusPill tone={c.isActive ? 'success' : 'neutral'}>{c.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</StatusPill> },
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
          searchPlaceholder="ค้นหารหัส, ชื่อ, ผู้ติดต่อ, โทรศัพท์, อีเมล"
          query={criteria.query}
          onQueryChange={(query) => update({ query })}
          filters={
            <SegmentedControl
              variant="ink"
              aria-label="ประเภท"
              value={criteria.type}
              onChange={(type) => update({ type })}
              options={[
                { value: 'all', label: 'ทั้งหมด', count: sumCounts(typeCounts) },
                { value: 'direct', label: customerTypeLabel.direct, count: typeCounts.get('direct') ?? 0 },
                { value: 'consignment', label: customerTypeLabel.consignment, count: typeCounts.get('consignment') ?? 0 },
              ]}
              className={listFilterClass}
            />
          }
          resultText={`พบ ${rows.length} จาก ${customers.length} ราย`}
          hasCriteria={hasCriteria}
          onClear={clear}
        />

        <RecordTable
          columns={columns}
          rows={rows}
          rowKey={(c) => c.id}
          defaultSort={{ key: 'name', dir: 'asc' }}
          page={page}
          onPageChange={setPage}
          emptyTitle="ไม่พบลูกค้า"
          emptyDescription={hasCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : undefined}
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
                onClick={() => toggleCustomer(c)}
              >
                <IconPower />
              </Button>
              <Button size="sm" variant="danger" iconOnly round outlined aria-label={`ลบ ${c.name}`} tooltip="ลบ" onClick={() => removeCustomer(c)}>
                <IconTrash />
              </Button>
            </>
          )}
        />
      </section>
      <CustomerFormModal open={!!form} onClose={() => setForm(null)} customer={form?.item} />
    </>
  )
}
