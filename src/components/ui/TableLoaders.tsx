import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Rows shown while a table loads for the first time */
export const skeletonRows = 5

const widths = ['w-3/5', 'w-4/5', 'w-1/2', 'w-2/3']

/** One shimmer bar; `index` varies the width so the rows don't look ruled */
export function TableSkeletonBar({ index, className }: { index: number; className?: string }) {
  return <div aria-hidden="true" className={cn('table-shimmer', widths[index % widths.length], className)} />
}

/** Hides a cell's content behind a shimmer bar while a table refetches, so rows keep their size */
export function TableSkeletonCover({ index, children }: { index: number; children: ReactNode }) {
  return (
    <div className="relative">
      <div className="invisible">{children}</div>
      <TableSkeletonBar index={index} className="absolute inset-y-0 left-0 my-auto" />
    </div>
  )
}
