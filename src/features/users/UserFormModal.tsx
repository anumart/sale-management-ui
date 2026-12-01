import { useEffect, useState } from 'react'
import { IconUsers } from '@/components/icons'
import { Alert, Button, focusFirstInvalid, FormStatus, guardDiscard, Modal, Select, TextField } from '@/components/ui'
import { toast } from '@/stores/toastStore'
import { useUsersStore } from './store'
import { roles, type AppUser, type Role, type UserInput } from './types'
import { normalizePhone, roleLabel } from './utils'

export interface UserFormModalProps {
  open: boolean
  onClose: () => void
  /** Editing this user; omit to add one */
  user?: AppUser
  /** A new account's temporary password, to be shown once */
  onCreated: (name: string, password: string) => void
}

const emptyForm = { firstName: '', lastName: '', phone: '', email: '', role: '' as Role | '' }
type Key = keyof typeof emptyForm
const keys = Object.keys(emptyForm) as Key[]

export function UserFormModal({ open, onClose, user, onCreated }: UserFormModalProps) {
  const users = useUsersStore((s) => s.users)
  const createUser = useUsersStore((s) => s.createUser)
  const updateUser = useUsersStore((s) => s.updateUser)
  const [form, setForm] = useState(emptyForm)
  const [initial, setInitial] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [failure, setFailure] = useState('')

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

  const handleSave = () => {
    const phone = normalizePhone(form.phone)
    const next: typeof errors = {}
    if (!form.firstName.trim()) next.firstName = 'กรุณากรอกชื่อ'
    if (!form.lastName.trim()) next.lastName = 'กรุณากรอกนามสกุล'
    if (!phone) next.phone = 'ตัวเลข 10 หลัก ขึ้นต้นด้วย 0'
    else if (users.some((u) => u.id !== user?.id && u.phone === phone)) next.phone = 'เบอร์โทรนี้ถูกใช้แล้ว'
    if (!form.role) next.role = 'กรุณาเลือก role'
    setErrors(next)
    if (Object.keys(next).length > 0) return focusFirstInvalid()

    const input: UserInput = { ...form, email: form.email || null, role: form.role as Role }
    if (user) {
      const res = updateUser(user.id, input)
      if (!res.ok) return setFailure(res.message)
      toast.success('บันทึกข้อมูลผู้ใช้แล้ว')
      onClose()
    } else {
      const res = createUser(input)
      if (!res.ok) return setFailure(res.message)
      onClose()
      onCreated(`${form.firstName} ${form.lastName}`, res.password)
    }
  }

  return (
    <Modal
      open={open}
      onClose={requestClose}
      title={user ? 'แก้ไขผู้ใช้' : 'เพิ่มผู้ใช้'}
      description={user ? 'เปลี่ยน role แล้วผู้ใช้ต้องเข้าสู่ระบบใหม่' : 'ระบบจะออกรหัสชั่วคราวให้ และบังคับเปลี่ยนเมื่อเข้าใช้ครั้งแรก'}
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
      {failure && <Alert tone="danger" title={failure} className="mb-4" />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="ชื่อ" required value={form.firstName} onChange={(e) => set('firstName')(e.target.value)} error={errors.firstName} />
        <TextField label="นามสกุล" required value={form.lastName} onChange={(e) => set('lastName')(e.target.value)} error={errors.lastName} />
        <TextField label="เบอร์โทร" required type="tel" hint="ใช้เข้าสู่ระบบ" value={form.phone} onChange={(e) => set('phone')(e.target.value)} error={errors.phone} />
        <TextField label="อีเมล" type="email" value={form.email} onChange={(e) => set('email')(e.target.value)} />
        <Select label="Role" required placeholder="เลือก role" value={form.role} onChange={set('role')} options={roles.map((r) => ({ value: r, label: roleLabel[r] }))} error={errors.role} containerClassName="sm:col-span-2" />
      </div>
    </Modal>
  )
}
