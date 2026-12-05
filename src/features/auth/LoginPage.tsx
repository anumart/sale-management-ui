import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent } from 'react'
import { IconEye, IconEyeOff, IconLock, IconPhone } from '@/components/icons'
import { Alert, Button, Checkbox, TextField } from '@/components/ui'
import { toApiError } from '@/lib/http'
import { session } from '@/lib/session'
import { toast } from '@/stores/toastStore'
import { authApi } from './api'
import { LoginHero } from './components/LoginHero'
import { SetPasswordForm } from './components/SetPasswordForm'

/** Only paths of this app are followed after login, never another site */
const safeTarget = (path?: string) => (path && /^\/(?![/\\])/.test(path) && !path.startsWith('/login') ? path : '/')

const inputClass = 'h-13 pl-12 sm:h-14.5'
const linkClass = 'min-h-11 cursor-pointer text-control font-medium text-theme-fg hover:underline'

/** mode develop: prefill default account (0810000000 / DevAdmin!2026) ให้ทดสอบได้ทันที — production build ไม่มีค่านี้ */
const devDefaults = import.meta.env.DEV
  ? { phone: '0810000000', password: 'DevAdmin!2026' }
  : { phone: '', password: '' }

export function LoginPage({ redirectTo, forcePassword = false }: { redirectTo?: string; forcePassword?: boolean }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [phone, setPhone] = useState(devDefaults.phone)
  const [password, setPassword] = useState(devDefaults.password)
  const [shown, setShown] = useState(false)
  const [remember, setRemember] = useState(true)
  const [submitted, setSubmitted] = useState(false)
  const [mustChange, setMustChange] = useState(forcePassword)

  const login = useMutation({ mutationFn: authApi.login })

  const tokens = login.data
  useEffect(() => {
    if (!tokens) return
    session.start(tokens, remember)
    queryClient.clear()
    if (tokens.mustChangePassword) setMustChange(true)
    else {
      setPassword('')
      router.history.replace(safeTarget(redirectTo))
    }
  }, [tokens, remember, redirectTo, router, queryClient])

  const phoneError = submitted && !phone.trim() ? 'กรุณากรอกเบอร์โทร' : undefined
  const passwordError = submitted && !password ? 'กรุณากรอกรหัสผ่าน' : undefined

  // ระหว่าง process login ยังไม่จบ → บล็อกทุก control ในฟอร์ม ป้องกันการกดซ้ำ (submit ก็ถูก disable ผ่าน loading)
  const busy = login.isPending || login.isSuccess

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setSubmitted(true)
    if (phone.trim() && password) login.mutate({ phone: phone.trim(), password })
  }

  const finishPassword = () => {
    setPassword('')
    queryClient.clear()
    router.history.replace(safeTarget(redirectTo))
  }
  const abandonPassword = () => {
    session.clear()
    queryClient.clear()
    login.reset()
    setPassword('')
    setMustChange(false)
  }

  const forgot = () => toast.info('ติดต่อผู้ดูแลระบบเพื่อรีเซ็ตรหัสผ่าน')

  return (
    <div className="flex min-h-dvh flex-col bg-surface split:flex-row">
      <LoginHero />

      {/* On phones the form is a sheet that overlaps the artwork */}
      <main className="relative -mt-6 flex flex-1 justify-center overflow-hidden rounded-t-[2rem] bg-surface px-6 pt-7 pb-6 sm:mt-0 sm:items-center sm:rounded-none sm:px-10 sm:pb-12 split:min-w-0 split:py-14">
        <span aria-hidden="true" className="absolute -top-55 -right-48 hidden size-110 rounded-full bg-theme/8 split:block" />
        <span aria-hidden="true" className="absolute -top-72 -right-65 hidden size-145 rounded-full border border-line split:block" />
        <span aria-hidden="true" className="absolute -right-38 -bottom-62 hidden size-100 rounded-full bg-theme/6 sm:block split:right-auto split:-bottom-65 split:-left-20" />

        {mustChange ? (
          <SetPasswordForm currentPassword={tokens?.mustChangePassword ? password : undefined} onDone={finishPassword} onCancel={abandonPassword} />
        ) : (
        <form onSubmit={submit} noValidate className="relative flex w-full max-w-130 flex-col gap-4 sm:gap-4.5 split:max-w-115 split:gap-5.5">
          <header className="flex flex-col gap-1 split:mb-2.5">
            <span className="hidden text-[0.9375rem] font-semibold text-muted sm:block">ยินดีต้อนรับสู่</span>
            <h1 className="text-[1.75rem] leading-snug font-extrabold text-primary sm:text-[2.5rem] sm:leading-tight split:text-[3rem]">
              <span className="sm:hidden">เข้าสู่ระบบ</span>
              <span className="hidden sm:inline">
                Bangkok <span className="text-brand">Flower</span>
              </span>
            </h1>
            <p className="text-[0.9375rem] text-muted sm:hidden">ยินดีต้อนรับสู่ Bangkok Flower</p>
            <p className="mt-2 hidden text-[1.0625rem] leading-relaxed text-muted split:block">
              เข้าสู่ระบบเพื่อจัดการงานขาย จัดซื้อ ผลิต และขนส่งของคุณ
            </p>
          </header>

          {login.isError && <Alert tone="danger" title={toApiError(login.error).message} />}

          <TextField
            label="เบอร์โทร"
            type="tel"
            name="phone"
            autoComplete="username"
            placeholder="081 234 5678"
            prefix={<IconPhone />}
            className={inputClass}
            value={phone}
            error={phoneError}
            disabled={busy}
            onChange={(e) => setPhone(e.target.value)}
          />

          <div className="relative">
            <TextField
              label="รหัสผ่าน"
              type={shown ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              placeholder="กรอกรหัสผ่าน"
              prefix={<IconLock />}
              className={inputClass}
              value={password}
              error={passwordError}
              disabled={busy}
              onChange={(e) => setPassword(e.target.value)}
              suffix={
                <button
                  type="button"
                  aria-label={shown ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  onClick={() => setShown(!shown)}
                  disabled={busy}
                  className="grid size-11 cursor-pointer place-items-center rounded-xl text-muted hover:bg-fill disabled:cursor-not-allowed disabled:opacity-45 [&>svg]:size-5"
                >
                  {shown ? <IconEyeOff /> : <IconEye />}
                </button>
              }
            />
            {/* Side by side, the link sits on the label's line */}
            <button
              type="button"
              onClick={forgot}
              disabled={busy}
              className={`${linkClass} absolute -top-3 right-0 hidden split:block disabled:cursor-not-allowed disabled:opacity-45`}
            >
              ลืมรหัสผ่าน?
            </button>
          </div>

          <div className="flex min-h-11 items-center justify-between gap-3">
            <Checkbox label="จดจำการเข้าสู่ระบบ" checked={remember} disabled={busy} onChange={(e) => setRemember(e.target.checked)} />
            <button
              type="button"
              onClick={forgot}
              disabled={busy}
              className={`${linkClass} split:hidden disabled:cursor-not-allowed disabled:opacity-45`}
            >
              ลืมรหัสผ่าน?
            </button>
          </div>

          <Button type="submit" variant="cta" tone="theme" wide loading={login.isPending || login.isSuccess}>
            เข้าสู่ระบบ
          </Button>

          <div className="flex flex-wrap items-center justify-center gap-x-1 text-sm text-muted split:flex-col split:gap-2">
            <p className="split:flex split:w-full split:items-center split:gap-4 split:before:h-px split:before:flex-1 split:before:bg-line split:after:h-px split:after:flex-1 split:after:bg-line">
              ต้องการความช่วยเหลือ?
            </p>
            <p>
              ติดต่อ<b className="font-semibold text-ink-2">ผู้ดูแลระบบของคุณ</b>
            </p>
          </div>
        </form>
        )}
      </main>
    </div>
  )
}
