import { useState, type ReactNode } from 'react'
import { IconChevronLeft, IconChevronRight } from '@/components/icons'
import { cn } from '@/lib/cn'
import { Button } from './Button'
import { Checkbox } from './Checkbox'
import { DataTable, type DataTableColumn, type DataTableSort } from './DataTable'
import { EmptyState } from './EmptyState'
import { SortBar } from './SortBar'
import { sortRows } from './sortRows'
import { skeletonRows, TableSkeletonBar } from './TableLoaders'

/** Column keys shown at the top right of a phone row */
const statusKeys = ['status', 'stage']

export interface RecordTableProps<T> {
  columns: DataTableColumn<T>[]
  /** Already filtered */
  rows: T[]
  rowKey: (row: T) => string
  rowClassName?: (row: T) => string | undefined
  onRowClick?: (row: T) => void
  /** Bulk select: provide both, as for `DataTable` */
  selected?: Set<string>
  onSelectedChange?: (next: Set<string>) => void
  rowSelectLabel?: (row: T) => string
  pageSize?: number
  /** Omit both to let the table keep its own page */
  page?: number
  onPageChange?: (page: number) => void
  /** Set false to keep the rows in the given order */
  sortable?: boolean
  defaultSort?: DataTableSort
  emptyTitle: string
  emptyDescription?: string
  /** First load: show skeleton rows instead of rows */
  loading?: boolean
  /** Refetch in flight: shimmer bars cover the rows and they keep their size */
  fetching?: boolean
  renderActions?: (row: T) => ReactNode
  /** Sort buttons offered on phones; defaults to the first two sortable columns and the status */
  phoneSortKeys?: string[]
  /** Replaces the default phone row. Content of a two-column grid (left: text, right: status and actions) */
  renderPhoneRow?: (row: T) => ReactNode
}

/** Table of a list page (DESIGN.md §4.5): a table from tablet width up, a list on phones. Both follow one sort and page state. */
export function RecordTable<T>({
  columns,
  rows,
  rowKey,
  rowClassName,
  onRowClick,
  selected,
  onSelectedChange,
  rowSelectLabel,
  pageSize = 10,
  page: pageProp,
  onPageChange,
  sortable = true,
  defaultSort,
  emptyTitle,
  emptyDescription,
  loading,
  fetching,
  renderActions,
  phoneSortKeys,
  renderPhoneRow,
}: RecordTableProps<T>) {
  const [sort, setSort] = useState<DataTableSort | null>(defaultSort ?? null)
  const [ownPage, setOwnPage] = useState(1)
  const page = pageProp ?? ownPage
  const setPage = onPageChange ?? setOwnPage

  const sorted = sortable ? sortRows(rows, columns, sort) : rows
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const start = (currentPage - 1) * pageSize

  const [first, ...rest] = columns
  const status = rest.find((c) => statusKeys.includes(c.key))
  const details = rest.filter((c) => c !== status)
  const canSort = sortable ? columns.filter((c) => c.sortable !== false) : []
  const phoneColumns = phoneSortKeys
    ? canSort.filter((c) => phoneSortKeys.includes(c.key))
    : [...canSort.filter((c) => c !== status).slice(0, status ? 2 : 3), ...canSort.filter((c) => c === status)]

  const toggleSelected = (id: string) => {
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    onSelectedChange?.(next)
  }

  const defaultPhoneRow = (row: T, index: number) => {
    const actions = renderActions?.(row)
    return (
      <>
        <div className="flex min-w-0 items-start gap-3">
          {selected && onSelectedChange && (
            <Checkbox aria-label={rowSelectLabel?.(row) ?? 'เลือกแถว'} checked={selected.has(rowKey(row))} onChange={() => toggleSelected(rowKey(row))} />
          )}
          <div className="min-w-0">{first.render(row, index)}</div>
        </div>
        <div className="self-start justify-self-end">{status?.render(row, index)}</div>
        <dl className="col-span-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
          {details.map((c) => (
            <div key={c.key} className="min-w-0">
              <dt className="text-sm text-muted">{c.label}</dt>
              <dd className="break-words">{c.render(row, index)}</dd>
            </div>
          ))}
        </dl>
        {actions && <div className="col-span-2 flex justify-end gap-1.5 [&_button]:min-h-11 [&_button]:min-w-11">{actions}</div>}
      </>
    )
  }

  return (
    <>
      <div className="max-sm:hidden">
        <DataTable
          columns={columns}
          // A controlled sort leaves the ordering to us
          rows={sorted}
          rowKey={rowKey}
          rowClassName={rowClassName}
          onRowClick={onRowClick}
          selected={selected}
          onSelectedChange={onSelectedChange}
          rowSelectLabel={rowSelectLabel}
          sortable={sortable}
          sort={sort}
          onSortChange={setSort}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
          paginationVariant="jump"
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          loading={loading}
          fetching={fetching}
          renderActions={renderActions}
        />
      </div>

      <div className="sm:hidden">
        <div className="overflow-hidden rounded-panel border border-glass-edge bg-surface">
          {loading || (fetching && sorted.length === 0) ? (
            <ul>
              <li role="status" className="sr-only">
                กำลังโหลด
              </li>
              {Array.from({ length: skeletonRows }, (_, row) => (
                <li key={row} aria-hidden="true" className="grid grid-cols-[minmax(0,1fr)_5rem] gap-x-3 gap-y-3 border-b border-line px-4 py-4 last:border-b-0">
                  <TableSkeletonBar index={row} />
                  <TableSkeletonBar index={0} className="w-full" />
                  <TableSkeletonBar index={row + 1} />
                </li>
              ))}
            </ul>
          ) : sorted.length === 0 ? (
            <EmptyState title={emptyTitle} description={emptyDescription} className="px-4 py-8 text-center" />
          ) : (
            <>
              {phoneColumns.length > 0 && <SortBar columns={phoneColumns} sort={sort} onSortChange={setSort} className="grid-cols-[1.4fr_1fr_1fr]" />}
              <ul aria-busy={fetching || undefined}>
                {sorted.slice(start, start + pageSize).map((row, index) => (
                  <li
                    key={rowKey(row)}
                    onClick={onRowClick && !fetching ? (e) => !(e.target as HTMLElement).closest('button, a, input, label') && onRowClick(row) : undefined}
                    className={cn(
                      'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 border-b border-line px-4 py-3.5 last:border-b-0',
                      onRowClick && !fetching && 'cursor-pointer',
                      fetching && 'relative',
                      rowClassName?.(row),
                    )}
                  >
                    {fetching ? (
                      <>
                        {/* The row stays, hidden, to keep its height under the bars */}
                        <div className="invisible col-span-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5">
                          {renderPhoneRow ? renderPhoneRow(row) : defaultPhoneRow(row, index)}
                        </div>
                        <div aria-hidden="true" className="absolute inset-0 grid grid-cols-[minmax(0,1fr)_5rem] content-center gap-3 px-4">
                          <TableSkeletonBar index={index} />
                          <TableSkeletonBar index={0} className="w-full" />
                          <TableSkeletonBar index={index + 1} />
                        </div>
                      </>
                    ) : renderPhoneRow ? (
                      renderPhoneRow(row)
                    ) : (
                      defaultPhoneRow(row, index)
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          <footer className="flex items-center justify-between gap-2 border-t border-line p-3">
            <Button variant="outline" className="w-24 shrink-0 gap-1 px-0 max-[22.5rem]:w-12" disabled={loading || currentPage <= 1}onClick={() => setPage(currentPage - 1)}>
              <IconChevronLeft />
              <span className="max-[22.5rem]:sr-only">ก่อนหน้า</span>
            </Button>
            <div className="min-w-0 text-center whitespace-nowrap" aria-live="polite">
              <p className="font-bold tabular-nums">
                หน้า {currentPage} / {pageCount}
              </p>
              <p className="text-sm text-muted tabular-nums">
                {sorted.length ? `${start + 1}–${Math.min(start + pageSize, sorted.length)} จาก ${sorted.length}` : '0 จาก 0'}
              </p>
            </div>
            <Button className="w-24 shrink-0 gap-1 px-0 max-[22.5rem]:w-12" disabled={loading || currentPage >= pageCount}onClick={() => setPage(currentPage + 1)}>
              <span className="max-[22.5rem]:sr-only">ถัดไป</span>
              <IconChevronRight />
            </Button>
          </footer>
        </div>
      </div>
    </>
  )
}
