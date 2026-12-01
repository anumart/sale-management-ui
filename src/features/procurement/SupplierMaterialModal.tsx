import { useEffect, useState } from 'react'
import { IconBox } from '@/components/icons'
import { Button, focusFirstInvalid, FormStatus, guardDiscard, Modal, Select, TextField } from '@/components/ui'
import { useCatalogStore } from '@/features/catalog/store'
import { toast } from '@/stores/toastStore'
import { useProcurementStore } from './store'
import type { SupplierRawMaterial } from './types'

export interface SupplierMaterialModalProps {
  open: boolean
  onClose: () => void
  supplierId: string
  /** Editing this offer; omit to add a new one */
  offer?: SupplierRawMaterial
}

const emptyForm = { rawMaterialId: '', supplierUnit: '', unitsPerSupplierUnit: '', pricePerSupplierUnit: '' }
const keys = Object.keys(emptyForm) as (keyof typeof emptyForm)[]

export function SupplierMaterialModal({ open, onClose, supplierId, offer }: SupplierMaterialModalProps) {
  const rawMaterials = useCatalogStore((s) => s.rawMaterials)
  const offers = useProcurementStore((s) => s.supplierMaterials)
  const saveSupplierMaterial = useProcurementStore((s) => s.saveSupplierMaterial)
  const [form, setForm] = useState(emptyForm)
  const [initial, setInitial] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<keyof typeof emptyForm, string>>>({})

  useEffect(() => {
    if (!open) return
    const next = offer
      ? {
          rawMaterialId: offer.rawMaterialId,
          supplierUnit: offer.supplierUnit,
          unitsPerSupplierUnit: String(offer.unitsPerSupplierUnit),
          pricePerSupplierUnit: String(offer.pricePerSupplierUnit),
        }
      : emptyForm
    setForm(next)
    setInitial(next)
    setErrors({})
  }, [open, offer])

  const set = (key: keyof typeof emptyForm) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  // One entry per material: those already offered are left out
  const taken = new Set(offers.filter((o) => o.supplierId === supplierId).map((o) => o.rawMaterialId))
  const options = rawMaterials
    .filter((r) => r.id === offer?.rawMaterialId || (r.isActive && !taken.has(r.id)))
    .map((r) => ({ value: r.id, label: `${r.nameTh} (${r.unit})` }))
  const baseUnit = rawMaterials.find((r) => r.id === form.rawMaterialId)?.unit

  const requestClose = guardDiscard(keys.some((k) => form[k] !== initial[k]), onClose)

  const handleSave = () => {
    const units = Number(form.unitsPerSupplierUnit)
    const price = Number(form.pricePerSupplierUnit)
    const next: typeof errors = {}
    if (!form.rawMaterialId) next.rawMaterialId = 'กรุณาเลือกวัตถุดิบ'
    if (!form.supplierUnit.trim()) next.supplierUnit = 'กรุณากรอกหน่วยที่ขาย'
    if (!(units > 0)) next.unitsPerSupplierUnit = 'ต้องมากกว่า 0'
    if (form.pricePerSupplierUnit === '' || !(price >= 0)) next.pricePerSupplierUnit = 'ต้องไม่ติดลบ'
    setErrors(next)
    if (Object.keys(next).length > 0) return focusFirstInvalid()

    saveSupplierMaterial({ supplierId, rawMaterialId: form.rawMaterialId, supplierUnit: form.supplierUnit.trim(), unitsPerSupplierUnit: units, pricePerSupplierUnit: price })
    toast.success(offer ? 'บันทึกราคาและหน่วยขายแล้ว' : 'เพิ่มวัตถุดิบที่ขายแล้ว')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={requestClose}
      title={offer ? 'แก้ไขวัตถุดิบที่ขาย' : 'เพิ่มวัตถุดิบที่ขาย'}
      description="หน่วยขายและราคาผูกกับซัพพลายเออร์รายนี้ ใบสั่งซื้อเดิมไม่เปลี่ยน"
      icon={<IconBox />}
      footer={
        <>
          <FormStatus errorCount={Object.values(errors).filter(Boolean).length} />
          <Button variant="soft" onClick={requestClose}>
            ยกเลิก
          </Button>
          <Button onClick={handleSave}>บันทึก</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="วัตถุดิบ"
          required
          disabled={!!offer}
          placeholder="เลือกวัตถุดิบ"
          value={form.rawMaterialId}
          onChange={set('rawMaterialId')}
          options={options}
          error={errors.rawMaterialId}
          containerClassName="sm:col-span-2"
        />
        <TextField label="หน่วยที่ขาย" required placeholder="กำ" value={form.supplierUnit} onChange={(e) => set('supplierUnit')(e.target.value)} error={errors.supplierUnit} />
        <TextField
          label={`จำนวน${baseUnit ? ` ${baseUnit}` : 'หน่วยฐาน'} ต่อ 1 หน่วยขาย`}
          required
          type="number"
          min="0"
          value={form.unitsPerSupplierUnit}
          onChange={(e) => set('unitsPerSupplierUnit')(e.target.value)}
          error={errors.unitsPerSupplierUnit}
        />
        <TextField
          label="ราคาต่อ 1 หน่วยขาย (บาท)"
          required
          type="number"
          min="0"
          value={form.pricePerSupplierUnit}
          onChange={(e) => set('pricePerSupplierUnit')(e.target.value)}
          error={errors.pricePerSupplierUnit}
        />
      </div>
    </Modal>
  )
}
