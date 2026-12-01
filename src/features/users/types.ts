export const roles = ['admin', 'staff', 'driver', 'production'] as const
export type Role = (typeof roles)[number]

export type LineStatus = 'unlinked' | 'linked' | 'blocked'

/** A user account (SPEC §3.6, DESIGN §21) */
export interface AppUser {
  id: string
  firstName: string
  lastName: string
  /** Used to sign in, normalised to 0XXXXXXXXX, unique even among deactivated accounts */
  phone: string
  email: string | null
  role: Role
  isActive: boolean
  /** Mock only: the real API stores a hash and never returns it */
  password: string
  mustChangePassword: boolean
  failedLoginCount: number
  lockedUntil: string | null
  lastLoginAt: string | null
  lineStatus: LineStatus
  lineDisplayName: string | null
  lineLinkedAt: string | null
  createdAt: string
}

export type UserInput = Pick<AppUser, 'firstName' | 'lastName' | 'phone' | 'email' | 'role'>
