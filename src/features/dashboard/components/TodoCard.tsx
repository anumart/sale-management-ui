import { Link } from '@tanstack/react-router'
import { IconCheck, IconChevronRight } from '@/components/icons'
import { EmptyState, SectionHeading } from '@/components/ui'
import { cn } from '@/lib/cn'
import { todoTotal, type Todo } from '../todos'
import type { DashboardData } from '../useDashboard'
import { ListPanel, panelClass, rowClass } from './Panel'

/** Every kind of waiting work, one row each. */
export function TodoCard({ todos, data }: { todos: Todo[]; data: DashboardData }) {
  const total = todoTotal(todos)

  return (
    <section>
      <SectionHeading title="งานที่ต้องทำ" subtitle={total ? `ค้างอยู่ ${total} รายการ` : 'ไม่มีงานค้าง'} />
      {todos.length === 0 ? (
        <div className={panelClass}>
          <EmptyState title="ไม่มีงานค้าง" description="ทุกขั้นตอนเรียบร้อยแล้ว" className="px-4 py-8 text-center" />
        </div>
      ) : (
        <ListPanel>
          {todos.map((t) => (
            <li key={t.key}>
              <Link to={t.to} className={cn(rowClass, 'group')}>
                <span className={cn('grid size-11 shrink-0 place-items-center rounded-full [&>svg]:size-5', t.urgent ? 'bg-warning-bg text-warning-fg' : 'bg-theme-soft text-theme-fg')}>
                  {t.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.label}</span>
                  <span className="block text-sm text-muted">{t.detail}</span>
                </span>
                <span className={cn('min-w-8 rounded-full px-2.5 py-0.5 text-center text-sm font-bold tabular-nums', t.urgent ? 'bg-primary text-on-primary' : 'bg-fill text-ink')}>
                  {t.count}
                </span>
                <IconChevronRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 max-sm:hidden" />
              </Link>
            </li>
          ))}
        </ListPanel>
      )}
      {todos.length > 0 && data.overdue.length === 0 && data.latePos.length === 0 && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-success-fg [&>svg]:size-4">
          <IconCheck /> ไม่มีรายการที่เลยกำหนด
        </p>
      )}
    </section>
  )
}
