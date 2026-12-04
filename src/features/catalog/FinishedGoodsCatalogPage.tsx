import { useQueryClient } from '@tanstack/react-query'
import { useCanEdit } from '@/lib/permissions'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconEdit, IconPlus, IconPower, IconTrash } from '@/components/icons'
import {
  Button,
  DataTable,
  FilterSheet,
  ListToolbar,
  QueryErrorState,
  Select,
  StatusPill,
  useFilterSheet,
  type CriteriaChip,
  type DataTableColumn,
  SectionHeading,
  SegmentedControl,
  listFilterClass,
} from '@/components/ui'
import type { FinishedGood } from '@/features/procurement/types'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useListCriteria } from '@/hooks/useListCriteria'
import { formatCurrency, formatNumber } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { useBomVersionsFor, useCategories, useDeleteFinishedGood, useFinishedGoodList, useUpdateFinishedGood } from './api'
import { FinishedGoodFormModal } from './FinishedGoodFormModal'
import { toIsActiveParam, toOptionalParam, type ActiveFilter } from './mappers'
import { CATALOG_PAGE_SIZE, categoryOptions, categoryPath, notifyCatalogError, serverPagination, singleFilterDescription, useClampPage } from './utils'

/** Columns dropped first when the table gets narrow */
const wideOnly = 'max-[68.75rem]:hidden'

interface Criteria {
  query: string
  active: ActiveFilter
  categoryId: string
}

const emptyCriteria: Criteria = { query: '', active: 'all', categoryId: '' }

export function FinishedGoodsCatalogPage() {
  const canEdit = useCanEdit()
  const queryClient = useQueryClient()
  const categories = useCategories().data ?? []
  const updateFinishedGood = useUpdateFinishedGood()
  const deleteFinishedGood = useDeleteFinishedGood()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<FinishedGood | undefined>()

  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  const sheet = useFilterSheet()
  const search = useDebouncedValue(criteria.query)

  const list = useFinishedGoodList({
    search: toOptionalParam(search),
    categoryId: toOptionalParam(criteria.categoryId),
    isActive: toIsActiveParam(criteria.active),
    page,
    limit: CATALOG_PAGE_SIZE,
  })
  const rows = list.data?.items ?? []
  const total = list.data?.total ?? 0
  useClampPage(page, list.data?.total, setPage)

  // Active recipe per product on this page (the list endpoint has no BOM summary)
  const bomQueries = useBomVersionsFor(rows.map((f) => f.id))
  const bomById = new Map(rows.map((f, i) => [f.id, bomQueries[i]]))

  const categoryName = (id: string) => categoryPath(categories, id)

  const chips: CriteriaChip[] = criteria.categoryId
    ? [{ key: 'category', label: 'หมวดหมู่', value: categoryName(criteria.categoryId), onRemove: () => update({ categoryId: '' }) }]
    : []
  const hasAnyCriteria = chips.length > 0 || !!criteria.query || criteria.active !== 'all'

  const openForm = (product?: FinishedGood) => {
    setEditing(product)
    setFormOpen(true)
  }

  const handleToggle = async (fg: FinishedGood) => {
    const ok = await confirm({
      title: fg.isActive ? `ปิดใช้งาน ${fg.name}?` : `เปิดใช้งาน ${fg.name}?`,
      message: fg.isActive ? 'สินค้านี้จะไม่ถูกเลือกในใบสั่งผลิต แผนจัดซื้อ และรายงานขายใหม่ ข้อมูลเดิมยังอยู่' : 'สินค้านี้จะกลับมาเลือกได้',
      confirmLabel: fg.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: fg.isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    try {
      await updateFinishedGood.mutateAsync({ id: fg.id, input: { ...fg, isActive: !fg.isActive } })
      toast.success(`${fg.name} เปลี่ยนเป็น${fg.isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
    } catch (err) {
      notifyCatalogError(err, queryClient)
    }
  }

  // The API refuses (409, Thai reason) a product that has BOM versions or is used by orders/batches
  const handleDelete = async (fg: FinishedGood) => {
    const ok = await confirm({ title: `ลบ ${fg.name}?`, message: 'ลบแล้วกู้คืนไม่ได้ ถ้ามีสูตร (BOM) หรือถูกใช้อยู่จะลบไม่ได้ ให้ปิดใช้งานแทน', confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return
    try {
      await deleteFinishedGood.mutateAsync(fg.id)
      toast.success(`ลบ "${fg.name}" แล้ว`)
    } catch (err) {
      notifyCatalogError(err, queryClient)
    }
  }

  const columns: DataTableColumn<FinishedGood>[] = [
    {
      key: 'name',
      label: 'สินค้า',
      render: (f) => (
        <div className="flex items-center gap-3">
          {f.imageUrl ? (
            <img src={f.imageUrl} alt="" className="size-10 shrink-0 rounded-[0.65rem] object-cover" />
          ) : (
            <span className="size-10 shrink-0 rounded-[0.65rem] bg-fill" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <p>
              <Link to="/catalog/finished-goods/$finishedGoodId" params={{ finishedGoodId: f.id }} className="font-semibold hover:underline">{f.name}</Link>
            </p>
            <p className="text-sm text-muted tabular-nums">{f.sku}</p>
          </div>
        </div>
      ),
    },
    { key: 'category', label: 'หมวดหมู่', render: (f) => categoryName(f.categoryId) },
    { key: 'unit', headerClassName: wideOnly, cellClassName: wideOnly, label: 'หน่วยขาย', render: (f) => f.unit },
    { key: 'price', label: 'ราคามาตรฐาน', render: (f) => <span className="whitespace-nowrap tabular-nums">{formatCurrency(f.standardPrice)}</span> },
    {
      key: 'bom',
      label: 'สูตร (BOM)',
      render: (f) => {
        const query = bomById.get(f.id)
        if (!query || query.isPending) return <span className="text-muted">…</span>
        if (query.isError) return <span className="text-muted">—</span>
        const active = query.data.find((v) => v.status === 'active')
        return active ? <span className="whitespace-nowrap">เวอร์ชัน {active.version}</span> : <StatusPill tone="warning">ยังไม่มีสูตร</StatusPill>
      },
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (f) => <StatusPill tone={f.isActive ? 'success' : 'neutral'}>{f.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</StatusPill>,
    },
  ]

  return (
    <>
      <PageHeading section="ข้อมูลหลัก" title="สินค้าสำเร็จรูป" />
      <section>
        <SectionHeading
          title="สินค้าสำเร็จรูปทั้งหมด"
          subtitle="จัดการข้อมูลสินค้า ราคามาตรฐาน และสูตร (BOM) แบบมีเวอร์ชัน สต็อกและ LOT ดูที่เมนูผลิต"
          action={
            canEdit && (
            <Button onClick={() => openForm()}>
              <IconPlus />
              เพิ่มสินค้า
            </Button>
            )
          }
        />
        <ListToolbar
          searchLabel="ค้นหาสินค้า"
          searchPlaceholder="ค้นหาชื่อสินค้า, รหัส"
          query={criteria.query}
          onQueryChange={(query) => update({ query })}
          filters={
            <SegmentedControl
              variant="ink"
              aria-label="สถานะ"
              value={criteria.active}
              onChange={(active) => update({ active })}
              options={[
                { value: 'all', label: 'ทั้งหมด' },
                { value: 'active', label: 'ใช้งาน' },
                { value: 'inactive', label: 'ปิดใช้งาน' },
              ]}
              className={listFilterClass}
            />
          }
          sheetCount={chips.length}
          onOpenSheet={sheet.openSheet}
          chips={chips}
          resultText={list.data ? `พบ ${formatNumber(total)} รายการ` : ''}
          hasCriteria={hasAnyCriteria}
          onClear={clear}
        />

        {list.isError ? (
          <QueryErrorState message={toApiError(list.error).message} onRetry={() => void list.refetch()} retrying={list.isFetching} />
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(f) => f.id}
            sortable={false}
            loading={list.isPending}
            fetching={list.isFetching && !list.isPending}
            pagination={serverPagination(page, total, rows.length, setPage)}
            emptyTitle="ไม่พบสินค้าสำเร็จรูป"
            emptyDescription={hasAnyCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : 'เพิ่มสินค้าเพื่อเริ่มต้น'}
            renderActions={!canEdit ? undefined : (f) => (
              <>
                <Button size="sm" variant="soft" iconOnly round outlined aria-label="แก้ไข" tooltip="แก้ไข" onClick={() => openForm(f)}>
                  <IconEdit />
                </Button>
                <Button
                  size="sm"
                  variant={f.isActive ? 'danger' : 'accent'}
                  iconOnly
                  round
                  outlined
                  aria-label={f.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                  tooltip={f.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                  disabled={updateFinishedGood.isPending}
                  onClick={() => handleToggle(f)}
                >
                  <IconPower />
                </Button>
                <Button size="sm" variant="danger" iconOnly round outlined aria-label="ลบ" tooltip="ลบ" disabled={deleteFinishedGood.isPending} onClick={() => handleDelete(f)}>
                  <IconTrash />
                </Button>
              </>
            )}
          />
        )}
      </section>

      <FilterSheet
        open={sheet.open}
        onClose={sheet.closeSheet}
        title="ตัวกรองสินค้าสำเร็จรูป"
        description={singleFilterDescription}
        resultCount={total}
        onClear={() => update({ categoryId: '' })}
      >
        <Select
          label="หมวดหมู่"
          placeholder="ทุกหมวดหมู่ (All categories)"
          value={criteria.categoryId}
          onChange={(categoryId) => update({ categoryId })}
          options={categoryOptions(categories, 'finished_good')}
        />
      </FilterSheet>
      <FinishedGoodFormModal open={formOpen} onClose={() => setFormOpen(false)} product={editing} />
    </>
  )
}
