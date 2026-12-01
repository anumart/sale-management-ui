export interface LoginRequest {
  phone: string
  password: string
}

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  mustChangePassword: boolean
}

export interface User {
  id: number
  name: string
  email: string
  role: string
  /** Temporary gate for /settings until system roles are designed */
  isAdmin: boolean
  avatarUrl: string
}
