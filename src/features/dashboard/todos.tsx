import type { ReactNode } from 'react'
import { IconCart, IconFactory, IconInbox, IconPrinter, IconReceipt, IconTruck, IconUsers } from '@/components/icons'
import type { DashboardData } from './useDashboard'

export interface Todo {
  key: string
  icon: ReactNode
  label: string
  detail: string
  count: number
  to: string
  /** Late or blocking work */
  urgent?: boolean
}

/** Work waiting on someone, in flow order (purchase → pickup → production → sales). Rows with nothing to do are left out. */
export function buildTodos(data: DashboardData): Todo[] {
  return [
    { key: 'po-pending', icon: <IconCart />, label: 'จัดรถไปรับของ', detail: 'ใบสั่งซื้อที่สั่งแล้ว ยังไม่อยู่ในใบวิ่งรถ', count: data.pendingPickups.length, to: '/logistics/run-sheets/generate' },
    { key: 'rs-print', icon: <IconPrinter />, label: 'พิมพ์ใบวิ่งรถ', detail: 'ใบวิ่งรถที่ยังเป็นร่าง', count: data.toPrint.length, to: '/logistics/run-sheets' },
    { key: 'rs-receive', icon: <IconTruck />, label: 'บันทึกรับของ', detail: 'รถออกรับของแล้ว รอบันทึกจำนวนที่ได้รับจริง', count: data.toReceive.length, to: '/logistics/run-sheets', urgent: true },
    { key: 'imports', icon: <IconInbox />, label: 'ตรวจอีเมลสั่งซื้อ', detail: 'ไฟล์จากอีเมลที่ระบบอ่านไม่ครบ', count: data.reviewImports.length, to: '/sales/orders' },
    { key: 'co-review', icon: <IconInbox />, label: 'ยืนยันคำสั่งซื้อลูกค้า', detail: 'รอตรวจสอบหรือรอยืนยัน', count: data.toReview.length, to: '/sales/orders' },
    { key: 'co-plan', icon: <IconFactory />, label: 'วางแผนผลิต', detail: 'คำสั่งซื้อยืนยันแล้ว ยังไม่มีใบสั่งผลิต', count: data.awaitingProduction.length, to: '/production/planning', urgent: true },
    { key: 'visits', icon: <IconUsers />, label: 'ให้ร้านลงชื่อใบเข้าร้าน', detail: 'ใบเข้าร้านที่ยังเป็นร่าง', count: data.draftVisits.length, to: '/sales/visits' },
    { key: 'reports', icon: <IconReceipt />, label: 'ตรวจรายงานยอดขายร้านฝากขาย', detail: 'รายงานที่ร้านส่งมา รอตรวจ', count: data.pendingReports.length, to: '/sales/reports' },
    { key: 'invoices', icon: <IconReceipt />, label: 'ติดตามใบแจ้งหนี้', detail: data.overdue.length ? `เกินกำหนด ${data.overdue.length} ใบ` : 'รอชำระ', count: data.unpaid.length, to: '/sales/invoices', urgent: data.overdue.length > 0 },
  ].filter((t) => t.count > 0)
}

export const todoTotal = (todos: Todo[]) => todos.reduce((sum, t) => sum + t.count, 0)
