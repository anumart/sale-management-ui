import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { IconChevronLeft, IconMessage } from '@/components/icons'
import { IconButton } from '@/components/ui'
import { useMe } from '@/features/auth/api'
import { ProfileMenu } from '@/features/auth/components/ProfileMenu'
import { NotificationMenu } from '@/features/notifications/components/NotificationMenu'
import { useCompactNav } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { useUiStore } from '@/stores/uiStore'
import { useNavigation } from './navigation'

/** Placeholder until messaging has an API */
const UNREAD_MESSAGES = 2

export interface TopbarSection {
  /** Module name, the first crumb */
  title: string
  /** The current sub page */
  page: { label: string; path: string }
  /** True on the sub page itself, false on the pages below it (detail, wizard) */
  isRoot: boolean
}

export interface TopbarProps {
  /** Page title; defaults to a greeting for the signed-in user. Ignored when `section` is set. */
  title?: ReactNode
  subtitle?: ReactNode
  /** The page opens with its own heading: render only the bar */
  hideTitle?: boolean
  /** Set by SectionLayout: the bar's breadcrumb replaces the title row */
  section?: TopbarSection
}

const separator = (
  <span aria-hidden="true" className="text-placeholder max-sm:hidden">
    /
  </span>
)

function Breadcrumb({ section }: { section: TopbarSection }) {
  const crumb = useUiStore((s) => s.crumb)
  // Pages below a sub page name their record (and their parent) through PageHeading
  const detail = section.isRoot ? null : crumb
  const parent = section.isRoot ? undefined : (detail?.parent ?? { label: section.page.label, to: section.page.path })
  const current = detail?.title ?? section.page.label
  const Current = section.isRoot ? 'h1' : 'span'

  return (
    <nav aria-label="เส้นทาง" className="flex min-w-0 flex-1 items-center gap-2 text-sm whitespace-nowrap text-muted">
      <span className="max-sm:hidden">{section.title}</span>
      {separator}
      {parent && (
        <>
          {/* exact: a parent is never the current page, even though the URL starts with its path */}
          <Link to={parent.to} activeOptions={{ exact: true }} className="font-medium hover:text-ink hover:underline max-sm:hidden">
            {parent.label}
          </Link>
          {/* Phones have no room for the trail: only a back button to the parent (the page title is right below) */}
          <Link to={parent.to} activeOptions={{ exact: true }} className="flex h-11 min-w-0 items-center gap-1 text-sm font-semibold text-ink sm:hidden">
            <IconChevronLeft className="size-5 shrink-0" />
            <span className="truncate">{parent.label}</span>
          </Link>
          {separator}
        </>
      )}
      <Current aria-current="page" className={cn('min-w-0 truncate text-base font-semibold text-ink sm:text-sm', parent && 'max-sm:hidden')}>
        {current}
      </Current>
    </nav>
  )
}

/**
 * Page header (DESIGN.md §4): a sticky frosted bar with the breadcrumb and the actions. With the bottom bar (900px and
 * narrower) it also holds the logo and the profile menu, which the sidebar carries on wider screens.
 * Pages outside a section get their title/subtitle on a row below, scrolling with the content.
 */
export function Topbar({ title, subtitle = 'ภาพรวมข้อมูลและความเคลื่อนไหวของธุรกิจ', hideTitle, section }: TopbarProps) {
  const { data: me } = useMe()
  const compact = useCompactNav()
  const { modules, currentId } = useNavigation()
  return (
    <>
      <header className="sticky top-0 z-[45] -mx-4 mb-6 flex h-16 items-center gap-2 px-4 sm:-mx-6 sm:gap-3 sm:px-6 xl:-mx-8 xl:px-8">
        {/*
          The frosted surface is a sibling layer, not the header itself: a backdrop-filter on the header would stop
          the menus inside it from blurring the page, and would re-anchor their positions.
        */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 border-b border-glass-edge bg-glass-strong [-webkit-backdrop-filter:var(--glass-filter)] [backdrop-filter:var(--glass-filter)]"
        />
        {compact && <img src="/logo-e33f4f-v2.png" alt="Bangkok Flower" className="h-7 w-auto shrink-0 object-contain sm:h-9" />}
        {section ? (
          <Breadcrumb section={section} />
        ) : (
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{modules.find((m) => m.id === currentId)?.label}</p>
        )}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <IconButton icon={<IconMessage />} count={UNREAD_MESSAGES} aria-label={`ข้อความ ยังไม่อ่าน ${UNREAD_MESSAGES} รายการ`} />
          <NotificationMenu />
          {compact && <ProfileMenu variant="topbar" />}
        </div>
      </header>
      {!section && !hideTitle && (
        <div className="mb-6 min-w-0">
          <h1 className="text-page font-semibold tracking-tight text-heading">{title ?? `สวัสดี คุณ${me?.name.split(' ')[0] ?? ''}`}</h1>
          {subtitle && <p className="mt-1 text-control text-heading-muted">{subtitle}</p>}
        </div>
      )}
    </>
  )
}
