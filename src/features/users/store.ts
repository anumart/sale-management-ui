import { create } from 'zustand'
import { diffChanges, logAudit } from '@/features/audit/store'
import { getCurrentMe } from '@/features/auth/api'
import { loadSaved, saveLocal } from '@/lib/localState'
import { session } from '@/lib/session'
import { findCachedUser } from './api'
import { initialUsers } from './mockData'
import type { AppUser, UserInput } from './types'
import { fullName, isLocked, MIN_PASSWORD, normalizePhone, roleLabel } from './utils'

const STORAGE_KEY = 'users'
const MAX_FAILED = 5
const LOCK_MINUTES = 15

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string }

interface UsersState {
  users: AppUser[]
  /** Sign-in rules of SPEC §3.6: one generic error, lock after 5 wrong passwords */
  authenticate: (phone: string, password: string) => Result<{ user: AppUser }>
  /** Returns the temporary password, shown to the admin once */
  createUser: (input: UserInput) => Result<{ password: string }>
  updateUser: (id: string, input: UserInput) => Result
  resetPassword: (id: string) => Result<{ password: string }>
  unlockUser: (id: string) => void
  setActive: (id: string, isActive: boolean) => Result
  linkLine: (id: string) => void
  unlinkLine: (id: string) => void
  /** `current` is not asked for when the user is forced to set a new password */
  changePassword: (id: string, next: string, current?: string) => Result
}

const temporaryPassword = () => `Tmp-${Math.random().toString(36).slice(2, 8)}`

const fieldLabels = { firstName: 'ชื่อ', lastName: 'นามสกุล', phone: 'เบอร์โทร', email: 'อีเมล', role: 'role' }

export const useUsersStore = create<UsersState>((set, get) => {
  const find = (id: string) => get().users.find((u) => u.id === id)
  const patch = (id: string, fields: Partial<AppUser>) => {
    const users = get().users.map((u) => (u.id === id ? { ...u, ...fields } : u))
    set({ users })
    saveLocal(STORAGE_KEY, users)
  }
  const log = (u: AppUser, action: Parameters<typeof logAudit>[0]['action'], summary: string, extra: Partial<Parameters<typeof logAudit>[0]> = {}) =>
    logAudit({ action, entityType: 'User', entityId: u.id, entityLabel: fullName(u), summary, ...extra })
  const otherActiveAdmin = (id: string) => get().users.some((u) => u.id !== id && u.role === 'admin' && u.isActive)

  /** Input checks shared by create and edit; returns the normalised input */
  const check = (input: UserInput, id?: string): Result<{ value: UserInput }> => {
    const phone = normalizePhone(input.phone)
    if (!input.firstName.trim() || !input.lastName.trim()) return { ok: false, message: 'กรุณากรอกชื่อและนามสกุล' }
    if (!phone) return { ok: false, message: 'เบอร์โทรต้องเป็นตัวเลข 10 หลัก ขึ้นต้นด้วย 0' }
    if (get().users.some((u) => u.id !== id && u.phone === phone)) return { ok: false, message: 'เบอร์โทรนี้ถูกใช้แล้ว' }
    return { ok: true, value: { ...input, firstName: input.firstName.trim(), lastName: input.lastName.trim(), email: input.email?.trim() || null, phone } }
  }

  return {
    // localStorage ที่เคยบันทึกไว้ (รอบก่อนหน้า) อาจยังไม่มี user ใหม่จาก initialUsers → เติมเฉพาะตัวที่ขาด
    users: (() => {
      const saved = loadSaved<AppUser[]>(STORAGE_KEY, initialUsers, Array.isArray)
      const missing = initialUsers.filter((u) => !saved.some((s) => s.id === u.id))
      return missing.length > 0 ? [...saved, ...missing] : saved
    })(),

    authenticate: (phone, password) => {
      const wrong = { ok: false as const, message: 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง' }
      const normalized = normalizePhone(phone)
      const user = get().users.find((u) => u.phone === normalized)
      if (!user) {
        logAudit({ action: 'login_failed', entityType: 'User', entityLabel: phone, summary: 'ไม่พบผู้ใช้', actor: null })
        return wrong
      }
      if (!user.isActive) return wrong
      if (isLocked(user)) return { ok: false, message: `บัญชีถูกล็อกชั่วคราว ลองใหม่ภายหลัง หรือติดต่อผู้ดูแลระบบ` }
      if (user.password !== password) {
        const failed = user.failedLoginCount + 1
        const lock = failed >= MAX_FAILED
        patch(user.id, { failedLoginCount: lock ? 0 : failed, lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null })
        log(user, 'login_failed', `รหัสผ่านไม่ถูกต้อง (ครั้งที่ ${failed})`, { actor: user })
        if (lock) log(user, 'account_locked', `ล็อกบัญชี ${LOCK_MINUTES} นาที`, { actor: user })
        return wrong
      }
      patch(user.id, { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date().toISOString() })
      log(user, 'login_success', 'เข้าสู่ระบบ', { actor: user })
      return { ok: true, user: find(user.id)! }
    },

    createUser: (input) => {
      const checked = check(input)
      if (!checked.ok) return checked
      const password = temporaryPassword()
      const user: AppUser = {
        id: `u-${Date.now()}`,
        ...checked.value,
        isActive: true,
        password,
        mustChangePassword: true,
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: null,
        lineStatus: 'unlinked',
        lineDisplayName: null,
        lineLinkedAt: null,
        createdAt: new Date().toISOString(),
      }
      const users = [...get().users, user]
      set({ users })
      saveLocal(STORAGE_KEY, users)
      log(user, 'create', `เพิ่มผู้ใช้ ${roleLabel[user.role]}`)
      return { ok: true, password }
    },

    updateUser: (id, input) => {
      const user = find(id)
      if (!user) return { ok: false, message: 'ไม่พบผู้ใช้' }
      const checked = check(input, id)
      if (!checked.ok) return checked
      const next = checked.value
      const selfId = getCurrentMe()?.id ?? session.userId()
      if (next.role !== user.role) {
        if (id === selfId) return { ok: false, message: 'เปลี่ยน role ของตัวเองไม่ได้' }
        if (user.role === 'admin' && user.isActive && !otherActiveAdmin(id)) return { ok: false, message: 'ต้องเหลือผู้ดูแลระบบที่ใช้งานอยู่อย่างน้อย 1 คน' }
      }
      const changes = diffChanges(user, next, fieldLabels)
      patch(id, next)
      if (changes.length) log({ ...user, ...next }, 'update', 'แก้ไขข้อมูลผู้ใช้', { changes })
      return { ok: true }
    },

    resetPassword: (id) => {
      const user = find(id)
      if (!user) return { ok: false, message: 'ไม่พบผู้ใช้' }
      const password = temporaryPassword()
      patch(id, { password, mustChangePassword: true, failedLoginCount: 0, lockedUntil: null })
      log(user, 'password_reset', 'รีเซ็ตรหัสผ่าน', { changes: [{ field: 'password', label: 'รหัสผ่าน', from: '••••', to: '••••' }] })
      return { ok: true, password }
    },

    unlockUser: (id) => {
      const user = find(id)
      if (!user) return
      patch(id, { failedLoginCount: 0, lockedUntil: null })
      log(user, 'unlock', 'ปลดล็อกบัญชี')
    },

    setActive: (id, isActive) => {
      const user = find(id)
      if (!user) return { ok: false, message: 'ไม่พบผู้ใช้' }
      const selfId = getCurrentMe()?.id ?? session.userId()
      if (!isActive && id === selfId) return { ok: false, message: 'ปิดบัญชีของตัวเองไม่ได้' }
      if (!isActive && user.role === 'admin' && !otherActiveAdmin(id)) return { ok: false, message: 'ต้องเหลือผู้ดูแลระบบที่ใช้งานอยู่อย่างน้อย 1 คน' }
      patch(id, { isActive })
      log(user, isActive ? 'activate' : 'deactivate', isActive ? 'เปิดบัญชี' : 'ปิดบัญชี')
      return { ok: true }
    },

    linkLine: (id) => {
      const user = find(id)
      if (!user) return
      patch(id, { lineStatus: 'linked', lineDisplayName: user.firstName, lineLinkedAt: new Date().toISOString() })
      log(user, 'line_link', 'เชื่อมต่อ LINE')
    },

    unlinkLine: (id) => {
      const user = find(id)
      if (!user) return
      patch(id, { lineStatus: 'unlinked', lineDisplayName: null, lineLinkedAt: null })
      log(user, 'line_unlink', 'ยกเลิกการเชื่อม LINE')
    },

    changePassword: (id, next, current) => {
      const user = find(id)
      if (!user) return { ok: false, message: 'ไม่พบผู้ใช้' }
      if (current !== undefined && user.password !== current) return { ok: false, message: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' }
      if (next.length < MIN_PASSWORD) return { ok: false, message: `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD} ตัวอักษร` }
      if (next === user.password) return { ok: false, message: 'รหัสผ่านใหม่ต้องไม่ซ้ำรหัสเดิม' }
      patch(id, { password: next, mustChangePassword: false })
      log(user, 'password_change', 'เปลี่ยนรหัสผ่าน', { actor: user })
      return { ok: true }
    },
  }
})

export const userById = (id: string | null | undefined) => useUsersStore.getState().users.find((u) => u.id === id)

/** Active drivers, for the pickers on run sheets and delivery sheets */
export const activeDrivers = (users: AppUser[]) => users.filter((u) => u.role === 'driver' && u.isActive)

/** Driver id plus the name / phone copied onto a document for printing (checks API lookup cache first, then mock store). */
export function driverSnapshot(userId: string) {
  const u = findCachedUser(userId) ?? userById(userId)
  return u ? { driverUserId: u.id, driverName: fullName(u), driverPhone: u.phone } : null
}
