import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface BentoItem {
  key: string
  label: string
  icon: ReactNode
  /** Page the tile opens; omit and give `onClick` for a tile that stays in the sheet */
  to?: string
  onClick?: () => void
  current: boolean
}

/** Tiles per row from tablet width up; phones always use two. A short last row is centred. */
const widthFor = (count: number) =>
  count <= 2 ? 'w-[calc((100%-0.625rem)/2)]' : count === 3 || count === 5 || count === 6 ? 'w-[calc((100%-1.25rem)/3)]' : 'w-[calc((100%-1.875rem)/4)]'

/** Equal-size tiles of the bottom bar's sheet, in menu order. */
export function BentoMenu({ label, items, onSelect }: { label: string; items: BentoItem[]; onSelect: () => void }) {
  return (
    <nav aria-label={label} className="flex flex-wrap justify-center gap-2.5 [&_:focus-visible]:outline-theme">
      {items.map((item) => {
        const className = cn(
          'flex h-[7.25rem] min-w-0 flex-col items-center justify-center gap-2 rounded-[1.25rem] border p-2.5 text-center text-sm font-semibold transition-colors duration-200',
          widthFor(items.length),
          'max-sm:w-[calc((100%-0.625rem)/2)]',
          item.current
            ? 'border-theme bg-theme text-on-theme shadow-[0_16px_32px_-16px_rgb(255_107_107/0.75)]'
            : 'border-nav-line bg-white/7 text-nav-ink hover:border-white/30 hover:bg-white/13',
        )
        const body = (
          <>
            <span
              className={cn(
                'grid size-10 place-items-center rounded-[0.8125rem] [&>svg]:size-[1.375rem]',
                item.current ? 'bg-on-theme text-theme' : 'bg-white/10 text-theme',
              )}
            >
              {item.icon}
            </span>
            <span className="leading-snug">
              {item.current && <small className="block text-xs font-semibold">หน้าปัจจุบัน</small>}
              {item.label}
            </span>
          </>
        )
        return item.to ? (
          <Link key={item.key} to={item.to} onClick={onSelect} aria-current={item.current ? 'page' : undefined} className={className}>
            {body}
          </Link>
        ) : (
          <button key={item.key} type="button" onClick={item.onClick} className={className}>
            {body}
          </button>
        )
      })}
    </nav>
  )
}
