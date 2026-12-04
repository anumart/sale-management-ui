import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ChangeEvent } from 'react'
import { IconList } from '@/components/icons'
import { Alert, Button, focusFirstInvalid, Modal, Select, TextField } from '@/components/ui'
import { toast } from '@/stores/toastStore'
import type { MaterialFamily } from '@/features/procurement/types'
import { catalogKeys, useCategories, useCreateFamily, useUpdateFamily } from './api'
import type { FamilyInput } from './mappers'
import { categoryOptions as buildCategoryOptions, toCatalogFormError } from './utils'

export interface FamilyFormModalProps {
  open: boolean
  onClose: () => void
  /** Editing this family; omit to create a new one */
  family?: MaterialFamily
}

const emptyForm = { code: '', nameTh: '', nameEn: '', categoryId: '', color: '' }
type Key = keyof typeof emptyForm
const formKeySet = new Set<string>(Object.keys(emptyForm))

export function FamilyFormModal({ open, onClose, family }: FamilyFormModalProps) {
  const queryClient = useQueryClient()
  const categories = useCategories().data ?? []
  const createFamily = useCreateFamily()
  const updateFamily = useUpdateFamily()
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [failure, setFailure] = useState('')
  const saving = createFamily.isPending || updateFamily.isPending

  const categoryOptions = buildCategoryOptions(categories, 'raw_material')

  useEffect(() => {
    if (!open) return
    setErrors({})
    setFailure('')
    setForm(
      family
        ? { code: family.code, nameTh: family.nameTh, nameEn: family.nameEn ?? '', categoryId: family.categoryId, color: family.color ?? '' }
        : emptyForm,
    )
  }, [open, family])

  const set = (key: Key) => (e: ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const setValue = (key: Key) => (value: string) => setForm((f) => ({ ...f, [key]: value }))

  const handleSave = async () => {
    if (saving) return
    setFailure('')
    const code = form.code.trim()
    const nextErrors: typeof errors = {}
    // Code uniqueness is checked by the API (409)
    if (!code) nextErrors.code = 'กรุณากรอกรหัสตระกูล'
    if (!form.nameTh.trim()) nextErrors.nameTh = 'กรุณากรอกชื่อตระกูล (ไทย)'
    if (!form.categoryId) nextErrors.categoryId = 'กรุณาเลือกหมวดหมู่'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return focusFirstInvalid()

    const fields: FamilyInput = {
      code,
      nameTh: form.nameTh.trim(),
      nameEn: form.nameEn.trim() || undefined,
      categoryId: form.categoryId,
      color: form.color.trim() || undefined,
      isActive: family?.isActive ?? true,
    }
    try {
      if (family) {
        await updateFamily.mutateAsync({ id: family.id, input: fields })
        toast.success(`บันทึกตระกูล "${fields.nameTh}" แล้ว`)
      } else {
        await createFamily.mutateAsync(fields)
        toast.success(`เพิ่มตระกูล "${fields.nameTh}" แล้ว`)
      }
      onClose()
    } catch (err) {
      const failed = toCatalogFormError<Key>(err, formKeySet)
      if (failed.hasFieldError) {
        setErrors(failed.fieldErrors)
        focusFirstInvalid()
      }
      setFailure(failed.failure)
      if (failed.conflict) void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={family ? 'แก้ไขตระกูลวัตถุดิบ' : 'เพิ่มตระกูลวัตถุดิบ'}
      description="ตระกูลคือพันธุ์เดียวกันที่มีหลายขนาดหรือเกรด สต็อกและราคาอยู่ที่ SKU แต่ละตัว"
      icon={<IconList />}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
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
        <TextField label="รหัสตระกูล" required placeholder="ANTH-CALISTO" value={form.code} onChange={set('code')} error={errors.code} />
        <Select label="หมวดหมู่" required placeholder="เลือกหมวดหมู่" value={form.categoryId} onChange={setValue('categoryId')} options={categoryOptions} error={errors.categoryId} />
        <TextField label="ชื่อตระกูล (ไทย)" required placeholder="หน้าวัว คาลิสโต้" value={form.nameTh} onChange={set('nameTh')} error={errors.nameTh} />
        <TextField label="ชื่อตระกูล (อังกฤษ)" placeholder="Anth. Calisto" value={form.nameEn} onChange={set('nameEn')} error={errors.nameEn} />
        <TextField label="สี" placeholder="Scarlet" value={form.color} onChange={set('color')} error={errors.color} />
      </div>
    </Modal>
  )
}
