import { Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { IconMore } from '@/components/icons'
import { Sheet } from '@/components/ui'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { BentoMenu } from './BentoMenu'
import { useNavigation } from './navigation'

const MORE = 'more'

const tabClass = (current: boolean, open: boolean) =>
  cn(
    'relative flex h-[4.375rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[1.125rem] border text-xs font-medium whitespace-nowrap transition-colors duration-200',
    current
      ? 'border-white/25 bg-nav-pill font-semibold text-nav-ink before:absolute before:-top-[0.6875rem] before:left-1/2 before:h-[0.3125rem] before:w-[2.125rem] before:-translate-x-1/2 before:rounded-b-[0.3125rem] before:bg-theme before:shadow-[0_0_12px_rgb(255_107_107/0.75)]'
      : cn('border-transparent hover:bg-white/7 hover:text-nav-ink', open ? 'bg-white/9 text-nav-ink' : 'text-nav-muted'),
  )

function TabLabel({ icon, label, current }: { icon: ReactNode; label: string; current: boolean }) {
  return (
    <>
      <span
        className={cn(
          'grid h-9 w-[2.625rem] place-items-center rounded-xl [&>svg]:size-[1.3125rem]',
          current && 'bg-theme text-on-theme shadow-[0_0_14px_rgb(255_107_107/0.45)]',
        )}
      >
        {icon}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </>
  )
}

/**
 * Tablet and phone navigation (900px and narrower, DESIGN.md §4): a full-width dark bar. A module with sub pages opens
 * them in a bottom sheet. Phones keep the first four modules and move the rest behind "เพิ่มเติม".
 */
export function BottomBar() {
  const { modules, currentId, currentPath } = useNavigation()
  const phone = useMediaQuery('(max-width: 639.98px)')
  const [openId, setOpenId] = useState<string | null>(null)
  const close = () => setOpenId(null)

  const tabs = phone ? modules.filter((m) => !m.overflow) : modules
  const overflow = phone ? modules.filter((m) => m.overflow) : []
  const picked = modules.find((m) => m.id === openId)
  const inOverflow = overflow.some((m) => m.id === currentId)

  return (
    <>
      <nav
        aria-label="เมนูหลัก"
        className="fixed inset-x-0 bottom-0 z-40 flex gap-1 rounded-t-3xl border-t border-white/16 bg-nav bg-[image:var(--nav-bg-bar)] px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] shadow-[0_-14px_32px_-14px_rgb(12_13_24/0.6)] max-sm:gap-0.5 max-sm:px-1.5 [&_:focus-visible]:outline-theme"
      >
        {tabs.map((m) => {
          const current = m.id === currentId
          return m.sections ? (
            <button
              key={m.id}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={openId === m.id}
              aria-current={current ? 'true' : undefined}
              onClick={() => setOpenId(m.id)}
              className={tabClass(current, openId === m.id)}
            >
              <TabLabel icon={m.icon} label={m.label} current={current} />
            </button>
          ) : (
            <Link key={m.id} to={m.to} className={tabClass(current, false)}>
              <TabLabel icon={m.icon} label={m.label} current={current} />
            </Link>
          )
        })}
        {overflow.length > 0 && (
          <button type="button" aria-haspopup="dialog" aria-expanded={openId === MORE} onClick={() => setOpenId(MORE)} className={tabClass(inOverflow, openId === MORE)}>
            <TabLabel icon={<IconMore />} label="เพิ่มเติม" current={inOverflow} />
          </button>
        )}
      </nav>

      <Sheet open={openId === MORE || !!picked} onClose={close} side="bottom" tone="nav" title={picked?.label ?? 'เพิ่มเติม'}>
        {picked?.sections ? (
          <BentoMenu
            label={`เมนูย่อย${picked.label}`}
            items={picked.sections.map((s) => ({ key: s.path, label: s.label, icon: s.icon, to: s.path, current: s.path === currentPath }))}
            onSelect={close}
          />
        ) : (
          <BentoMenu
            label="โมดูลอื่น"
            items={overflow.map((m) => ({
              key: m.id,
              label: m.label,
              icon: m.icon,
              // A module with sub pages opens them in the same sheet
              to: m.sections ? undefined : m.to,
              onClick: m.sections ? () => setOpenId(m.id) : undefined,
              current: m.id === currentId,
            }))}
            onSelect={close}
          />
        )}
      </Sheet>
    </>
  )
}
