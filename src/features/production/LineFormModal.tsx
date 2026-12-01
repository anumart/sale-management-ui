import { useEffect, useState } from 'react'
import { IconFactory } from '@/components/icons'
import { Button, focusFirstInvalid, FormStatus, Modal, MultiSelectList, TextField } from '@/components/ui'
import { useCatalogStore } from '@/features/catalog/store'
import { toast } from '@/stores/toastStore'
import { useProductionStore } from './store'
import type { ProductionLine } from './types'

export interface LineFormModalProps {
  open: boolean
  onClose: () => void
  /** Editing this line; omit to add a new one */
  line?: ProductionLine
}

export function LineFormModal({ open, onClose, line }: LineFormModalProps) {
  const lines = useProductionStore((s) => s.lines)
  const saveLine = useProductionStore((s) => s.saveLine)
  const finishedGoods = useCatalogStore((s) => s.finishedGoods)
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [capacity, setCapacity] = useState('')
  const [productIds, setProductIds] = useState<string[]>([])
  const [errors, setErrors] = useState<{ code?: string; name?: string; capacity?: string; products?: string }>({})

  useEffect(() => {
    if (!open) return
    setCode(line?.code ?? '')
    setName(line?.name ?? '')
    setCapacity(line ? String(line.capacityPerHour) : '')
    setProductIds(line?.compatibleFinishedGoodIds ?? [])
    setErrors({})
  }, [open, line])

  const handleSave = () => {
    const next: typeof errors = {}
    if (!code.trim()) next.code = 'กรุณากรอกรหัสไลน์'
    else if (lines.some((l) => l.id !== line?.id && l.code.toLowerCase() === code.trim().toLowerCase())) next.code = 'รหัสนี้ถูกใช้แล้ว'
    if (!name.trim()) next.name = 'กรุณากรอกชื่อไลน์'
    if (!(Number(capacity) > 0)) next.capacity = 'ต้องมากกว่า 0'
    if (productIds.length === 0) next.products = 'เลือกสินค้าอย่างน้อย 1 รายการ'
    setErrors(next)
    if (Object.keys(next).length > 0) return focusFirstInvalid()

    saveLine({
      id: line?.id ?? `line-${Date.now()}`,
      code: code.trim(),
      name: name.trim(),
      capacityPerHour: Number(capacity),
      compatibleFinishedGoodIds: productIds,
      status: line?.status ?? 'available',
    })
    toast.success(line ? `บันทึกไลน์ ${code.trim()} แล้ว` : `เพิ่มไลน์ ${code.trim()} แล้ว`)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={line ? 'แก้ไขไลน์ผลิต' : 'เพิ่มไลน์ผลิต'}
      description="กำลังผลิตและสินค้าที่ไลน์นี้ผลิตได้"
      icon={<IconFactory />}
      footer={
        <>
          <FormStatus errorCount={Object.keys(errors).length} />
          <Button variant="soft" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button onClick={handleSave}>บันทึก</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="รหัสไลน์" required placeholder="LINE-2" value={code} onChange={(e) => setCode(e.target.value)} error={errors.code} />
        <TextField label="กำลังผลิต / ชั่วโมง" required type="number" min="0" value={capacity} onChange={(e) => setCapacity(e.target.value)} error={errors.capacity} />
        <TextField label="ชื่อไลน์" required placeholder="ไลน์จัดช่อ 2" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} containerClassName="sm:col-span-2" />
        <div className="sm:col-span-2">
          <MultiSelectList
            label="สินค้าที่ผลิตได้"
            options={finishedGoods.filter((f) => f.isActive || productIds.includes(f.id)).map((f) => ({ value: f.id, label: f.name }))}
            value={productIds}
            onChange={setProductIds}
          />
          {errors.products && <p className="mt-2 text-sm text-danger-fg">{errors.products}</p>}
        </div>
      </div>
    </Modal>
  )
}
