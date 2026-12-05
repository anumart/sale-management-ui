import type { AppUser, Role } from './types'

/** Every demo account signs in with this password */
export const DEMO_PASSWORD = 'password123'

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString()

const user = (id: string, firstName: string, lastName: string, phone: string, role: Role, patch: Partial<AppUser> = {}): AppUser => ({
  id,
  firstName,
  lastName,
  phone,
  email: null,
  role,
  isActive: true,
  password: DEMO_PASSWORD,
  mustChangePassword: false,
  failedLoginCount: 0,
  lockedUntil: null,
  lastLoginAt: daysAgo(1),
  lineStatus: 'unlinked',
  lineDisplayName: null,
  lineLinkedAt: null,
  createdAt: daysAgo(120),
  ...patch,
})

const linked = (name: string): Partial<AppUser> => ({ lineStatus: 'linked', lineDisplayName: name, lineLinkedAt: daysAgo(60) })

export const initialUsers: AppUser[] = [
  user('u-1', 'วิภาวดี', 'ศรีสุข', '0810000001', 'admin', { email: 'admin@example.com', ...linked('Wipa') }),
  user('u-2', 'ธนพล', 'วงศ์ทอง', '0810000002', 'staff'),
  user('u-3', 'สมชาย', 'ใจดี', '0812345678', 'driver', linked('ชาย')),
  user('u-4', 'นิรันดร์', 'สุขสวัสดิ์', '0863456789', 'driver', { lineStatus: 'blocked', lineDisplayName: 'Nirun', lineLinkedAt: daysAgo(40) }),
  user('u-5', 'ปรีชา', 'บุญมี', '0894567890', 'driver'),
  user('u-6', 'กัญญา', 'พรหมมา', '0810000006', 'production', linked('กัญ')),
  user('u-7', 'สุนิสา', 'แก้วใส', '0810000007', 'production'),
  user('u-8', 'มานพ', 'ทองดี', '0810000008', 'staff', { isActive: false, lastLoginAt: daysAgo(90) }),
  user('u-9', 'อรทัย', 'ใหม่เสมอ', '0810000009', 'staff', { mustChangePassword: true, lastLoginAt: null, createdAt: daysAgo(1) }),
  // Default account สำหรับ mode develop: 0810000000 / DevAdmin!2026 (ไว้คนละตัวกับ demo accounts ด้านบน)
  user('u-dev', 'ผู้ดูแล', 'ระบบ', '0810000000', 'admin', { password: 'DevAdmin!2026' }),
]
