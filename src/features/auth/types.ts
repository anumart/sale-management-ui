import type { Role } from '@/features/users/types'

export interface LoginRequest {
  phone: string
  password: string
}

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  user?: User
  mustChangePassword: boolean
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

/** The signed-in user (GET /me) */
export interface User {
  id: string
  firstName: string
  lastName: string
  phone: string
  email: string | null
  role: Role
  mustChangePassword: boolean
}
