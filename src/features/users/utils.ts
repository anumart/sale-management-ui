import type { PillTone } from '@/components/ui'
import type { AppUser, LineStatus, Role } from './types'

export const roleLabel: Record<Role, string> = { admin: 'ผู้ดูแลระบบ', staff: 'พนักงานทั่วไป', driver: 'คนขับรถ', production: 'พนักงานผลิต' }
export const roleTone: Record<Role, PillTone> = { admin: 'primary', staff: 'info', driver: 'accent', production: 'warning' }

export const lineStatusLabel: Record<LineStatus, string> = { unlinked: 'ยังไม่เชื่อม', linked: 'เชื่อมแล้ว', blocked: 'บล็อก OA' }
export const lineStatusTone: Record<LineStatus, PillTone> = { unlinked: 'neutral', linked: 'success', blocked: 'danger' }

export const fullName = (u: Pick<AppUser, 'firstName' | 'lastName'>) => `${u.firstName} ${u.lastName}`.trim()

/** Accepts dashes, spaces and +66; returns 0XXXXXXXXX or null when it is not a 10-digit number */
export function normalizePhone(input: string) {
  const digits = input.replace(/[\s-]/g, '').replace(/^\+66/, '0')
  return /^0\d{9}$/.test(digits) ? digits : null
}

export const formatPhone = (phone: string) => phone.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3')

export const isLocked = (u: AppUser) => !!u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now()

export const MIN_PASSWORD = 8
