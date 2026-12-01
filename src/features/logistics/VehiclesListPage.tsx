import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconEdit, IconPlus, IconPower, IconTrash } from '@/components/icons'
import { Button, StatusPill, type DataTableColumn, type PillTone, RecordTable, SectionHeading } from '@/components/ui'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { AddVehicleModal } from './AddVehicleModal'
import { useLogisticsStore } from './store'
import { vehicleDeleteBlocker } from './usage'
import type { Vehicle, VehicleStatus } from './types'

const statusTone: Record<VehicleStatus, PillTone> = { active: 'success', inactive: 'neutral' }
const statusLabel: Record<VehicleStatus, string> = { active: 'ใช้งาน', inactive: 'ปิดใช้งาน' }

export function VehiclesListPage() {
  const vehicles = useLogisticsStore((s) => s.vehicles)
  const toggleVehicleStatus = useLogisticsStore((s) => s.toggleVehicleStatus)
  const deleteVehicle = useLogisticsStore((s) => s.deleteVehicle)
  // `{}` = add, `{ item }` = edit, null = closed
  const [form, setForm] = useState<{ item?: Vehicle } | null>(null)

  const handleDelete = async (v: Vehicle) => {
    const blocker = vehicleDeleteBlocker(v.id)
    if (blocker) return toast.error(`ลบ ${v.code} ไม่ได้ (${blocker}) — ปิดใช้งานแทน`)
    const ok = await confirm({ title: `ลบ ${v.code}?`, message: 'ลบแล้วกู้คืนไม่ได้', confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return
    deleteVehicle(v.id)
    toast.success(`ลบ ${v.code} แล้ว`)
  }

  const handleToggle = async (vehicleId: string, code: string, status: VehicleStatus) => {
    const goingInactive = status === 'active'
    const ok = await confirm({
      title: goingInactive ? `ปิดใช้งาน ${code}?` : `เปิดใช้งาน ${code}?`,
      message: goingInactive
        ? 'รถคันนี้จะไม่สามารถเลือกได้เมื่อสร้างใบวิ่งรถใหม่'
        : 'รถคันนี้จะกลับมาเลือกได้เมื่อสร้างใบวิ่งรถ',
      confirmLabel: goingInactive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: goingInactive ? 'danger' : 'primary',
    })
    if (!ok) return
    toggleVehicleStatus(vehicleId)
    toast.success(`${code} เปลี่ยนเป็น${goingInactive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
  }

  const columns: DataTableColumn<Vehicle>[] = [
    {
      key: 'code',
      label: 'รถ',
      sortValue: (v) => v.code,
      render: (v) => (
        <>
          <p><span className="font-semibold">{v.code}</span></p>
          <p className="text-sm text-muted">{v.licensePlate}</p>
        </>
      ),
    },
    {
      key: 'capacityKg',
      label: 'น้ำหนักบรรทุก',
      sortValue: (v) => v.capacityKg,
      render: (v) => <span className="tabular-nums whitespace-nowrap">{v.capacityKg.toLocaleString()} กก.</span>,
    },
    {
      key: 'status',
      label: 'สถานะ',
      sortValue: (v) => (v.status === 'active' ? 1 : 0),
      render: (v) => <StatusPill tone={statusTone[v.status]}>{statusLabel[v.status]}</StatusPill>,
    },
  ]

  return (
    <>
      <PageHeading section="ขนส่ง" title="รถ" />
      <section>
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

        <RecordTable
          columns={columns}
          rows={vehicles}
          rowKey={(v) => v.id}
          emptyTitle="ไม่พบรถ"
          emptyDescription="เพิ่มรถเพื่อเริ่มต้น"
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
                aria-label={v.status === 'active' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                tooltip={v.status === 'active' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                onClick={() => handleToggle(v.id, v.code, v.status)}
              >
                <IconPower />
              </Button>
              <Button size="sm" variant="danger" iconOnly round outlined aria-label={`ลบ ${v.code}`} tooltip="ลบ" onClick={() => handleDelete(v)}>
                <IconTrash />
              </Button>
            </>
          )}
        />
      </section>

      <AddVehicleModal open={!!form} onClose={() => setForm(null)} vehicle={form?.item} />
    </>
  )
}
