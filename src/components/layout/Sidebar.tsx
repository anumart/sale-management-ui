import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { IconChevronDown, IconChevronLeft, IconChevronRight, IconFlower } from '@/components/icons'
import { ProfileMenu } from '@/features/auth/components/ProfileMenu'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { useNavigation, type NavModule } from './navigation'

const moduleClass = (lit: boolean, collapsed: boolean) =>
  cn(
    'relative flex h-14 w-full shrink-0 items-center gap-3 rounded-[1.125rem] border pr-3 pl-2 text-left text-base font-medium transition-colors duration-200',
    lit
      ? 'border-white/25 bg-nav-pill font-semibold text-nav-ink shadow-[0_12px_24px_-14px_rgb(0_0_0/0.7)]'
      : 'border-transparent text-nav-muted hover:bg-white/7 hover:text-nav-ink',
    // Coral marker on the sidebar's edge
    lit && 'before:absolute before:inset-y-3.5 before:-left-2 before:w-1.5 before:rounded-r-md before:bg-theme before:shadow-[0_0_12px_rgb(255_107_107/0.55)]',
    collapsed && 'w-[3.875rem] justify-center px-0',
  )

function ModuleLabel({ module, lit, collapsed }: { module: NavModule; lit: boolean; collapsed: boolean }) {
  return (
    <>
      <span
        className={cn('grid size-[2.625rem] shrink-0 place-items-center rounded-[0.8125rem] [&>svg]:size-[1.375rem]', lit && 'bg-theme text-on-theme')}
      >
        {module.icon}
      </span>
      {!collapsed && <span className="min-w-0 flex-1 truncate">{module.label}</span>}
    </>
  )
}

/**
 * Desktop navigation (wider than 900px, DESIGN.md §4): the dark "Ink Coral" sidebar with one accordion group per module.
 * It starts collapsed below 1280px.
 */
export function Sidebar() {
  const { modules, currentId, currentPath } = useNavigation()
  const narrow = useMediaQuery('(max-width: 1279.98px)')
  const [collapsedChoice, setCollapsed] = useState<boolean | null>(null)
  const collapsed = collapsedChoice ?? narrow

  // The group of the current module is open; moving to another module opens that one instead.
  const [accordion, setAccordion] = useState({ module: currentId, open: currentId ?? null })
  if (accordion.module !== currentId) setAccordion({ module: currentId, open: currentId ?? null })
  const openId = accordion.open
  const setOpen = (open: string | null) => setAccordion({ module: currentId, open })

  return (
    <aside
      className={cn(
        'sticky top-0 z-[46] flex h-dvh shrink-0 flex-col bg-nav bg-[image:var(--nav-bg)] py-4 text-nav-muted transition-[width] duration-300 ease-smooth',
        collapsed ? 'w-[5.75rem]' : 'w-[19.5rem]',
      )}
    >
      <div className={cn('flex items-center gap-3 px-3 pb-2', collapsed && 'flex-col')}>
        <span
          aria-hidden="true"
          className="relative grid size-[3.375rem] shrink-0 place-items-center rounded-full border-[1.5px] border-theme/65 bg-white/6 text-nav-ink after:absolute after:bottom-px after:left-px after:size-2.5 after:rounded-full after:bg-theme after:shadow-[0_0_10px_2px_rgb(255_107_107/0.55)]"
        >
          <IconFlower className="size-7" />
        </span>
        {!collapsed && (
          <span className="min-w-0 flex-1 leading-snug">
            <b className="block truncate text-lg text-nav-ink">Bangkok Flower</b>
            <small className="block truncate text-sm">ระบบบริหารการขาย</small>
          </span>
        )}
        <button
          type="button"
          aria-label={collapsed ? 'ขยายเมนู' : 'ย่อเมนู'}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-nav-line bg-white/5 transition-colors hover:bg-white/12 hover:text-nav-ink focus-visible:outline-theme [&>svg]:size-5"
        >
          {collapsed ? <IconChevronRight /> : <IconChevronLeft />}
        </button>
      </div>

      <nav aria-label="เมนูหลัก" className="no-scrollbar flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pt-2 *:shrink-0 [&_:focus-visible]:outline-theme">
        {!collapsed && <p className="px-3 py-1 text-xs font-semibold text-nav-caption">เมนู</p>}
        {modules.map((m) => {
          const current = m.id === currentId
          const open = !collapsed && !!m.sections && openId === m.id
          // Lit: the open group, or the current module when its group is not showing
          const lit = open || (current && (collapsed || openId === null || !m.sections))
          return (
            <div key={m.id} className={cn('flex flex-col gap-1', collapsed && 'items-center')}>
              {m.sections ? (
                <button
                  type="button"
                  title={collapsed ? m.label : undefined}
                  aria-label={m.label}
                  aria-expanded={open}
                  aria-current={current ? 'true' : undefined}
                  onClick={() => {
                    if (collapsed) {
                      setCollapsed(false)
                      setOpen(m.id)
                    } else setOpen(open ? null : m.id)
                  }}
                  className={moduleClass(lit, collapsed)}
                >
                  <ModuleLabel module={m} lit={lit} collapsed={collapsed} />
                  {!collapsed && (open ? <IconChevronDown className="size-4 opacity-75" /> : <IconChevronRight className="size-4 opacity-75" />)}
                </button>
              ) : (
                <Link to={m.to} title={collapsed ? m.label : undefined} aria-label={m.label} onClick={() => setOpen(null)} className={moduleClass(lit, collapsed)}>
                  <ModuleLabel module={m} lit={lit} collapsed={collapsed} />
                </Link>
              )}
              {open && (
                <ul className="relative flex animate-fade-in flex-col gap-1 pt-0.5 pb-1.5 pl-[3.375rem] before:absolute before:top-1.5 before:bottom-3.5 before:left-[1.8125rem] before:w-px before:bg-nav-line">
                  {m.sections!.map((s) => {
                    const active = s.path === currentPath
                    return (
                      <li key={s.path} className="relative">
                        <span
                          aria-hidden="true"
                          className={cn(
                            'absolute top-1/2 -left-[1.875rem] size-[0.5625rem] -translate-y-1/2 rounded-full border-[1.5px]',
                            active ? 'border-theme bg-theme shadow-[0_0_10px_3px_rgb(255_107_107/0.55)]' : 'border-nav-line bg-nav',
                          )}
                        />
                        <Link
                          to={s.path}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex h-11 items-center gap-3 rounded-[0.8125rem] px-3 text-[0.9375rem] transition-colors duration-200 [&>svg]:size-[1.125rem] [&>svg]:shrink-0',
                            active ? 'bg-white font-semibold text-nav' : 'text-nav-muted hover:bg-white/7 hover:text-nav-ink',
                          )}
                        >
                          {s.icon}
                          <span className="truncate">{s.label}</span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        })}
      </nav>

      <div className="px-3 pt-3">
        <ProfileMenu variant="sidebar" collapsed={collapsed} />
      </div>
    </aside>
  )
}
