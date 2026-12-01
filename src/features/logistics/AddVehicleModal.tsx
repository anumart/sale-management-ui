import { useEffect, useState, type ChangeEvent } from 'react'
import { IconTruck } from '@/components/icons'
import { Button, Modal, TextField } from '@/components/ui'
import { toast } from '@/stores/toastStore'
import { useLogisticsStore } from './store'
import type { Vehicle } from './types'

export interface AddVehicleModalProps {
  open: boolean
  onClose: () => void
  /** Editing this vehicle; omit to register a new one */
  vehicle?: Vehicle
}

const emptyForm = { code: '', licensePlate: '', capacityKg: '' }

export function AddVehicleModal({ open, onClose, vehicle }: AddVehicleModalProps) {
  const addVehicle = useLogisticsStore((s) => s.addVehicle)
  const updateVehicle = useLogisticsStore((s) => s.updateVehicle)
  const vehicles = useLogisticsStore((s) => s.vehicles)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<keyof typeof emptyForm, string>>>({})

  const set = (key: keyof typeof emptyForm) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  useEffect(() => {
    if (!open) return
    setForm(
      vehicle
        ? { code: vehicle.code, licensePlate: vehicle.licensePlate, capacityKg: String(vehicle.capacityKg) }
        : emptyForm,
    )
    setErrors({})
  }, [open, vehicle])

  const handleClose = onClose

  const handleSave = () => {
    const nextErrors: typeof errors = {}
    if (!form.code.trim()) nextErrors.code = 'กรุณากรอกรหัสรถ'
    if (!form.licensePlate.trim()) nextErrors.licensePlate = 'กรุณากรอกทะเบียนรถ'
    const others = vehicles.filter((v) => v.id !== vehicle?.id)
    const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
    if (others.some((v) => same(v.code, form.code))) nextErrors.code = 'รหัสนี้ถูกใช้แล้ว'
    if (others.some((v) => same(v.licensePlate, form.licensePlate))) nextErrors.licensePlate = 'ทะเบียนนี้ถูกใช้แล้ว'
    if (!form.capacityKg || Number(form.capacityKg) <= 0) nextErrors.capacityKg = 'กรุณากรอกน้ำหนักบรรทุกให้ถูกต้อง'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const saved: Vehicle = {
      id: vehicle?.id ?? `v-${Date.now()}`,
      code: form.code.trim(),
      licensePlate: form.licensePlate.trim(),
      capacityKg: Number(form.capacityKg),
      status: vehicle?.status ?? 'active',
    }
    if (vehicle) updateVehicle(saved)
    else addVehicle(saved)
    toast.success(vehicle ? `บันทึกรถ ${saved.code} แล้ว` : `เพิ่มรถ ${saved.code} แล้ว`)
    handleClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={vehicle ? 'แก้ไขรถ' : 'เพิ่มรถ'}
      description="คนขับเลือกตอนออกใบวิ่งรถหรือใบส่งของ"
      icon={<IconTruck />}
      footer={
        <>
          <Button variant="outline" onClick={handleClose}>
            ยกเลิก
          </Button>
          <Button onClick={handleSave}>บันทึก</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="รหัสรถ" required placeholder="VH-004" value={form.code} onChange={set('code')} error={errors.code} />
        <TextField label="ทะเบียนรถ" required placeholder="1กข-1234 กรุงเทพฯ" value={form.licensePlate} onChange={set('licensePlate')} error={errors.licensePlate} />
        <TextField
          label="น้ำหนักบรรทุก (กก.)"
          required
          type="number"
          placeholder="2000"
          value={form.capacityKg}
          onChange={set('capacityKg')}
          error={errors.capacityKg}
          containerClassName="sm:col-span-2"
        />
      </div>
    </Modal>
  )
}
