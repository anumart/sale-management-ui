import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconEdit, IconPlus, IconPower, IconWrench } from '@/components/icons'
import { Button, DataTable, QueryErrorState, SectionHeading, StatusPill, type DataTableColumn } from '@/components/ui'
import { CATALOG_PAGE_SIZE, serverPagination, useClampPage } from '@/features/catalog/utils'
import { formatNumber } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { useCanEdit } from '@/lib/permissions'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { notifyProductionLineError, useEndMaintenance, useFinishedGoodLookup, useProductionLineList, useStartMaintenance } from './api'
import { LineFormModal } from './LineFormModal'
import type { ProductionLine } from './types'
import { lineStatusLabel, lineStatusTone } from './utils'

export function LinesPage() {
  const queryClient = useQueryClient()
  // Adding, editing and maintenance are ProductionWriter on the API (admin / staff); production staff only view (จ-1)
  const canEdit = useCanEdit()
  const startMaintenance = useStartMaintenance()
  const endMaintenance = useEndMaintenance()
  const busy = startMaintenance.isPending || endMaintenance.isPending
  // `{}` = add, `{ item }` = edit, null = closed
  const [form, setForm] = useState<{ item?: ProductionLine } | null>(null)
  const [page, setPage] = useState(1)

  // Paged and ordered by code on the API (R8)
  const list = useProductionLineList({ page, limit: CATALOG_PAGE_SIZE })
  const goods = useFinishedGoodLookup()
  const rows = list.data?.items ?? []
  const total = list.data?.total ?? 0
  useClampPage(page, list.data?.total, setPage)
  const goodName = new Map((goods.data ?? []).map((g) => [g.id, g.name]))

  const handleStartMaintenance = async (line: ProductionLine) => {
    const ok = await confirm({
      title: 'ส่งไลน์เข้าซ่อมบำรุง?',
      message: `${line.name} (${line.code}) จะรับใบสั่งผลิตใหม่ไม่ได้จนกว่าจะกลับมาใช้งาน`,
      confirmLabel: 'ส่งซ่อมบำรุง',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const saved = await startMaintenance.mutateAsync(line.id)
      toast.success(`${saved.code} อยู่ระหว่างซ่อมบำรุง`)
    } catch (err) {
      notifyProductionLineError(err, queryClient)
    }
  }

  const handleEndMaintenance = async (line: ProductionLine) => {
    const ok = await confirm({
      title: 'ไลน์กลับมาใช้งาน? (End maintenance?)',
      message: `${line.name} (${line.code}) จะกลับมารับใบสั่งผลิตได้ (The line can take production orders again)`,
      confirmLabel: 'กลับมาใช้งาน',
      tone: 'primary',
    })
    if (!ok) return
    try {
      const saved = await endMaintenance.mutateAsync(line.id)
      toast.success(`${saved.code} กลับมาใช้งานแล้ว`)
    } catch (err) {
      notifyProductionLineError(err, queryClient)
    }
  }

  const productNames = (line: ProductionLine) => {
    if (!goods.data) return goods.isError ? '' : '…'
    return line.compatibleFinishedGoodIds.map((id) => goodName.get(id) ?? 'ไม่พบสินค้า (Unknown product)').join(', ')
  }

  const columns: DataTableColumn<ProductionLine>[] = [
    {
      key: 'code',
      label: 'ไลน์ผลิต',
      render: (l) => (
        <>
          <p><span className="font-semibold">{l.name}</span></p>
          <p className="text-sm text-muted">{l.code}</p>
        </>
      ),
    },
    { key: 'capacity', label: 'กำลังผลิต / ชั่วโมง', render: (l) => <span className="tabular-nums">{formatNumber(l.capacityPerHour)}</span> },
    { key: 'products', label: 'สินค้าที่ผลิตได้', render: (l) => <span className="text-sm text-muted">{productNames(l)}</span> },
    { key: 'status', label: 'สถานะ', render: (l) => <StatusPill tone={lineStatusTone[l.status]}>{lineStatusLabel[l.status]}</StatusPill> },
  ]

  return (
    <>
      <PageHeading section="ผลิต" title="ไลน์ผลิต" />
      <section>
        <SectionHeading title="ไลน์ผลิต" subtitle="ไลน์ที่ส่งซ่อมบำรุงจะรับใบสั่งผลิตใหม่ไม่ได้"
          action={
            canEdit && (
              <Button onClick={() => setForm({})}>
                <IconPlus />
                เพิ่มไลน์ผลิต
              </Button>
            )
          }
        />
        {goods.isError && !list.isError && (
          <QueryErrorState
            className="mb-5"
            message={`โหลดชื่อสินค้าไม่สำเร็จ (Products failed to load): ${toApiError(goods.error).message}`}
            onRetry={() => void goods.refetch()}
            retrying={goods.isFetching}
          />
        )}
        {list.isError ? (
          <QueryErrorState message={toApiError(list.error).message} onRetry={() => void list.refetch()} retrying={list.isFetching} />
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(l) => l.id}
            sortable={false}
            loading={list.isPending}
            fetching={list.isFetching && !list.isPending}
            pagination={serverPagination(page, total, rows.length, setPage)}
            emptyTitle="ยังไม่มีไลน์ผลิต"
            emptyDescription={canEdit ? 'เพิ่มไลน์ผลิตเพื่อเริ่มต้น (Add a production line to get started)' : undefined}
            renderActions={
              canEdit
                ? (l) => (
                    <>
                      <Button size="sm" variant="soft" iconOnly round outlined aria-label={`แก้ไข ${l.code}`} tooltip="แก้ไข" onClick={() => setForm({ item: l })}>
                        <IconEdit />
                      </Button>
                      {/* A line in use shows no maintenance button (จ-2); whether a running line may go to maintenance is decided with production orders */}
                      {l.status === 'available' && (
                        <Button
                          size="sm"
                          variant="danger"
                          iconOnly
                          round
                          outlined
                          aria-label={`ส่งซ่อมบำรุง ${l.code}`}
                          tooltip="ส่งซ่อมบำรุง"
                          disabled={busy}
                          onClick={() => void handleStartMaintenance(l)}
                        >
                          <IconWrench />
                        </Button>
                      )}
                      {l.status === 'maintenance' && (
                        <Button
                          size="sm"
                          variant="accent"
                          iconOnly
                          round
                          outlined
                          aria-label={`กลับมาใช้งาน ${l.code}`}
                          tooltip="กลับมาใช้งาน"
                          disabled={busy}
                          onClick={() => void handleEndMaintenance(l)}
                        >
                          <IconPower />
                        </Button>
                      )}
                    </>
                  )
                : undefined
            }
          />
        )}
      </section>
      <LineFormModal open={!!form} onClose={() => setForm(null)} line={form?.item} />
    </>
  )
}
