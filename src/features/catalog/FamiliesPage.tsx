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
import type { MaterialFamily, RawMaterial } from '@/features/procurement/types'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useListCriteria } from '@/hooks/useListCriteria'
import { formatNumber } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { useAllRawMaterials, useCategories, useDeleteFamily, useFamilyList, useUpdateFamily } from './api'
import { FamilyFormModal } from './FamilyFormModal'
import { toIsActiveParam, toOptionalParam, type ActiveFilter } from './mappers'
import { CATALOG_PAGE_SIZE, categoryOptions, categoryPath, notifyCatalogError, serverPagination, singleFilterDescription, sumStock, useClampPage } from './utils'

interface Criteria {
  query: string
  active: ActiveFilter
  categoryId: string
}

const emptyCriteria: Criteria = { query: '', active: 'all', categoryId: '' }

export function FamiliesPage() {
  const canEdit = useCanEdit()
  const queryClient = useQueryClient()
  const categories = useCategories().data ?? []
  // SKU count and combined stock per family need every raw material (no aggregate endpoint yet)
  const allRawMaterials = useAllRawMaterials()
  const updateFamily = useUpdateFamily()
  const deleteFamily = useDeleteFamily()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<MaterialFamily | undefined>()

  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  const sheet = useFilterSheet()
  const search = useDebouncedValue(criteria.query)

  const list = useFamilyList({
    search: toOptionalParam(search),
    categoryId: toOptionalParam(criteria.categoryId),
    isActive: toIsActiveParam(criteria.active),
    page,
    limit: CATALOG_PAGE_SIZE,
  })
  const rows = list.data?.items ?? []
  const total = list.data?.total ?? 0
  useClampPage(page, list.data?.total, setPage)

  const categoryName = (id: string) => categoryPath(categories, id)
  const membersOf = (id: string): RawMaterial[] | undefined => allRawMaterials.data?.filter((r) => r.familyId === id)

  const chips: CriteriaChip[] = criteria.categoryId
    ? [{ key: 'category', label: 'หมวดหมู่', value: categoryName(criteria.categoryId), onRemove: () => update({ categoryId: '' }) }]
    : []
  const hasAnyCriteria = chips.length > 0 || !!criteria.query || criteria.active !== 'all'

  const openForm = (family?: MaterialFamily) => {
    setEditing(family)
    setFormOpen(true)
  }

  const handleToggle = async (f: MaterialFamily) => {
    const ok = await confirm({
      title: f.isActive ? `ปิดใช้งาน ${f.nameTh}?` : `เปิดใช้งาน ${f.nameTh}?`,
      message: f.isActive ? 'ตระกูลนี้จะไม่ถูกเลือกในฟอร์มวัตถุดิบใหม่ SKU ที่อยู่ในตระกูลไม่เปลี่ยน' : 'ตระกูลนี้จะกลับมาเลือกได้',
      confirmLabel: f.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: f.isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    try {
      await updateFamily.mutateAsync({ id: f.id, input: { ...f, isActive: !f.isActive } })
      toast.success(`${f.nameTh} เปลี่ยนเป็น${f.isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
    } catch (err) {
      notifyCatalogError(err, queryClient)
    }
  }

  // A family that still has SKUs is refused by the API with 409 and a Thai reason
  const handleDelete = async (f: MaterialFamily) => {
    const ok = await confirm({ title: `ลบ ${f.nameTh}?`, message: 'ลบแล้วกู้คืนไม่ได้ ถ้ายังมี SKU ในตระกูลจะลบไม่ได้ ให้ย้าย SKU ออกก่อนหรือปิดใช้งานแทน', confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return
    try {
      await deleteFamily.mutateAsync(f.id)
      toast.success(`ลบ "${f.nameTh}" แล้ว`)
    } catch (err) {
      notifyCatalogError(err, queryClient)
    }
  }

  const loadingAggregate = <span className="text-muted">…</span>

  const columns: DataTableColumn<MaterialFamily>[] = [
    {
      key: 'name',
      label: 'ตระกูล',
      render: (f) => (
        <>
          <p className="font-semibold">{f.nameTh}</p>
          <p className="text-sm text-muted">{[f.code, f.nameEn, f.color].filter(Boolean).join(' · ')}</p>
        </>
      ),
    },
    { key: 'category', label: 'หมวดหมู่', render: (f) => categoryName(f.categoryId) },
    {
      key: 'skus',
      label: 'จำนวน SKU',
      render: (f) => {
        const members = membersOf(f.id)
        if (!members) return loadingAggregate
        return (
          <>
            <p className="tabular-nums">{formatNumber(members.length)}</p>
            {members.length > 0 && <p className="text-sm text-muted">{members.map((m) => m.size ?? m.grade ?? m.sku).join(' · ')}</p>}
          </>
        )
      },
    },
    {
      key: 'stock',
      label: 'สต็อกรวม',
      render: (f) => {
        const members = membersOf(f.id)
        return members ? <span className="tabular-nums">{formatNumber(sumStock(members))}</span> : loadingAggregate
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
      <PageHeading section="ข้อมูลหลัก" title="ตระกูลวัตถุดิบ" />
      <section>
        <SectionHeading
          title="ตระกูลวัตถุดิบทั้งหมด"
          subtitle="พันธุ์เดียวกันที่มีหลายขนาดหรือเกรด สต็อกและราคาอยู่ที่ SKU แต่ละตัว ตระกูลใช้รวมกลุ่มและดูสต็อกรวมเท่านั้น"
          action={
            canEdit && (
            <Button onClick={() => openForm()}>
              <IconPlus />
              เพิ่มตระกูล
            </Button>
            )
          }
        />
        <ListToolbar
          searchLabel="ค้นหาตระกูลวัตถุดิบ"
          searchPlaceholder="ค้นหารหัส, ชื่อไทย/อังกฤษ"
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
          resultText={list.data ? `พบ ${formatNumber(total)} ตระกูล` : ''}
          hasCriteria={hasAnyCriteria}
          onClear={clear}
        />

        {allRawMaterials.isError && (
          <QueryErrorState
            className="mb-4"
            message={toApiError(allRawMaterials.error).message}
            onRetry={() => void allRawMaterials.refetch()}
            retrying={allRawMaterials.isFetching}
          />
        )}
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
            emptyTitle="ไม่พบตระกูลวัตถุดิบ"
            emptyDescription={hasAnyCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : 'เพิ่มตระกูลเพื่อรวม SKU ขนาดต่างๆ ของพันธุ์เดียวกัน'}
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
                  disabled={updateFamily.isPending}
                  onClick={() => handleToggle(f)}
                >
                  <IconPower />
                </Button>
                <Button size="sm" variant="danger" iconOnly round outlined aria-label="ลบ" tooltip="ลบ" disabled={deleteFamily.isPending} onClick={() => handleDelete(f)}>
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
        title="ตัวกรองตระกูลวัตถุดิบ"
        description={singleFilterDescription}
        resultCount={total}
        onClear={() => update({ categoryId: '' })}
      >
        <Select
          label="หมวดหมู่"
          placeholder="ทุกหมวดหมู่ (All categories)"
          value={criteria.categoryId}
          onChange={(categoryId) => update({ categoryId })}
          options={categoryOptions(categories, 'raw_material')}
        />
      </FilterSheet>
      <FamilyFormModal open={formOpen} onClose={() => setFormOpen(false)} family={editing} />
    </>
  )
}
