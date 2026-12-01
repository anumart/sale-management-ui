import { Link } from '@tanstack/react-router'
import { Card, EmptyState } from '@/components/ui'
import { Topbar } from './Topbar'

export function NoPermission({ home }: { home: string }) {
  return (
    <>
      <Topbar title="ไม่มีสิทธิ์" subtitle="" />
      <Card>
        <EmptyState className="py-10 text-center" title="ไม่มีสิทธิ์เข้าหน้านี้" description="บัญชีของคุณเปิดหน้านี้ไม่ได้ หากต้องใช้งานให้ติดต่อผู้ดูแลระบบ" />
        <p className="pb-6 text-center">
          <Link to={home} className="font-semibold text-theme-fg hover:underline">
            กลับหน้าแรก
          </Link>
        </p>
      </Card>
    </>
  )
}
