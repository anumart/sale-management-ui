import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface SectionHeadingProps {
  title: string
  subtitle?: ReactNode
  /** Right side; spans the width on phones */
  action?: ReactNode
  /** `h1` when the heading opens a page that has no other title */
  as?: 'h1' | 'h2'
  className?: string
}

/** Heading of every card and data section, placed above its panel (DESIGN.md §4.3): coral accent bar, title, subtitle, action. */
export function SectionHeading({ title, subtitle, action, as: Title = 'h2', className }: SectionHeadingProps) {
  return (
    <header className={cn('mb-3.5 flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden="true" className="mt-1.5 h-[1.375rem] w-1 shrink-0 rounded-full bg-theme" />
        <div className="min-w-0">
          <Title className="text-title font-semibold tracking-tight">{title}</Title>
          {subtitle && <p className="text-control text-muted">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="max-sm:w-full max-sm:*:w-full">{action}</div>}
    </header>
  )
}
