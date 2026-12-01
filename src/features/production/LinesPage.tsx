import { useCanEdit } from '@/lib/permissions'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconEdit, IconPlus, IconPower, IconWrench } from '@/components/icons'
import { Button, StatusPill, type DataTableColumn, RecordTable, SectionHeading } from '@/components/ui'
import { finishedGoodById } from '@/features/procurement/mockData'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { LineFormModal } from './LineFormModal'
import { useProductionStore } from './store'
import type { ProductionLine } from './types'
import { lineStatusLabel, lineStatusTone } from './utils'

export function LinesPage() {
  const lines = useProductionStore((s) => s.lines)
  const toggleLineStatus = useProductionStore((s) => s.toggleLineStatus)
  // Production staff may switch maintenance but not add or edit lines
  const canEdit = useCanEdit()
  // `{}` = add, `{ item }` = edit, null = closed
  const [form, setForm] = useState<{ item?: ProductionLine } | null>(null)

  const handleToggle = async (line: ProductionLine) => {
    if (line.status === 'available') {
      const ok = await confirm({
        title: 'ส่งไลน์เข้าซ่อมบำรุง?',
        message: `${line.name} (${line.code}) จะรับใบสั่งผลิตใหม่ไม่ได้จนกว่าจะกลับมาใช้งาน`,
        confirmLabel: 'ส่งซ่อมบำรุง',
        tone: 'danger',
      })
      if (!ok) return
      toggleLineStatus(line.id)
      toast.success(`${line.code} อยู่ระหว่างซ่อมบำรุง`)
    } else {
      toggleLineStatus(line.id)
      toast.success(`${line.code} กลับมาใช้งานแล้ว`)
    }
  }

  const columns: DataTableColumn<ProductionLine>[] = [
    {
      key: 'code',
      label: 'ไลน์ผลิต',
      sortValue: (l) => l.name,
      render: (l) => (
        <>
          <p><span className="font-semibold">{l.name}</span></p>
          <p className="text-sm text-muted">{l.code}</p>
        </>
      ),
    },
    { key: 'capacity', label: 'กำลังผลิต / ชั่วโมง', sortValue: (l) => l.capacityPerHour, render: (l) => <span className="tabular-nums">{l.capacityPerHour}</span> },
    {
      key: 'products',
      label: 'สินค้าที่ผลิตได้',
      sortable: false,
      render: (l) => <span className="text-sm text-muted">{l.compatibleFinishedGoodIds.map((id) => finishedGoodById(id)?.name).join(', ')}</span>,
    },
    { key: 'status', label: 'สถานะ', sortValue: (l) => l.status, render: (l) => <StatusPill tone={lineStatusTone[l.status]}>{lineStatusLabel[l.status]}</StatusPill> },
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
        <RecordTable
          columns={columns}
          rows={lines}
          rowKey={(l) => l.id}
          emptyTitle="ยังไม่มีไลน์ผลิต"
          renderActions={(l) => (
            <>
            {canEdit && (
              <Button size="sm" variant="soft" iconOnly round outlined aria-label={`แก้ไข ${l.code}`} tooltip="แก้ไข" onClick={() => setForm({ item: l })}>
                <IconEdit />
              </Button>
            )}
            <Button
              size="sm"
              variant={l.status === 'available' ? 'danger' : 'accent'}
              iconOnly round
              outlined
              aria-label={l.status === 'available' ? 'ส่งซ่อมบำรุง' : 'กลับมาใช้งาน'}
              tooltip={l.status === 'available' ? 'ส่งซ่อมบำรุง' : 'กลับมาใช้งาน'}
              onClick={() => handleToggle(l)}
            >
              {l.status === 'available' ? <IconWrench /> : <IconPower />}
            </Button>
            </>
          )}
        />
      </section>
      <LineFormModal open={!!form} onClose={() => setForm(null)} line={form?.item} />
    </>
  )
}
