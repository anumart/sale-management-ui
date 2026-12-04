import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { IconList, IconPlus, IconTrash } from '@/components/icons'
import { Alert, Button, DatePicker, Modal, Select, TextArea, TextField } from '@/components/ui'
import { toast } from '@/stores/toastStore'
import type { BomVersion } from '@/features/procurement/types'
import { catalogKeys, useAllRawMaterials, useCreateBomVersion, useUpdateBomVersion } from './api'
import type { BomVersionInput } from './mappers'
import { todayIsoDate, toCatalogFormError } from './utils'

export interface BomEditorModalProps {
  open: boolean
  onClose: () => void
  finishedGoodId: string
  /** Edit this draft; omit to create a new draft version */
  draft?: BomVersion
  /** Pre-fill a new draft from this version's items (usually the active one) */
  copyFrom?: BomVersion
}

interface Row {
  rawMaterialId: string
  quantity: string
}

const emptyRow: Row = { rawMaterialId: '', quantity: '' }
const formKeySet = new Set(['effectiveFrom', 'note', 'items'])
type Key = 'effectiveFrom' | 'note' | 'items'

export function BomEditorModal({ open, onClose, finishedGoodId, draft, copyFrom }: BomEditorModalProps) {
  const queryClient = useQueryClient()
  const rawMaterials = useAllRawMaterials()
  const createBomVersion = useCreateBomVersion()
  const updateBomVersion = useUpdateBomVersion()
  const [rows, setRows] = useState<Row[]>([emptyRow])
  const [note, setNote] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Key, string>>>({})
  const saving = createBomVersion.isPending || updateBomVersion.isPending

  useEffect(() => {
    if (!open) return
    setError(undefined)
    setFieldErrors({})
    const source = draft ?? copyFrom
    setRows(source ? source.items.map((i) => ({ rawMaterialId: i.rawMaterialId, quantity: String(i.quantityPerUnit) })) : [emptyRow])
    setNote(draft?.note ?? '')
    // Q4: a new draft starts today; a draft keeps its own date. Activating does not change it (same as the API).
    setEffectiveFrom(draft?.effectiveFrom ?? todayIsoDate())
  }, [open, draft, copyFrom])

  // Offer active materials, plus any already in this recipe so it stays editable
  const usedIds = new Set(rows.map((r) => r.rawMaterialId))
  const options = (rawMaterials.data ?? []).filter((r) => r.isActive || usedIds.has(r.id)).map((r) => ({ value: r.id, label: `${r.nameTh} (${r.unit})` }))

  const setRow = (index: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, i) => (i === index ? { ...r, ...patch } : r)))

  const handleSave = async () => {
    if (saving) return
    setFieldErrors({})
    if (!effectiveFrom) {
      setFieldErrors({ effectiveFrom: 'กรุณาเลือกวันที่เริ่มใช้ (Required)' })
      return
    }
    const filled = rows.filter((r) => r.rawMaterialId || r.quantity.trim())
    if (filled.length === 0) return setError('เพิ่มวัตถุดิบอย่างน้อย 1 รายการ')
    if (filled.some((r) => !r.rawMaterialId)) return setError('เลือกวัตถุดิบให้ครบทุกแถว')
    // D-22 (Q3): quantity per unit may have decimals (e.g. 0.2 of a foam block)
    const qtys = filled.map((r) => Number(r.quantity))
    if (qtys.some((q) => !Number.isFinite(q) || q <= 0)) return setError('ปริมาณต่อ 1 หน่วยต้องมากกว่า 0')
    if (new Set(filled.map((r) => r.rawMaterialId)).size !== filled.length) return setError('มีวัตถุดิบซ้ำในสูตร')
    setError(undefined)

    const input: BomVersionInput = {
      effectiveFrom,
      note: note.trim() || undefined,
      items: filled.map((r, i) => ({ rawMaterialId: r.rawMaterialId, quantityPerUnit: qtys[i] })),
    }
    try {
      if (draft) {
        await updateBomVersion.mutateAsync({ id: draft.id, input })
        toast.success(`บันทึกร่างสูตรเวอร์ชัน ${draft.version} แล้ว`)
      } else {
        const created = await createBomVersion.mutateAsync({ finishedGoodId, input })
        toast.success(`สร้างร่างสูตรเวอร์ชัน ${created.version} แล้ว กด "ใช้เวอร์ชันนี้" เมื่อพร้อม`)
      }
      onClose()
    } catch (err) {
      const failed = toCatalogFormError<Key>(err, formKeySet)
      // Item errors (duplicate / unknown raw material) have no single field to sit under; show them with the rows
      const { items: itemsError, ...rest } = failed.fieldErrors
      setFieldErrors(rest)
      setError(itemsError ?? (failed.failure || undefined))
      if (failed.conflict) void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={draft ? `แก้ไขร่างสูตร เวอร์ชัน ${draft.version}` : 'สร้างสูตร (BOM) เวอร์ชันใหม่'}
      description="ปริมาณวัตถุดิบต่อสินค้า 1 หน่วย ในหน่วยฐานของวัตถุดิบ เวอร์ชันใหม่จะเริ่มเป็นร่างจนกว่าจะกดใช้งาน"
      icon={<IconList />}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            ยกเลิก
          </Button>
          <Button onClick={() => void handleSave()} loading={saving}>
            บันทึกร่าง
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {rawMaterials.isError && <Alert tone="danger" title="โหลดรายการวัตถุดิบไม่สำเร็จ (Failed to load raw materials)" />}
        <DatePicker
          label="วันที่เริ่มใช้ (Effective from)"
          required
          value={effectiveFrom}
          onChange={setEffectiveFrom}
          error={fieldErrors.effectiveFrom}
          hint="วันที่สูตรนี้มีผล ไม่เปลี่ยนเมื่อกดใช้เวอร์ชัน (Kept when the version is activated)"
          containerClassName="sm:w-72"
        />
        {rows.map((row, index) => (
          <div key={index} className="grid grid-cols-[1fr_8rem_auto] items-end gap-3">
            <Select
              label={index === 0 ? 'วัตถุดิบ' : undefined}
              aria-label="วัตถุดิบ"
              placeholder={rawMaterials.isPending ? 'กำลังโหลด… (Loading…)' : 'เลือกวัตถุดิบ'}
              value={row.rawMaterialId}
              onChange={(rawMaterialId) => setRow(index, { rawMaterialId })}
              options={options}
            />
            <TextField
              label={index === 0 ? 'ปริมาณ / 1 หน่วย' : undefined}
              aria-label="ปริมาณต่อ 1 หน่วย"
              inputMode="decimal"
              placeholder="12"
              value={row.quantity}
              onChange={(e) => setRow(index, { quantity: e.target.value })}
            />
            <Button
              size="sm"
              variant="danger"
              iconOnly
              outlined
              aria-label="ลบแถว"
              tooltip="ลบแถว"
              onClick={() => setRows((rs) => (rs.length === 1 ? [emptyRow] : rs.filter((_, i) => i !== index)))}
            >
              <IconTrash />
            </Button>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => setRows((rs) => [...rs, emptyRow])}>
          <IconPlus />
          เพิ่มวัตถุดิบ
        </Button>
        {error && <p className="text-sm text-danger">{error}</p>}
        <TextArea label="หมายเหตุเวอร์ชัน" placeholder="เช่น เพิ่มกุหลาบ 1 ก้านให้ช่อดูเต็มขึ้น" value={note} onChange={(e) => setNote(e.target.value)} error={fieldErrors.note} />
      </div>
    </Modal>
  )
}
