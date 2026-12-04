import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconEdit, IconPlus, IconPower, IconTrash } from '@/components/icons'
import {
  Button,
  DataTable,
  ListToolbar,
  QueryErrorState,
  SectionHeading,
  SegmentedControl,
  StatusPill,
  listFilterClass,
  type DataTableColumn,
  type PillTone,
} from '@/components/ui'
import { toIsActiveParam, toOptionalParam, type ActiveFilter } from '@/features/catalog/mappers'
import { CATALOG_PAGE_SIZE, serverPagination, useClampPage } from '@/features/catalog/utils'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useListCriteria } from '@/hooks/useListCriteria'
import { formatNumber } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { AddVehicleModal } from './AddVehicleModal'
import { notifyLogisticsError, useDeleteVehicle, useUpdateVehicle, useVehicleList } from './api'
import { vehicleToInput } from './mappers'
import type { Vehicle, VehicleStatus } from './types'

const statusTone: Record<VehicleStatus, PillTone> = { active: 'success', inactive: 'neutral' }
const statusLabel: Record<VehicleStatus, string> = { active: 'ใช้งาน', inactive: 'ปิดใช้งาน' }

interface Criteria {
  query: string
  active: ActiveFilter
}

const emptyCriteria: Criteria = { query: '', active: 'all' }

export function VehiclesListPage() {
  const queryClient = useQueryClient()
  const updateVehicle = useUpdateVehicle()
  const deleteVehicle = useDeleteVehicle()
  // `{}` = add, `{ item }` = edit, null = closed
  const [form, setForm] = useState<{ item?: Vehicle } | null>(null)
  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  const search = useDebouncedValue(criteria.query)

  // Search, status filter and paging happen on the API (R8); criteria are part of the query key.
  const list = useVehicleList({ search: toOptionalParam(search), isActive: toIsActiveParam(criteria.active), page, limit: CATALOG_PAGE_SIZE })
  const rows = list.data?.items ?? []
  const total = list.data?.total ?? 0
  useClampPage(page, list.data?.total, setPage)
  const hasCriteria = !!criteria.query || criteria.active !== 'all'
  const busy = updateVehicle.isPending || deleteVehicle.isPending

  // Whether the vehicle is still on a run sheet / delivery sheet is checked by the API (409 with the reason)
  const handleDelete = async (v: Vehicle) => {
    const ok = await confirm({ title: `ลบ ${v.code}?`, message: 'ลบแล้วกู้คืนไม่ได้', confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return
    try {
      await deleteVehicle.mutateAsync(v.id)
      toast.success(`ลบ ${v.code} แล้ว`)
    } catch (err) {
      notifyLogisticsError(err, queryClient)
    }
  }

  // No status endpoint: PUT the whole vehicle with the status flipped (master data has no version, R16)
  const handleToggle = async (v: Vehicle) => {
    const goingInactive = v.status === 'active'
    const ok = await confirm({
      title: goingInactive ? `ปิดใช้งาน ${v.code}?` : `เปิดใช้งาน ${v.code}?`,
      message: goingInactive ? 'รถคันนี้จะไม่สามารถเลือกได้เมื่อสร้างใบวิ่งรถใหม่' : 'รถคันนี้จะกลับมาเลือกได้เมื่อสร้างใบวิ่งรถ',
      confirmLabel: goingInactive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: goingInactive ? 'danger' : 'primary',
    })
    if (!ok) return
    try {
      await updateVehicle.mutateAsync({ id: v.id, input: { ...vehicleToInput(v), status: goingInactive ? 'inactive' : 'active' } })
      toast.success(`${v.code} เปลี่ยนเป็น${goingInactive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
    } catch (err) {
      notifyLogisticsError(err, queryClient)
    }
  }

  const columns: DataTableColumn<Vehicle>[] = [
    {
      key: 'code',
      label: 'รถ',
      render: (v) => (
        <>
          <p>
            <span className="font-semibold">{v.code}</span>
          </p>
          <p className="text-sm text-muted">{v.licensePlate}</p>
        </>
      ),
    },
    { key: 'vehicleType', label: 'ประเภทรถ (Vehicle type)', render: (v) => v.vehicleType },
    {
      key: 'capacityKg',
      label: 'น้ำหนักบรรทุก',
      render: (v) => <span className="tabular-nums whitespace-nowrap">{formatNumber(v.capacityKg)} กก.</span>,
    },
    { key: 'status', label: 'สถานะ', render: (v) => <StatusPill tone={statusTone[v.status]}>{statusLabel[v.status]}</StatusPill> },
  ]

  return (
    <>
      <PageHeading section="ขนส่ง" title="รถ" />
      <SectionHeading
        title="รถทั้งหมด"
        subtitle="เลือกรถตอนสร้างใบวิ่งรถ รถไม่ผูกกับเส้นทางตายตัว"
        action={
          <Button onClick={() => setForm({})}>
            <IconPlus />
            เพิ่มรถ
          </Button>
        }
      />

      <ListToolbar
        searchLabel="ค้นหารถ (Search vehicles)"
        searchPlaceholder="ค้นหารหัสรถ, ทะเบียน, ประเภทรถ (Code, plate, type)"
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
        resultText={list.data ? `พบ ${formatNumber(total)} คัน (vehicles)` : ''}
        hasCriteria={hasCriteria}
        onClear={clear}
      />

      {list.isError ? (
        <QueryErrorState message={toApiError(list.error).message} onRetry={() => void list.refetch()} retrying={list.isFetching} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(v) => v.id}
          sortable={false}
          loading={list.isPending}
          fetching={list.isFetching && !list.isPending}
          pagination={serverPagination(page, total, rows.length, setPage)}
          emptyTitle="ไม่พบรถ"
          emptyDescription={hasCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : 'เพิ่มรถเพื่อเริ่มต้น'}
          renderActions={(v) => (
            <>
              <Button size="sm" variant="soft" iconOnly round outlined aria-label={`แก้ไข ${v.code}`} tooltip="แก้ไข" onClick={() => setForm({ item: v })}>
                <IconEdit />
              </Button>
              <Button
                size="sm"
                variant={v.status === 'active' ? 'danger' : 'accent'}
                iconOnly
                round
                outlined
                aria-label={`${v.status === 'active' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'} ${v.code}`}
                tooltip={v.status === 'active' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                disabled={busy}
                onClick={() => void handleToggle(v)}
              >
                <IconPower />
              </Button>
              <Button
                size="sm"
                variant="danger"
                iconOnly
                round
                outlined
                aria-label={`ลบ ${v.code}`}
                tooltip="ลบ"
                disabled={busy}
                onClick={() => void handleDelete(v)}
              >
                <IconTrash />
              </Button>
            </>
          )}
        />
      )}

      <AddVehicleModal open={!!form} onClose={() => setForm(null)} vehicle={form?.item} />
    </>
  )
}
