import { Link } from '@tanstack/react-router'
import { IconChevronRight } from '@/components/icons'
import { formatNumber } from '@/lib/format'
import { todoTotal, type Todo } from '../todos'

/** The page's one hero block: how much work is waiting, with a shortcut to each urgent kind. */
export function TodoHero({ todos }: { todos: Todo[] }) {
  const urgent = todos.filter((t) => t.urgent)
  const total = todoTotal(todos)

  return (
    <section aria-label="สรุปงานค้าง" className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-card bg-theme bg-[image:var(--hero-bg)] px-5 py-6 text-on-theme shadow-card sm:px-7">
      <div className="flex-[1_1_16rem]">
        <p className="font-medium">งานที่ค้างอยู่ตอนนี้</p>
        <p className="text-hero font-bold tabular-nums">{total ? `${formatNumber(total)} รายการ` : 'ไม่มีงานค้าง'}</p>
        <p className="font-medium">{urgent.length ? `เร่งด่วน ${formatNumber(todoTotal(urgent))} รายการ` : 'ไม่มีงานเร่งด่วน'}</p>
      </div>
      {urgent.length > 0 && (
        <ul className="flex flex-[2_1_26rem] flex-wrap gap-2.5">
          {urgent.map((t) => (
            <li key={t.key} className="flex flex-[1_1_14rem]">
              <Link to={t.to} className="group flex w-full items-center gap-3.5 rounded-panel bg-surface px-4.5 py-3.5 text-ink">
                <span className="text-stat font-bold tabular-nums">{t.count}</span>
                <span className="min-w-0 flex-1 font-semibold">{t.label}</span>
                <IconChevronRight className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
