import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { IconFactory } from '@/components/icons'
import { Alert, Button, focusFirstInvalid, FormStatus, Modal, MultiSelectList, QueryErrorState, TextField } from '@/components/ui'
import { toCatalogFormError } from '@/features/catalog/utils'
import { toApiError } from '@/lib/http'
import { toast } from '@/stores/toastStore'
import { productionLineKeys, useCreateProductionLine, useFinishedGoodLookup, useUpdateProductionLine } from './api'
import type { ProductionLineInput } from './mappers'
import type { ProductionLine } from './types'

export interface LineFormModalProps {
  open: boolean
  onClose: () => void
  /** Editing this line; omit to add a new one */
  line?: ProductionLine
}

type FormErrors = { code?: string; name?: string; capacityPerHour?: string; compatibleFinishedGoodIds?: string }
/** API field names (after toFormFieldErrors) that have a place on this form */
const formKeySet = new Set<string>(['code', 'name', 'capacityPerHour', 'compatibleFinishedGoodIds'])

export function LineFormModal({ open, onClose, line }: LineFormModalProps) {
  const queryClient = useQueryClient()
  const createLine = useCreateProductionLine()
  const updateLine = useUpdateProductionLine()
  const saving = createLine.isPending || updateLine.isPending
  const goods = useFinishedGoodLookup()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [capacity, setCapacity] = useState('')
  const [productIds, setProductIds] = useState<string[]>([])
  const [errors, setErrors] = useState<FormErrors>({})
  const [failure, setFailure] = useState('')

  useEffect(() => {
    if (!open) return
    setCode(line?.code ?? '')
    setName(line?.name ?? '')
    setCapacity(line ? String(line.capacityPerHour) : '')
    setProductIds(line?.compatibleFinishedGoodIds ?? [])
    setErrors({})
    setFailure('')
  }, [open, line])

  // Only blanks are checked here: a duplicate code is answered by the API with 409 (it knows every line,
  // the page only knows the current page)
  const handleSave = async () => {
    if (saving) return
    setFailure('')
    const next: FormErrors = {}
    if (!code.trim()) next.code = 'กรุณากรอกรหัสไลน์'
    if (!name.trim()) next.name = 'กรุณากรอกชื่อไลน์'
    if (!(Number(capacity) > 0)) next.capacityPerHour = 'ต้องมากกว่า 0'
    // The API accepts an empty list; the form keeps its stricter rule
    if (productIds.length === 0) next.compatibleFinishedGoodIds = 'เลือกสินค้าอย่างน้อย 1 รายการ'
    setErrors(next)
    if (Object.keys(next).length > 0) return focusFirstInvalid()

    const input: ProductionLineInput = { code: code.trim(), name: name.trim(), capacityPerHour: Number(capacity), compatibleFinishedGoodIds: productIds }
    try {
      const saved = line ? await updateLine.mutateAsync({ id: line.id, input }) : await createLine.mutateAsync(input)
      toast.success(line ? `บันทึกไลน์ ${saved.code} แล้ว` : `เพิ่มไลน์ ${saved.code} แล้ว`)
      onClose()
    } catch (err) {
      const failed = toCatalogFormError<keyof FormErrors>(err, formKeySet)
      if (failed.conflict) {
        // 409 = the code is taken (the only conflict of POST / PUT): show it under the code field
        setErrors({ code: toApiError(err).message })
        void queryClient.invalidateQueries({ queryKey: productionLineKeys.all })
        return
      }
      if (failed.hasFieldError) setErrors(failed.fieldErrors)
      setFailure(failed.failure)
    }
  }

  // Active products, plus any already on the line (so an inactive one stays visible and can be removed)
  const options = (goods.data ?? []).filter((f) => f.isActive || productIds.includes(f.id)).map((f) => ({ value: f.id, label: f.name }))

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={line ? 'แก้ไขไลน์ผลิต' : 'เพิ่มไลน์ผลิต'}
      description="กำลังผลิตและสินค้าที่ไลน์นี้ผลิตได้"
      icon={<IconFactory />}
      footer={
        <>
          <FormStatus errorCount={Object.keys(errors).filter((k) => errors[k as keyof FormErrors]).length} />
          <Button variant="soft" onClick={onClose} disabled={saving}>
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
        <TextField label="รหัสไลน์" required maxLength={50} placeholder="LINE-2" value={code} onChange={(e) => setCode(e.target.value)} error={errors.code} />
        <TextField label="กำลังผลิต / ชั่วโมง" required type="number" min="0" value={capacity} onChange={(e) => setCapacity(e.target.value)} error={errors.capacityPerHour} />
        <TextField label="ชื่อไลน์" required maxLength={200} placeholder="ไลน์จัดช่อ 2" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} containerClassName="sm:col-span-2" />
        <div className="sm:col-span-2">
          {goods.isError ? (
            <QueryErrorState
              message={`โหลดรายการสินค้าไม่สำเร็จ (Products failed to load): ${toApiError(goods.error).message}`}
              onRetry={() => void goods.refetch()}
              retrying={goods.isFetching}
            />
          ) : goods.isPending ? (
            <p className="text-sm text-muted" aria-busy="true">กำลังโหลดรายการสินค้า… (Loading products…)</p>
          ) : (
            <MultiSelectList label="สินค้าที่ผลิตได้" options={options} value={productIds} onChange={setProductIds} />
          )}
          {errors.compatibleFinishedGoodIds && <p className="mt-2 text-sm text-danger-fg">{errors.compatibleFinishedGoodIds}</p>}
        </div>
      </div>
    </Modal>
  )
}
