import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconPlus } from '@/components/icons'
import { Button, ListToolbar, QueryErrorState, SectionHeading, SegmentedControl, listFilterClass } from '@/components/ui'
import { toIsActiveParam, toOptionalParam, type ActiveFilter } from '@/features/catalog/mappers'
import { CATALOG_PAGE_SIZE, serverPagination, useClampPage } from '@/features/catalog/utils'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useListCriteria } from '@/hooks/useListCriteria'
import { formatNumber } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { AddSupplierModal } from './AddSupplierModal'
import { notifySupplierError, useSupplierList, useUpdateSupplier } from './api'
import { supplierToInput, toSupplierTypeParam } from './mappers'
import { SuppliersTable } from './SuppliersTable'
import type { Supplier, SupplierType } from './types'
import { supplierTypeLabel } from './utils'

interface Criteria {
  query: string
  active: ActiveFilter
  type: SupplierType | 'all'
}

const emptyCriteria: Criteria = { query: '', active: 'all', type: 'all' }

export function SuppliersListPage() {
  const queryClient = useQueryClient()
  const updateSupplier = useUpdateSupplier()
  const [modalOpen, setModalOpen] = useState(false)
  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  const search = useDebouncedValue(criteria.query)

  // Search, filters and paging happen on the API (R8); criteria are part of the query key.
  const list = useSupplierList({
    search: toOptionalParam(search),
    supplierType: toSupplierTypeParam(criteria.type),
    isActive: toIsActiveParam(criteria.active),
    page,
    limit: CATALOG_PAGE_SIZE,
  })
  const rows = list.data?.items ?? []
  const total = list.data?.total ?? 0
  useClampPage(page, list.data?.total, setPage)
  const hasCriteria = !!criteria.query || criteria.active !== 'all' || criteria.type !== 'all'

  // No status endpoint: PUT the whole supplier with isActive flipped (master data has no version, R16)
  const handleToggle = async (supplier: Supplier) => {
    const { name, isActive } = supplier
    const ok = await confirm({
      title: isActive ? `ปิดใช้งาน ${name}?` : `เปิดใช้งาน ${name}?`,
      message: isActive
        ? 'ซัพพลายเออร์รายนี้และจุดรับสินค้าจะไม่สามารถเลือกในแผนจัดซื้อใหม่ได้'
        : 'ซัพพลายเออร์รายนี้จะกลับมาเลือกในแผนจัดซื้อใหม่ได้',
      confirmLabel: isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    try {
      await updateSupplier.mutateAsync({ id: supplier.id, input: { ...supplierToInput(supplier), isActive: !isActive } })
      toast.success(`${name} เปลี่ยนเป็น${isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
    } catch (err) {
      notifySupplierError(err, queryClient)
    }
  }

  return (
    <>
      <PageHeading section="จัดซื้อ" title="ซัพพลายเออร์" />
      <SectionHeading
        title="ซัพพลายเออร์ทั้งหมด"
        subtitle="ซัพพลายเออร์แต่ละรายมีจุดรับสินค้า (สวน/คลัง) ได้ตั้งแต่ 1 จุดขึ้นไป"
        action={
          <Button onClick={() => setModalOpen(true)}>
            <IconPlus />
            เพิ่มซัพพลายเออร์
          </Button>
        }
      />

      <ListToolbar
        searchLabel="ค้นหาซัพพลายเออร์"
        searchPlaceholder="ค้นหาชื่อ, เลขผู้เสียภาษี, ผู้ติดต่อ, โทรศัพท์"
        query={criteria.query}
        onQueryChange={(query) => update({ query })}
        filters={
          <>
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
            <SegmentedControl
              variant="ink"
              aria-label="ประเภท"
              value={criteria.type}
              onChange={(type) => update({ type })}
              options={[
                { value: 'all', label: 'ทุกประเภท' },
                { value: 'company', label: supplierTypeLabel.company },
                // Short form: the full label doesn't fit three segments on a phone
                { value: 'individual', label: 'บุคคล' },
              ]}
              className={listFilterClass}
            />
          </>
        }
        resultText={list.data ? `พบ ${formatNumber(total)} ราย` : ''}
        hasCriteria={hasCriteria}
        onClear={clear}
      />

      {list.isError ? (
        <QueryErrorState message={toApiError(list.error).message} onRetry={() => void list.refetch()} retrying={list.isFetching} />
      ) : (
        <SuppliersTable
          suppliers={rows}
          loading={list.isPending}
          fetching={list.isFetching && !list.isPending}
          pagination={serverPagination(page, total, rows.length, setPage)}
          onToggle={handleToggle}
          toggleDisabled={updateSupplier.isPending}
          emptyDescription={hasCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : 'เพิ่มซัพพลายเออร์เพื่อเริ่มต้น'}
        />
      )}

      <AddSupplierModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  )
}
