import { useQueryClient } from '@tanstack/react-query'
import { useCanEdit } from '@/lib/permissions'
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
import type { RawMaterial } from '@/features/procurement/types'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useListCriteria } from '@/hooks/useListCriteria'
import { formatCurrency, formatNumber } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { useAllFamilies, useCategories, useDeleteRawMaterial, useRawMaterialList, useUpdateRawMaterial } from './api'
import { toIsActiveParam, toOptionalParam, toYesNoParam, type ActiveFilter, type YesNoFilter } from './mappers'
import { RawMaterialFormModal } from './RawMaterialFormModal'
import { CATALOG_PAGE_SIZE, categoryOptions, categoryPath, notifyCatalogError, serverPagination, singleFilterDescription, useClampPage } from './utils'

/** Columns dropped first when the table gets narrow */
const wideOnly = 'max-[68.75rem]:hidden'

interface Criteria {
  query: string
  active: ActiveFilter
  categoryId: string
  familyId: string
  sellable: YesNoFilter
}

const emptyCriteria: Criteria = { query: '', active: 'all', categoryId: '', familyId: '', sellable: 'all' }
const sellableLabel: Record<Exclude<YesNoFilter, 'all'>, string> = { yes: 'ขายตรงได้', no: 'ไม่ขายตรง' }

export function RawMaterialsPage() {
  const canEdit = useCanEdit()
  const queryClient = useQueryClient()
  const categories = useCategories().data ?? []
  const families = useAllFamilies().data ?? []
  const updateRawMaterial = useUpdateRawMaterial()
  const deleteRawMaterial = useDeleteRawMaterial()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<RawMaterial | undefined>()

  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  const sheet = useFilterSheet()
  const search = useDebouncedValue(criteria.query)

  // Filtering, search and paging all happen on the API (R8); criteria are part of the query key.
  const list = useRawMaterialList({
    search: toOptionalParam(search),
    categoryId: toOptionalParam(criteria.categoryId),
    familyId: toOptionalParam(criteria.familyId),
    isActive: toIsActiveParam(criteria.active),
    isSellable: toYesNoParam(criteria.sellable),
    page,
    limit: CATALOG_PAGE_SIZE,
  })
  const rows = list.data?.items ?? []
  const total = list.data?.total ?? 0
  useClampPage(page, list.data?.total, setPage)

  const categoryName = (id: string) => categoryPath(categories, id)
  const familyName = (id?: string) => families.find((f) => f.id === id)?.nameTh ?? '—'

  const chips: CriteriaChip[] = [
    ...(criteria.categoryId ? [{ key: 'category', label: 'หมวดหมู่', value: categoryName(criteria.categoryId), onRemove: () => update({ categoryId: '' }) }] : []),
    ...(criteria.familyId ? [{ key: 'family', label: 'ตระกูล', value: familyName(criteria.familyId), onRemove: () => update({ familyId: '' }) }] : []),
    ...(criteria.sellable !== 'all' ? [{ key: 'sellable', label: 'ขายตรง', value: sellableLabel[criteria.sellable], onRemove: () => update({ sellable: 'all' }) }] : []),
  ]
  const hasAnyCriteria = chips.length > 0 || !!criteria.query || criteria.active !== 'all'

  const openForm = (material?: RawMaterial) => {
    setEditing(material)
    setFormOpen(true)
  }

  const handleToggle = async (rm: RawMaterial) => {
    const ok = await confirm({
      title: rm.isActive ? `ปิดใช้งาน ${rm.nameTh}?` : `เปิดใช้งาน ${rm.nameTh}?`,
      message: rm.isActive ? 'วัตถุดิบนี้จะไม่ถูกเลือกในสูตรสินค้าใหม่ ข้อมูลเดิมยังอยู่' : 'วัตถุดิบนี้จะกลับมาเลือกในสูตรสินค้าได้',
      confirmLabel: rm.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: rm.isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    try {
      await updateRawMaterial.mutateAsync({ id: rm.id, input: { ...rm, isActive: !rm.isActive } })
      toast.success(`${rm.nameTh} เปลี่ยนเป็น${rm.isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
    } catch (err) {
      notifyCatalogError(err, queryClient)
    }
  }

  // Whether it is still referenced (BOM, suppliers, production) is decided by the API: 409 with a Thai reason.
  const handleDelete = async (rm: RawMaterial) => {
    const ok = await confirm({ title: `ลบ ${rm.nameTh}?`, message: 'ลบแล้วกู้คืนไม่ได้ ถ้ายังถูกใช้อยู่จะลบไม่ได้ ให้ปิดใช้งานแทน', confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return
    try {
      await deleteRawMaterial.mutateAsync(rm.id)
      toast.success(`ลบ "${rm.nameTh}" แล้ว`)
    } catch (err) {
      notifyCatalogError(err, queryClient)
    }
  }

  const columns: DataTableColumn<RawMaterial>[] = [
    {
      key: 'name',
      label: 'วัตถุดิบ',
      render: (r) => (
        <>
          <p className="font-semibold">{r.nameTh}</p>
          <p className="text-sm text-muted tabular-nums">{[r.sku, r.nameEn].filter(Boolean).join(' · ')}</p>
          {(r.grade || r.size || r.color) && <p className="text-sm text-muted">{[r.grade && `เกรด ${r.grade}`, r.size, r.color].filter(Boolean).join(' · ')}</p>}
        </>
      ),
    },
    { key: 'category', label: 'หมวดหมู่', render: (r) => categoryName(r.categoryId) },
    { key: 'family', headerClassName: wideOnly, cellClassName: wideOnly, label: 'ตระกูล', render: (r) => familyName(r.familyId) },
    { key: 'unit', headerClassName: wideOnly, cellClassName: wideOnly, label: 'หน่วยฐาน', render: (r) => r.unit },
    {
      key: 'sellable',
      label: 'ขายตรง',
      render: (r) => (r.isSellable ? <StatusPill tone="info">{r.sellPrice !== undefined ? formatCurrency(r.sellPrice) : 'ขายได้'}</StatusPill> : <span className="text-muted">—</span>),
    },
    { key: 'onHand', label: 'คงเหลือ', render: (r) => <span className="tabular-nums">{formatNumber(r.onHandQuantity)}</span> },
    {
      key: 'status',
      label: 'สถานะ',
      render: (r) => <StatusPill tone={r.isActive ? 'success' : 'neutral'}>{r.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</StatusPill>,
    },
  ]

  return (
    <>
      <PageHeading section="ข้อมูลหลัก" title="วัตถุดิบ" />
      <section>
        <SectionHeading
          title="วัตถุดิบทั้งหมด"
          subtitle="ระดับ SKU — เกรดหรือขนาดที่ต่างกันเป็นคนละรายการ ราคาและหน่วยที่ซื้ออยู่ที่ซัพพลายเออร์"
          action={
            canEdit && (
            <Button onClick={() => openForm()}>
              <IconPlus />
              เพิ่มวัตถุดิบ
            </Button>
            )
          }
        />
        <ListToolbar
          searchLabel="ค้นหาวัตถุดิบ"
          searchPlaceholder="ค้นหารหัส, ชื่อไทย/อังกฤษ, ชื่อที่ลูกค้าเรียก, บาร์โค้ด"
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
            rowKey={(r) => r.id}
            sortable={false}
            loading={list.isPending}
            fetching={list.isFetching && !list.isPending}
            pagination={serverPagination(page, total, rows.length, setPage)}
            emptyTitle="ไม่พบวัตถุดิบ"
            emptyDescription={hasAnyCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : 'เพิ่มวัตถุดิบเพื่อเริ่มต้น'}
            renderActions={!canEdit ? undefined : (r) => (
              <>
                <Button size="sm" variant="soft" iconOnly round outlined aria-label="แก้ไข" tooltip="แก้ไข" onClick={() => openForm(r)}>
                  <IconEdit />
                </Button>
                <Button
                  size="sm"
                  variant={r.isActive ? 'danger' : 'accent'}
                  iconOnly
                  round
                  outlined
                  aria-label={r.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                  tooltip={r.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                  disabled={updateRawMaterial.isPending}
                  onClick={() => handleToggle(r)}
                >
                  <IconPower />
                </Button>
                <Button size="sm" variant="danger" iconOnly round outlined aria-label="ลบ" tooltip="ลบ" disabled={deleteRawMaterial.isPending} onClick={() => handleDelete(r)}>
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
        title="ตัวกรองวัตถุดิบ"
        description={singleFilterDescription}
        resultCount={total}
        onClear={() => update({ categoryId: '', familyId: '', sellable: 'all' })}
      >
        <Select
          label="หมวดหมู่"
          placeholder="ทุกหมวดหมู่ (All categories)"
          value={criteria.categoryId}
          onChange={(categoryId) => update({ categoryId })}
          options={categoryOptions(categories, 'raw_material')}
        />
        <Select
          label="ตระกูล"
          placeholder="ทุกตระกูล (All families)"
          value={criteria.familyId}
          onChange={(familyId) => update({ familyId })}
          options={families.map((f) => ({ value: f.id, label: `${f.nameTh} (${f.code})` }))}
        />
        <Select
          label="ขายตรง"
          value={criteria.sellable}
          onChange={(sellable) => update({ sellable })}
          options={[
            { value: 'all' as const, label: 'ทั้งหมด' },
            { value: 'yes' as const, label: sellableLabel.yes },
            { value: 'no' as const, label: sellableLabel.no },
          ]}
        />
      </FilterSheet>
      <RawMaterialFormModal open={formOpen} onClose={() => setFormOpen(false)} material={editing} />
    </>
  )
}
