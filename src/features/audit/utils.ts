import type { AuditAction, AuditLog } from './types'

export const actionLabel: Record<AuditAction, string> = {
  create: 'สร้าง',
  update: 'แก้ไข',
  delete: 'ลบ',
  status_change: 'เปลี่ยนสถานะ',
  activate: 'เปิดใช้งาน',
  deactivate: 'ปิดใช้งาน',
  login_success: 'เข้าสู่ระบบ',
  login_failed: 'เข้าสู่ระบบไม่สำเร็จ',
  logout: 'ออกจากระบบ',
  account_locked: 'ล็อกบัญชี',
  password_change: 'เปลี่ยนรหัสผ่าน',
  password_reset: 'รีเซ็ตรหัสผ่าน',
  unlock: 'ปลดล็อก',
  line_link: 'เชื่อม LINE',
  line_unlink: 'ยกเลิกเชื่อม LINE',
  resend: 'ส่งใหม่',
  export: 'ส่งออก',
}

/** Thai name and, where the record has its own page, its path prefix */
const entities: Record<string, { label: string; path?: string }> = {
  PurchasePlan: { label: 'แผนจัดซื้อ', path: '/procurement/plans' },
  PurchaseOrder: { label: 'ใบสั่งซื้อ', path: '/procurement/purchase-orders' },
  Supplier: { label: 'ซัพพลายเออร์', path: '/procurement/suppliers' },
  SupplierRoute: { label: 'จุดรับสินค้า' },
  SupplierRawMaterial: { label: 'วัตถุดิบที่ขาย' },
  Vehicle: { label: 'รถ' },
  VehicleRoute: { label: 'เส้นทางรถ' },
  VehicleRunSheet: { label: 'ใบวิ่งรถ', path: '/logistics/run-sheets' },
  DeliverySheet: { label: 'ใบส่งของ', path: '/logistics/delivery-sheets' },
  Customer: { label: 'ลูกค้า', path: '/sales/customers' },
  CustomerOrder: { label: 'คำสั่งซื้อ', path: '/sales/orders' },
  ConsignmentVisit: { label: 'ใบเข้าร้าน', path: '/sales/visits' },
  SalesReport: { label: 'ยอดขายจากร้าน', path: '/sales/reports' },
  Invoice: { label: 'ใบแจ้งหนี้', path: '/sales/invoices' },
  ProductionLine: { label: 'ไลน์ผลิต' },
  ProductionOrder: { label: 'ใบสั่งผลิต', path: '/production/orders' },
  FinishedGood: { label: 'สินค้าสำเร็จรูป', path: '/catalog/finished-goods' },
  RawMaterial: { label: 'วัตถุดิบ' },
  MaterialFamily: { label: 'ตระกูลวัตถุดิบ' },
  BomVersion: { label: 'สูตร (BOM)' },
  User: { label: 'ผู้ใช้' },
  SystemSetting: { label: 'ตั้งค่าระบบ' },
  LineChannelConfig: { label: 'ค่า LINE OA' },
  NotificationDelivery: { label: 'การส่ง LINE' },
  AuditLog: { label: 'Audit Log' },
}

export const entityLabel = (type: string) => entities[type]?.label ?? type

export function entityLink({ entityType, entityId, action }: AuditLog) {
  const path = entities[entityType]?.path
  return path && entityId && action !== 'delete' ? `${path}/${entityId}` : null
}
