import type { AuditAction, AuditChange, AuditLog } from './types'

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()

const actors = {
  admin: { actorUserId: 'u-1', actorName: 'วิภาวดี ศรีสุข', actorRole: 'admin' },
  staff: { actorUserId: 'u-2', actorName: 'ธนพล วงศ์ทอง', actorRole: 'staff' },
  production: { actorUserId: 'u-6', actorName: 'กัญญา พรหมมา', actorRole: 'production' },
  system: { actorUserId: null, actorName: 'system', actorRole: null },
}

const entry = (
  i: number,
  hours: number,
  who: keyof typeof actors,
  action: AuditAction,
  entityType: string,
  entityLabel: string,
  summary: string,
  changes: AuditChange[] = [],
): AuditLog => ({
  id: `al-seed-${i}`,
  occurredAt: hoursAgo(hours),
  ...actors[who],
  action,
  entityType,
  entityId: null,
  entityLabel,
  summary,
  changes,
  ipAddress: '127.0.0.1',
  userAgent: 'ข้อมูลตัวอย่าง',
  requestId: `req-${1000 + i}`,
})

export const seedAudit: AuditLog[] = [
  entry(1, 2, 'staff', 'login_success', 'User', 'ธนพล วงศ์ทอง', 'เข้าสู่ระบบ'),
  entry(2, 5, 'production', 'status_change', 'ProductionOrder', 'PROD-2026-0004', 'เปลี่ยนสถานะ ยืนยันแล้ว → กำลังผลิต', [
    { field: 'status', label: 'สถานะ', from: 'ยืนยันแล้ว', to: 'กำลังผลิต' },
  ]),
  entry(3, 26, 'admin', 'update', 'SystemSetting', 'เกณฑ์เตือน', 'แก้ค่าเกณฑ์เตือน', [{ field: 'tolerance', label: 'ส่วนต่างยอดขายที่ยอมได้', from: '10 %', to: '12 %' }]),
  entry(4, 30, 'system', 'account_locked', 'User', 'นิรันดร์ สุขสวัสดิ์', 'ล็อกบัญชี 15 นาที'),
  entry(5, 50, 'staff', 'create', 'CustomerOrder', 'SO-2026-0124', 'สร้างคำสั่งซื้อ'),
  entry(6, 75, 'admin', 'create', 'User', 'อรทัย ใหม่เสมอ', 'เพิ่มผู้ใช้ พนักงานทั่วไป'),
  entry(7, 120, 'admin', 'deactivate', 'User', 'มานพ ทองดี', 'ปิดบัญชี'),
  entry(8, 240, 'staff', 'update', 'Supplier', 'ปทุมมาฟาร์ม', 'แก้ไขซัพพลายเออร์', [{ field: 'phone', label: 'โทรศัพท์', from: '02-731-5500', to: '02-731-5588' }]),
]
