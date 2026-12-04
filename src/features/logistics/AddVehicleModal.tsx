import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ChangeEvent } from 'react'
import { IconTruck } from '@/components/icons'
import { Alert, Button, Modal, TextField } from '@/components/ui'
import { toCatalogFormError } from '@/features/catalog/utils'
import { toast } from '@/stores/toastStore'
import { vehicleKeys, useCreateVehicle, useUpdateVehicle } from './api'
import type { VehicleInput } from './mappers'
import type { Vehicle } from './types'

export interface AddVehicleModalProps {
  open: boolean
  onClose: () => void
  /** Editing this vehicle; omit to register a new one */
  vehicle?: Vehicle
}

const emptyForm = { code: '', licensePlate: '', vehicleType: '', capacityKg: '' }
const formKeySet = new Set<string>(Object.keys(emptyForm))

export function AddVehicleModal({ open, onClose, vehicle }: AddVehicleModalProps) {
  const queryClient = useQueryClient()
  const createVehicle = useCreateVehicle()
  const updateVehicle = useUpdateVehicle()
  const saving = createVehicle.isPending || updateVehicle.isPending
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<keyof typeof emptyForm, string>>>({})
  const [failure, setFailure] = useState('')

  const set = (key: keyof typeof emptyForm) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((errs) => ({ ...errs, [key]: undefined }))
  }

  useEffect(() => {
    if (!open) return
    setForm(
      vehicle
        ? { code: vehicle.code, licensePlate: vehicle.licensePlate, vehicleType: vehicle.vehicleType, capacityKg: String(vehicle.capacityKg) }
        : emptyForm,
    )
    setErrors({})
    setFailure('')
  }, [open, vehicle])

  const handleClose = onClose

  // Only blanks are checked here: a duplicate code / plate is answered by the API with 409 (it knows every vehicle,
  // the page only knows the current page)
  const handleSave = async () => {
    if (saving) return
    setFailure('')
    const nextErrors: typeof errors = {}
    if (!form.code.trim()) nextErrors.code = 'กรุณากรอกรหัสรถ'
    if (!form.licensePlate.trim()) nextErrors.licensePlate = 'กรุณากรอกทะเบียนรถ'
    if (!form.vehicleType.trim()) nextErrors.vehicleType = 'กรุณากรอกประเภทรถ (Vehicle type is required)'
    if (!form.capacityKg || !(Number(form.capacityKg) > 0)) nextErrors.capacityKg = 'กรุณากรอกน้ำหนักบรรทุกให้ถูกต้อง'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const input: VehicleInput = {
      code: form.code.trim(),
      licensePlate: form.licensePlate.trim(),
      vehicleType: form.vehicleType.trim(),
      capacityKg: Number(form.capacityKg),
      status: vehicle?.status ?? 'active',
    }
    try {
      const saved = vehicle ? await updateVehicle.mutateAsync({ id: vehicle.id, input }) : await createVehicle.mutateAsync(input)
      toast.success(vehicle ? `บันทึกรถ ${saved.code} แล้ว` : `เพิ่มรถ ${saved.code} แล้ว`)
      handleClose()
    } catch (err) {
      const failed = toCatalogFormError<keyof typeof emptyForm>(err, formKeySet)
      if (failed.hasFieldError) setErrors(failed.fieldErrors)
      setFailure(failed.failure)
      if (failed.conflict) void queryClient.invalidateQueries({ queryKey: vehicleKeys.all })
    }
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
          <Button variant="outline" onClick={handleClose} disabled={saving}>
            ยกเลิก
          </Button>
          <Button onClick={() => void handleSave()} loading={saving}>
            บันทึก
          </Button>
        </>
      }
    >
      {failure && <Alert tone="danger" title={failure} className="mb-4" />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="รหัสรถ" required maxLength={50} placeholder="VH-004" value={form.code} onChange={set('code')} error={errors.code} />
        <TextField
          label="ทะเบียนรถ"
          required
          maxLength={20}
          placeholder="1กข-1234 กรุงเทพฯ"
          value={form.licensePlate}
          onChange={set('licensePlate')}
          error={errors.licensePlate}
        />
        <TextField
          label="ประเภทรถ (Vehicle type)"
          required
          maxLength={50}
          placeholder="รถกระบะตู้เย็น"
          value={form.vehicleType}
          onChange={set('vehicleType')}
          error={errors.vehicleType}
        />
        <TextField
          label="น้ำหนักบรรทุก (กก.)"
          required
          type="number"
          placeholder="2000"
          value={form.capacityKg}
          onChange={set('capacityKg')}
          error={errors.capacityKg}
        />
      </div>
    </Modal>
  )
}
