import { Link } from '@tanstack/react-router'
import type { ComponentProps, ReactNode } from 'react'
import { IconChevronRight } from '@/components/icons'
import { cn } from '@/lib/cn'

/** Panel under a section heading (DESIGN.md §4.3): the surface only, no title of its own. */
export const panelClass = 'overflow-hidden rounded-card glass shadow-card'

/** One row of a list panel */
export const rowClass = 'flex min-h-[4.375rem] items-center gap-2.5 px-3.5 py-3 transition-colors hover:bg-hover sm:gap-3.5 sm:px-4.5'

export function ListPanel({ className, ...props }: ComponentProps<'ul'>) {
  return <ul className={cn(panelClass, 'divide-y divide-line', className)} {...props} />
}

/** The action of a dashboard section heading */
export function HeadingLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-glass-edge bg-surface px-3.5 text-control font-semibold whitespace-nowrap transition-colors hover:border-field-edge-active max-sm:h-11"
    >
      {children}
      <IconChevronRight className="size-4" />
    </Link>
  )
}
