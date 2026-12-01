import { useEffect, useState, type ChangeEvent } from 'react'
import { IconUsers } from '@/components/icons'
import { Button, focusFirstInvalid, FormSection, FormStatus, guardDiscard, Modal, SegmentedControl, TextArea, TextField } from '@/components/ui'
import { toast } from '@/stores/toastStore'
import { useSalesStore } from './store'
import type { Customer, CustomerType } from './types'
import { customerTypeLabel } from './utils'

export interface CustomerFormModalProps {
  open: boolean
  onClose: () => void
  /** Editing this customer; omit to add a new one */
  customer?: Customer
}

const emptyForm = { code: '', name: '', contactPerson: '', phone: '', email: '', address: '', chain: '', gpPercent: '', country: '', nameEn: '', addressEn: '' }
type Key = keyof typeof emptyForm
const keys = Object.keys(emptyForm) as Key[]

function toForm(c?: Customer): typeof emptyForm {
  const form = { ...emptyForm }
  if (c) for (const key of keys) form[key] = String(c[key] ?? '')
  return form
}

export function CustomerFormModal({ open, onClose, customer }: CustomerFormModalProps) {
  const customers = useSalesStore((s) => s.customers)
  const saveCustomer = useSalesStore((s) => s.saveCustomer)
  const [type, setType] = useState<CustomerType>('direct')
  const [form, setForm] = useState(emptyForm)
  const [initial, setInitial] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})

  useEffect(() => {
    if (!open) return
    const next = toForm(customer)
    setType(customer?.type ?? 'direct')
    setForm(next)
    setInitial(next)
    setErrors({})
  }, [open, customer])

  const set = (key: Key) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((errs) => ({ ...errs, [key]: undefined }))
  }
  const consignment = type === 'consignment'
  const requestClose = guardDiscard(keys.some((k) => form[k] !== initial[k]), onClose)

  const handleSave = () => {
    const value = (k: Key) => form[k].trim()
    const next: typeof errors = {}
    if (!value('code')) next.code = 'กรุณากรอกรหัสลูกค้า'
    else if (customers.some((c) => c.id !== customer?.id && c.code.toLowerCase() === value('code').toLowerCase())) next.code = 'รหัสนี้ถูกใช้แล้ว'
    if (!value('name')) next.name = 'กรุณากรอกชื่อลูกค้า'
    if (!value('contactPerson')) next.contactPerson = 'กรุณากรอกผู้ติดต่อ'
    if (!value('phone')) next.phone = 'กรุณากรอกเบอร์โทรศัพท์'
    if (!value('address')) next.address = 'กรุณากรอกที่อยู่'
    const gp = Number(value('gpPercent'))
    if (consignment && (!value('gpPercent') || !(gp >= 0 && gp < 100))) next.gpPercent = 'กรอก 0–99'
    if (!consignment && value('country')) {
      if (!value('nameEn')) next.nameEn = 'ลูกค้าส่งออกต้องมีชื่อภาษาอังกฤษ'
      if (!value('addressEn')) next.addressEn = 'ลูกค้าส่งออกต้องมีที่อยู่ภาษาอังกฤษ'
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return focusFirstInvalid()

    const exportCustomer = !consignment && !!value('country')
    saveCustomer({
      id: customer?.id ?? `cus-${Date.now()}`,
      code: value('code'),
      name: value('name'),
      type,
      contactPerson: value('contactPerson'),
      phone: value('phone'),
      email: value('email'),
      address: value('address'),
      isActive: customer?.isActive ?? true,
      importProfile: customer?.importProfile ?? null,
      chain: consignment ? value('chain') || 'ร้านอิสระ' : null,
      gpPercent: consignment ? gp : null,
      country: exportCustomer ? value('country') : null,
      nameEn: exportCustomer ? value('nameEn') : null,
      addressEn: exportCustomer ? value('addressEn') : null,
    })
    toast.success(customer ? `บันทึก "${value('name')}" แล้ว` : `เพิ่มลูกค้า "${value('name')}" แล้ว`)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={requestClose}
      title={customer ? 'แก้ไขลูกค้า' : 'เพิ่มลูกค้า'}
      description={customer ? 'ประเภทลูกค้าเปลี่ยนไม่ได้' : 'ลูกค้าขายขาด หรือร้านฝากขาย'}
      icon={<IconUsers />}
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
      {!customer && (
        <SegmentedControl
          variant="light"
          aria-label="ประเภทลูกค้า"
          value={type}
          options={(['direct', 'consignment'] as const).map((value) => ({ value, label: customerTypeLabel[value] }))}
          onChange={(next) => {
            setType(next)
            setErrors({})
          }}
          className="max-sm:flex max-sm:*:h-11 max-sm:*:flex-1"
        />
      )}
      <FormSection title="ข้อมูลลูกค้า">
        <TextField label="รหัสลูกค้า" required value={form.code} onChange={set('code')} error={errors.code} />
        <TextField label="ชื่อลูกค้า" required value={form.name} onChange={set('name')} error={errors.name} />
        <TextField label="ผู้ติดต่อ" required value={form.contactPerson} onChange={set('contactPerson')} error={errors.contactPerson} />
        <TextField label="โทรศัพท์" required value={form.phone} onChange={set('phone')} error={errors.phone} />
        <TextField label="อีเมล" type="email" value={form.email} onChange={set('email')} containerClassName="sm:col-span-2" />
        <TextArea label={consignment ? 'ที่อยู่ร้าน' : 'ที่อยู่จัดส่ง'} required value={form.address} onChange={set('address')} error={errors.address} containerClassName="sm:col-span-2" />
      </FormSection>
      {consignment ? (
        <FormSection title="ฝากขาย">
          <TextField label="เครือร้านค้า" placeholder="เว้นว่าง = ร้านอิสระ" value={form.chain} onChange={set('chain')} />
          <TextField label="ส่วนแบ่งร้าน (GP %)" required type="number" min="0" value={form.gpPercent} onChange={set('gpPercent')} error={errors.gpPercent} />
        </FormSection>
      ) : (
        <FormSection title="ส่งออก (ลูกค้าในประเทศเว้นว่าง)">
          <TextField label="ประเทศ" placeholder="JP" value={form.country} onChange={set('country')} />
          <TextField label="ชื่อภาษาอังกฤษ" value={form.nameEn} onChange={set('nameEn')} error={errors.nameEn} />
          <TextArea label="ที่อยู่ภาษาอังกฤษ" value={form.addressEn} onChange={set('addressEn')} error={errors.addressEn} containerClassName="sm:col-span-2" />
        </FormSection>
      )}
    </Modal>
  )
}
