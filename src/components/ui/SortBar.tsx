import { IconSort } from '@/components/icons'
import { cn } from '@/lib/cn'
import type { DataTableSort } from './DataTable'

export interface SortBarProps {
  columns: { key: string; label: string }[]
  sort: DataTableSort | null
  onSortChange: (sort: DataTableSort) => void
  /** Grid columns, e.g. `grid-cols-2` */
  className?: string
}

/** Sort buttons above a list that replaces a `DataTable` on phones; shares the table's sort state. */
export function SortBar({ columns, sort, onSortChange, className }: SortBarProps) {
  return (
    <div className={cn('grid gap-1.5 border-b border-line p-2.5', className)}>
      {columns.map((c) => {
        const dir = sort?.key === c.key ? sort.dir : undefined
        return (
          <button
            key={c.key}
            type="button"
            aria-label={`เรียงตาม ${c.label}${dir ? (dir === 'asc' ? ' (น้อยไปมาก)' : ' (มากไปน้อย)') : ''}`}
            aria-pressed={!!dir}
            onClick={() => onSortChange({ key: c.key, dir: dir === 'asc' ? 'desc' : 'asc' })}
            className={cn(
              'flex h-11 min-w-0 items-center justify-between gap-1 rounded-control border px-2.5 text-sm font-semibold',
              dir ? 'border-primary text-ink' : 'border-line text-muted',
            )}
          >
            <span className="truncate">{c.label}</span>
            <IconSort dir={dir} className="size-4 shrink-0" />
          </button>
        )
      })}
    </div>
  )
}
