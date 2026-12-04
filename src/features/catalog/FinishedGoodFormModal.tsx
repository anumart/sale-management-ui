import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ChangeEvent } from 'react'
import { IconBox } from '@/components/icons'
import { Alert, Button, focusFirstInvalid, Modal, Select, TextArea, TextField } from '@/components/ui'
import { toast } from '@/stores/toastStore'
import type { FinishedGood } from '@/features/procurement/types'
import { catalogKeys, useCategories, useCreateFinishedGood, useUpdateFinishedGood } from './api'
import type { FinishedGoodInput } from './mappers'
import { categoryOptions as buildCategoryOptions, toCatalogFormError } from './utils'

export interface FinishedGoodFormModalProps {
  open: boolean
  onClose: () => void
  /** Editing this product; omit to create a new one */
  product?: FinishedGood
}

const emptyForm = { sku: '', name: '', categoryId: '', unit: '', standardPrice: '', imageUrl: '', description: '' }
type Key = keyof typeof emptyForm
const formKeySet = new Set<string>(Object.keys(emptyForm))

export function FinishedGoodFormModal({ open, onClose, product }: FinishedGoodFormModalProps) {
  const queryClient = useQueryClient()
  const categories = useCategories().data ?? []
  const createFinishedGood = useCreateFinishedGood()
  const updateFinishedGood = useUpdateFinishedGood()
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [failure, setFailure] = useState('')
  const saving = createFinishedGood.isPending || updateFinishedGood.isPending

  const categoryOptions = buildCategoryOptions(categories, 'finished_good')

  useEffect(() => {
    if (!open) return
    setErrors({})
    setFailure('')
    setForm(
      product
        ? {
            sku: product.sku,
            name: product.name,
            categoryId: product.categoryId,
            unit: product.unit,
            standardPrice: String(product.standardPrice),
            imageUrl: product.imageUrl ?? '',
            description: product.description ?? '',
          }
        : emptyForm,
    )
    // `product` is a new object after every refetch (detail page); reset only when the dialog opens or switches product
  }, [open, product?.id])

  const set = (key: Key) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))
  const setValue = (key: Key) => (value: string) => setForm((f) => ({ ...f, [key]: value }))

  const handleSave = async () => {
    if (saving) return
    setFailure('')
    const sku = form.sku.trim()
    const price = Number(form.standardPrice)
    const nextErrors: typeof errors = {}
    // SKU uniqueness is checked by the API (409)
    if (!sku) nextErrors.sku = 'กรุณากรอกรหัสสินค้า'
    if (!form.name.trim()) nextErrors.name = 'กรุณากรอกชื่อสินค้า'
    if (!form.categoryId) nextErrors.categoryId = 'กรุณาเลือกหมวดหมู่'
    if (!form.unit.trim()) nextErrors.unit = 'กรุณากรอกหน่วยขาย'
    if (!form.standardPrice.trim() || !Number.isFinite(price) || price < 0) nextErrors.standardPrice = 'กรุณากรอกราคาเป็นตัวเลข ตั้งแต่ 0 ขึ้นไป'
    if (form.imageUrl.trim() && !/^(https?:\/\/|\/)/i.test(form.imageUrl.trim())) nextErrors.imageUrl = 'ลิงก์รูปต้องขึ้นต้นด้วย http(s):// หรือ /'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return focusFirstInvalid()

    const fields: FinishedGoodInput = {
      sku,
      name: form.name.trim(),
      categoryId: form.categoryId,
      unit: form.unit.trim(),
      standardPrice: price,
      imageUrl: form.imageUrl.trim() || undefined,
      description: form.description.trim() || undefined,
      isActive: product?.isActive ?? true,
    }
    try {
      if (product) {
        await updateFinishedGood.mutateAsync({ id: product.id, input: fields })
        toast.success(`บันทึกสินค้า "${fields.name}" แล้ว`)
      } else {
        await createFinishedGood.mutateAsync(fields)
        toast.success(`เพิ่มสินค้า "${fields.name}" แล้ว เพิ่มสูตร (BOM) ในหน้ารายละเอียดเพื่อให้ผลิตได้`)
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
      title={product ? 'แก้ไขสินค้าสำเร็จรูป' : 'เพิ่มสินค้าสำเร็จรูป'}
      description="ราคาตามลูกค้าและร้านฝากขายตั้งในส่วนงานขาย ที่นี่เป็นราคามาตรฐาน"
      icon={<IconBox />}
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
        <TextField label="รหัสสินค้า (SKU)" required placeholder="FG-BQ-004" value={form.sku} onChange={set('sku')} error={errors.sku} />
        <Select label="หมวดหมู่" required placeholder="เลือกหมวดหมู่" value={form.categoryId} onChange={setValue('categoryId')} options={categoryOptions} error={errors.categoryId} />
        <TextField label="ชื่อสินค้า" required placeholder="ช่อกุหลาบชมพู" value={form.name} onChange={set('name')} error={errors.name} containerClassName="sm:col-span-2" />
        <TextField label="หน่วยขาย" required placeholder="ช่อ" value={form.unit} onChange={set('unit')} error={errors.unit} />
        <TextField
          label="ราคามาตรฐาน (฿)"
          required
          inputMode="decimal"
          placeholder="450"
          value={form.standardPrice}
          onChange={set('standardPrice')}
          error={errors.standardPrice}
        />
        <TextField label="ลิงก์รูปสินค้า" placeholder="https://..." value={form.imageUrl} onChange={set('imageUrl')} error={errors.imageUrl} containerClassName="sm:col-span-2" />
        <TextArea label="คำอธิบาย" value={form.description} onChange={set('description')} error={errors.description} containerClassName="sm:col-span-2" />
      </div>
    </Modal>
  )
}
