export const roles = ['admin', 'staff', 'driver', 'production'] as const
export type Role = (typeof roles)[number]

export type UserStatus = 'active' | 'inactive' | 'locked'

export type LineStatus = 'unlinked' | 'linked' | 'blocked'

/** User account returned by the Users API (GET /users, POST /users, PUT /users/:id). Never includes password. */
export interface UserRecord {
  id: string
  firstName: string
  lastName: string
  phone: string
  email: string | null
  role: Role
  status: UserStatus
  lockedUntil: string | null
  mustChangePassword: boolean
  lastLoginAt: string | null
  createdAt: string
  lineUserId: string | null
  lineDisplayName: string | null
  linePictureUrl: string | null
}

/** Lightweight active user item returned by GET /users/lookup?role= (admin, staff). */
export interface UserLookupItem {
  id: string
  firstName: string
  lastName: string
  phone: string
}

export interface CreatedUserResponse {
  user: UserRecord
  temporaryPassword: string
}

export interface PagedUsersResponse {
  items: UserRecord[]
  total: number | string
  page: number | string
  limit: number | string
}

/** Mock-store internal user model (used only by src/features/users/store.ts and mockData.ts). */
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

export type UserInput = Pick<UserRecord, 'firstName' | 'lastName' | 'phone' | 'email' | 'role'>
