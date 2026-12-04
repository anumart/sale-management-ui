import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { IconBox } from '@/components/icons'
import { Alert, Button, focusFirstInvalid, FormStatus, guardDiscard, Modal, Select, TextField } from '@/components/ui'
import { useAllRawMaterials } from '@/features/catalog/api'
import { toCatalogFormError } from '@/features/catalog/utils'
import { toast } from '@/stores/toastStore'
import { supplierKeys, useCreateSupplierOffer, useUpdateSupplierOffer } from './api'
import type { SupplierRawMaterial } from './types'

export interface SupplierMaterialModalProps {
  open: boolean
  onClose: () => void
  supplierId: string
  /** Editing this offer; omit to add a new one */
  offer?: SupplierRawMaterial
  /** The supplier's current offers: a raw material is offered at most once */
  offers: SupplierRawMaterial[]
}

const emptyForm = { rawMaterialId: '', supplierUnit: '', unitsPerSupplierUnit: '', pricePerSupplierUnit: '' }
const keys = Object.keys(emptyForm) as (keyof typeof emptyForm)[]
const formKeySet = new Set<string>(keys)

export function SupplierMaterialModal({ open, onClose, supplierId, offer, offers }: SupplierMaterialModalProps) {
  const queryClient = useQueryClient()
  // Offers use catalog raw-material ids: real mode needs VITE_REAL_API=catalog,procurement together (ใบงาน C2 Q5)
  const rawMaterials = useAllRawMaterials().data ?? []
  const createOffer = useCreateSupplierOffer()
  const updateOffer = useUpdateSupplierOffer()
  const saving = createOffer.isPending || updateOffer.isPending
  const [form, setForm] = useState(emptyForm)
  const [initial, setInitial] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<keyof typeof emptyForm, string>>>({})
  const [failure, setFailure] = useState('')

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
    setFailure('')
  }, [open, offer])

  const set = (key: keyof typeof emptyForm) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  // One entry per material: those already offered are left out
  const taken = new Set(offers.map((o) => o.rawMaterialId))
  const options = rawMaterials
    .filter((r) => r.id === offer?.rawMaterialId || (r.isActive && !taken.has(r.id)))
    .map((r) => ({ value: r.id, label: `${r.nameTh} (${r.unit})` }))
  const baseUnit = rawMaterials.find((r) => r.id === form.rawMaterialId)?.unit

  const requestClose = guardDiscard(keys.some((k) => form[k] !== initial[k]), onClose)

  const handleSave = async () => {
    if (saving) return
    setFailure('')
    const units = Number(form.unitsPerSupplierUnit)
    const price = Number(form.pricePerSupplierUnit)
    const next: typeof errors = {}
    if (!form.rawMaterialId) next.rawMaterialId = 'กรุณาเลือกวัตถุดิบ'
    if (!form.supplierUnit.trim()) next.supplierUnit = 'กรุณากรอกหน่วยที่ขาย'
    if (!(units > 0)) next.unitsPerSupplierUnit = 'ต้องมากกว่า 0'
    if (form.pricePerSupplierUnit === '' || !(price >= 0)) next.pricePerSupplierUnit = 'ต้องไม่ติดลบ'
    setErrors(next)
    if (Object.keys(next).length > 0) return focusFirstInvalid()

    // Adding is POST, editing is PUT on the same raw material (a duplicate offer is a 409 from the API)
    const input = { rawMaterialId: form.rawMaterialId, supplierUnit: form.supplierUnit.trim(), unitsPerSupplierUnit: units, pricePerSupplierUnit: price }
    try {
      if (offer) await updateOffer.mutateAsync({ supplierId, input })
      else await createOffer.mutateAsync({ supplierId, input })
      toast.success(offer ? 'บันทึกราคาและหน่วยขายแล้ว' : 'เพิ่มวัตถุดิบที่ขายแล้ว')
      onClose()
    } catch (err) {
      const failed = toCatalogFormError<keyof typeof emptyForm>(err, formKeySet)
      if (failed.hasFieldError) {
        setErrors(failed.fieldErrors)
        focusFirstInvalid()
      }
      setFailure(failed.failure)
      if (failed.conflict) void queryClient.invalidateQueries({ queryKey: supplierKeys.all })
    }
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
          <Button variant="soft" onClick={requestClose} disabled={saving}>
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
