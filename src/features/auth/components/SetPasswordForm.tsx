import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { IconLock } from '@/components/icons'
import { Alert, Button, TextField } from '@/components/ui'
import { MIN_PASSWORD } from '@/features/users/utils'
import { toApiError } from '@/lib/http'
import { authApi } from '../api'

/** Forced first step after signing in with a temporary password */
export function SetPasswordForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const change = useMutation({ mutationFn: authApi.changePassword, onSuccess: onDone })

  const passwordError = submitted && password.length < MIN_PASSWORD ? `อย่างน้อย ${MIN_PASSWORD} ตัวอักษร` : undefined
  const repeatError = submitted && repeat !== password ? 'รหัสผ่านไม่ตรงกัน' : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (change.isPending) return
    setSubmitted(true)
    if (password.length >= MIN_PASSWORD && repeat === password) change.mutate({ newPassword: password })
  }

  return (
    <form onSubmit={submit} noValidate className="relative flex w-full max-w-130 flex-col gap-4 sm:gap-4.5 split:max-w-115">
      <header>
        <h1 className="text-[1.75rem] leading-snug font-extrabold text-primary">ตั้งรหัสผ่านใหม่</h1>
        <p className="text-[0.9375rem] text-muted">คุณเข้าสู่ระบบด้วยรหัสชั่วคราว ต้องตั้งรหัสใหม่ก่อนใช้งาน</p>
      </header>
      {change.isError && <Alert tone="danger" title={toApiError(change.error).message} />}
      <TextField label="รหัสผ่านใหม่" type="password" autoComplete="new-password" prefix={<IconLock />} className="h-13 pl-12" hint={`อย่างน้อย ${MIN_PASSWORD} ตัวอักษร`} value={password} error={passwordError} onChange={(e) => setPassword(e.target.value)} />
      <TextField label="ยืนยันรหัสผ่านใหม่" type="password" autoComplete="new-password" prefix={<IconLock />} className="h-13 pl-12" value={repeat} error={repeatError} onChange={(e) => setRepeat(e.target.value)} />
      <Button type="submit" variant="cta" tone="theme" wide loading={change.isPending}>
        บันทึกและเข้าใช้งาน
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        กลับไปหน้าเข้าสู่ระบบ
      </Button>
    </form>
  )
}
