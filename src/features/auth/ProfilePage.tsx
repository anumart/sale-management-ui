import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Topbar } from '@/components/layout/Topbar'
import { Alert, Button, Card, CardHeader, StatusPill, TextField } from '@/components/ui'
import { useLineConfigStore } from '@/features/line/configStore'
import { useUsersStore } from '@/features/users/store'
import { formatPhone, fullName, lineStatusLabel, lineStatusTone, MIN_PASSWORD, roleLabel } from '@/features/users/utils'
import { formatDateTime } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { authApi, useMe } from './api'

function PasswordCard() {
  const [form, setForm] = useState({ current: '', next: '', repeat: '' })
  const [submitted, setSubmitted] = useState(false)
  const change = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => {
      setForm({ current: '', next: '', repeat: '' })
      setSubmitted(false)
      toast.success('เปลี่ยนรหัสผ่านแล้ว')
    },
  })
  const errors = {
    current: submitted && !form.current ? 'กรุณากรอกรหัสปัจจุบัน' : undefined,
    next: submitted && form.next.length < MIN_PASSWORD ? `อย่างน้อย ${MIN_PASSWORD} ตัวอักษร` : undefined,
    repeat: submitted && form.repeat !== form.next ? 'รหัสผ่านไม่ตรงกัน' : undefined,
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (form.current && form.next.length >= MIN_PASSWORD && form.repeat === form.next) change.mutate({ currentPassword: form.current, newPassword: form.next })
  }

  const field = (key: keyof typeof form, label: string, autoComplete: string) => (
    <TextField
      label={label}
      type="password"
      autoComplete={autoComplete}
      value={form[key]}
      error={errors[key]}
      onChange={(e) => {
        setForm((f) => ({ ...f, [key]: e.target.value }))
        change.reset()
      }}
    />
  )

  return (
    <Card inset>
      <CardHeader title="เปลี่ยนรหัสผ่าน" subtitle={`อย่างน้อย ${MIN_PASSWORD} ตัวอักษร`} />
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {change.isError && <Alert tone="danger" title={toApiError(change.error).message} />}
        {field('current', 'รหัสปัจจุบัน', 'current-password')}
        {field('next', 'รหัสใหม่', 'new-password')}
        {field('repeat', 'ยืนยันรหัสใหม่', 'new-password')}
        <Button type="submit" className="self-end" loading={change.isPending}>
          เปลี่ยนรหัสผ่าน
        </Button>
      </form>
    </Card>
  )
}

/** Every user's own page: who they are, their password and their LINE link */
export function ProfilePage() {
  const { data: me } = useMe()
  const mockUser = useUsersStore((s) => s.users.find((u) => u.id === me?.id))
  const { linkLine, unlinkLine } = useUsersStore.getState()
  const basicId = useLineConfigStore((s) => s.config.basicId)

  const link = async () => {
    const ok = await confirm({ title: 'เชื่อมต่อ LINE?', message: 'ระบบจริงจะพาไปยืนยันที่ LINE Login ตอนนี้เป็นการจำลอง', confirmLabel: 'เชื่อมต่อ', tone: 'primary' })
    if (!ok || !mockUser) return
    linkLine(mockUser.id)
    toast.success('เชื่อมต่อ LINE แล้ว')
  }

  const unlink = async () => {
    const ok = await confirm({ title: 'ยกเลิกการเชื่อม LINE?', message: 'คุณจะได้รับแจ้งเตือนในระบบเท่านั้น', confirmLabel: 'ยกเลิกการเชื่อม', tone: 'danger' })
    if (!ok || !mockUser) return
    unlinkLine(mockUser.id)
    toast.success('ยกเลิกการเชื่อม LINE แล้ว')
  }

  if (!me) return <Topbar title="โปรไฟล์ของฉัน" />

  const details = [
    ['ชื่อ-นามสกุล', fullName(me)],
    ['เบอร์โทร', formatPhone(me.phone)],
    ['Role', roleLabel[me.role]],
  ]

  const lineStatus = mockUser ? mockUser.lineStatus : 'unlinked'
  const linePillText = mockUser ? lineStatusLabel[mockUser.lineStatus] : 'ยังไม่เชื่อมต่อ'

  return (
    <>
      <Topbar title="โปรไฟล์ของฉัน" subtitle="ข้อมูลบัญชี รหัสผ่าน และการเชื่อม LINE" />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <Card inset>
            <CardHeader title="ข้อมูลของฉัน" subtitle="แก้ไขได้โดยผู้ดูแลระบบ" />
            <dl>
              {details.map(([label, value]) => (
                <div key={label} className="border-t border-line py-3 first:border-t-0">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card inset>
            <CardHeader title="LINE" subtitle="ใช้รับแจ้งเตือน ไม่ใช้เข้าสู่ระบบ" action={<StatusPill tone={lineStatusTone[lineStatus]}>{linePillText}</StatusPill>} />
            {!mockUser ? (
              <div className="flex flex-col items-start gap-2">
                <Button variant="success" disabled>
                  เชื่อมต่อ LINE
                </Button>
                <p className="text-sm text-muted">การเชื่อมต่อ LINE ยังไม่เปิดใช้งานสำหรับบัญชีนี้</p>
              </div>
            ) : mockUser.lineStatus === 'unlinked' ? (
              <Button variant="success" onClick={link}>
                เชื่อมต่อ LINE
              </Button>
            ) : (
              <>
                <p className="mb-3">
                  เชื่อมกับ <strong>{mockUser.lineDisplayName}</strong>
                  {mockUser.lineLinkedAt && <span className="text-muted"> ตั้งแต่ {formatDateTime(mockUser.lineLinkedAt)}</span>}
                </p>
                {mockUser.lineStatus === 'blocked' && <Alert tone="warning" title="คุณบล็อก LINE OA อยู่ เพิ่มเพื่อนอีกครั้งเพื่อรับแจ้งเตือน" className="mb-3" />}
                <Button variant="danger" outlined onClick={unlink}>
                  ยกเลิกการเชื่อม
                </Button>
              </>
            )}
            <p className="mt-4 text-sm text-muted">
              เพิ่มเพื่อน LINE OA:{' '}
              <a href={`https://line.me/R/ti/p/${encodeURIComponent(basicId)}`} target="_blank" rel="noreferrer" className="font-semibold text-theme-fg hover:underline">
                {basicId}
              </a>
            </p>
          </Card>
        </div>
        <PasswordCard />
      </div>
    </>
  )
}
