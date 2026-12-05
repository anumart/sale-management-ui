import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { IconUsers } from '@/components/icons'
import { Alert, Button, focusFirstInvalid, FormStatus, guardDiscard, Select, Sheet, TextField } from '@/components/ui'
import { toApiError } from '@/lib/http'
import { toast } from '@/stores/toastStore'
import { useCreateUser, useUpdateUser, userKeys } from './api'
import { roles, type Role, type UserInput, type UserRecord } from './types'
import { fullName, normalizePhone, roleLabel } from './utils'

export interface UserFormModalProps {
  open: boolean
  onClose: () => void
  /** Editing this user; omit to add one */
  user?: UserRecord
  /** A new account's temporary password, to be shown once */
  onCreated: (name: string, password: string) => void
}

const emptyForm = { firstName: '', lastName: '', phone: '', email: '', role: '' as Role | '' }
type Key = keyof typeof emptyForm
const keys = Object.keys(emptyForm) as Key[]
const formKeySet = new Set<string>(keys)

export function UserFormModal({ open, onClose, user, onCreated }: UserFormModalProps) {
  const queryClient = useQueryClient()
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const [form, setForm] = useState(emptyForm)
  const [initial, setInitial] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [failure, setFailure] = useState('')

  const saving = createUser.isPending || updateUser.isPending

  useEffect(() => {
    if (!open) return
    const next = user ? { firstName: user.firstName, lastName: user.lastName, phone: user.phone, email: user.email ?? '', role: user.role } : emptyForm
    setForm(next)
    setInitial(next)
    setErrors({})
    setFailure('')
    // `user` is a new object after every save; reset only when the dialog opens or switches account
  }, [open, user?.id])

  const set = (key: Key) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
    setFailure('')
  }
  const requestClose = guardDiscard(keys.some((k) => form[k] !== initial[k]), onClose)

  const handleSave = async () => {
    if (saving) return
    const phone = normalizePhone(form.phone)
    const next: typeof errors = {}
    if (!form.firstName.trim()) next.firstName = 'กรุณากรอกชื่อ'
    if (!form.lastName.trim()) next.lastName = 'กรุณากรอกนามสกุล'
    if (!phone) next.phone = 'ตัวเลข 10 หลัก ขึ้นต้นด้วย 0'
    if (!form.role) next.role = 'กรุณาเลือก role'
    setErrors(next)
    if (Object.keys(next).length > 0) return focusFirstInvalid()

    const input: UserInput = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      phone: phone!,
      email: form.email.trim() || null,
      role: form.role as Role,
    }

    try {
      if (user) {
        await updateUser.mutateAsync({ id: user.id, input })
        toast.success('บันทึกข้อมูลผู้ใช้แล้ว')
        onClose()
      } else {
        const res = await createUser.mutateAsync(input)
        onClose()
        onCreated(fullName(res.user), res.temporaryPassword)
      }
    } catch (err) {
      const apiErr = toApiError(err)
      const mapped: Partial<Record<Key, string>> = {}
      let hasFieldError = false
      for (const [field, msg] of Object.entries(apiErr.fieldErrors)) {
        if (formKeySet.has(field)) {
          mapped[field as Key] = msg
          hasFieldError = true
        }
      }
      if (hasFieldError) {
        setErrors(mapped)
        focusFirstInvalid()
      }
      if (!hasFieldError || apiErr.status === 409) {
        setFailure(apiErr.message)
      }
      if (apiErr.status === 409) {
        void queryClient.invalidateQueries({ queryKey: userKeys.all })
      }
    }
  }

  return (
    <Sheet
      open={open}
      onClose={requestClose}
      side="right"
      title={
        <span className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-fg [&>svg]:size-5">
            <IconUsers />
          </span>
          {user ? 'แก้ไขผู้ใช้' : 'เพิ่มผู้ใช้'}
        </span>
      }
      description={user ? 'เปลี่ยน role แล้วผู้ใช้ต้องเข้าสู่ระบบใหม่' : 'ระบบจะออกรหัสชั่วคราวให้ และบังคับเปลี่ยนเมื่อเข้าใช้ครั้งแรก'}
      footer={
        // Sheet's footer row doesn't wrap; FormStatus lines need their own full-width rows above the buttons
        <div className="flex w-full flex-wrap items-center justify-end gap-3">
          <FormStatus errorCount={Object.values(errors).filter(Boolean).length} showRequiredNote={false} />
          <Button variant="soft" onClick={requestClose} disabled={saving}>
            ยกเลิก
          </Button>
          <Button onClick={() => void handleSave()} loading={saving}>
            บันทึก
          </Button>
        </div>
      }
    >
      {failure && <Alert tone="danger" title={failure} className="mb-4" />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="ชื่อ" required value={form.firstName} onChange={(e) => set('firstName')(e.target.value)} error={errors.firstName} />
        <TextField label="นามสกุล" required value={form.lastName} onChange={(e) => set('lastName')(e.target.value)} error={errors.lastName} />
        <TextField label="เบอร์โทร" required type="tel" hint="ใช้เข้าสู่ระบบ" value={form.phone} onChange={(e) => set('phone')(e.target.value)} error={errors.phone} />
        <TextField label="อีเมล" type="email" value={form.email} onChange={(e) => set('email')(e.target.value)} error={errors.email} />
        <Select label="Role" required placeholder="เลือก role" value={form.role} onChange={set('role')} options={roles.map((r) => ({ value: r, label: roleLabel[r] }))} error={errors.role} containerClassName="sm:col-span-2" />
      </div>
    </Sheet>
  )
}
