import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ChangeEvent } from 'react'
import { IconBuilding } from '@/components/icons'
import { Alert, Button, focusFirstInvalid, FormSection, FormStatus, guardDiscard, Modal, SegmentedControl, TextArea, TextField } from '@/components/ui'
import { toCatalogFormError } from '@/features/catalog/utils'
import { toast } from '@/stores/toastStore'
import { supplierKeys, useCreateSupplier, useUpdateSupplier } from './api'
import type { SupplierInput } from './mappers'
import type { Supplier, SupplierType } from './types'
import { isValidTaxId, supplierTypeLabel } from './utils'

export interface AddSupplierModalProps {
  open: boolean
  onClose: () => void
  /** Editing this supplier; omit to register a new one */
  supplier?: Supplier
}

const emptyForm = {
  title: '',
  firstName: '',
  lastName: '',
  companyName: '',
  branchCode: '00000',
  taxId: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
}

function toForm(s?: Supplier): typeof emptyForm {
  if (!s) return emptyForm
  return {
    ...emptyForm,
    ...(s.supplierType === 'company'
      ? { companyName: s.companyName, branchCode: s.branchCode, contactPerson: s.contactPerson }
      : { title: s.title ?? '', firstName: s.firstName, lastName: s.lastName }),
    taxId: s.taxId ?? '',
    phone: s.phone,
    email: s.email ?? '',
    address: s.address,
  }
}

const formKeySet = new Set<string>(Object.keys(emptyForm))

const typeOptions = (Object.keys(supplierTypeLabel) as SupplierType[]).map((value) => ({ value, label: supplierTypeLabel[value] }))

export function AddSupplierModal({ open, onClose, supplier: editing }: AddSupplierModalProps) {
  const queryClient = useQueryClient()
  const createSupplier = useCreateSupplier()
  const updateSupplier = useUpdateSupplier()
  const saving = createSupplier.isPending || updateSupplier.isPending
  const [failure, setFailure] = useState('')
  const [supplierType, setSupplierType] = useState<SupplierType>('company')
  const [form, setForm] = useState(emptyForm)
  const [initial, setInitial] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<keyof typeof emptyForm, string>>>({})

  const isCompany = supplierType === 'company'

  const set = (key: keyof typeof emptyForm) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((errs) => ({ ...errs, [key]: undefined }))
  }
  const dirty = (Object.keys(emptyForm) as (keyof typeof emptyForm)[]).some((key) => form[key] !== initial[key])

  useEffect(() => {
    if (!open) return
    const next = toForm(editing)
    setSupplierType(editing?.supplierType ?? 'company')
    setForm(next)
    setInitial(next)
    setErrors({})
    setFailure('')
  }, [open, editing])

  const handleClose = onClose

  const handleSave = async () => {
    if (saving) return
    setFailure('')
    const nextErrors: typeof errors = {}
    if (isCompany) {
      if (!form.companyName.trim()) nextErrors.companyName = 'กรุณากรอกชื่อนิติบุคคล'
      if (!/^\d{5}$/.test(form.branchCode.trim())) nextErrors.branchCode = 'รหัสสาขา 5 หลัก (สำนักงานใหญ่ = 00000)'
      if (!form.contactPerson.trim()) nextErrors.contactPerson = 'กรุณากรอกผู้ติดต่อ'
    } else {
      if (!form.firstName.trim()) nextErrors.firstName = 'กรุณากรอกชื่อ'
      if (!form.lastName.trim()) nextErrors.lastName = 'กรุณากรอกนามสกุล'
    }
    if (form.taxId.trim() && !isValidTaxId(form.taxId.trim())) nextErrors.taxId = 'ต้องเป็นตัวเลข 13 หลัก'
    if (!form.phone.trim()) nextErrors.phone = 'กรุณากรอกเบอร์โทรศัพท์'
    if (!form.address.trim()) nextErrors.address = 'กรุณากรอกที่อยู่'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return focusFirstInvalid()

    // id, createdAt and the display name come from the API; taxId uniqueness is not checked (ใบงาน C2 Q10 ง)
    const common = {
      phone: form.phone.trim(),
      email: form.email.trim() || undefined,
      address: form.address.trim(),
      taxId: form.taxId.trim() || undefined,
      isActive: editing?.isActive ?? true,
    }
    const input: SupplierInput = isCompany
      ? {
          ...common,
          supplierType: 'company',
          companyName: form.companyName.trim(),
          branchCode: form.branchCode.trim(),
          contactPerson: form.contactPerson.trim(),
        }
      : {
          ...common,
          supplierType: 'individual',
          title: form.title.trim() || undefined,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          // The request mapper sends the individual's own name as contact person
          contactPerson: '',
        }
    try {
      const saved = editing ? await updateSupplier.mutateAsync({ id: editing.id, input }) : await createSupplier.mutateAsync(input)
      toast.success(editing ? `บันทึก "${saved.name}" แล้ว` : `เพิ่มซัพพลายเออร์ "${saved.name}" แล้ว`)
      handleClose()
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

  const requestClose = guardDiscard(dirty, handleClose)
  const errorCount = Object.values(errors).filter(Boolean).length

  return (
    <Modal
      open={open}
      onClose={requestClose}
      title={editing ? 'แก้ไขซัพพลายเออร์' : 'เพิ่มซัพพลายเออร์'}
      description="ลงทะเบียนซัพพลายเออร์ที่เป็นบุคคลธรรมดาหรือนิติบุคคล แล้วเพิ่มสวน/จุดรับสินค้าภายหลัง"
      icon={<IconBuilding />}
      footer={
        <>
          <FormStatus errorCount={errorCount} />
          <Button variant="outline" onClick={requestClose} disabled={saving}>
            ยกเลิก
          </Button>
          <Button onClick={() => void handleSave()} loading={saving}>
            บันทึก
          </Button>
        </>
      }
    >
      {failure && <Alert tone="danger" title={failure} className="mb-4" />}
      <SegmentedControl
        variant="light"
        aria-label="ประเภทซัพพลายเออร์"
        value={supplierType}
        options={typeOptions}
        onChange={(type) => {
          setSupplierType(type)
          setErrors({})
        }}
        className="max-sm:flex max-sm:*:h-11 max-sm:*:flex-1"
      />

      <FormSection title="ข้อมูลทั่วไป">
        {isCompany ? (
          <>
            <TextField
              label="ชื่อนิติบุคคล"
              required
              placeholder="บริษัท ปทุมมาฟาร์ม จำกัด"
              value={form.companyName}
              onChange={set('companyName')}
              error={errors.companyName}
              containerClassName="sm:col-span-2"
            />
            <TextField label="รหัสสาขา" required placeholder="00000" value={form.branchCode} onChange={set('branchCode')} error={errors.branchCode} />
            <TextField label="เลขประจำตัวผู้เสียภาษี" placeholder="0105561234567" value={form.taxId} onChange={set('taxId')} error={errors.taxId} />
            <TextField
              label="ผู้ติดต่อ"
              required
              placeholder="คุณสมหญิง ปทุมมา"
              value={form.contactPerson}
              onChange={set('contactPerson')}
              error={errors.contactPerson}
              containerClassName="sm:col-span-2"
            />
          </>
        ) : (
          <>
            <TextField label="คำนำหน้า" placeholder="นาย / นาง / นางสาว" value={form.title} onChange={set('title')} />
            <TextField label="เลขบัตรประชาชน" placeholder="3101201234567" value={form.taxId} onChange={set('taxId')} error={errors.taxId} />
            <TextField label="ชื่อ" required placeholder="วิภา" value={form.firstName} onChange={set('firstName')} error={errors.firstName} />
            <TextField label="นามสกุล" required placeholder="คลองจั่น" value={form.lastName} onChange={set('lastName')} error={errors.lastName} />
          </>
        )}
      </FormSection>

      <FormSection title="ช่องทางติดต่อ">
        <TextField label="โทรศัพท์" required placeholder="02-731-5588" value={form.phone} onChange={set('phone')} error={errors.phone} />
        <TextField label="อีเมล" type="email" placeholder="contact@supplier.co.th" value={form.email} onChange={set('email')} />
        <TextArea
          label={isCompany ? 'ที่อยู่สำนักงาน / ตามทะเบียน' : 'ที่อยู่ตามบัตรประชาชน / ที่พัก'}
          required
          placeholder="99/1 ถนนนวมินทร์ แขวงคลองจั่น เขตบางกะปิ กรุงเทพมหานคร 10240"
          value={form.address}
          onChange={set('address')}
          error={errors.address}
          containerClassName="sm:col-span-2"
        />
      </FormSection>
    </Modal>
  )
}
