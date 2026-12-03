import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { IconLock } from '@/components/icons'
import { Alert, Button, TextField } from '@/components/ui'
import { MIN_PASSWORD } from '@/features/users/utils'
import { toApiError } from '@/lib/http'
import { authApi } from '../api'

export interface SetPasswordFormProps {
  /** Temporary password kept in LoginPage memory (D-06). When omitted (e.g. after reload), the form asks for it. */
  currentPassword?: string
  onDone: () => void
  onCancel: () => void
}

/** Forced first step after signing in with a temporary password (D-06) */
export function SetPasswordForm({ currentPassword, onDone, onCancel }: SetPasswordFormProps) {
  const [tempPassword, setTempPassword] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const change = useMutation({ mutationFn: authApi.changePassword, onSuccess: onDone })

  const needsTempPassword = !currentPassword
  const effectiveCurrent = currentPassword ?? tempPassword

  const currentError = submitted && needsTempPassword && !tempPassword ? 'กรุณากรอกรหัสชั่วคราว' : undefined
  const passwordError = submitted && password.length < MIN_PASSWORD ? `อย่างน้อย ${MIN_PASSWORD} ตัวอักษร` : undefined
  const repeatError = submitted && repeat !== password ? 'รหัสผ่านไม่ตรงกัน' : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (change.isPending) return
    setSubmitted(true)
    if (effectiveCurrent && password.length >= MIN_PASSWORD && repeat === password) {
      change.mutate({ currentPassword: effectiveCurrent, newPassword: password })
    }
  }

  return (
    <form onSubmit={submit} noValidate className="relative flex w-full max-w-130 flex-col gap-4 sm:gap-4.5 split:max-w-115">
      <header>
        <h1 className="text-[1.75rem] leading-snug font-extrabold text-primary">ตั้งรหัสผ่านใหม่</h1>
        <p className="text-[0.9375rem] text-muted">คุณเข้าสู่ระบบด้วยรหัสชั่วคราว ต้องตั้งรหัสใหม่ก่อนใช้งาน</p>
      </header>
      {change.isError && <Alert tone="danger" title={toApiError(change.error).message} />}
      {needsTempPassword && (
        <TextField
          label="รหัสชั่วคราว"
          type="password"
          autoComplete="current-password"
          prefix={<IconLock />}
          className="h-13 pl-12"
          value={tempPassword}
          error={currentError}
          onChange={(e) => {
            setTempPassword(e.target.value)
            change.reset()
          }}
        />
      )}
      <TextField
        label="รหัสผ่านใหม่"
        type="password"
        autoComplete="new-password"
        prefix={<IconLock />}
        className="h-13 pl-12"
        hint={`อย่างน้อย ${MIN_PASSWORD} ตัวอักษร`}
        value={password}
        error={passwordError}
        onChange={(e) => {
          setPassword(e.target.value)
          change.reset()
        }}
      />
      <TextField
        label="ยืนยันรหัสผ่านใหม่"
        type="password"
        autoComplete="new-password"
        prefix={<IconLock />}
        className="h-13 pl-12"
        value={repeat}
        error={repeatError}
        onChange={(e) => {
          setRepeat(e.target.value)
          change.reset()
        }}
      />
      <Button type="submit" variant="cta" tone="theme" wide loading={change.isPending}>
        บันทึกและเข้าใช้งาน
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        กลับไปหน้าเข้าสู่ระบบ
      </Button>
    </form>
  )
}
