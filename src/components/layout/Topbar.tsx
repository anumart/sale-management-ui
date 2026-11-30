import type { ReactNode } from 'react'
import { IconMessage } from '@/components/icons'
import { IconButton } from '@/components/ui'
import { AppearanceMenu } from '@/features/appearance/components/AppearanceMenu'
import { useMe } from '@/features/auth/api'
import { NotificationMenu } from '@/features/notifications/components/NotificationMenu'
import { TopbarMoreMenu } from './TopbarMoreMenu'

/** Placeholder until messaging has an API */
const UNREAD_MESSAGES = 2

export interface TopbarProps {
  /** Page title; defaults to a greeting for the signed-in user. Ignored when `menu` is set. */
  title?: ReactNode
  subtitle?: ReactNode
  /** Title menu of a section (SectionMenu), in place of the title/subtitle row */
  menu?: ReactNode
}

/**
 * Page header (DESIGN.md §6.2): a sticky frosted bar with the brand logo, the section's title menu and the actions.
 * Pages without a menu get their title/subtitle on its own row below, scrolling with the content.
 * Mobile (< sm) keeps the bell and moves messages + appearance into the "⋯" menu.
 */
export function Topbar({ title, subtitle = 'ภาพรวมข้อมูลและความเคลื่อนไหวของธุรกิจ', menu }: TopbarProps) {
  const { data: me } = useMe()
  return (
    <>
      {/*
        Sticky full-bleed band: negative margins cancel AppLayout's padding (top, sides) and, on xl, the sidebar column
        (47mk left padding + rail 106mk + gap 58mk).
      */}
      <header
        className={
          'sticky top-0 z-[45] mb-4 flex h-[60px] items-center gap-2.5 px-3 sm:h-[64px] sm:gap-3 sm:px-4 xl:gap-4 xl:px-5 ' +
          '-mx-5 -mt-7 sm:-mx-8 xl:mt-[calc(var(--mk)*-36)] xl:mr-[calc(var(--mk)*-52)] xl:ml-[calc(var(--mk)*-211)]'
        }
      >
        {/*
          The frosted surface is a sibling layer, not the header itself: a backdrop-filter on the header would stop
          the menus inside it from blurring the page, and would re-anchor their positions.
        */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 border-b border-glass-edge bg-glass-strong shadow-[0_8px_24px_-16px_rgb(0_0_0/0.18)] [-webkit-backdrop-filter:var(--glass-filter)] [backdrop-filter:var(--glass-filter)] min-[1921px]:rounded-b-3xl"
        />
        {/* White halo lifts the logo off dark glass and the photo behind it */}
        <img
          src="/logo-e33f4f-v2.png"
          alt="Bangkok Flower"
          className="-mx-1 h-[34px] w-auto shrink-0 object-contain [filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_6px_rgb(255_255_255/0.95))] sm:h-[40px]"
        />
        {menu ? (
          <>
            <span aria-hidden="true" className="h-7 w-px shrink-0 bg-line-strong max-sm:hidden" />
            {menu}
          </>
        ) : (
          <div className="flex-1" />
        )}
        <div className="flex shrink-0 items-center gap-2">
          <div className="max-sm:hidden">
            <AppearanceMenu />
          </div>
          <IconButton icon={<IconMessage />} count={UNREAD_MESSAGES} aria-label={`ข้อความ ยังไม่อ่าน ${UNREAD_MESSAGES} รายการ`} className="max-sm:hidden" />
          <NotificationMenu />
          <div className="sm:hidden">
            <TopbarMoreMenu unreadMessages={UNREAD_MESSAGES} />
          </div>
        </div>
      </header>
      {!menu && (
        <div className="mb-6 min-w-0">
          <h1 className="text-page font-medium tracking-tight text-heading">{title ?? `สวัสดี คุณ${me?.name.split(' ')[0] ?? ''}`}</h1>
          {subtitle && <p className="mt-1 text-control text-heading-muted">{subtitle}</p>}
        </div>
      )}
    </>
  )
}
