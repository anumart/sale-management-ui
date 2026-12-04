import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ChangeEvent } from 'react'
import { IconMapPin } from '@/components/icons'
import { Alert, Button, focusFirstInvalid, FormSection, FormStatus, guardDiscard, Modal, TextArea, TextField } from '@/components/ui'
import { toCatalogFormError } from '@/features/catalog/utils'
import { toast } from '@/stores/toastStore'
import { supplierKeys, useCreateSupplierRoute, useUpdateSupplierRoute } from './api'
import type { RouteInput } from './mappers'
import type { SupplierRoute } from './types'
import { isValidLatitude, isValidLongitude } from './utils'

export interface AddSupplierRouteModalProps {
  open: boolean
  onClose: () => void
  supplierId: string
  /** Editing this pickup point; omit to add a new one */
  route?: SupplierRoute
}

const emptyForm = {
  routeCode: '',
  routeName: '',
  addressLine: '',
  subdistrict: '',
  district: '',
  province: '',
  postalCode: '',
  latitude: '',
  longitude: '',
  mapUrl: '',
  directions: '',
  contactPerson: '',
  phone: '',
  operatingHours: '',
}

const formKeySet = new Set<string>(Object.keys(emptyForm))

function toForm(r?: SupplierRoute): typeof emptyForm {
  const form = { ...emptyForm }
  if (r) for (const key of Object.keys(emptyForm) as (keyof typeof emptyForm)[]) form[key] = String(r[key] ?? '')
  return form
}

export function AddSupplierRouteModal({ open, onClose, supplierId, route: editing }: AddSupplierRouteModalProps) {
  const queryClient = useQueryClient()
  const createRoute = useCreateSupplierRoute()
  const updateRoute = useUpdateSupplierRoute()
  const saving = createRoute.isPending || updateRoute.isPending
  const [failure, setFailure] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [initial, setInitial] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<keyof typeof emptyForm, string>>>({})

  const set = (key: keyof typeof emptyForm) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((errs) => ({ ...errs, [key]: undefined }))
  }
  const dirty = (Object.keys(emptyForm) as (keyof typeof emptyForm)[]).some((key) => form[key] !== initial[key])

  useEffect(() => {
    if (!open) return
    const next = toForm(editing)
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
    // Required: RouteRequest.routeCode has no server-generated default yet (ใบงาน C2 Q1); uniqueness is the API's 409
    if (!form.routeCode.trim()) nextErrors.routeCode = 'กรุณากรอกรหัสจุดรับสินค้า (Pickup point code is required)'
    if (!form.routeName.trim()) nextErrors.routeName = 'กรุณากรอกชื่อจุดรับสินค้า/สวน'
    if (!form.addressLine.trim()) nextErrors.addressLine = 'กรุณากรอกเลขที่/ถนน'
    if (!form.subdistrict.trim()) nextErrors.subdistrict = 'กรุณากรอกตำบล/แขวง'
    if (!form.district.trim()) nextErrors.district = 'กรุณากรอกอำเภอ/เขต'
    if (!form.province.trim()) nextErrors.province = 'กรุณากรอกจังหวัด'
    if (!/^\d{5}$/.test(form.postalCode.trim())) nextErrors.postalCode = 'รหัสไปรษณีย์ 5 หลัก'
    const lat = form.latitude.trim()
    const lng = form.longitude.trim()
    if (lat || lng) {
      if (!lat || !isValidLatitude(Number(lat))) nextErrors.latitude = 'ละติจูด -90 ถึง 90'
      if (!lng || !isValidLongitude(Number(lng))) nextErrors.longitude = 'ลองจิจูด -180 ถึง 180'
    }
    if (form.mapUrl.trim() && !/^https?:\/\//i.test(form.mapUrl.trim())) nextErrors.mapUrl = 'ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://'
    if (!form.contactPerson.trim()) nextErrors.contactPerson = 'กรุณากรอกผู้ติดต่อ'
    if (!form.phone.trim()) nextErrors.phone = 'กรุณากรอกเบอร์โทรศัพท์'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return focusFirstInvalid()

    // Address parts only: the API composes the full address (ใบงาน C2 ข้อ 4); the supplier never changes (Q10 ค)
    const input: RouteInput = {
      supplierId: editing?.supplierId ?? supplierId,
      routeCode: form.routeCode.trim(),
      routeName: form.routeName.trim(),
      addressLine: form.addressLine.trim(),
      subdistrict: form.subdistrict.trim(),
      district: form.district.trim(),
      province: form.province.trim(),
      postalCode: form.postalCode.trim(),
      latitude: lat ? Number(lat) : undefined,
      longitude: lng ? Number(lng) : undefined,
      mapUrl: form.mapUrl.trim() || undefined,
      directions: form.directions.trim() || undefined,
      contactPerson: form.contactPerson.trim(),
      phone: form.phone.trim(),
      operatingHours: form.operatingHours.trim() || undefined,
      isActive: editing?.isActive ?? true,
    }
    try {
      if (editing) await updateRoute.mutateAsync({ id: editing.id, input })
      else await createRoute.mutateAsync(input)
      toast.success(editing ? `บันทึกจุดรับสินค้า "${input.routeName}" แล้ว` : `เพิ่มจุดรับสินค้า "${input.routeName}" แล้ว`)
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
      title={editing ? 'แก้ไขจุดรับสินค้า' : 'เพิ่มจุดรับสินค้า'}
      description="ลงทะเบียนสวน/คลังที่เป็นจุดรับสินค้าใหม่ของซัพพลายเออร์รายนี้"
      icon={<IconMapPin />}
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
      <FormSection title="จุดรับสินค้า">
        <TextField
          label="ชื่อจุดรับสินค้า / สวน"
          required
          placeholder="สวนดอกกุหลาบแม่ริม"
          value={form.routeName}
          onChange={set('routeName')}
          error={errors.routeName}
          containerClassName="sm:col-span-2"
        />
        <TextField label="รหัสจุดรับสินค้า" required placeholder="SR-001 (ห้ามซ้ำ · Unique code)" value={form.routeCode} onChange={set('routeCode')} error={errors.routeCode} />
        <TextField label="เวลาทำการ" placeholder="06:00–10:00 น. ทุกวัน" value={form.operatingHours} onChange={set('operatingHours')} />
      </FormSection>

      <FormSection title="ผู้ติดต่อ">
        <TextField label="ผู้ติดต่อ" required placeholder="คุณสมหญิง ปทุมมา" value={form.contactPerson} onChange={set('contactPerson')} error={errors.contactPerson} />
        <TextField label="โทรศัพท์" required placeholder="053-201-4477" value={form.phone} onChange={set('phone')} error={errors.phone} />
      </FormSection>

      <FormSection title="ที่อยู่">
        <TextField
          label="เลขที่ / หมู่ / ถนน"
          required
          placeholder="45/2 หมู่ 3"
          value={form.addressLine}
          onChange={set('addressLine')}
          error={errors.addressLine}
          containerClassName="sm:col-span-2"
        />
        <TextField label="ตำบล / แขวง" required placeholder="แม่แรม" value={form.subdistrict} onChange={set('subdistrict')} error={errors.subdistrict} />
        <TextField label="อำเภอ / เขต" required placeholder="แม่ริม" value={form.district} onChange={set('district')} error={errors.district} />
        <TextField label="จังหวัด" required placeholder="เชียงใหม่" value={form.province} onChange={set('province')} error={errors.province} />
        <TextField label="รหัสไปรษณีย์" required placeholder="50180" value={form.postalCode} onChange={set('postalCode')} error={errors.postalCode} />
      </FormSection>

      <FormSection title="แผนที่และการเดินทาง">
        <TextField label="ละติจูด (Latitude)" inputMode="decimal" placeholder="18.9055" value={form.latitude} onChange={set('latitude')} error={errors.latitude} />
        <TextField label="ลองจิจูด (Longitude)" inputMode="decimal" placeholder="98.9420" value={form.longitude} onChange={set('longitude')} error={errors.longitude} />
        <TextField
          label="ลิงก์ Google Maps"
          placeholder="https://maps.app.goo.gl/..."
          value={form.mapUrl}
          onChange={set('mapUrl')}
          error={errors.mapUrl}
          containerClassName="sm:col-span-2"
        />
        <TextArea
          label="จุดสังเกต / วิธีเข้าสวน"
          placeholder="ทางเข้าอยู่ก่อนถึงตลาด ป้ายสีเขียว"
          value={form.directions}
          onChange={set('directions')}
          containerClassName="sm:col-span-2"
        />
      </FormSection>
    </Modal>
  )
}
